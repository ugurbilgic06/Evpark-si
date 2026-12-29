package si.evpark.app.car;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Handler;
import android.os.Looper;
import android.text.SpannableString;
import android.text.Spanned;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Action;
import androidx.car.app.model.ActionStrip;
import androidx.car.app.model.CarLocation;
import androidx.car.app.model.Distance;
import androidx.car.app.model.DistanceSpan;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.Metadata;
import androidx.car.app.model.Place;
import androidx.car.app.model.PlaceListMapTemplate;
import androidx.car.app.model.PlaceMarker;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import androidx.car.app.versioning.CarAppApiLevels;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Charging places on the car's map for one tool of the home grid. */
public final class NearScreen extends Screen implements DefaultLifecycleObserver {
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private List<CarData.Site> sites;
    private String country = "";
    private String message;
    private boolean loading = true;
    private LocationListener once;
    private Location last;
    private final Runnable fresh = () -> { if (last != null) load(last); };  // newer files or the live status have come
    static final int NEAR = 0, FAST = 1, FREE = 2, CHEAP_DC = 3;
    private final int mode;

    NearScreen(@NonNull CarContext c, int mode) {
        super(c);
        this.mode = mode;
        getLifecycle().addObserver(this);
    }

    @Override
    public void onCreate(@NonNull LifecycleOwner owner) {
        CarData.get(getCarContext()).listen(fresh);
        start();
    }

    @Override
    public void onDestroy(@NonNull LifecycleOwner owner) {
        CarData.get(getCarContext()).forget(fresh);
        stopLocation();
    }

    private boolean located() {
        return ContextCompat.checkSelfPermission(getCarContext(), Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(getCarContext(), Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void start() {
        if (located()) { locate(); return; }
        // Shows the system permission prompt on the phone.
        getCarContext().requestPermissions(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION),
                (granted, rejected) -> {
                    if (located()) locate();
                    else show(null, CarText.t("Location is off. When it is safe, open Evpark on your phone and allow location."));
                });
    }

    @SuppressLint("MissingPermission")
    private void locate() {
        if (!located()) return;
        LocationManager lm = ContextCompat.getSystemService(getCarContext(), LocationManager.class);
        if (lm == null) { show(null, CarText.t("Location is off. When it is safe, open Evpark on your phone and allow location.")); return; }
        Location best = null;
        for (String p : lm.getProviders(true)) {
            Location l = lm.getLastKnownLocation(p);
            if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
        }
        if (best != null && System.currentTimeMillis() - best.getTime() < 10 * 60000) { load(best); return; }
        stopLocation();
        once = l -> { stopLocation(); load(l); };
        boolean any = false;
        for (String p : new String[]{LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER}) {
            if (lm.isProviderEnabled(p)) { lm.requestLocationUpdates(p, 0, 0, once, Looper.getMainLooper()); any = true; }
        }
        if (!any) {
            if (best != null) load(best);
            else show(null, CarText.t("Location is off. When it is safe, open Evpark on your phone and allow location."));
        }
    }

    private void stopLocation() {
        LocationManager lm = ContextCompat.getSystemService(getCarContext(), LocationManager.class);
        if (lm != null && once != null) lm.removeUpdates(once);
        once = null;
    }

    private void load(Location here) {
        final double lat = here.getLatitude(), lon = here.getLongitude();
        final int max = limit();
        last = here;
        IO.execute(() -> {
            CarData d = CarData.get(getCarContext());
            String l = d.country(lat, lon);
            List<CarData.Site> s = mode == CHEAP_DC ? d.cheapDC(l, lat, lon, max)
                    : d.sites(l, lat, lon, mode == FREE ? 40 : max, mode == FAST);
            if (mode == FREE) {
                List<CarData.Site> free = new ArrayList<>();
                for (CarData.Site x : s) {
                    CarData.Live lv = d.liveAt(l, x.lat, x.lon);
                    if (lv != null && lv.f > 0 && free.size() < max) free.add(x);
                }
                s = free;
            }
            final List<CarData.Site> out = s;
            if (mode == FREE && out.isEmpty() && !d.liveKnown(l)) return;  // the live status is on its way: fresh comes back here
            String empty = mode == CHEAP_DC ? "No DC prices nearby." : "No stations here. Move the map.";
            main.post(() -> { country = l; show(out, out.isEmpty() ? CarText.t(empty) : null); });
        });
    }

    private void show(List<CarData.Site> s, String msg) {
        sites = s;
        message = msg;
        loading = false;
        invalidate();
    }

    private int limit() {
        try {
            if (getCarContext().getCarAppApiLevel() >= CarAppApiLevels.LEVEL_2)
                return Math.min(12, getCarContext().getCarService(ConstraintManager.class).getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_PLACE_LIST));
        } catch (Exception ignored) { }
        return 6;
    }

    static String dist(double km) {
        return km < 1 ? Math.round(km * 1000) + " m" : String.format(Locale.ROOT, "%.1f km", km);
    }

    static String title(CarData.Site s) {
        if (!s.name.isEmpty()) return s.name;
        return s.ops.isEmpty() ? CarText.t("Charging station") : s.ops.get(0);
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        PlaceListMapTemplate.Builder b = new PlaceListMapTemplate.Builder()
                .setTitle(CarText.t(mode == CHEAP_DC ? "Cheap DC" : mode == FAST ? "Fast charger" : mode == FREE ? "Free now" : "Nearest charger"))
                .setHeaderAction(Action.BACK);
        if (loading) return b.setLoading(true).build();
        b.setActionStrip(new ActionStrip.Builder().addAction(new Action.Builder().setTitle(CarText.t("Refresh"))
                .setOnClickListener(() -> { loading = true; invalidate(); start(); }).build()).build());
        ItemList.Builder list = new ItemList.Builder();
        if (message != null) list.setNoItemsMessage(message);
        List<CarData.Site> s = sites == null ? new ArrayList<>() : sites;
        for (CarData.Site x : s) {
            String power = x.kw > 0 ? Math.round(x.kw) + " kW " + (x.dc > 0 ? "DC" : "AC") : "AC";
            Row.Builder r = new Row.Builder().setTitle(title(x));
            String op = x.ops.isEmpty() || x.ops.get(0).equals(x.name) ? "" : " · " + x.ops.get(0);
            // PlaceListMapTemplate requires a DistanceSpan on every row, or the app crashes when the list opens.
            String km = dist(x.dist);
            SpannableString line = new SpannableString(mode == CHEAP_DC ? km + (x.kw > 0 ? " · " + power : "") + op : km + " · " + power + op);
            Distance distance = x.dist < 1 ? Distance.create(Math.round(x.dist * 1000), Distance.UNIT_METERS)
                    : Distance.create(x.dist, Distance.UNIT_KILOMETERS_P1);
            line.setSpan(DistanceSpan.create(distance), 0, km.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            if (mode == CHEAP_DC) r.addText(x.dcPrice);
            r.addText(line);
            r.setMetadata(new Metadata.Builder().setPlace(new Place.Builder(CarLocation.create(x.lat, x.lon))
                    .setMarker(new PlaceMarker.Builder().build()).build()).build());
            r.setOnClickListener(() -> getScreenManager().push(new PlaceScreen(getCarContext(), x, country)));
            list.addItem(r.build());
        }
        b.setItemList(list.build());
        if (located()) b.setCurrentLocationEnabled(true);
        return b.build();
    }
}
