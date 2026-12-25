package si.evpark.app.car;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.text.SpannableString;
import android.text.Spanned;

import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.DurationSpan;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.Row;
import androidx.car.app.navigation.model.RoutePreviewNavigationTemplate;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import androidx.annotation.NonNull;
import androidx.car.app.AppManager;
import androidx.car.app.CarContext;
import androidx.car.app.CarToast;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.ActionStrip;
import androidx.car.app.model.Alert;
import androidx.car.app.model.CarIcon;
import androidx.car.app.model.OnClickListener;
import androidx.car.app.model.Template;
import androidx.car.app.navigation.NavigationManager;
import androidx.car.app.navigation.NavigationManagerCallback;
import androidx.car.app.navigation.model.Destination;
import androidx.car.app.navigation.model.Maneuver;
import androidx.car.app.navigation.model.MessageInfo;
import androidx.car.app.navigation.model.NavigationTemplate;
import androidx.car.app.navigation.model.RoutingInfo;
import androidx.car.app.navigation.model.Step;
import androidx.car.app.navigation.model.TravelEstimate;
import androidx.car.app.navigation.model.Trip;
import androidx.car.app.notification.CarAppExtender;
import androidx.car.app.notification.CarPendingIntent;
import androidx.car.app.versioning.CarAppApiLevels;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import si.evpark.app.R;

/**
 * The car screen in navigation builds (CarNav.swift on iPhone): Evpark's map, the chargers around you and your favourites,
 * a route preview, then turn-by-turn guidance with voice, speed camera warnings, the guidance card, the trip for the car's
 * instrument cluster and a navigation notification. Guidance needs Evpark Plus after 3 free trips; the car only says where to turn it on.
 */
public final class NavScreen extends Screen implements DefaultLifecycleObserver, NavigationManagerCallback, LocationListener {
    /** Countries where speed camera positions may be shown to drivers (CAMC in index.html; not Germany or France) */
    static final Set<String> CAMS_OK = new HashSet<>(Arrays.asList("ar", "au", "ca", "en", "es", "it", "ja", "ko", "nl", "pl", "pt", "ru", "sg", "tr", "us", "zh"));
    private static final String CHANNEL = "evp-nav";
    private static final int NOTE = 7301;
    private static final NavRoute.Step ARRIVED = new NavRoute.Step(0, "arrive", "", 0, "", "", 0);
    private static final Pattern LATLON = Pattern.compile("^\\s*(-?\\d+(?:\\.\\d+)?)\\s*,\\s*(-?\\d+(?:\\.\\d+)?)");

    /** One trip: the destination, the route and where the driver is on it */
    static final class Guide {
        final double dla, dlo;
        final String name;
        final boolean fromPhone;
        CarState.Fav via;
        NavRoute r;
        final List<NavRoute> options = new ArrayList<>();
        boolean stopped;
        long stopFix;
        CarState.Fav destination() { return new CarState.Fav(name, "", dla, dlo); }
        int si, legStart, step = 1, off, wrong;
        double along, v;
        Double hd, hdm;
        Location last;
        long req = -100000, holdUntil;
        boolean freeTrip;
        boolean busy, noRoute, arrived, guiding;
        final Set<String> said = new HashSet<>();
        List<NavRoute.Cam> cams = new ArrayList<>();
        final Set<Long> camSaid = new HashSet<>();

        Guide(double la, double lo, String name, boolean fromPhone) {
            dla = la;
            dlo = lo;
            this.name = name == null ? "" : name;
            this.fromPhone = fromPhone;
        }
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final CarMap map;
    private final NavVoice voice;
    private final NavigationManager nm;
    private Location here;
    private Guide g;
    private PreviewScreen previewScreen;
    private boolean navigating, autoDrive, askedLoc, askedNote, listening;
    private Runnable drive;
    private int shownStep = -1, alertId;
    private long lastRefresh, lastNote;
    private double[] pending;
    private String pendingName, pendingRoute;
    private double pendingAt;
    private CarState.Fav pendingVia;
    private boolean pendingStart, pendingPhone, pendingEdit;
    private int planId;
    String phoneTrip;
    NavSearchScreen waitingSearch;

    NavScreen(@NonNull CarContext c) {
        super(c);
        CarText.app = CarState.lang(c);
        map = new CarMap(c, this::mapMoved);
        voice = new NavVoice(c);
        nm = c.getCarService(NavigationManager.class);
        nm.setNavigationManagerCallback(this);
        getLifecycle().addObserver(this);
        CarLink.opened(this);
    }

    @Override
    public void onCreate(@NonNull LifecycleOwner owner) { startLocation(); }

    @Override
    public void onResume(@NonNull LifecycleOwner owner) {
        // The route may have arrived while search was above the loading screen.
        if (previewReady()) main.post(this::showPreview);
    }

    @Override
    public void onDestroy(@NonNull LifecycleOwner owner) {
        planId++;
        previewScreen = null;
        g = null;
        pending = null;
        waitingSearch = null;
        stopDrive();
        stopLocation();
        voice.shutdown();
        if (navigating) {
            try { nm.navigationEnded(); } catch (RuntimeException ignored) { }
            navigating = false;
        }
        try { nm.clearNavigationManagerCallback(); } catch (RuntimeException ignored) { }
        cancelNote();
        try { map.close(); } catch (RuntimeException ignored) { }
        if (CarLink.nav == this) {
            CarLink.nav = null;
            CarLink.setGuiding(false);
        }
        io.shutdown();
        main.removeCallbacksAndMessages(null);
    }

    void darkChanged() { map.setDark(getCarContext().isDarkMode()); }

    /** The phone was opened or changed its settings (the language, miles): the card and the buttons follow, and so does location allowed just now */
    void refresh() {
        if (!listening) startLocation();
        invalidateMap();
    }

    // MARK: the host

    /** Another app started guiding in the car: ours ends, on the phone too */
    @Override
    public void onStopNavigation() { main.post(this::endHere); }

    /** Test drive for reviewers (adb shell dumpsys activity service si.evpark.app/.car.EvCarAppService AUTO_DRIVE) */
    @Override
    public void onAutoDriveEnabled() {
        main.post(() -> {
            autoDrive = true;
            if (g != null && g.guiding) startDrive(g);
        });
    }

    /** "Navigate to ..." from the Assistant or another app: geo:lat,lon, geo:0,0?q=lat,lon or geo:0,0?q=an address */
    void open(Intent intent) {
        if (intent == null || !CarContext.ACTION_NAVIGATE.equals(intent.getAction()) || intent.getData() == null) return;
        String ssp = intent.getData().getSchemeSpecificPart();
        if (ssp == null) return;
        String coords = ssp.split("\\?")[0], q = null;
        int qi = ssp.indexOf("q=");
        if (qi >= 0) q = ssp.substring(qi + 2).split("&")[0].replace('+', ' ').trim();
        double[] c = latLon(coords);
        if (c != null && (c[0] != 0 || c[1] != 0)) {
            go(c[0], c[1], q != null ? label(q) : "", true, false);
            return;
        }
        if (q == null || q.isEmpty()) return;
        double[] cq = latLon(q);
        if (cq != null) {
            go(cq[0], cq[1], label(q), true, false);
            return;
        }
        String query = q;
        CarContext ctx = getCarContext();
        run(() -> {
            double[] hit = null;
            try {
                @SuppressWarnings("deprecation") List<Address> a = new Geocoder(ctx).getFromLocationName(query, 1);
                if (a != null && !a.isEmpty()) hit = new double[]{a.get(0).getLatitude(), a.get(0).getLongitude()};
            } catch (Exception ignored) { }
            double[] h = hit;
            main.post(() -> {
                if (h != null) go(h[0], h[1], query, true, false);
                else toast(NavText.t("Could not get a route. Check your connection and try again."));
            });
        });
    }

    private static double[] latLon(String s) {
        Matcher m = LATLON.matcher(s);
        if (!m.find()) return null;
        try {
            double la = Double.parseDouble(m.group(1)), lo = Double.parseDouble(m.group(2));
            return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? new double[]{la, lo} : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** "52.1,4.3(Amsterdam Centraal)" → "Amsterdam Centraal"; an address stays as it is */
    private static String label(String q) {
        int a = q.indexOf('('), b = q.lastIndexOf(')');
        if (a >= 0 && b > a) return q.substring(a + 1, b).trim();
        return latLon(q) != null ? "" : q;
    }

    private void run(Runnable r) {
        try { io.execute(r); } catch (RuntimeException ignored) { }
    }

    // MARK: position

    private boolean may(String permission) { return ContextCompat.checkSelfPermission(getCarContext(), permission) == PackageManager.PERMISSION_GRANTED; }

    @SuppressLint("MissingPermission")
    private void startLocation() {
        CarContext c = getCarContext();
        boolean fine = may(Manifest.permission.ACCESS_FINE_LOCATION), coarse = may(Manifest.permission.ACCESS_COARSE_LOCATION);
        if (!fine && !coarse) {
            if (!askedLoc) {
                askedLoc = true;
                c.requestPermissions(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), (granted, rejected) -> {
                    if (!granted.isEmpty()) startLocation();
                    else toast(NavText.t("Location is off. When it is safe, open Evpark on your phone and allow location."));
                });
            }
            return;
        }
        LocationManager lm = ContextCompat.getSystemService(c, LocationManager.class);
        if (lm == null || listening) return;
        Location best = null;
        for (String p : lm.getProviders(true)) {
            Location l = lm.getLastKnownLocation(p);
            if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
        }
        List<String> all = lm.getAllProviders();
        for (String p : fine ? new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER} : new String[]{LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER}) {
            if (listening || !all.contains(p)) continue;
            try {
                lm.requestLocationUpdates(p, 1000, 0, this, Looper.getMainLooper());
                listening = true;
            } catch (RuntimeException ignored) { }
        }
        if (!listening) toast(NavText.t("Location is off. When it is safe, open Evpark on your phone and allow location."));
        if (best == null) return;
        // A recent fix starts routes at once; an older one only places the map until GPS answers
        if (System.currentTimeMillis() - best.getTime() < 120000) onLocationChanged(best);
        else map.show(best.getLatitude(), best.getLongitude(), 0, 0);
    }

    private void stopLocation() {
        LocationManager lm = ContextCompat.getSystemService(getCarContext(), LocationManager.class);
        if (lm != null) lm.removeUpdates(this);
        listening = false;
    }

    @Override
    public void onLocationChanged(@NonNull Location l) {
        if (drive != null && !"evp-drive".equals(l.getProvider())) return;
        here = l;
        if (waitingSearch != null) {
            waitingSearch.loadChargers(l);
            waitingSearch = null;
        }
        if (pending != null) {
            double[] p = pending;
            pending = null;
            go(p[0], p[1], pendingName, pendingStart, pendingPhone, pendingRoute, pendingAt, pendingVia, pendingEdit);
        }
        fix(l);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onStatusChanged(String provider, int status, Bundle extras) { }

    @Override
    public void onProviderEnabled(@NonNull String provider) { }

    @Override
    public void onProviderDisabled(@NonNull String provider) { }

    // MARK: the template

    private Action titled(String title, OnClickListener f) { return new Action.Builder().setTitle(title).setOnClickListener(f).build(); }

    private Action icon(Bitmap b, OnClickListener f) { return new Action.Builder().setIcon(NavIcons.button(b)).setOnClickListener(f).build(); }

    private Action mute() { return icon(NavIcons.speaker(!CarState.muted(getCarContext())), this::toggleMute); }

    private static String join(String a, String b) {
        if (a.isEmpty()) return b;
        return b.isEmpty() || b.equals(a) ? a : a + " · " + b;
    }

    private Maneuver maneuver(NavRoute.Step s) {
        int type = NavText.maneuver(s);
        CarIcon ic = NavIcons.icon(NavIcons.maneuver(s));
        try {
            Maneuver.Builder m = new Maneuver.Builder(type).setIcon(ic);
            if (type == Maneuver.TYPE_ROUNDABOUT_ENTER_AND_EXIT_CCW || type == Maneuver.TYPE_ROUNDABOUT_EXIT_CCW) {
                try { m.setRoundaboutExitNumber(Math.max(1, s.exit)); } catch (RuntimeException ignored) { }
            }
            return m.build();
        } catch (RuntimeException e) {
            return new Maneuver.Builder(Maneuver.TYPE_STRAIGHT).setIcon(ic).build();
        }
    }

    /** The card's text. On the way there with the side not known it would say "You have arrived": the destination's name instead */
    private static String cue(Guide gd, NavRoute.Step s) {
        if (s.type.equals("stop")) return gd.via != null && !gd.via.name.isEmpty() ? gd.via.name : NavText.t("Stop");
        boolean side = s.mod.contains("left") || s.mod.contains("right");
        return s.type.equals("arrive") && !side && !gd.name.isEmpty() ? gd.name : NavText.instruction(s);
    }

    private Step step(Guide gd, NavRoute.Step s) {
        String cue = cue(gd, s), road = s.type.equals("arrive") ? gd.name : join(s.name, s.ref);
        Step.Builder b = new Step.Builder(cue).setManeuver(maneuver(s));
        if (!road.isEmpty() && !road.equals(cue)) b.setRoad(road);
        return b.build();
    }

    private TravelEstimate estimate(double m, double s) {
        long sec = Math.max(0, Math.round(s));
        m = Math.max(0, m);
        return new TravelEstimate.Builder(NavText.distance(getCarContext(), m), ZonedDateTime.now().plusSeconds(sec)).setRemainingTimeSeconds(sec).build();
    }

    private static int current(Guide gd) { return Math.min(Math.max(1, gd.step), gd.r.st.size() - 1); }

    private final Runnable autoCenter = this::resumeFollow;

    private void resumeFollow() { if (guiding() && !map.follow) recenter(); }

    private void mapMoved() {
        main.removeCallbacks(autoCenter);
        if (!map.follow && guiding()) main.postDelayed(autoCenter, 10000);
        if (showingCenter != (!map.follow)) invalidateMap();
    }

    private boolean showingCenter;

    private void invalidateMap() {
        if (previewScreen != null) previewScreen.invalidate();
        else invalidate();
    }

    private void toggleDimension() {
        CarState.toggleFlat(getCarContext());
        recenter();
    }

    private ActionStrip mapStrip() {
        return new ActionStrip.Builder().addAction(Action.PAN)
                .addAction(icon(NavIcons.dimension(CarState.flat(getCarContext())), this::toggleDimension))
                .addAction(icon(NavIcons.plus(), () -> map.zoom(1)))
                .addAction(icon(NavIcons.minus(), () -> map.zoom(-1))).build();
    }

    private Action visible(String label, OnClickListener handler) {
        Action.Builder action = new Action.Builder().setTitle(NavText.t(label)).setOnClickListener(handler);
        if (getCarContext().getCarAppApiLevel() >= CarAppApiLevels.LEVEL_5) action.setFlags(Action.FLAG_IS_PERSISTENT);
        return action.build();
    }

    private Action search() {
        return icon(NavIcons.search(), () -> getScreenManager().push(new NavSearchScreen(getCarContext(), this, here)));
    }

    // AndroidX reuses the previous template ID on pop. Each screen keeps its type.
    private final class PreviewScreen extends Screen {
        final Guide guide;
        final boolean multiple;

        PreviewScreen(Guide gd) {
            super(NavScreen.this.getCarContext());
            guide = gd;
            multiple = gd.options.size() > 1;
        }

        @NonNull
        @Override
        public Template onGetTemplate() {
            showingCenter = !map.follow;
            return multiple ? preview(guide) : navigationTemplate(guide, true);
        }
    }

    private boolean previewReady() {
        return previewScreen == null && g != null && g.r != null && !g.guiding && !g.arrived;
    }

    private void showPreview() {
        if (!previewReady() || getScreenManager().getTop() != this) return;
        PreviewScreen screen = new PreviewScreen(g);
        previewScreen = screen;
        getScreenManager().pushForResult(screen, result -> {
            if (previewScreen != screen) return;
            previewScreen = null;
            // During session destruction the stack is still intact. The root owns cleanup.
            if (g == screen.guide && getScreenManager().getTop() == this) end();
        });
    }

    private void dismissPreview() {
        if (previewScreen == null) return;
        previewScreen = null;
        getScreenManager().popToRoot();
    }

    @SuppressWarnings("deprecation")
    private Template preview(Guide gd) {
        CarContext c = getCarContext();
        ItemList.Builder list = new ItemList.Builder().setSelectedIndex(gd.options.indexOf(gd.r));
        double fastest = gd.options.get(0).duration();
        for (NavRoute r : gd.options) {
            double time = r.duration();
            String diff = time <= fastest ? NavText.t("Fastest") : "+" + NavText.minutes(time - fastest);
            SpannableString title = new SpannableString("  · " + NavText.shortKm(c, r.dist / 1000));
            title.setSpan(DurationSpan.create(Math.round(time)), 0, 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            list.addItem(new Row.Builder().setTitle(title).addText(diff).build());
        }
        list.setOnSelectedListener(i -> {
            if (g != gd || gd.guiding || i < 0 || i >= gd.options.size()) return;
            if (gd.r == gd.options.get(i)) return;
            gd.r = gd.options.get(i);
            map.setRoute(gd.r, gd.options);
            loadCams(gd);
            map.overview();
            invalidateMap();
        });
        ActionStrip.Builder controls = new ActionStrip.Builder().addAction(icon(NavIcons.close(), () -> closePreview(gd))).addAction(search());
        if (!map.follow) controls.addAction(visible("Recentre", this::recenter));
        RoutePreviewNavigationTemplate.Builder preview = new RoutePreviewNavigationTemplate.Builder()
                .setTitle(gd.name.isEmpty() ? NavText.t("Route") : gd.name)
                .setItemList(list.build()).setNavigateAction(titled(NavText.t("Start"), () -> {
                    if (g == gd && !gd.guiding) start();
                }))
                .setActionStrip(controls.build());
        if (c.getCarAppApiLevel() >= CarAppApiLevels.LEVEL_4) {
            preview.setMapActionStrip(mapStrip()).setPanModeListener(on -> { if (on) map.touched(); });
        }
        return preview.build();
    }

    private void closePreview(Guide gd) {
        if (g == gd && previewScreen != null) previewScreen.finish();
    }

    @NonNull
    @Override
    public NavigationTemplate onGetTemplate() {
        return navigationTemplate(g, false);
    }

    private NavigationTemplate navigationTemplate(Guide gd, boolean preview) {
        NavigationTemplate.Builder b = new NavigationTemplate.Builder();
        ActionStrip.Builder strip = new ActionStrip.Builder();
        showingCenter = !map.follow;
        if (gd != null && gd.guiding) {
            NavRoute r = gd.r;
            if (r == null || gd.busy) {
                b.setNavigationInfo(new RoutingInfo.Builder().setLoading(true).build());
            } else {
                int i = current(gd);
                NavRoute.Step s = r.st.get(i);
                RoutingInfo.Builder ri = new RoutingInfo.Builder().setCurrentStep(step(gd, s), NavText.distance(getCarContext(), s.at - gd.along));
                if (i + 1 < r.st.size()) ri.setNextStep(step(gd, r.st.get(i + 1)));
                b.setNavigationInfo(ri.build());
            }
            if (r != null) b.setDestinationTravelEstimate(estimate(r.dist - gd.along, r.time(gd.along, r.dist)));
            strip.addAction(titled(NavText.t("End"), this::endHere));
            strip.addAction(mute());
        } else if (gd != null && gd.arrived) {
            MessageInfo.Builder mi = new MessageInfo.Builder(NavText.t("You have arrived")).setImage(NavIcons.icon(NavIcons.maneuver(ARRIVED)));
            if (!gd.name.isEmpty()) mi.setText(gd.name);
            b.setNavigationInfo(mi.build());
            if (gd.stopped && CarState.canAdd(getCarContext(), gd.destination())) {
                strip.addAction(visible("Add to favourites", () -> {
                    if (g == gd && gd.stopped) CarState.addFavourite(getCarContext(), gd.destination());
                    invalidate();
                }));
            } else strip.addAction(titled(NavText.t("Chargers"), this::openChargers));
            strip.addAction(mute());
        } else if (gd != null) {
            if (!preview) {
                b.setNavigationInfo(new RoutingInfo.Builder().setLoading(true).build());
            } else {
                double t = gd.r.time(gd.along, gd.r.dist), left = gd.r.dist - gd.along;
                b.setNavigationInfo(new MessageInfo.Builder(gd.name.isEmpty() ? NavText.t("Route") : gd.name)
                        .setText(NavText.t("%s without traffic", NavText.minutes(t)) + " · " + NavText.shortKm(getCarContext(), left / 1000)).build());
                b.setDestinationTravelEstimate(estimate(left, t));
            }
            strip.addAction(titled(NavText.t("Start"), () -> { if (g == gd) start(); }));
            strip.addAction(icon(NavIcons.close(), () -> {
                if (preview) closePreview(gd);
                else if (g == gd && !gd.guiding && !gd.arrived) end();
            }));
        } else {
            if (pending != null) b.setNavigationInfo(new MessageInfo.Builder(NavText.t("Waiting for GPS…")).build());
            strip.addAction(titled(NavText.t("Chargers"), this::openChargers));
            strip.addAction(mute());
        }
        strip.addAction(search());
        if (!map.follow) strip.addAction(visible("Recentre", this::recenter));
        if (getCarContext().getCarAppApiLevel() >= CarAppApiLevels.LEVEL_2) {
            b.setMapActionStrip(mapStrip());
            b.setPanModeListener(on -> { if (on) map.touched(); });
        } else if (map.follow) {
            strip.addAction(icon(NavIcons.dimension(CarState.flat(getCarContext())), this::toggleDimension));
        }
        b.setActionStrip(strip.build());
        return b.build();
    }

    private void toast(String text) { CarToast.makeText(getCarContext(), text, CarToast.LENGTH_LONG).show(); }

    private void toggleMute() {
        boolean m = !CarState.muted(getCarContext());
        CarState.setMuted(getCarContext(), m);
        if (m) voice.hush();
        invalidate();
    }

    private void recenter() {
        map.setFollow(true);
        invalidateMap();
    }

    /** At most once a second: the guidance card and the trip for the car's instrument cluster */
    private void refresh(boolean now) {
        long t = SystemClock.elapsedRealtime();
        if (!now && t - lastRefresh < 1000) return;
        lastRefresh = t;
        invalidate();
        if (g != null && g.guiding) trip(g);
    }

    private void trip(Guide gd) {
        if (!navigating || gd.r == null) return;
        NavRoute r = gd.r;
        Destination d = new Destination.Builder().setName(gd.name.isEmpty() ? NavText.t("Route") : gd.name).build();
        Trip.Builder t = new Trip.Builder().addDestination(d, estimate(r.dist - gd.along, r.time(gd.along, r.dist)));
        if (gd.busy) {
            t.setLoading(true);
        } else {
            int i = current(gd);
            NavRoute.Step s = r.st.get(i);
            t.addStep(step(gd, s), estimate(s.at - gd.along, r.time(gd.along, s.at)));
            String road = i > 0 ? join(r.st.get(i - 1).name, r.st.get(i - 1).ref) : "";
            if (!road.isEmpty()) t.setCurrentRoad(road);
        }
        try { nm.updateTrip(t.build()); } catch (RuntimeException ignored) { }
    }

    // MARK: the navigation notification (shown by the car when another app is on its screen)

    private void askNotifications() {
        if (Build.VERSION.SDK_INT < 33 || askedNote) return;
        if (ContextCompat.checkSelfPermission(getCarContext(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return;
        askedNote = true;
        try {
            getCarContext().requestPermissions(Arrays.asList(Manifest.permission.POST_NOTIFICATIONS), (granted, rejected) -> { });
        } catch (RuntimeException ignored) { }
    }

    @SuppressLint("MissingPermission")
    private void note(Guide gd, boolean alert) {
        CarContext c = getCarContext();
        if (gd.r == null || gd.busy) return;
        long now = SystemClock.elapsedRealtime();
        if (!alert && now - lastNote < 5000) return;
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        lastNote = now;
        try {
            NotificationManager nmgr = c.getSystemService(NotificationManager.class);
            if (nmgr.getNotificationChannel(CHANNEL) == null) {
                // Low on the phone, or a banner covers its own guidance card at every turn; the car goes by the extender's importance below
                NotificationChannel ch = new NotificationChannel(CHANNEL, NavText.t("Route"), NotificationManager.IMPORTANCE_LOW);
                ch.setSound(null, null);
                nmgr.createNotificationChannel(ch);
            }
            NavRoute.Step s = gd.r.st.get(current(gd));
            String title = NavText.shortKm(c, Math.max(0, s.at - gd.along) / 1000), text = cue(gd, s);
            Bitmap pic = NavIcons.maneuver(s);
            CarAppExtender.Builder car = new CarAppExtender.Builder()
                    .setContentTitle(title)
                    .setContentText(text)
                    .setSmallIcon(R.drawable.ic_stat_icon)
                    .setLargeIcon(pic)
                    .setImportance(NotificationManagerCompat.IMPORTANCE_HIGH);
            PendingIntent open = openCar(c);
            if (open != null) car.setContentIntent(open);
            Notification n = new NotificationCompat.Builder(c, CHANNEL)
                    .setSmallIcon(R.drawable.ic_stat_icon)
                    .setContentTitle(title)
                    .setContentText(text)
                    .setLargeIcon(pic)
                    .setContentIntent(openPhone(c))
                    .setOngoing(true)
                    .setOnlyAlertOnce(!alert)
                    .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
                    .extend(car.build())
                    .build();
            NotificationManagerCompat.from(c).notify(NOTE, n);
        } catch (RuntimeException ignored) { }
    }

    /** Tapping it on the phone opens Evpark there */
    private static PendingIntent openPhone(CarContext c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        return i == null ? null : PendingIntent.getActivity(c, NOTE, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Tapping the notification on the car screen brings Evpark's car screen back */
    private static PendingIntent openCar(CarContext c) {
        Intent i = new Intent(Intent.ACTION_VIEW).setComponent(new ComponentName(c, EvCarAppService.class));
        try {
            return CarPendingIntent.getCarApp(c, NOTE, i, 0);
        } catch (RuntimeException e) {
            try {
                return CarPendingIntent.getCarApp(c, NOTE, i, PendingIntent.FLAG_IMMUTABLE);
            } catch (RuntimeException e2) {
                return null;
            }
        }
    }

    private void cancelNote() {
        try { NotificationManagerCompat.from(getCarContext()).cancel(NOTE); } catch (RuntimeException ignored) { }
    }

    // MARK: destinations

    private void openChargers() {
        if (here == null) {
            if (may(Manifest.permission.ACCESS_COARSE_LOCATION)) toast(NavText.t("Waiting for GPS…"));
            else {
                // Not allowed on the phone: says so, and asks there once more
                toast(NavText.t("Location is off. When it is safe, open Evpark on your phone and allow location."));
                askedLoc = false;
                startLocation();
            }
            return;
        }
        getScreenManager().push(new ChargersScreen(getCarContext(), this, here.getLatitude(), here.getLongitude()));
    }

    boolean guiding() { return g != null && g.guiding; }
    boolean hasStop() { return guiding() && g.via != null; }

    void change(CarState.Fav place, boolean asStop) {
        if (!guiding()) {
            if (!asStop) go(place.lat, place.lon, place.name, false, false);
            return;
        }
        go(asStop ? g.dla : place.lat, asStop ? g.dlo : place.lon, asStop ? g.name : place.name,
                true, false, null, 0, asStop ? place : null, true);
    }

    void go(double la, double lo, String name, boolean start, boolean fromPhone) { go(la, lo, name, start, fromPhone, null, 0, null, false); }

    /**
     * Plans the route and shows it; start: straight into guidance (a trip handed over by the phone), when Plus is on.
     * route: the phone's own, and at metres along it, as the driver may have chosen another way there than the fastest
     */
    void go(double la, double lo, String name, boolean start, boolean fromPhone, String route, double at, CarState.Fav via, boolean edit) {
        Guide previous = edit && guiding() ? g : null;
        if (!fromPhone && previous == null) phoneTrip = null;
        if (previous == null && g != null) end();
        int id = ++planId;
        getScreenManager().popToRoot();
        if (here == null) {
            pending = new double[]{la, lo};
            pendingName = name;
            pendingStart = start;
            pendingPhone = fromPhone;
            pendingRoute = route;
            pendingAt = at;
            pendingVia = via;
            pendingEdit = edit;
            invalidate();
            return;
        }
        Guide gd = new Guide(la, lo, name, fromPhone || (previous != null && previous.fromPhone));
        gd.via = via;
        if (previous != null) gd.freeTrip = previous.freeTrip;
        // A phone edit is already committed. Stop matching the old route even if the handoff needs a retry.
        if (previous == null || fromPhone) g = gd;
        if (previous != null && fromPhone) {
            gd.guiding = true;
            if (gd.freeTrip) CarState.retarget(previous.dla, previous.dlo, la, lo);
            voice.hush();
            cancelNote();
            map.setRoute(null);
            map.setCams(null);
            try { nm.updateTrip(new Trip.Builder().setLoading(true).build()); } catch (RuntimeException ignored) { }
        }
        Guide expected = g;
        gd.busy = true;
        gd.req = SystemClock.elapsedRealtime();
        Double heading = here.hasBearing() && here.hasSpeed() && here.getSpeed() > 2 ? Double.valueOf(here.getBearing()) : null;
        double hla = here.getLatitude(), hlo = here.getLongitude();
        invalidate();
        NavRouter.Done got = (r, err) -> {
            if (id != planId || g != expected || (previous != null && !expected.guiding)) return;
            gd.busy = false;
            if (r == null) {
                if (previous == null) g = null;
                else if (fromPhone) gd.req = -100000; // Retry on the next fix.
                invalidate();
                noRoute(la, lo, gd.guiding ? NavRouter.FAILED : err);
                return;
            }
            g = gd;
            gd.r = r;
            map.setRoute(r);
            loadCams(gd);
            if (previous != null) {
                if (!fromPhone && gd.freeTrip) CarState.retarget(previous.dla, previous.dlo, la, lo);
                CarState.Fav dest = new CarState.Fav(name, "", la, lo);
                CarState.remember(getCarContext(), via != null ? via : dest);
                if (!fromPhone && gd.fromPhone && CarLink.edited != null) CarLink.edited.changed(dest, via);
                voice.hush();
                resume(gd);
                return;
            }
            if (start && CarState.mayGuide(getCarContext(), la, lo)) {
                startGuidance();
                return;
            }
            if (!gd.options.isEmpty()) {
                int max = 3;
                if (getCarContext().getCarAppApiLevel() >= CarAppApiLevels.LEVEL_2) {
                    try {
                        max = Math.max(1, getCarContext().getCarService(ConstraintManager.class)
                                .getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_ROUTE_LIST));
                    } catch (RuntimeException ignored) { max = 1; }
                }
                while (gd.options.size() > max) gd.options.remove(gd.options.size() - 1);
            }
            map.setRoute(r, gd.options);
            map.overview();
            showPreview();
        };
        Runnable ask = () -> NavRouter.request(getCarContext(), hla, hlo, la, lo, heading, via, !start && via == null && previous == null ? gd.options : null, false, got);
        if (route == null || route.isEmpty()) {
            ask.run();
            return;
        }
        NavRouter.handed(getCarContext(), route, via, (r, err) -> {
            if (id != planId || g != expected || (previous != null && !expected.guiding)) return;
            if (r == null) {
                ask.run();
                return;
            }
            gd.along = via == null ? at : Math.min(at, r.cum[r.stopIndex]);
            while (gd.si < r.cum.length - 2 && r.cum[gd.si + 1] <= gd.along) gd.si++;
            got.done(r, err);
        });
    }

    /** The Start button */
    private void start() {
        Guide gd = g;
        if (gd == null || gd.guiding || gd.arrived) return;
        if (!CarState.mayGuide(getCarContext(), gd.dla, gd.dlo)) {
            getScreenManager().push(new NavMessageScreen(getCarContext(), NavText.t(NavText.FREE_USED) + " " + NavText.t(NavText.PLUS), null));
            return;
        }
        askNotifications();
        startGuidance();
    }

    private void startGuidance() {
        Guide gd = g;
        if (gd == null || gd.r == null) return;
        if (!CarState.mayGuide(getCarContext(), gd.dla, gd.dlo)) {
            getScreenManager().push(new NavMessageScreen(getCarContext(), NavText.t(NavText.FREE_USED) + " " + NavText.t(NavText.PLUS), null));
            return;
        }
        gd.freeTrip = !CarState.plus(getCarContext());
        int trip = gd.freeTrip ? CarState.useFree(getCarContext(), gd.dla, gd.dlo) : 0;
        if (trip > 0) toast(NavText.t(NavText.FREE, trip, CarState.FREE_TRIPS));
        CarState.remember(getCarContext(), new CarState.Fav(gd.name, "", gd.dla, gd.dlo));
        resume(gd);
    }

    private void resume(Guide gd) {
        gd.guiding = true;
        dismissPreview();
        gd.options.clear();
        map.setRoute(gd.r);
        gd.step = 1;
        gd.said.clear();
        shownStep = -1;
        if (!navigating) {
            try {
                nm.navigationStarted();
                navigating = true;
            } catch (RuntimeException ignored) { }
        }
        CarLink.setGuiding(true);
        map.setFollow(true);
        if (autoDrive) startDrive(gd);
        else if (here != null) fix(here);
        refresh(true);
    }

    /** Ended in the car: the trip ends on the phone too, or the phone would go on talking */
    private void endHere() {
        CarLink.setGuiding(false, "ended");
        end();
    }

    /** Ends the trip, or the preview */
    private void end() {
        voice.hush();
        if (navigating) {
            try { nm.navigationEnded(); } catch (RuntimeException ignored) { }
            navigating = false;
        }
        clear();
    }

    /** The phone ended the trip it handed over */
    void phoneEnded() {
        if (pendingPhone) pending = null;
        if (g != null && g.fromPhone && !g.arrived) end();
    }

    private void clear() {
        stopDrive();
        g = null;
        dismissPreview();
        shownStep = -1;
        CarLink.setGuiding(false);
        cancelNote();
        map.setRoute(null);
        map.setCams(null);
        map.setFollow(true);
        invalidate();
    }

    /** No route from our server (its map does not cover this trip yet): the car's map app can take it */
    private void noRoute(double la, double lo, int err) {
        if (err != NavRouter.NO_ROUTE) {
            toast(NavText.t("Could not get a route. Check your connection and try again."));
            return;
        }
        Action other = new Action.Builder().setTitle(CarText.t("Directions")).setOnClickListener(() -> {
            getScreenManager().popToRoot();
            end();
            try {
                getCarContext().startCarApp(new Intent(CarContext.ACTION_NAVIGATE, Uri.parse("geo:" + la + "," + lo)));
            } catch (RuntimeException ignored) { }
        }).build();
        getScreenManager().push(new NavMessageScreen(getCarContext(), NavText.t("Evpark cannot guide this route yet. Your map app can."), other));
    }

    // MARK: guidance, one position at a time (navFix and navStep in index.html)

    private void fix(Location l) {
        double la = l.getLatitude(), lo = l.getLongitude();
        double acc = l.hasAccuracy() ? l.getAccuracy() : 50, spd = l.hasSpeed() ? Math.max(0, l.getSpeed()) : 0;
        Guide gd = g;
        if (gd == null || !gd.guiding) {
            if (gd != null && gd.arrived) checkStop(gd, l);
            map.show(la, lo, l.hasBearing() && spd > 2 ? l.getBearing() : map.course(), spd);
            return;
        }
        if (acc >= 200) return;
        long now = SystemClock.elapsedRealtime();
        if (gd.last == null) gd.v = spd;
        else {
            double dt = (l.getTime() - gd.last.getTime()) / 1000.0, dd = NavRoute.m(gd.last.getLatitude(), gd.last.getLongitude(), la, lo);
            if (dt > 0) {
                double v = l.hasSpeed() ? l.getSpeed() : dd / dt;
                gd.v = gd.v > 0 ? gd.v * 0.5 + v * 0.5 : v;
            }
            if (dd > 3) gd.hdm = NavRoute.bearing(gd.last.getLatitude(), gd.last.getLongitude(), la, lo);
        }
        gd.last = l;
        if (l.hasBearing() && gd.v > 2) gd.hd = (double) l.getBearing();
        else if (gd.v > 2 && gd.hdm != null) gd.hd = gd.hdm;
        NavRoute r = gd.r;
        if (r == null) {
            if (!gd.busy && !gd.noRoute && now - gd.req > 10000) reroute(gd, l);
            map.show(la, lo, gd.hd != null ? gd.hd : map.course(), gd.v);
            return;
        }
        NavRoute.Snap s = r.snap(la, lo, gd.si, gd.legStart, gd.via != null, gd.along + Math.max(1000, gd.v * 60));
        boolean on = s.d <= Math.max(30, Math.min(80, acc * 1.5));
        gd.off = on ? 0 : gd.off + 1;
        if (on && gd.v > 4 && gd.hd != null && Math.abs((gd.hd - s.b + 540) % 360 - 180) > 150) gd.wrong++;
        else gd.wrong = 0;
        if ((gd.off >= 3 || gd.wrong >= 4) && !gd.busy && !gd.arrived && !gd.noRoute && now - gd.req > 10000) {
            if (now >= gd.holdUntil) voice.say(NavText.t("Rerouting…"));
            reroute(gd, l);
        }
        if (on) {
            gd.si = s.i;
            gd.along = s.at;
            gd.noRoute = false;
        }
        boolean changed = step(gd, r);
        map.show(on ? s.la : la, on ? s.lo : lo, on ? s.b : gd.hd != null ? gd.hd : s.b, gd.v,
                on && gd.guiding ? r.approach(current(gd), gd.si, gd.along, gd.v) : 0);
        if (!gd.guiding) return;
        camCheck(gd);
        refresh(changed);
        note(gd, changed);
    }

    private void reroute(Guide gd, Location l) {
        gd.busy = true;
        gd.req = SystemClock.elapsedRealtime();
        refresh(true);
        CarState.Fav via = gd.via;
        int id = planId;
        NavRouter.request(getCarContext(), l.getLatitude(), l.getLongitude(), gd.dla, gd.dlo, gd.hd, via, (r, err) -> {
            if (g != gd || !gd.guiding || gd.arrived) return;
            gd.busy = false;
            if (id != planId || via != gd.via) return;
            if (r != null) {
                gd.r = r;
                gd.si = gd.legStart = 0;
                gd.along = 0;
                gd.step = 1;
                gd.said.clear();
                gd.off = 0;
                gd.wrong = 0;
                gd.noRoute = false;
                shownStep = -1;
                map.setRoute(r);
                loadCams(gd);
                if (gd.last != null) fix(gd.last);
            } else if (gd.r == null || (via != null && err == NavRouter.FAILED)) {
                noRoute(gd.dla, gd.dlo, NavRouter.FAILED);
            } else if (err == NavRouter.NO_ROUTE && !gd.noRoute) {
                // Off our map: say so once and offer the car's map app. A failed connection tries again with a later position.
                gd.noRoute = true;
                noRoute(gd.dla, gd.dlo, err);
            }
            refresh(true);
        });
    }

    /** Voice once when the maneuver is far (a long stretch before it), once when it is near, and the arrival. True: a new maneuver. */
    private boolean step(Guide gd, NavRoute r) {
        List<NavRoute.Step> st = r.st;
        int i = Math.max(1, gd.step);
        while (i < st.size() - 1) {
            NavRoute.Step next = st.get(i);
            if (next.type.equals("stop")) {
                if (gd.off != 0 || gd.along > next.at || next.at - gd.along >= 30) break;
                // Do not snap back onto the inbound leg after a U-turn at the stop.
                gd.legStart = Math.min(r.stopIndex, r.cum.length - 2);
                i++;
                if (st.get(i).type.equals("depart")) i++;
                if (gd.via != null) {
                    gd.via = null;
                    gd.holdUntil = SystemClock.elapsedRealtime() + 3000;
                    String text = NavText.t("You have reached the stop");
                    toast(text);
                    voice.say(text);
                    break;
                }
            } else if (next.at <= gd.along + 3) i++;
            else break;
        }
        i = Math.min(i, st.size() - 1);
        gd.step = i;
        NavRoute.Step s = st.get(i);
        double dd = s.at - gd.along, v = Math.max(gd.v, 8);
        double far = v > 25 ? 2000 : v > 14 ? 1000 : 400, near = v > 25 ? 500 : v > 14 ? 300 : 120;
        String k = i + ":";
        if (SystemClock.elapsedRealtime() < gd.holdUntil || s.type.equals("stop")) {
            // Keep the trip and its destination estimate active.
        } else if (s.type.equals("arrive")) {
            if (dd < 30 && !gd.arrived) {
                voice.say(NavText.t("You have arrived"));
                arrive(gd);
                return true;
            } else if (dd < near && dd >= 30 && gd.said.add(k + "n")) {
                // The side it is on. Without one this text is "You have arrived": too early here, and said again on arrival
                if (s.mod.contains("left") || s.mod.contains("right")) voice.say(NavText.instruction(s));
            }
        } else if (dd <= far && dd > near + 100 && !gd.said.contains(k + "f") && s.at - st.get(i - 1).at > far * 0.6) {
            gd.said.add(k + "f");
            sayStep(r, i, dd);
        } else if (dd <= near && !gd.said.contains(k + "n")) {
            gd.said.add(k + "n");
            gd.said.add(k + "f");
            sayStep(r, i, dd > 35 ? dd : -1);
        }
        if (shownStep == i) return false;
        shownStep = i;
        return true;
    }

    private void sayStep(NavRoute r, int i, double d) {
        CarContext c = getCarContext();
        NavRoute.Step s = r.st.get(i);
        String t = NavText.instruction(s), then = "";
        if (i + 1 < r.st.size() && !r.st.get(i + 1).type.equals("arrive") && !r.st.get(i + 1).type.equals("stop") && r.st.get(i + 1).at - s.at < 150) {
            then = NavText.t("Then %s", NavText.lc(c, NavText.instruction(r.st.get(i + 1))));
        }
        String head = d >= 0 ? NavText.t("In %s, %s", NavText.spoken(c, d), NavText.lc(c, t)) : t;
        List<String> parts = new ArrayList<>();
        if (d >= 0) parts.add(NavText.t("In %s, %s", NavText.spoken(c, d), ""));
        parts.add(t);
        if (!then.isEmpty()) parts.add(then);
        voice.say(head + (then.isEmpty() ? "" : ". " + then), false, parts.toArray(new String[0]));
    }

    private void arrive(Guide gd) {
        gd.arrived = true;
        gd.guiding = false;
        if (navigating) {
            try { nm.navigationEnded(); } catch (RuntimeException ignored) { }
            navigating = false;
        }
        CarLink.setGuiding(false, "arrived");
        cancelNote();
        refresh(true);
        if (here != null) checkStop(gd, here);
        if (!gd.stopped) main.postDelayed(() -> {
            if (g == gd && !gd.stopped) clear();
        }, CarState.canAdd(getCarContext(), gd.destination()) ? 90000 : 15000);
    }

    private void checkStop(Guide gd, Location l) {
        long time = l.getElapsedRealtimeNanos(), age = SystemClock.elapsedRealtimeNanos() - time;
        if (time <= 0 || age < 0 || age > 10_000_000_000L || !l.hasAccuracy()
                || !(l.getAccuracy() >= 0 && l.getAccuracy() < 50)) {
            gd.stopFix = 0;
            return;
        }
        if (time <= gd.stopFix) return;
        boolean still = l.hasSpeed() && l.getSpeed() >= 0 && l.getSpeed() < 0.5
                && NavRoute.m(l.getLatitude(), l.getLongitude(), gd.dla, gd.dlo) < 80;
        boolean stopped = still && (gd.stopped || (gd.stopFix != 0 && time - gd.stopFix <= 10_000_000_000L));
        gd.stopFix = still ? time : 0;
        if (gd.stopped == stopped) return;
        gd.stopped = stopped;
        invalidate();
        if (stopped) main.postDelayed(() -> { if (g == gd) clear(); }, 15000);
    }

    // MARK: speed cameras (navCamsLoad and navCamCheck in index.html)

    private void loadCams(Guide gd) {
        NavRoute r = gd.r;
        gd.cams = new ArrayList<>();
        gd.camSaid.clear();
        map.setCams(null);
        if (r == null || !CarState.cams(getCarContext())) return;
        int mid = r.size() / 2;
        double mla = r.la[mid], mlo = r.lo[mid];
        CarContext c = getCarContext();
        run(() -> {
            List<NavRoute.Cam> fit = new ArrayList<>();
            try {
                CarData d = CarData.get(c);
                String l = d.country(mla, mlo);
                String txt = CAMS_OK.contains(l) ? d.text("cams/" + l + ".json", 86400000L) : null;
                JSONArray a = txt == null ? null : new JSONObject(txt).optJSONArray("c");
                List<double[]> pts = new ArrayList<>();
                List<String> ms = new ArrayList<>();
                for (int i = 0; a != null && i < a.length(); i++) {
                    JSONArray p = a.optJSONArray(i);
                    if (p == null || p.length() < 2) continue;
                    double pla = p.optDouble(0, Double.NaN), plo = p.optDouble(1, Double.NaN);
                    if (Double.isNaN(pla) || Double.isNaN(plo)) continue;
                    pts.add(new double[]{pla, plo});
                    ms.add(p.length() > 2 && !p.isNull(2) ? p.optString(2, "") : "");
                }
                if (!pts.isEmpty()) fit = r.cams(pts, ms);
            } catch (Exception ignored) { }
            List<NavRoute.Cam> f = fit;
            main.post(() -> {
                if (g == gd && gd.r == r) {
                    gd.cams = f;
                    map.setCams(f);
                }
            });
        });
    }

    private void camCheck(Guide gd) {
        CarContext c = getCarContext();
        if (!CarState.cams(c)) return;
        NavRoute.Cam cam = null;
        for (NavRoute.Cam x : gd.cams) {
            if (x.at > gd.along - 15) {
                cam = x;
                break;
            }
        }
        if (cam == null) return;
        double dd = cam.at - gd.along;
        long k = Math.round(cam.at);
        if (dd > Math.max(400, gd.v * 25) || gd.camSaid.contains(k)) return;
        gd.camSaid.add(k);
        String limit = cam.ms.isEmpty() ? "" : NavText.t("Speed limit %s", cam.ms);
        String camera = NavText.t("Speed camera ahead");
        if (limit.isEmpty()) voice.say(camera, true);
        else voice.say(camera + ". " + limit, true, camera, limit);
        if (c.getCarAppApiLevel() >= CarAppApiLevels.LEVEL_5) {
            try {
                Alert.Builder a = new Alert.Builder(++alertId, androidx.car.app.model.CarText.create(NavText.t("Speed camera")), 10000)
                        .setIcon(NavIcons.icon(NavIcons.camera()));
                if (!limit.isEmpty()) a.setSubtitle(androidx.car.app.model.CarText.create(limit));
                c.getCarService(AppManager.class).showAlert(a.build());
            } catch (RuntimeException ignored) { }
        } else {
            toast(NavText.t("Speed camera ahead"));
        }
    }

    // MARK: test drive (Google's review): the car moves along the route at 72 km/h

    private void startDrive(Guide gd) {
        stopDrive();
        final double[] at = {gd.along};
        final NavRoute[] on = {gd.r};
        drive = new Runnable() {
            @Override
            public void run() {
                if (g != gd || (!gd.guiding && !gd.arrived) || gd.r == null) {
                    drive = null;
                    return;
                }
                if (on[0] != gd.r) {
                    on[0] = gd.r;
                    at[0] = gd.along;
                }
                at[0] = Math.min(gd.r.dist, at[0] + 20);
                double[] p = gd.r.at(at[0]);
                Location l = new Location("evp-drive");
                // Arrival can fire up to 30 m early. Stay parked until the card closes.
                l.setLatitude(gd.arrived ? gd.dla : p[0]);
                l.setLongitude(gd.arrived ? gd.dlo : p[1]);
                l.setBearing((float) p[2]);
                l.setSpeed(gd.arrived || at[0] == gd.r.dist ? 0 : 20);
                l.setAccuracy(5);
                l.setTime(System.currentTimeMillis());
                l.setElapsedRealtimeNanos(SystemClock.elapsedRealtimeNanos());
                Runnable self = this;
                onLocationChanged(l);
                if (drive == self) main.postDelayed(self, 1000);
            }
        };
        main.postDelayed(drive, 1000);
    }

    private void stopDrive() {
        if (drive != null) main.removeCallbacks(drive);
        drive = null;
    }
}
