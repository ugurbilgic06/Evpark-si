package si.evpark.app.car;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Looper;
import android.os.SystemClock;
import android.text.SpannableString;
import android.text.Spanned;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Action;
import androidx.car.app.model.ActionStrip;
import androidx.car.app.model.CarLocation;
import androidx.car.app.model.Distance;
import androidx.car.app.model.DistanceSpan;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.Metadata;
import androidx.car.app.model.ParkedOnlyOnClickListener;
import androidx.car.app.model.Place;
import androidx.car.app.model.PlaceListMapTemplate;
import androidx.car.app.model.PlaceMarker;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import androidx.car.app.versioning.CarAppApiLevels;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.LifecycleOwner;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Charging places on the host's map for one tool of the home grid. */
public final class NearScreen extends CarScreen {
    static final int NEAR = 0, FAST = 1, FREE = 2;
    private static final String PERMISSION = "When parked, allow location for evpark.si on your phone.";
    private static final String NO_FIX = "No location. When parked, turn on phone location and refresh.";
    private static final String FINDING = "Finding chargers…";
    private final int mode, max;
    private final HomeScreen home;
    private final String heading;
    private CarData.Result shown;
    private String notice;
    private boolean busy, hostRefresh, changedList;
    private long nextPrompt;
    private List<String> renderedTitles;
    private LocationManager manager;
    private LocationListener once;
    private final Runnable poll = this::checkGrant;
    private final Runnable noFix = () -> finishSearch(null, NO_FIX);

    NearScreen(@NonNull CarContext c, int mode, HomeScreen home) {
        super(c);
        this.mode = mode;
        this.home = home;
        max = limit(ConstraintManager.CONTENT_LIMIT_TYPE_PLACE_LIST, 6, 12);
        heading = CarText.t(mode == FAST ? "Fast charger" : mode == FREE ? "Free now" : "Nearest charger");
        if (!granted(c)) notice = PERMISSION;
    }

    private static boolean allowed(CarContext c, String permission) {
        try { return ContextCompat.checkSelfPermission(c, permission) == PackageManager.PERMISSION_GRANTED; }
        catch (RuntimeException e) { return false; }
    }

    private static boolean granted(CarContext c) {
        return allowed(c, Manifest.permission.ACCESS_COARSE_LOCATION)
                || allowed(c, Manifest.permission.ACCESS_FINE_LOCATION);
    }

    private static LocationManager manager(CarContext c) {
        try { return ContextCompat.getSystemService(c, LocationManager.class); }
        catch (RuntimeException e) { return null; }
    }

    // AndroidX AppManager asks the phone's fused provider for the host's location dot.
    private boolean canShowLocation() {
        if (api < CarAppApiLevels.LEVEL_4 || !granted(getCarContext())) return false;
        LocationManager lm = manager(getCarContext());
        try { return lm != null && lm.isProviderEnabled("fused"); }
        catch (RuntimeException e) { return false; }
    }

    private static boolean recent(Location l) {
        if (l == null || !CarData.valid(l.getLatitude(), l.getLongitude())) return false;
        long age = l.getElapsedRealtimeNanos() > 0
                ? (SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos()) / 1000000
                : System.currentTimeMillis() - l.getTime();
        return age >= 0 && age < 10 * 60000;
    }

    @SuppressLint("MissingPermission")
    static Location lastKnown(CarContext c) {
        if (!granted(c)) return null;
        LocationManager lm = manager(c);
        if (lm == null) return null;
        Location best = null;
        boolean fine = allowed(c, Manifest.permission.ACCESS_FINE_LOCATION);
        try {
            for (String p : lm.getProviders(true)) {
                if (!fine && LocationManager.GPS_PROVIDER.equals(p)) continue;
                try {
                    Location l = lm.getLastKnownLocation(p);
                    if (recent(l) && (best == null || l.getTime() > best.getTime())) best = l;
                } catch (RuntimeException ignored) { } // Another provider may still work.
            }
        } catch (RuntimeException ignored) { }
        return best;
    }

    @Override
    public void onStart(@NonNull LifecycleOwner owner) {
        if (shown == null || PERMISSION.equals(notice) || FINDING.equals(notice)
                || !granted(getCarContext())) start(false);
    }

    @Override
    public void onResume(@NonNull LifecycleOwner owner) {
        if (PERMISSION.equals(notice)) checkGrant();
        else if (!busy && !granted(getCarContext())) start(false);
    }

    @Override
    public void onStop(@NonNull LifecycleOwner owner) {
        stopLocation();
        busy = false;
        super.onStop(owner);
    }

    private void ask() {
        if (!acceptTap() || !PERMISSION.equals(notice)) return;
        CarContext c = getCarContext();
        if (granted(c)) { start(false); return; }
        long now = SystemClock.elapsedRealtime();
        if (now < nextPrompt) { toast(PERMISSION); return; }
        nextPrompt = now + 10000; // A missing callback must not disable the action forever.
        if (!host(() -> c.requestPermissions(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION), (approved, denied) -> {
                    nextPrompt = 0;
                    checkGrant();
                }))) {
            nextPrompt = 0;
            toast(PERMISSION);
        }
    }

    // The phone can be locked, or permission can be granted in Settings without a callback.
    private void checkGrant() {
        main.removeCallbacks(poll);
        if (!visible() || !PERMISSION.equals(notice)) return;
        if (granted(getCarContext())) start(false);
        else main.postDelayed(poll, 1500);
    }

    private void refresh() {
        if (!busy && !PERMISSION.equals(notice) && acceptTap()) start(api >= CarAppApiLevels.LEVEL_5);
    }

    private void start(boolean fromHostRefresh) {
        if (busy) return;
        hostRefresh = fromHostRefresh;
        CarContext c = getCarContext();
        if (!granted(c)) { finishSearch(null, PERMISSION); return; }
        busy = true;
        if (PERMISSION.equals(notice)) {
            main.removeCallbacks(poll);
            notice = FINDING;
            update();
        }
        Location last = lastKnown(c);
        if (last != null) { load(last); return; }
        manager = manager(c);
        if (manager == null) { noFix.run(); return; }
        // All four methods are abstract on Android 8–10.
        once = new LocationListener() {
            @Override public void onLocationChanged(@NonNull Location l) {
                if (once == this && visible() && recent(l)) load(l);
            }
            @Override public void onStatusChanged(String p, int status, Bundle extras) { }
            @Override public void onProviderEnabled(@NonNull String p) { }
            @Override public void onProviderDisabled(@NonNull String p) { }
        };
        boolean any = listen(LocationManager.NETWORK_PROVIDER);
        if (Build.VERSION.SDK_INT >= 31) any |= listen(LocationManager.FUSED_PROVIDER);
        if (allowed(c, Manifest.permission.ACCESS_FINE_LOCATION)) any |= listen(LocationManager.GPS_PROVIDER);
        if (once == null) return;
        if (any) main.postDelayed(noFix, 3500);
        else noFix.run();
    }

    @SuppressLint("MissingPermission")
    private boolean listen(String provider) {
        try {
            if (!manager.isProviderEnabled(provider)) return false;
            manager.requestLocationUpdates(provider, 0, 0, once, Looper.getMainLooper());
            return true;
        } catch (RuntimeException e) { return false; }
    }

    private void stopLocation() {
        main.removeCallbacks(noFix);
        LocationListener old = once;
        once = null;
        if (old != null) {
            try { manager.removeUpdates(old); } catch (RuntimeException ignored) { }
        }
        manager = null;
    }

    private void load(Location here) {
        stopLocation();
        if (!granted(getCarContext())) { finishSearch(null, PERMISSION); return; }
        CarData data = new CarData(getCarContext());
        read(4500, () -> data.find(here.getLatitude(), here.getLongitude(), max, mode), result -> {
            String msg = null;
            if (result == null) msg = "Stations unavailable. Try refreshing.";
            else if (result.sites.isEmpty()) msg = mode == FREE
                    ? "No confirmed free chargers. Refresh or try Nearest charger."
                    : "No matches within 50 km. Try another area.";
            finishSearch(result, msg);
        });
    }

    private void finishSearch(CarData.Result result, String msg) {
        stopLocation();
        busy = false;
        if (!granted(getCarContext())) msg = PERMISSION;
        if (PERMISSION.equals(msg)) {
            main.removeCallbacks(poll);
            main.postDelayed(poll, 1500);
        } else if (result != null) {
            // Up to two grid states, map, one changed list, then the detail pane.
            // A host-requested content refresh on API 5+ costs no step.
            List<String> titles = new ArrayList<>();
            for (CarData.Site site : result.sites) titles.add(title(site));
            if (!hostRefresh && renderedTitles != null && !titles.equals(renderedTitles)) {
                if (changedList) {
                    notice = "Go back and reopen to refresh.";
                    update();
                    return;
                }
                changedList = true;
            }
            shown = result;
            if (!result.country.isEmpty()) home.countryFound(result.country);
        }
        notice = msg;
        update();
    }

    static CharSequence withDistance(double km, String details) {
        Distance distance = km < 1
                ? Distance.create(Math.round(km * 1000), Distance.UNIT_METERS)
                : Distance.create(Math.round(km * 10) / 10.0, Distance.UNIT_KILOMETERS_P1);
        SpannableString text = new SpannableString("  · " + details);
        text.setSpan(DistanceSpan.create(distance), 0, 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return text;
    }

    static String title(CarData.Site s) {
        if (!s.name.isEmpty()) return s.name;
        return s.ops.isEmpty() ? CarText.t("Charging station") : s.ops.get(0);
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        PlaceListMapTemplate.Builder b = new PlaceListMapTemplate.Builder()
                .setTitle(heading).setHeaderAction(Action.BACK);
        if (shown == null && notice == null) return b.setLoading(true).build();
        boolean needsPermission = PERMISSION.equals(notice);
        ActionStrip.Builder strip = new ActionStrip.Builder();
        if (needsPermission) {
            strip.addAction(new Action.Builder().setTitle(CarText.t("Allow location"))
                    .setOnClickListener(ParkedOnlyOnClickListener.create(this::ask)).build());
        } else if (api >= CarAppApiLevels.LEVEL_5) {
            b.setOnContentRefreshListener(this::refresh);
        } else {
            strip.addAction(new Action.Builder().setTitle(CarText.t("Refresh")).setOnClickListener(this::refresh).build());
        }
        if (notice != null) {
            strip.addAction(new Action.Builder().setTitle(CarText.t("Search maps"))
                    .setOnClickListener(() -> navigate("geo:0,0?q=" + Uri.encode(CarText.t("Charging station")))).build());
        }
        if (notice != null || api < CarAppApiLevels.LEVEL_5) b.setActionStrip(strip.build());

        ItemList.Builder list = new ItemList.Builder();
        if (notice != null) list.setNoItemsMessage(CarText.t(notice));
        renderedTitles = new ArrayList<>();
        CarData.Result snapshot = shown;
        if (snapshot != null) for (CarData.Site x : snapshot.sites) {
            String power = x.kw > 0 ? Math.round(x.kw) + " kW " + (x.dc > 0 ? "DC" : "AC") : "AC";
            String name = title(x);
            Row.Builder r = new Row.Builder().setTitle(name).addText(withDistance(x.dist, power
                    + (x.ops.isEmpty() || x.ops.get(0).equals(x.name) ? "" : " · " + x.ops.get(0))));
            if (notice != null && renderedTitles.isEmpty()) r.addText(CarText.t(notice));
            renderedTitles.add(name);
            r.setMetadata(new Metadata.Builder().setPlace(new Place.Builder(CarLocation.create(x.lat, x.lon))
                    .setMarker(new PlaceMarker.Builder().build()).build()).build());
            r.setOnClickListener(() -> {
                if (shown == snapshot && acceptTap()) push(new PlaceScreen(getCarContext(), x, snapshot.country));
            });
            list.addItem(r.build());
        }
        b.setItemList(list.build());
        if (canShowLocation()) b.setCurrentLocationEnabled(true);
        return b.build();
    }
}
