package si.evpark.app.car;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/**
 * What the phone part of the app tells the car screen (written by EvparkCarPlugin): Plus, the app's language, miles or
 * kilometres, the speed camera choice, favourites and the route server. ios/App/App/CarNav.swift keeps the same.
 */
final class CarState {
    static final class Fav {
        final String name, op;
        final double lat, lon;
        final long at;

        Fav(String name, String op, double lat, double lon) {
            this(name, op, lat, lon, 0);
        }

        Fav(String name, String op, double lat, double lon, long at) {
            this.at = at;
            this.name = name;
            this.op = op;
            this.lat = lat;
            this.lon = lon;
        }
    }

    static Fav place(JSONObject o) {
        if (o == null) return null;
        double la = o.optDouble("la", Double.NaN), lo = o.optDouble("lo", Double.NaN);
        return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? new Fav(cut(o.optString("n", ""), 60), "", la, lo) : null;
    }

    private CarState() { }

    private static SharedPreferences p(Context c) { return c.getApplicationContext().getSharedPreferences("evp.car", Context.MODE_PRIVATE); }

    static void save(Context c, JSONObject o) {
        SharedPreferences.Editor e = p(c).edit();
        if (o.has("plus")) e.putBoolean("plus", o.optBoolean("plus"));
        if (o.has("until")) e.putLong("until", (long) o.optDouble("until", 0));
        String lang = o.optString("lang", "");
        if (Arrays.asList(CarText.LANGS).contains(lang)) e.putString("lang", lang);
        if (o.has("pack")) e.putString("pack", o.optString("pack", ""));
        if (o.has("packUntil")) e.putLong("packUntil", (long) o.optDouble("packUntil", 0));
        if (o.has("voice")) e.putString("voice", o.optString("voice", ""));
        if (o.has("speed")) e.putString("speed", o.optString("speed", "normal"));
        if (o.has("mi")) e.putBoolean("mi", o.optBoolean("mi"));
        String ctry = o.optString("ctry", "");
        if (ctry.length() == 2) e.putString("ctry", ctry);
        if (o.has("askFav")) e.putBoolean("askFav", o.optBoolean("askFav", true));
        if (o.has("cam")) e.putBoolean("cam", o.optBoolean("cam"));
        String u = o.optString("navu", "");
        if (u.startsWith("https://")) e.putString("navu", u);
        String k = o.optString("navk", "");
        if (k.equals("valhalla") || k.equals("osrm")) e.putString("navk", k);
        JSONArray f = o.optJSONArray("favs");
        if (f != null) {
            JSONArray out = new JSONArray();
            for (int i = 0; i < f.length() && out.length() < 50; i++) {
                JSONObject x = f.optJSONObject(i);
                if (x == null) continue;
                double la = x.optDouble("la", Double.NaN), lo = x.optDouble("lo", Double.NaN);
                if (Double.isNaN(la) || Double.isNaN(lo)) continue;
                try {
                    JSONObject y = new JSONObject();
                    y.put("la", la);
                    y.put("lo", lo);
                    y.put("n", cut(x.optString("n", ""), 60));
                    y.put("op", cut(x.optString("op", ""), 40));
                    out.put(y);
                } catch (Exception ignored) { }
            }
            e.putString("favs", out.toString());
            // Acknowledge only additions already persisted by the phone.
            JSONArray pending = pendingFavs(c);
            for (int i = pending.length() - 1; i >= 0; i--) {
                Fav x = place(pending.optJSONObject(i));
                for (int j = 0; x != null && j < out.length(); j++) {
                    if (same(x, place(out.optJSONObject(j)))) { pending.remove(i); break; }
                }
            }
            e.putString("pendingFavs", pending.toString());
        }
        JSONArray recent = o.optJSONArray("recent");
        if (recent != null) e.putString("recent", recent.toString());
        e.apply();
        if (!lang.isEmpty()) CarText.app = lang(c);
    }

    private static String cut(String s, int n) { return s.length() > n ? s.substring(0, n) : s; }

    // Subscription grace for car navigation does not extend downloaded speech.
    static String pack(Context c) {
        SharedPreferences s = p(c);
        long until = s.getLong("packUntil", 0);
        // The phone sends an empty pack once it knows Plus is over; without a network it keeps the last known one.
        return until == 0 || until > System.currentTimeMillis() ? s.getString("pack", "") : "";
    }

    static String voice(Context c) { return p(c).getString("voice", ""); }
    static String speed(Context c) { return p(c).getString("speed", "normal"); }

    /** The app's language as the phone last told it, or null */
    static String lang(Context c) {
        String l = p(c).getString("lang", null);
        return l != null && Arrays.asList(CarText.LANGS).contains(l) ? l : null;
    }

    /** Plus as the phone last saw it. The phone refreshes the end date whenever the app opens; a week of grace covers a renewal it has not seen yet. */
    static boolean plus(Context c) {
        SharedPreferences s = p(c);
        if (!s.getBoolean("plus", false)) return false;
        long until = s.getLong("until", 0);
        return until <= 0 || System.currentTimeMillis() < until + 7 * 86400000L;
    }

    /** Trips a driver without Plus may guide on the car screen, so drivers (and the store reviewers) can try it; counted on this phone */
    static final int FREE_TRIPS = 3;

    static int freeLeft(Context c) { return Math.max(0, FREE_TRIPS - p(c).getInt("free", 0)); }

    /** The free trip under way. The car screen coming back during it (a loose cable) goes on with it: that is not another trip */
    private static double[] free;
    private static long freeAt;

    private static boolean going(double la, double lo) {
        return free != null && NavRoute.m(free[0], free[1], la, lo) < 50 && SystemClock.elapsedRealtime() - freeAt < 3 * 3600000L;
    }

    // A destination edit also moves the reconnect point, keeping the original trip clock.
    static void retarget(double oldLat, double oldLon, double la, double lo) {
        if (going(oldLat, oldLon)) free = new double[]{la, lo};
    }

    static void freeOver() { free = null; }

    /** Guidance may start: Plus, a free trip left, or the one under way */
    static boolean mayGuide(Context c, double la, double lo) { return plus(c) || freeLeft(c) > 0 || going(la, lo); }

    /** Counts a free trip and returns its number, 1 to FREE_TRIPS (0: still the same trip) */
    static int useFree(Context c, double la, double lo) {
        if (going(la, lo)) return 0;
        free = new double[]{la, lo};
        freeAt = SystemClock.elapsedRealtime();
        int n = Math.min(FREE_TRIPS, p(c).getInt("free", 0) + 1);
        p(c).edit().putInt("free", n).apply();
        return n;
    }

    static boolean miles(Context c) {
        SharedPreferences s = p(c);
        if (s.contains("mi")) return s.getBoolean("mi", false);
        String r = Locale.getDefault().getCountry();
        return r.equals("US") || r.equals("GB") || r.equals("LR") || r.equals("MM");
    }

    static boolean feet(Context c) {
        String r = p(c).getString("ctry", Locale.getDefault().getCountry().toLowerCase(Locale.ROOT));
        return "us".equals(r);
    }

    /** Speed camera warnings: on unless the driver switched the camera layer off on the phone */
    static boolean cams(Context c) { return p(c).getBoolean("cam", true); }

    /** The car screen's own mute button */
    static boolean muted(Context c) { return p(c).getBoolean("mute", false); }

    static void setMuted(Context c, boolean on) { p(c).edit().putBoolean("mute", on).apply(); }

    static void remember(Context c, Fav x) {
        JSONArray a = new JSONArray();
        try {
            a.put(new JSONObject().put("n", x.name).put("la", x.lat).put("lo", x.lon).put("at", System.currentTimeMillis()));
            for (Fav f : places(c, "carRecent")) {
                if (a.length() >= 6) break;
                if (f.lat != x.lat || f.lon != x.lon) a.put(new JSONObject().put("n", f.name).put("la", f.lat).put("lo", f.lon).put("at", f.at));
            }
            p(c).edit().putString("carRecent", a.toString()).apply();
        } catch (Exception ignored) { }
    }

    static boolean flat(Context c) { return p(c).getBoolean("flat", false); }

    static void toggleFlat(Context c) { p(c).edit().putBoolean("flat", !flat(c)).apply(); }

    private static boolean same(Fav a, Fav b) {
        return b != null && Math.abs(a.lat - b.lat) < 1e-4 && Math.abs(a.lon - b.lon) < 1e-4;
    }

    static JSONArray pendingFavs(Context c) {
        try { return new JSONArray(p(c).getString("pendingFavs", "[]")); }
        catch (Exception e) { return new JSONArray(); }
    }

    static List<Fav> favs(Context c) {
        List<Fav> all = places(c, "favs");
        for (Fav x : places(c, "pendingFavs")) all.add(0, x);
        return all;
    }

    static boolean canAdd(Context c, Fav x) {
        if (!p(c).getBoolean("askFav", true)) return false;
        List<Fav> all = favs(c);
        if (all.size() >= (plus(c) ? 50 : 3)) return false;
        for (Fav f : all) if (same(x, f)) return false;
        return true;
    }

    static void addFavourite(Context c, Fav x) {
        if (!canAdd(c, x)) return;
        try {
            JSONArray a = pendingFavs(c);
            a.put(new JSONObject().put("n", x.name).put("la", x.lat).put("lo", x.lon));
            p(c).edit().putString("pendingFavs", a.toString()).apply();
            if (CarLink.listener != null) CarLink.listener.guiding(CarLink.guiding, "favourite");
        } catch (org.json.JSONException ignored) { }
    }

    static List<Fav> places(Context c, String key) {
        List<Fav> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(p(c).getString(key, "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject f = a.optJSONObject(i);
                if (f == null) continue;
                out.add(new Fav(f.optString("n", ""), f.optString("op", ""), f.optDouble("la"), f.optDouble("lo"), f.optLong("at", 0)));
            }
        } catch (Exception ignored) { }
        return out;
    }

    static String routeURL(Context c) { return p(c).getString("navu", "https://route.vardan.systems"); }

    static String routeKind(Context c) { return p(c).getString("navk", "valhalla"); }
}
