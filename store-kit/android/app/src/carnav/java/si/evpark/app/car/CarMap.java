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
import org.json.JSONObject;
import org.maplibre.android.style.expressions.Expression;
import org.maplibre.android.style.layers.BackgroundLayer;
import org.maplibre.android.style.layers.FillLayer;
import org.maplibre.android.style.layers.CircleLayer;
import org.maplibre.android.style.layers.Layer;
import org.maplibre.android.style.layers.LineLayer;
import org.maplibre.android.style.layers.Property;
import org.maplibre.android.style.layers.PropertyFactory;
import org.maplibre.android.style.layers.SymbolLayer;
import org.maplibre.android.style.sources.GeoJsonSource;

import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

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
    private Surface surface;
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
    private double zoomShift, approach;
    private boolean preview, fitting;
    private List<NavRoute> choices;
    private String altJson = NONE;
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
        release(s);
        surface = s;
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
    public void onSurfaceDestroyed(@NonNull SurfaceContainer sc) {
        release(null);
        Surface s = sc.getSurface();
        if (s != null) s.release(); // Delivered again for this call: may be another object than the one drawn on
    }

    /** The part of the screen the host's panels leave free */
    @Override
    public void onVisibleAreaChanged(@NonNull Rect r) {
        if (r.isEmpty()) return;
        visible.set(r);
        placeCredit();
        if (fitting) overview(); else camera(false);
    }

    @Override
    public void onStableAreaChanged(@NonNull Rect r) { }

    /** Dragging the map: following stops until Recentre */
    @Override
    public void onScroll(float dx, float dy) {
        if (map == null) return;
        touched();
        map.scrollBy(-dx, -dy);
    }

    @Override
    public void onScale(float fx, float fy, float scale) {
        if (map == null || scale <= 0) return;
        double dz = Math.log(scale) / Math.log(2);
        shift(dz);
        if (fx < 0 || fy < 0) {
            map.moveCamera(CameraUpdateFactory.zoomBy(dz));
        } else {
            map.moveCamera(CameraUpdateFactory.zoomBy(dz, new Point((int) fx, (int) fy)));
        }
    }

    void close() {
        release(null);
        try {
            ctx.getCarService(AppManager.class).setSurfaceCallback(null);
        } catch (RuntimeException ignored) {
            // The car has gone already
        }
    }

    /** next: the surface about to be drawn on, null when there is none */
    private void release(Surface next) {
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
        // The host hands over ownership: every surface it delivered is ours to release, after the display that drew on it
        if (surface != null && surface != next) surface.release();
        surface = null;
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
            if (overviewDue || fitting) overview();
            else camera(false);
        });
    }

    // The same MapLibre expressions are read by CarNav.swift and scripts/night-preview.mjs.
    private void night(Style st, LineLayer casing, LineLayer route) {
        try {
            JSONObject t = new JSONObject(NavRouter.read(ctx.getAssets().open("public/night-map.json")));
            Pattern water = Pattern.compile(t.getString("waterPattern")), road = Pattern.compile(t.getString("roadPattern"));
            Pattern place = Pattern.compile(t.getString("placePattern")), exclude = Pattern.compile(t.getString("excludePattern"));
            Expression color = Expression.raw(t.getJSONArray("roadColor").toString()), width = Expression.raw(t.getJSONArray("roadWidth").toString());
            casing.setProperties(PropertyFactory.lineColor(Expression.raw(t.getJSONArray("casing").toString())), PropertyFactory.lineWidth((float) t.getDouble("casingWidth")));
            route.setProperties(PropertyFactory.lineColor(Expression.raw(t.getJSONArray("route").toString())), PropertyFactory.lineWidth((float) t.getDouble("routeWidth")));
            for (Layer layer : st.getLayers()) {
                String source = layer instanceof LineLayer ? ((LineLayer) layer).getSourceLayer()
                        : layer instanceof SymbolLayer ? ((SymbolLayer) layer).getSourceLayer()
                        : layer instanceof FillLayer ? ((FillLayer) layer).getSourceLayer() : "";
                String key = (layer.getId() + " " + (source == null ? "" : source)).toLowerCase(Locale.ROOT);
                boolean roads = road.matcher(key).find() && !exclude.matcher(key).find();
                if (layer instanceof BackgroundLayer) {
                    layer.setProperties(PropertyFactory.backgroundColor(Expression.raw(t.getJSONArray("land").toString())));
                } else if (layer instanceof FillLayer && water.matcher(key).find()) {
                    layer.setProperties(PropertyFactory.fillColor(Expression.raw(t.getJSONArray("water").toString())), PropertyFactory.fillOpacity(1f));
                } else if (layer instanceof LineLayer && roads) {
                    layer.setProperties(PropertyFactory.lineColor(color), PropertyFactory.lineWidth(width), PropertyFactory.lineOpacity(1f));
                } else if (layer instanceof SymbolLayer && (roads || place.matcher(key).find())) {
                    layer.setProperties(PropertyFactory.textColor(Expression.raw(t.getJSONArray("text").toString())), PropertyFactory.textOpacity(1f),
                            PropertyFactory.textHaloColor(Expression.raw(t.getJSONArray("halo").toString())), PropertyFactory.textHaloWidth((float) t.getDouble("haloWidth")),
                            PropertyFactory.textSize((float) t.getDouble(place.matcher(key).find() ? "placeSize" : "roadSize")));
                }
            }
        } catch (Exception e) {
            android.util.Log.w("CarMap", "Night map overrides unavailable", e);
        }
    }

    private void houseNumbers(Style st) {
        if (st.getSource("openmaptiles") == null) return;
        for (Layer layer : st.getLayers()) {
            if (layer instanceof SymbolLayer && "housenumber".equals(((SymbolLayer) layer).getSourceLayer())) return;
        }
        boolean nightMap = dark && !darkFailed;
        String labels = nightMap ? "water_name" : "waterway_line_label";
        if (st.getLayer(labels) == null) return;
        SymbolLayer numbers = new SymbolLayer("evp-housenumber", "openmaptiles").withSourceLayer("housenumber");
        numbers.setMinZoom(17f);
        numbers.setProperties(PropertyFactory.textField(Expression.get("housenumber")),
                PropertyFactory.textFont(new String[]{"Noto Sans Regular"}), PropertyFactory.textSize(13f),
                PropertyFactory.textColor(nightMap ? Color.WHITE : Color.DKGRAY),
                PropertyFactory.textHaloColor(nightMap ? Color.BLACK : Color.WHITE), PropertyFactory.textHaloWidth(1.5f));
        st.addLayerBelow(numbers, labels);
    }

    private void layers(Style st) {
        houseNumbers(st);
        st.addImage("evp-puck", NavIcons.puck());
        st.addSource(new GeoJsonSource("evp-alt"));
        st.addSource(new GeoJsonSource("evp-rt"));
        st.addSource(new GeoJsonSource("evp-cam"));
        st.addSource(new GeoJsonSource("evp-me"));
        LineLayer casing = new LineLayer("evp-rt-cs", "evp-rt").withProperties(PropertyFactory.lineColor(Color.WHITE), PropertyFactory.lineWidth(12f),
                PropertyFactory.lineCap(Property.LINE_CAP_ROUND), PropertyFactory.lineJoin(Property.LINE_JOIN_ROUND));
        LineLayer line = new LineLayer("evp-rt-ln", "evp-rt").withProperties(PropertyFactory.lineColor(Color.rgb(0x2F, 0x6B, 0xFF)), PropertyFactory.lineWidth(7f),
                PropertyFactory.lineCap(Property.LINE_CAP_ROUND), PropertyFactory.lineJoin(Property.LINE_JOIN_ROUND));
        // The dark style references a missing sprite even if the overrides cannot be loaded.
        if (dark && st.getLayer("landcover_wood") != null) st.removeLayer("landcover_wood");
        if (dark && !darkFailed) night(st, casing, line);
        st.addLayer(new LineLayer("evp-alt-ln", "evp-alt").withProperties(
                PropertyFactory.lineColor(dark ? "#B3BAC2" : "#67717E"), PropertyFactory.lineWidth(8f),
                PropertyFactory.lineCap(Property.LINE_CAP_ROUND), PropertyFactory.lineJoin(Property.LINE_JOIN_ROUND)));
        source("evp-alt", altJson);
        st.addLayer(casing);
        st.addLayer(line);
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

    private static String line(NavRoute r) {
        StringBuilder b = new StringBuilder("{\"type\":\"Feature\",\"properties\":{},\"geometry\":{\"type\":\"LineString\",\"coordinates\":[");
        for (int i = 0; i < r.size(); i++) {
            if (i > 0) b.append(',');
            b.append('[').append(r.lo[i]).append(',').append(r.la[i]).append(']');
        }
        return b.append("]}}").toString();
    }

    void setRoute(NavRoute r) { setRoute(r, null); }

    void setRoute(NavRoute r, List<NavRoute> options) {
        route = r;
        choices = options;
        preview = options != null;
        fitting = false;
        approach = 0;
        StringBuilder alt = new StringBuilder("{\"type\":\"FeatureCollection\",\"features\":[");
        if (options != null) for (NavRoute other : options) {
            if (other == r) continue;
            if (alt.charAt(alt.length() - 1) != '[') alt.append(',');
            alt.append(line(other));
        }
        altJson = alt.append("]}").toString();
        source("evp-alt", altJson);
        if (r == null) overviewDue = false;
        routeJson = r == null ? NONE : line(r);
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
        show(la, lo, course, speed, 0);
    }

    void show(double la, double lo, double course, double speed, double approach) {
        this.approach = approach;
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
        double z = Math.min(18, (speed > 25 ? 15 : speed > 14 ? 16 : 17) + zoomShift + approach);
        CameraPosition cp = new CameraPosition.Builder().target(new LatLng(meLa, meLo)).zoom(z).tilt(CarState.flat(ctx) ? 0 : 45).bearing(course).padding(pad()).build();
        if (animate) m.easeCamera(CameraUpdateFactory.newCameraPosition(cp), 1000, false);
        else m.moveCamera(CameraUpdateFactory.newCameraPosition(cp));
    }

    void setFollow(boolean on) {
        if (on) {
            overviewDue = fitting = false;
        }
        boolean was = follow;
        follow = on;
        camera(true);
        if (was != on) moved.moved();
    }

    private void shift(double by) {
        if (!preview) zoomShift = Math.max(-4, Math.min(3, zoomShift + by));
        touched();
    }

    void touched() {
        overviewDue = fitting = false;
        follow = false;
        moved.moved();
    }

    /** The whole route on the screen, north up */
    void overview() {
        MapLibreMap m = map;
        NavRoute r = route;
        if (r == null || r.size() < 2) return;
        follow = false;
        fitting = true;
        // Before the map is ready (the route came first): once the style has loaded
        overviewDue = m == null || style == null;
        if (overviewDue) return;
        LatLngBounds.Builder b = new LatLngBounds.Builder();
        for (int i = 0; i < r.size(); i++) b.include(new LatLng(r.la[i], r.lo[i]));
        if (choices != null) for (NavRoute other : choices) {
            if (other != r) for (int i = 0; i < other.size(); i++) b.include(new LatLng(other.la[i], other.lo[i]));
        }
        Rect v = visible.isEmpty() ? new Rect(0, 0, w, h) : visible;
        try {
            m.easeCamera(CameraUpdateFactory.newLatLngBounds(b.build(), 0, 0, v.left + 40, v.top + 40, Math.max(0, w - v.right) + 40,
                    Math.max(0, h - v.bottom) + 40), 800);
        } catch (Exception ignored) { }
    }

    void zoom(int by) {
        MapLibreMap m = map;
        if (m == null) return;
        shift(by);
        m.animateCamera(CameraUpdateFactory.zoomBy(by), 300);
    }
}
