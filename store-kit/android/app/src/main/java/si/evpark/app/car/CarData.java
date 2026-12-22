package si.evpark.app.car;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Data for the Android Auto screen: the same files and rules as the app (ios/App/App/CarPlay.swift does the same on iPhone).
 * Stations from https://evpark.si/stations/<country>.json, list prices from tariffs.json,
 * live free/busy only for countries that publish it (France, Netherlands), ignored when older than 3 hours.
 * Call from a background thread.
 */
final class CarData {
    static final class Site {
        double lat, lon, dist, kw;
        String name;
        List<String> ops = new ArrayList<>();
        int pts, dc;
    }

    static final class Live { int f, b, o, df, dn, n; long at; String src; }

    private static final class St { double lat, lon, kw; int pts, dc; String op, name; }

    private static final class LiveFile { long at, fetched; String src; Map<String, List<double[]>> grid = new HashMap<>(); }

    /**
     * Which country a place is in: that of the nearest of these points (latitude, longitude). The same line stands in index.html (CC)
     * and in CarPlay.swift; store-kit/probe/countries.mjs checks all three.
     */
    private static final String POINTS = "tr 36.8 32.5 37.3 39.3 41.1 26.7|en 51.9 0.9 59.3 -4.4 52.3 -3.4 60.3 -3.5|de 48.1 12.6 49.4 10.7 51.2 13.2 51.1 7 52.3 8 53.2 13.1 55.6 9.5 52.4 13.2 49.9 7.1 52.5 7.8 52.2 13.3 48.2 8.6 54.1 7.1 49.5 14.1|es 28.9 -17.9 41.6 0.5 37.6 -6.3 43.6 -7.8 41.9 -1.3 42.8 -3 40.4 -6.4 41 2.5|fr 42 8.8 46.8 -0.9 48.5 6.8 43.9 0 47.8 6.2 42.9 6 49.9 2 46 -2.2 43.8 2.3 48.7 -0.5 44.4 -1.9 49.7 5.4 45.1 5 -21.1 55.5 16.2 -61.5 14.6 -61|it 37.8 13.5 45 8.9 37.7 16.5 41 9.9 46.3 11.9 43.9 10.8 40.9 8.5|pt 32.2 -18.3 40.6 -7.5 37.5 -24.9 39.7 -26.7 37.7 -8.5 38.7 -8.8 36 -24.7|nl 51.2 5.2 53.3 4.5 54.2 4.4 52.7 6.4 53.3 5.7 53.4 5.7 51.3 5.3 53.8 5.7 52.6 6.1|pl 52.2 16.2 52.8 15.6 49.9 15.4 51.3 16.8 53.4 15.7 52 24|ru 47.5 136.4 57 25.7 50.5 113.4 48.3 40.4|ar 24.3 54.4|us 35.4 -104.5 46.4 -123.1 43 -72.1 35.9 -114.4 27.6 -98.6 39.4 -95.6 43.3 -123.4 46.8 -95.9 29.5 -81.2 44.2 -85.6 35.2 -106.1 42.1 -95.2 38.3 -109.1 40.7 -77.2 44.5 -118.1 32.3 -116.2 61.2 -149.9 21.3 -157.9 57.5 -134.5|ca 45.4 -81.1 52.4 -125.3 48.1 -51.9 48.4 -126.3 51.5 -123.4 47.1 -72.2 50.9 -95.2 47.3 -77.5 52.7 -130.8 52.5 -127.9 44.9 -61.1 55.9 -107.3 53.5 -118.6 60.7 -135 62.5 -114.4|au -33.87 151.21 -37.81 144.96 -27.47 153.03 -31.95 115.86 -34.93 138.6 -35.28 149.13 -42.88 147.33 -12.46 130.84 -23.7 133.88 -19.26 146.82|sg 1.35 103.82|ko 37.57 126.98 35.18 129.08 35.87 128.6 35.16 126.85 36.35 127.38 33.5 126.53 37.75 128.9|zh 25.03 121.56 24.15 120.67 22.63 120.3 22.99 120.21 23.98 121.6|ja 35.68 139.69 34.69 135.5 35.18 136.91 43.06 141.35 33.59 130.4 38.27 140.87 34.39 132.46 26.21 127.68 36.56 136.66";
    private static final Map<String, double[]> CENTERS = new LinkedHashMap<>();
    static {
        for (String part : POINTS.split("\\|")) {
            String[] a = part.split(" ");
            double[] p = new double[a.length - 1];
            for (int i = 1; i < a.length; i++) p[i - 1] = Double.parseDouble(a[i]);
            CENTERS.put(a[0], p);
        }
    }

    /** How far a country is: the distance to its nearest point. */
    private static double far(String l, double lat, double lon) {
        double[] p = CENTERS.get(l);
        double d = Double.MAX_VALUE;
        for (int i = 0; i + 1 < p.length; i += 2) d = Math.min(d, km(lat, lon, p[i], p[i + 1]));
        return d;
    }

    private static final List<String> LIVE = Arrays.asList("fr", "nl");

    private static CarData instance;
    private final Context ctx;
    private final Map<String, List<St>> stations = new HashMap<>();
    private final Map<String, LiveFile> live = new HashMap<>();
    private JSONObject tariffs;
    private long tariffsAt;

    private CarData(Context c) { ctx = c.getApplicationContext(); }

    static synchronized CarData get(Context c) {
        if (instance == null) instance = new CarData(c);
        return instance;
    }

    static double km(double a, double b, double c, double d) {
        double x = Math.toRadians(d - b) * Math.cos(Math.toRadians((a + c) / 2)), y = Math.toRadians(c - a);
        return Math.sqrt(x * x + y * y) * 6371;
    }

    private static byte[] readAll(InputStream in) throws Exception {
        try (InputStream i = in) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            int n;
            while ((n = i.read(buf)) > 0) o.write(buf, 0, n);
            return o.toByteArray();
        }
    }

    private static byte[] fetch(String url) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setUseCaches(false);
            if (c.getResponseCode() != 200) return null;
            return readAll(c.getInputStream());
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Fresh copy from evpark.si (cached on the phone), else the last cached copy, else the copy inside the app. */
    /** A file of evpark.si, kept on the phone for maxAgeMs (speed cameras for the car screen's navigation) */
    String text(String path, long maxAgeMs) { return data(path, maxAgeMs); }

    private String data(String path, long maxAgeMs) {
        File f = new File(ctx.getCacheDir(), "car-" + path.replace('/', '-'));
        try {
            if (f.exists() && System.currentTimeMillis() - f.lastModified() < maxAgeMs)
                return new String(readAll(new FileInputStream(f)), StandardCharsets.UTF_8);
        } catch (Exception ignored) { }
        byte[] d = fetch("https://evpark.si/" + path);
        if (d != null) {
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(d); } catch (Exception ignored) { }
            return new String(d, StandardCharsets.UTF_8);
        }
        try {
            if (f.exists()) return new String(readAll(new FileInputStream(f)), StandardCharsets.UTF_8);
        } catch (Exception ignored) { }
        try {
            return new String(readAll(ctx.getAssets().open("public/" + path)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    private synchronized List<St> load(String l) {
        List<St> have = stations.get(l);
        if (have != null) return have;
        List<St> out = new ArrayList<>();
        try {
            String txt = data("stations/" + l + ".json", 86400000L);
            if (txt == null) return out;
            JSONObject j = new JSONObject(txt);
            JSONArray ops = j.optJSONArray("ops"), s = j.getJSONArray("s");
            for (int i = 0; i < s.length(); i++) {
                JSONArray r = s.optJSONArray(i);
                if (r == null || r.length() < 6) continue;
                St x = new St();
                x.lat = r.optDouble(0, Double.NaN);
                x.lon = r.optDouble(1, Double.NaN);
                if (Double.isNaN(x.lat) || Double.isNaN(x.lon)) continue;
                x.kw = r.optDouble(2, 0);
                x.pts = Math.max(1, r.optInt(3, 1));
                int oi = r.optInt(4, -1);
                x.op = ops != null && oi >= 0 && oi < ops.length() ? ops.optString(oi, "") : "";
                x.name = r.isNull(5) ? "" : r.optString(5, "");
                x.dc = r.length() > 6 && !r.isNull(6) ? r.optInt(6, 0) : (x.kw >= 50 ? x.pts : 0);
                out.add(x);
            }
        } catch (Exception ignored) { }
        stations.put(l, out);
        return out;
    }

    /** Country file for this spot: of the two nearest countries, the one with a station closest to it. */
    synchronized String country(double lat, double lon) {
        List<String> keys = new ArrayList<>(CENTERS.keySet());
        keys.sort((a, b) -> Double.compare(far(a, lat, lon), far(b, lat, lon)));
        String best = keys.get(0);
        double bd = Double.MAX_VALUE;
        for (String l : keys.subList(0, 2)) {
            for (St s : load(l)) {
                double d = km(lat, lon, s.lat, s.lon);
                if (d < bd) { bd = d; best = l; }
            }
        }
        return best;
    }

    /** Nearest charging places (stations within 150 m merged into one place), up to n, within 50 km. */
    static boolean hasLive(String l) { return LIVE.contains(l); }

    /** fast: only stations with a DC charger of 50 kW or more. */
    synchronized List<Site> sites(String l, double lat, double lon, int n, boolean fast) {
        List<double[]> near = new ArrayList<>();
        List<St> all = load(l);
        for (int i = 0; i < all.size(); i++) {
            St s = all.get(i);
            if (fast && (s.dc <= 0 || s.kw < 50)) continue;
            double d = km(lat, lon, s.lat, s.lon);
            if (d < 50) near.add(new double[]{d, i});
        }
        near.sort((a, b) -> Double.compare(a[0], b[0]));
        List<Site> out = new ArrayList<>();
        for (double[] p : near) {
            St s = all.get((int) p[1]);
            Site hit = null;
            for (Site o : out) if (km(o.lat, o.lon, s.lat, s.lon) <= 0.15) { hit = o; break; }
            if (hit != null) {
                hit.pts += s.pts; hit.dc += s.dc; hit.kw = Math.max(hit.kw, s.kw);
                if (!s.op.isEmpty() && !hit.ops.contains(s.op)) hit.ops.add(s.op);
                if (hit.name.isEmpty()) hit.name = s.name;
                continue;
            }
            if (out.size() >= n) {
                if (p[0] > out.get(out.size() - 1).dist + 0.2) break;
                continue;
            }
            Site x = new Site();
            x.lat = s.lat; x.lon = s.lon; x.dist = p[0]; x.name = s.name; x.pts = s.pts; x.dc = s.dc; x.kw = s.kw;
            if (!s.op.isEmpty()) x.ops.add(s.op);
            out.add(x);
        }
        return out;
    }

    synchronized Live liveAt(String l, double lat, double lon) {
        if (!LIVE.contains(l)) return null;
        LiveFile f = live.get(l);
        if (f == null || System.currentTimeMillis() - f.fetched > 240000) {
            byte[] d = fetch("https://raw.githubusercontent.com/ugurbilgic06/Evpark-si/live/" + l + ".json");
            if (d != null) {
                try {
                    JSONObject j = new JSONObject(new String(d, StandardCharsets.UTF_8));
                    LiveFile nf = new LiveFile();
                    nf.at = Instant.parse(j.getString("d")).toEpochMilli();
                    nf.fetched = System.currentTimeMillis();
                    nf.src = j.optString("src", "");
                    JSONArray p = j.getJSONArray("p");
                    for (int i = 0; i < p.length(); i++) {
                        JSONArray r = p.optJSONArray(i);
                        if (r == null || r.length() < 8) continue;
                        double[] v = new double[8];
                        for (int k = 0; k < 8; k++) v[k] = r.optDouble(k, 0);
                        String key = (int) Math.floor(v[0] * 100) + ":" + (int) Math.floor(v[1] * 100);
                        List<double[]> cell = nf.grid.get(key);
                        if (cell == null) nf.grid.put(key, cell = new ArrayList<>());
                        cell.add(v);
                    }
                    live.put(l, f = nf);
                } catch (Exception ignored) { }
            }
        }
        if (f == null || System.currentTimeMillis() - f.at > 3 * 3600000L) return null;
        Live o = new Live();
        int a = (int) Math.floor(lat * 100), b = (int) Math.floor(lon * 100);
        for (int x = a - 1; x <= a + 1; x++)
            for (int y = b - 1; y <= b + 1; y++) {
                List<double[]> cell = f.grid.get(x + ":" + y);
                if (cell == null) continue;
                for (double[] v : cell) {
                    if (km(lat, lon, v[0], v[1]) > 0.15) continue;
                    o.f += (int) v[2]; o.b += (int) v[3]; o.o += (int) v[4]; o.df += (int) v[6]; o.dn += (int) v[7]; o.n++;
                }
            }
        o.at = f.at; o.src = f.src;
        return o.n > 0 && o.f + o.b + o.o > 0 ? o : null;
    }

    private static String[] words(String s) {
        return s == null ? new String[]{""} : s.toLowerCase(Locale.ROOT).replace("株式会社", "").replaceAll("\\(.*?\\)", " ")
                .replaceAll("[^\\p{L}\\p{N}+]+", " ").trim().split(" ");
    }

    /** Whether an operator belongs to a network of our price list: netIs in index.html, word for word. A first word that says too
     *  little by itself ("e-POwer", "K-Şarj", "Charge AD") is read with the next one, so that Enyakıt or KES never get another
     *  network's price; one of two letters (bp, SP) has to stand as a word; Tesla Destination chargers are not Superchargers. */
    static boolean isNet(String op, String net) {
        String[] o = words(op), w = words(net);
        String a = String.join("", o), k = w[0];
        if (a.isEmpty() || k.isEmpty() || Arrays.asList(o).contains("destination")) return false;
        if (w.length > 1 && (k.length() == 1 || k.equals("charge") || k.equals("city"))) k += w[1];
        return o[0].equals(k) || a.startsWith(String.join("", w)) || (k.length() > 2 && a.startsWith(k));
    }

    /** {"Operator: AC x · DC y /kWh", "checked date"} from tariffs.json, or null when the operator is not in our list. */
    synchronized String[] price(String l, List<String> ops) {
        try {
            if (tariffs == null || System.currentTimeMillis() - tariffsAt > 6 * 3600000L) {
                String t = data("tariffs.json", 6 * 3600000L);
                if (t != null) { tariffs = new JSONObject(t); tariffsAt = System.currentTimeMillis(); }
            }
            if (tariffs == null) return null;
            JSONObject c = tariffs.getJSONObject("countries").optJSONObject(l);
            if (c == null) return null;
            JSONArray nets = c.optJSONArray("nets");
            if (nets == null) return null;
            String cur = c.optString("cur", "");
            boolean suffix = c.optInt("suffix", 0) != 0;
            for (String op : ops) {
                for (int i = 0; i < nets.length(); i++) {
                    JSONArray n = nets.optJSONArray(i);
                    if (n == null) continue;
                    String name = n.optString(0, "");
                    if (!isNet(op, name)) continue;
                    double ac = n.optDouble(1, 0), dc = n.optDouble(2, 0);
                    List<String> parts = new ArrayList<>();
                    if (ac > 0) parts.add("AC " + fmt(ac, cur, suffix));
                    if (dc > 0) parts.add("DC " + fmt(dc, cur, suffix));
                    if (parts.isEmpty()) continue;
                    return new String[]{name + ": " + String.join(" · ", parts) + " /kWh", tariffs.optString("checked", "")};
                }
            }
        } catch (Exception ignored) { }
        return null;
    }

    private static String fmt(double v, String cur, boolean suffix) {
        // Like fx() and sym() on the phone: "0,54 €" in German, "€ 0,54" in Dutch, "€0.54" in English
        String l = CarText.lang(), n = v >= 100 ? String.valueOf(Math.round(v)) : String.format(Locale.ROOT, "%.2f", v);
        if (l.matches("tr|de|es|fr|it|pt|nl|pl|ru")) n = n.replace('.', ',');
        return suffix || l.matches("de|es|fr|it|pt|pl|ru") ? n + "\u00a0" + cur : cur + ("nl".equals(l) ? "\u00a0" : "") + n;
    }
}
