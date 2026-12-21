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

    private static final Map<String, double[]> CENTERS = new LinkedHashMap<>();
    static {
        CENTERS.put("tr", new double[]{39, 35}); CENTERS.put("en", new double[]{54, -2.5}); CENTERS.put("de", new double[]{51, 10});
        CENTERS.put("es", new double[]{40, -3.7}); CENTERS.put("fr", new double[]{46.6, 2.4}); CENTERS.put("it", new double[]{42.8, 12.5});
        CENTERS.put("pt", new double[]{39.6, -8}); CENTERS.put("nl", new double[]{52.2, 5.3}); CENTERS.put("pl", new double[]{52, 19.4});
        CENTERS.put("ru", new double[]{56, 38}); CENTERS.put("ar", new double[]{24.3, 54.4});
        CENTERS.put("us", new double[]{39.5, -98.5}); CENTERS.put("ca", new double[]{50, -96}); CENTERS.put("au", new double[]{-27, 140});
        CENTERS.put("sg", new double[]{1.35, 103.82}); CENTERS.put("ko", new double[]{36.5, 127.8}); CENTERS.put("zh", new double[]{23.7, 121}); CENTERS.put("ja", new double[]{36.2, 138.3});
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

    /** Country file for this spot: of the two nearest country centres, the one with a station closest to it. */
    synchronized String country(double lat, double lon) {
        List<String> keys = new ArrayList<>(CENTERS.keySet());
        keys.sort((a, b) -> Double.compare(km(lat, lon, CENTERS.get(a)[0], CENTERS.get(a)[1]), km(lat, lon, CENTERS.get(b)[0], CENTERS.get(b)[1])));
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
        String n = v >= 100 ? String.valueOf(Math.round(v)) : String.format(Locale.ROOT, "%.2f", v);
        return suffix ? n + " " + cur : cur + n;
    }
}
