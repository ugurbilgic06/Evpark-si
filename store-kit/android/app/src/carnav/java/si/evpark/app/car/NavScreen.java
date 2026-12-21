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
        NavRoute r;
        int si, step = 1, off, wrong;
        double along, v;
        Double hd, hdm;
        Location last;
        long req = -100000;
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
    private boolean navigating, autoDrive, askedLoc, askedNote, listening;
    private Runnable drive;
    private int shownStep = -1, alertId;
    private long lastRefresh, lastNote;
    private double[] pending;
    private String pendingName;
    private boolean pendingStart, pendingPhone;

    NavScreen(@NonNull CarContext c) {
        super(c);
        CarText.app = CarState.lang(c);
        map = new CarMap(c, this::invalidate);
        voice = new NavVoice(c);
        nm = c.getCarService(NavigationManager.class);
        nm.setNavigationManagerCallback(this);
        getLifecycle().addObserver(this);
        CarLink.nav = this;
    }

    @Override
    public void onCreate(@NonNull LifecycleOwner owner) { startLocation(); }

    @Override
    public void onDestroy(@NonNull LifecycleOwner owner) {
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
        if (CarLink.nav == this) CarLink.nav = null;
        CarLink.setGuiding(false);
        io.shutdown();
        main.removeCallbacksAndMessages(null);
    }

    void darkChanged() { map.setDark(getCarContext().isDarkMode()); }

    // MARK: the host

    @Override
    public void onStopNavigation() { main.post(this::end); }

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

    @SuppressLint("MissingPermission")
    private void startLocation() {
        CarContext c = getCarContext();
        boolean fine = ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean coarse = ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!fine && !coarse) {
            if (!askedLoc) {
                askedLoc = true;
                c.requestPermissions(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), (granted, rejected) -> {
                    if (!granted.isEmpty()) startLocation();
                    else toast(NavText.t("Location is off. Open Evpark on your phone and allow location."));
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
        if (!listening) toast(NavText.t("Location is off. Open Evpark on your phone and allow location."));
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
        if (pending != null) {
            double[] p = pending;
            pending = null;
            go(p[0], p[1], pendingName, pendingStart, pendingPhone);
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

    private Step step(Guide gd, NavRoute.Step s) {
        String road = s.type.equals("arrive") ? gd.name : join(s.name, s.ref);
        Step.Builder b = new Step.Builder(NavText.instruction(s)).setManeuver(maneuver(s));
        if (!road.isEmpty()) b.setRoad(road);
        return b.build();
    }

    private TravelEstimate estimate(double m, double s) {
        long sec = Math.max(0, Math.round(s));
        m = Math.max(0, m);
        return new TravelEstimate.Builder(NavText.distance(getCarContext(), m), ZonedDateTime.now().plusSeconds(sec)).setRemainingTimeSeconds(sec).build();
    }

    private static int current(Guide gd) { return Math.min(Math.max(1, gd.step), gd.r.st.size() - 1); }

    @NonNull
    @Override
    public Template onGetTemplate() {
        NavigationTemplate.Builder b = new NavigationTemplate.Builder();
        ActionStrip.Builder strip = new ActionStrip.Builder();
        Guide gd = g;
        if (gd != null && gd.guiding && gd.r != null) {
            NavRoute r = gd.r;
            if (gd.busy) {
                b.setNavigationInfo(new RoutingInfo.Builder().setLoading(true).build());
            } else {
                int i = current(gd);
                NavRoute.Step s = r.st.get(i);
                RoutingInfo.Builder ri = new RoutingInfo.Builder().setCurrentStep(step(gd, s), NavText.distance(getCarContext(), s.at - gd.along));
                if (i + 1 < r.st.size()) ri.setNextStep(step(gd, r.st.get(i + 1)));
                b.setNavigationInfo(ri.build());
            }
            b.setDestinationTravelEstimate(estimate(r.dist - gd.along, r.time(gd.along, r.dist)));
            strip.addAction(titled(NavText.t("End"), this::end));
            strip.addAction(mute());
        } else if (gd != null && gd.arrived) {
            MessageInfo.Builder mi = new MessageInfo.Builder(NavText.t("You have arrived")).setImage(NavIcons.icon(NavIcons.maneuver(ARRIVED)));
            if (!gd.name.isEmpty()) mi.setText(gd.name);
            b.setNavigationInfo(mi.build());
            strip.addAction(titled(NavText.t("Chargers"), this::openChargers));
            strip.addAction(mute());
        } else if (gd != null) {
            if (gd.r == null) {
                b.setNavigationInfo(new RoutingInfo.Builder().setLoading(true).build());
            } else {
                double t = gd.r.time(0, gd.r.dist);
                b.setNavigationInfo(new MessageInfo.Builder(gd.name.isEmpty() ? NavText.t("Route") : gd.name)
                        .setText(NavText.t("%s without traffic", NavText.minutes(t)) + " · " + NavText.shortKm(getCarContext(), gd.r.dist / 1000)).build());
                b.setDestinationTravelEstimate(estimate(gd.r.dist, t));
            }
            strip.addAction(titled(NavText.t("Start"), this::start));
            strip.addAction(icon(NavIcons.close(), this::end));
        } else {
            if (pending != null) b.setNavigationInfo(new MessageInfo.Builder(NavText.t("Waiting for GPS…")).build());
            strip.addAction(titled(NavText.t("Chargers"), this::openChargers));
            strip.addAction(mute());
        }
        b.setActionStrip(strip.build());
        ActionStrip.Builder ms = new ActionStrip.Builder().addAction(Action.PAN);
        if (!map.follow) ms.addAction(icon(NavIcons.locate(), this::recenter));
        ms.addAction(icon(NavIcons.plus(), () -> map.zoom(1)));
        ms.addAction(icon(NavIcons.minus(), () -> map.zoom(-1)));
        b.setMapActionStrip(ms.build());
        b.setPanModeListener(on -> {
            if (on && map.follow) map.setFollow(false);
        });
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
        if (here != null) fix(here);
        invalidate();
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
                NotificationChannel ch = new NotificationChannel(CHANNEL, NavText.t("Route"), NotificationManager.IMPORTANCE_HIGH);
                ch.setSound(null, null);
                nmgr.createNotificationChannel(ch);
            }
            NavRoute.Step s = gd.r.st.get(current(gd));
            String title = NavText.shortKm(c, Math.max(0, s.at - gd.along) / 1000), text = NavText.instruction(s);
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
                    .setOngoing(true)
                    .setOnlyAlertOnce(!alert)
                    .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
                    .extend(car.build())
                    .build();
            NotificationManagerCompat.from(c).notify(NOTE, n);
        } catch (RuntimeException ignored) { }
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
            toast(NavText.t("Waiting for GPS…"));
            return;
        }
        getScreenManager().push(new ChargersScreen(getCarContext(), this, here.getLatitude(), here.getLongitude()));
    }

    /** Plans the route and shows it; start: straight into guidance (a trip handed over by the phone), when Plus is on */
    void go(double la, double lo, String name, boolean start, boolean fromPhone) {
        if (g != null) end();
        getScreenManager().popToRoot();
        if (here == null) {
            pending = new double[]{la, lo};
            pendingName = name;
            pendingStart = start;
            pendingPhone = fromPhone;
            invalidate();
            return;
        }
        Guide gd = new Guide(la, lo, name, fromPhone);
        g = gd;
        gd.busy = true;
        gd.req = SystemClock.elapsedRealtime();
        Double heading = here.hasBearing() && here.hasSpeed() && here.getSpeed() > 2 ? Double.valueOf(here.getBearing()) : null;
        invalidate();
        NavRouter.request(getCarContext(), here.getLatitude(), here.getLongitude(), la, lo, heading, (r, err) -> {
            if (g != gd) return;
            gd.busy = false;
            if (r == null) {
                g = null;
                invalidate();
                noRoute(la, lo, err);
                return;
            }
            gd.r = r;
            map.setRoute(r);
            loadCams(gd);
            if (start && CarState.mayGuide(getCarContext())) {
                startGuidance();
                return;
            }
            map.overview();
            invalidate();
        });
    }

    /** The Start button */
    private void start() {
        if (!CarState.mayGuide(getCarContext())) {
            getScreenManager().push(new NavMessageScreen(getCarContext(), NavText.t(NavText.FREE_USED) + " " + NavText.t(NavText.PLUS), null));
            return;
        }
        askNotifications();
        startGuidance();
    }

    private void startGuidance() {
        Guide gd = g;
        if (gd == null || gd.r == null) return;
        if (!CarState.mayGuide(getCarContext())) {
            getScreenManager().push(new NavMessageScreen(getCarContext(), NavText.t(NavText.FREE_USED) + " " + NavText.t(NavText.PLUS), null));
            return;
        }
        if (!CarState.plus(getCarContext())) toast(NavText.t(NavText.FREE, CarState.useFree(getCarContext()), CarState.FREE_TRIPS));
        gd.guiding = true;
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

    /** Ends the trip, or the preview */
    private void end() {
        stopDrive();
        voice.hush();
        if (navigating) {
            try { nm.navigationEnded(); } catch (RuntimeException ignored) { }
            navigating = false;
        }
        clear();
    }

    /** The phone ended the trip it handed over */
    void phoneEnded() {
        if (g != null && g.fromPhone) end();
    }

    private void clear() {
        g = null;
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
            map.show(la, lo, l.hasBearing() && spd > 2 ? l.getBearing() : map.course(), spd);
            return;
        }
        if (acc >= 200) return;
        long now = SystemClock.elapsedRealtime();
        if (gd.last != null) {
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
        NavRoute.Snap s = r.snap(la, lo, gd.si, gd.along + Math.max(1000, gd.v * 60));
        boolean on = s.d <= Math.max(30, Math.min(80, acc * 1.5));
        gd.off = on ? 0 : gd.off + 1;
        if (on && gd.v > 4 && gd.hd != null && Math.abs((gd.hd - s.b + 540) % 360 - 180) > 150) gd.wrong++;
        else gd.wrong = 0;
        if ((gd.off >= 3 || gd.wrong >= 4) && !gd.busy && !gd.arrived && !gd.noRoute && now - gd.req > 10000) {
            voice.say(NavText.t("Rerouting…"));
            reroute(gd, l);
        }
        if (on) {
            gd.si = s.i;
            gd.along = s.at;
            gd.noRoute = false;
        }
        map.show(on ? s.la : la, on ? s.lo : lo, on ? s.b : gd.hd != null ? gd.hd : s.b, gd.v);
        boolean changed = step(gd, r);
        if (!gd.guiding) return;
        camCheck(gd);
        refresh(changed);
        note(gd, changed);
    }

    private void reroute(Guide gd, Location l) {
        gd.busy = true;
        gd.req = SystemClock.elapsedRealtime();
        refresh(true);
        NavRouter.request(getCarContext(), l.getLatitude(), l.getLongitude(), gd.dla, gd.dlo, gd.hd, (r, err) -> {
            if (g != gd) return;
            gd.busy = false;
            if (r != null) {
                gd.r = r;
                gd.si = 0;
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
        while (i < st.size() - 1 && st.get(i).at <= gd.along + 3) i++;
        i = Math.min(i, st.size() - 1);
        gd.step = i;
        NavRoute.Step s = st.get(i);
        double dd = s.at - gd.along, v = Math.max(gd.v, 8);
        double far = v > 25 ? 2000 : v > 14 ? 1000 : 400, near = v > 25 ? 500 : v > 14 ? 300 : 120;
        String k = i + ":";
        if (s.type.equals("arrive")) {
            if (dd < 30 && !gd.arrived) {
                voice.say(NavText.t("You have arrived"));
                arrive(gd);
                return true;
            } else if (dd < near && dd >= 30 && gd.said.add(k + "n")) {
                voice.say(NavText.instruction(s));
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
        if (i + 1 < r.st.size() && !r.st.get(i + 1).type.equals("arrive") && r.st.get(i + 1).at - s.at < 150) {
            then = NavText.t("Then %s", NavText.lc(c, NavText.instruction(r.st.get(i + 1))));
        }
        String head = d >= 0 ? NavText.t("In %s, %s", NavText.spoken(c, d), NavText.lc(c, t)) : t;
        voice.say(head + (then.isEmpty() ? "" : ". " + then));
    }

    private void arrive(Guide gd) {
        gd.arrived = true;
        gd.guiding = false;
        stopDrive();
        if (navigating) {
            try { nm.navigationEnded(); } catch (RuntimeException ignored) { }
            navigating = false;
        }
        CarLink.setGuiding(false);
        cancelNote();
        refresh(true);
        main.postDelayed(() -> {
            if (g == gd) clear();
        }, 15000);
    }

    // MARK: speed cameras (navCamsLoad and navCamCheck in index.html)

    private void loadCams(Guide gd) {
        NavRoute r = gd.r;
        if (r == null || !CarState.cams(getCarContext())) {
            gd.cams = new ArrayList<>();
            map.setCams(null);
            return;
        }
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
        voice.say(NavText.t("Speed camera ahead") + (limit.isEmpty() ? "" : ". " + limit));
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
                if (g != gd || !gd.guiding || gd.r == null) {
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
                l.setLatitude(p[0]);
                l.setLongitude(p[1]);
                l.setBearing((float) p[2]);
                l.setSpeed(20);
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
