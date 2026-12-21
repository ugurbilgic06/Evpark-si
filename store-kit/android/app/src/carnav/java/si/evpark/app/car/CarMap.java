package si.evpark.app.car;

import android.app.Presentation;
import android.graphics.Color;
import android.graphics.Point;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.Surface;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.car.app.AppManager;
import androidx.car.app.CarContext;
import androidx.car.app.SurfaceCallback;
import androidx.car.app.SurfaceContainer;

import org.maplibre.android.MapLibre;
import org.maplibre.android.camera.CameraPosition;
import org.maplibre.android.camera.CameraUpdateFactory;
import org.maplibre.android.geometry.LatLng;
import org.maplibre.android.geometry.LatLngBounds;
import org.maplibre.android.maps.MapLibreMap;
import org.maplibre.android.maps.MapLibreMapOptions;
import org.maplibre.android.maps.MapView;
import org.maplibre.android.maps.Style;
import org.maplibre.android.style.layers.CircleLayer;
import org.maplibre.android.style.layers.Layer;
import org.maplibre.android.style.layers.LineLayer;
import org.maplibre.android.style.layers.Property;
import org.maplibre.android.style.layers.PropertyFactory;
import org.maplibre.android.style.layers.SymbolLayer;
import org.maplibre.android.style.sources.GeoJsonSource;

import java.util.List;

/**
 * Evpark's own map on the car screen (the same OpenFreeMap tiles as the phone): the host hands over a surface, a virtual
 * display shows a MapLibre map on it. Only the map is drawn here; the host draws the buttons and the guidance card.
 */
final class CarMap implements SurfaceCallback {
    interface Moved { void moved(); }

    private static final String LIGHT = "https://tiles.openfreemap.org/styles/liberty", DARK = "https://tiles.openfreemap.org/styles/dark";
    private static final String NONE = "{\"type\":\"FeatureCollection\",\"features\":[]}";

    private final CarContext ctx;
    private final Moved moved;
    private VirtualDisplay vd;
    private Presentation pres;
    private MapView view;
    private MapLibreMap map;
    private Style style;
    private TextView credit;
    private int w, h;
    private final Rect visible = new Rect();
    private boolean dark, darkFailed;
    boolean follow = true;
    private boolean overviewDue;
    private double zoomShift;
    private double meLa = Double.NaN, meLo, course, speed;
    private String routeJson = NONE, camsJson = NONE;
    private NavRoute route;

    CarMap(CarContext c, Moved m) {
        ctx = c;
        moved = m;
        dark = c.isDarkMode();
        c.getCarService(AppManager.class).setSurfaceCallback(this);
    }

    double course() { return course; }

    // MARK: the surface

    @Override
    public void onSurfaceAvailable(@NonNull SurfaceContainer sc) {
        Surface s = sc.getSurface();
        if (s == null) return;
        release();
        w = sc.getWidth();
        h = sc.getHeight();
        DisplayManager dm = ctx.getSystemService(DisplayManager.class);
        vd = dm.createVirtualDisplay("evpark-car-map", w, h, sc.getDpi(), s, DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY);
        pres = new Presentation(ctx, vd.getDisplay());
        MapLibre.getInstance(ctx.getApplicationContext());
        MapLibreMapOptions o = MapLibreMapOptions.createFromAttributes(pres.getContext()).textureMode(true);
        view = new MapView(pres.getContext(), o);
        FrameLayout root = new FrameLayout(pres.getContext());
        root.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        credit = new TextView(pres.getContext());
        credit.setText("© OpenStreetMap · OpenFreeMap");
        credit.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        credit.setPadding(8, 2, 8, 2);
        root.addView(credit, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.START));
        colours();
        placeCredit();
        pres.setContentView(root);
        pres.show();
        view.onCreate(null);
        view.onStart();
        view.onResume();
        view.addOnDidFailLoadingMapListener(msg -> {
            // The dark style did not load: the light map instead
            if (dark && !darkFailed) {
                darkFailed = true;
                loadStyle();
            }
        });
        view.getMapAsync(m -> {
            map = m;
            m.getUiSettings().setLogoEnabled(false);
            m.getUiSettings().setAttributionEnabled(false);
            m.getUiSettings().setCompassEnabled(false);
            m.setMinZoomPreference(4);
            m.setMaxZoomPreference(18);
            loadStyle();
        });
    }

    @Override
    public void onSurfaceDestroyed(@NonNull SurfaceContainer sc) { release(); }

    /** The part of the screen the host's panels leave free */
    @Override
    public void onVisibleAreaChanged(@NonNull Rect r) {
        if (r.isEmpty()) return;
        visible.set(r);
        placeCredit();
        camera(false);
    }

    @Override
    public void onStableAreaChanged(@NonNull Rect r) { }

    /** Dragging the map: following stops until Recentre */
    @Override
    public void onScroll(float dx, float dy) {
        if (map == null) return;
        stopFollow();
        map.scrollBy(-dx, -dy);
    }

    @Override
    public void onScale(float fx, float fy, float scale) {
        if (map == null || scale <= 0) return;
        double dz = Math.log(scale) / Math.log(2);
        if (follow) {
            zoomShift = Math.max(-4, Math.min(3, zoomShift + dz));
            camera(false);
        } else if (fx < 0 || fy < 0) {
            map.moveCamera(CameraUpdateFactory.zoomBy(dz));
        } else {
            map.moveCamera(CameraUpdateFactory.zoomBy(dz, new Point((int) fx, (int) fy)));
        }
    }

    void close() {
        release();
        try {
            ctx.getCarService(AppManager.class).setSurfaceCallback(null);
        } catch (RuntimeException ignored) {
            // The car has gone already
        }
    }

    private void release() {
        map = null;
        style = null;
        if (view != null) {
            view.onPause();
            view.onStop();
            view.onDestroy();
            view = null;
        }
        if (pres != null) {
            pres.dismiss();
            pres = null;
        }
        if (vd != null) {
            vd.release();
            vd = null;
        }
        credit = null;
    }

    // MARK: style and layers

    void setDark(boolean on) {
        if (on == dark) return;
        dark = on;
        darkFailed = false;
        colours();
        loadStyle();
    }

    private void colours() {
        if (credit == null) return;
        credit.setTextColor(dark ? Color.rgb(0xDD, 0xDD, 0xDD) : Color.rgb(0x33, 0x33, 0x33));
        credit.setBackgroundColor(dark ? Color.argb(0x99, 0, 0, 0) : Color.argb(0x99, 0xFF, 0xFF, 0xFF));
    }

    private void placeCredit() {
        if (credit == null) return;
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) credit.getLayoutParams();
        if (lp == null) return;
        Rect v = visible.isEmpty() ? new Rect(0, 0, w, h) : visible;
        lp.leftMargin = v.left + 6;
        lp.bottomMargin = Math.max(0, h - v.bottom) + 6;
        credit.setLayoutParams(lp);
    }

    private void loadStyle() {
        MapLibreMap m = map;
        if (m == null) return;
        style = null;
        m.setStyle(new Style.Builder().fromUri(dark && !darkFailed ? DARK : LIGHT), st -> {
            if (map != m) return;
            style = st;
            layers(st);
            if (overviewDue) overview();
            else camera(false);
        });
    }

    private void layers(Style st) {
        st.addImage("evp-puck", NavIcons.puck());
        // The dark style fills woods with a pattern its own icon file does not have, and they came out purple: left out (iPhone does not draw them either)
        if (dark && !darkFailed) st.removeLayer("landcover_wood");
        st.addSource(new GeoJsonSource("evp-rt"));
        st.addSource(new GeoJsonSource("evp-cam"));
        st.addSource(new GeoJsonSource("evp-me"));
        st.addLayer(new LineLayer("evp-rt-cs", "evp-rt").withProperties(PropertyFactory.lineColor(Color.WHITE), PropertyFactory.lineWidth(12f),
                PropertyFactory.lineCap(Property.LINE_CAP_ROUND), PropertyFactory.lineJoin(Property.LINE_JOIN_ROUND)));
        st.addLayer(new LineLayer("evp-rt-ln", "evp-rt").withProperties(PropertyFactory.lineColor(Color.rgb(0x2F, 0x6B, 0xFF)), PropertyFactory.lineWidth(7f),
                PropertyFactory.lineCap(Property.LINE_CAP_ROUND), PropertyFactory.lineJoin(Property.LINE_JOIN_ROUND)));
        st.addLayer(new CircleLayer("evp-cam-pt", "evp-cam").withProperties(PropertyFactory.circleColor(Color.rgb(0xDC, 0x26, 0x26)),
                PropertyFactory.circleRadius(7f), PropertyFactory.circleStrokeColor(Color.WHITE), PropertyFactory.circleStrokeWidth(2f)));
        st.addLayer(new SymbolLayer("evp-me-ic", "evp-me").withProperties(PropertyFactory.iconImage("evp-puck"),
                PropertyFactory.iconAllowOverlap(true), PropertyFactory.iconIgnorePlacement(true),
                PropertyFactory.iconRotationAlignment(Property.ICON_ROTATION_ALIGNMENT_MAP), PropertyFactory.iconPitchAlignment(Property.ICON_PITCH_ALIGNMENT_MAP)));
        source("evp-rt", routeJson);
        source("evp-cam", camsJson);
        drawMe();
    }

    private void source(String id, String json) {
        Style st = style;
        if (st == null) return;
        GeoJsonSource src = (GeoJsonSource) st.getSource(id);
        if (src != null) src.setGeoJson(json);
    }

    // MARK: what the map shows

    void setRoute(NavRoute r) {
        route = r;
        if (r == null) overviewDue = false;
        if (r == null) routeJson = NONE;
        else {
            StringBuilder b = new StringBuilder("{\"type\":\"Feature\",\"properties\":{},\"geometry\":{\"type\":\"LineString\",\"coordinates\":[");
            for (int i = 0; i < r.size(); i++) {
                if (i > 0) b.append(',');
                b.append('[').append(r.lo[i]).append(',').append(r.la[i]).append(']');
            }
            routeJson = b.append("]}}").toString();
        }
        source("evp-rt", routeJson);
    }

    void setCams(List<NavRoute.Cam> cams) {
        StringBuilder b = new StringBuilder("{\"type\":\"FeatureCollection\",\"features\":[");
        for (int i = 0; cams != null && i < cams.size(); i++) {
            if (i > 0) b.append(',');
            NavRoute.Cam c = cams.get(i);
            b.append("{\"type\":\"Feature\",\"properties\":{},\"geometry\":{\"type\":\"Point\",\"coordinates\":[").append(c.lo).append(',').append(c.la).append("]}}");
        }
        camsJson = b.append("]}").toString();
        source("evp-cam", camsJson);
    }

    private void drawMe() {
        Style st = style;
        if (st == null || Double.isNaN(meLa)) return;
        source("evp-me", "{\"type\":\"Feature\",\"properties\":{},\"geometry\":{\"type\":\"Point\",\"coordinates\":[" + meLo + "," + meLa + "]}}");
        Layer l = st.getLayer("evp-me-ic");
        if (l != null) l.setProperties(PropertyFactory.iconRotate((float) course));
    }

    /** Your position. Following: the map turns the way you drive, you sit low on the screen with the road ahead above you. */
    void show(double la, double lo, double course, double speed) {
        meLa = la;
        meLo = lo;
        this.course = course;
        this.speed = speed;
        drawMe();
        camera(true);
    }

    private double[] pad() {
        Rect v = visible.isEmpty() ? new Rect(0, 0, w, h) : visible;
        double top = v.top + (follow ? Math.max(0, v.height() * 0.4) : 0);
        return new double[]{v.left, top, Math.max(0, w - v.right), Math.max(0, h - v.bottom)};
    }

    private void camera(boolean animate) {
        MapLibreMap m = map;
        if (m == null || !follow || Double.isNaN(meLa)) return;
        double z = (speed > 25 ? 14 : speed > 14 ? 15 : 16) + zoomShift;
        CameraPosition cp = new CameraPosition.Builder().target(new LatLng(meLa, meLo)).zoom(z).tilt(45).bearing(course).padding(pad()).build();
        if (animate) m.easeCamera(CameraUpdateFactory.newCameraPosition(cp), 1000, false);
        else m.moveCamera(CameraUpdateFactory.newCameraPosition(cp));
    }

    void setFollow(boolean on) {
        if (on) {
            zoomShift = 0;
            overviewDue = false;
        }
        boolean was = follow;
        follow = on;
        camera(true);
        if (was != on) moved.moved();
    }

    private void stopFollow() {
        if (!follow) return;
        follow = false;
        moved.moved();
    }

    /** The whole route on the screen, north up */
    void overview() {
        MapLibreMap m = map;
        NavRoute r = route;
        if (r == null || r.size() < 2) return;
        stopFollow();
        // Before the map is ready (the route came first): once the style has loaded
        overviewDue = m == null || style == null;
        if (overviewDue) return;
        LatLngBounds.Builder b = new LatLngBounds.Builder();
        for (int i = 0; i < r.size(); i++) b.include(new LatLng(r.la[i], r.lo[i]));
        Rect v = visible.isEmpty() ? new Rect(0, 0, w, h) : visible;
        try {
            m.easeCamera(CameraUpdateFactory.newLatLngBounds(b.build(), 0, 0, v.left + 40, v.top + 40, Math.max(0, w - v.right) + 40,
                    Math.max(0, h - v.bottom) + 40), 800);
        } catch (Exception ignored) { }
    }

    void zoom(int by) {
        MapLibreMap m = map;
        if (m == null) return;
        if (follow) {
            zoomShift = Math.max(-4, Math.min(3, zoomShift + by));
            camera(true);
        } else {
            m.animateCamera(CameraUpdateFactory.zoomBy(by), 300);
        }
    }
}
