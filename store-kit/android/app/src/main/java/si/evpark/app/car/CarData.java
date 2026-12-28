package si.evpark.app.car;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArraySet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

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
        String ownOp = "";     // the station's own prices, where they are published
        double ownAc, ownDc;
        String dcPrice;        // Cheap DC list label. PlaceScreen reads the latest quote.
    }

    static final class Live { int f, b, o, df, dn, n; long at; String src; }

    private static final class St {
        double lat, lon, kw, ownAc, ownDc;
        Double dcLow;  // null only when no station DC tariff is referenced
        int pts, dc;
        String op, name;
    }

    private static final class LiveFile { long at, fetched; String src; Map<String, List<double[]>> grid = new HashMap<>(); }

    /**
     * Which country a place is in: that of the nearest of these points (latitude, longitude). The same line stands in index.html (CC)
     * and in CarPlay.swift; store-kit/probe/countries.mjs checks all three.
     */
    private static final String POINTS = "tr 36.8 32.5 37.3 39.3 41.1 26.7|en 51.9 0.9 59.3 -4.4 52.3 -3.4 60.3 -3.5|de 53.25 8.65 47.8 11.05 47.7 9.5 47.55 10.1 51.1 14.7 47.8 7.7 51.1 6.4 50.85 6.4 49.6 6.75 53.95 6.75 50.05 6.55 51 6.25 48.5 12.9 48.95 13.35 51.05 14.8|es 28.9 -17.9 41.6 0.5 37.6 -6.3 43.6 -7.8 41.9 -1.3 42.8 -3 40.4 -6.4 41 2.5|fr 50.95 2.55 42 8.45 43.9 -0.45 50.45 3.05 47.95 7.1 46.2 6.35 43.8 2.35 49.4 6.15 48.5 6.55 46.9 6.35 49.35 5.9 45.55 6.25 46.3 5.95 43.55 5.6 48.9 6.45 49.6 5.15 47.8 7.4 48.1 -0.8 46.05 6.25 47.6 7.3 50.35 3.35 -21.1 55.5 16.2 -61.5 14.6 -61|it 41.1 8.1 42 11.3 45.55 7.7 46.55 12.45 46.85 11.5 44.75 8.9 45.85 8.6 46.45 10.8 46 9.25|pt 32.2 -18.3 40.6 -7.5 37.5 -24.9 39.7 -26.7 37.7 -8.5 38.7 -8.8 36 -24.7|nl 51.35 5.7 51 5.9 53.65 6.1 51.4 3.9|pl 51.15 15.2 50.65 22.2|ru 47.5 136.4 57 25.7 50.5 113.4 48.3 40.4|ar 24.3 54.4|us 35.4 -104.5 46.4 -123.1 43 -72.1 35.9 -114.4 27.6 -98.6 39.4 -95.6 43.3 -123.4 46.8 -95.9 29.5 -81.2 44.2 -85.6 35.2 -106.1 42.1 -95.2 38.3 -109.1 40.7 -77.2 44.5 -118.1 32.3 -116.2 61.2 -149.9 21.3 -157.9 57.5 -134.5|ca 45.4 -81.1 52.4 -125.3 48.1 -51.9 48.4 -126.3 51.5 -123.4 47.1 -72.2 50.9 -95.2 47.3 -77.5 52.7 -130.8 52.5 -127.9 44.9 -61.1 55.9 -107.3 53.5 -118.6 60.7 -135 62.5 -114.4|au -33.87 151.21 -37.81 144.96 -27.47 153.03 -31.95 115.86 -34.93 138.6 -35.28 149.13 -42.88 147.33 -12.46 130.84 -23.7 133.88 -19.26 146.82|sg 1.35 103.82|ko 37.57 126.98 35.18 129.08 35.87 128.6 35.16 126.85 36.35 127.38 33.5 126.53 37.75 128.9|zh 25.03 121.56 24.15 120.67 22.63 120.3 22.99 120.21 23.98 121.6|ja 35.68 139.69 34.69 135.5 35.18 136.91 43.06 141.35 33.59 130.4 38.27 140.87 34.39 132.46 26.21 127.68 36.56 136.66|be 51.1 4.1 51.05 3.55 51 2.75 50.5 5.8 51.05 5.55 49.7 5.55 51 5.25 51.05 3.85 50.65 4.6 50.7 3.65 49.95 5.65|lu 49.5 6.15 49.9 5.9 49.65 6.25|at 46.9 12.6 48.25 13.75 47.3 10 47.15 9.8 47.25 10.55 47.45 10 47.05 11.4|ch 47.3 8.15 46.25 6.2 46.05 9.05 47.5 9.4 46.35 7.25 47.45 7.5 46.8 6.55 46.5 7.65 46.65 9.85 47.05 9.6|dk 56.45 9.3";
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
    private final Map<String, String> source = new HashMap<>();
    private final Map<String, LiveFile> live = new HashMap<>();
    private JSONObject tariffs;
    private long tariffsAt;

    private final JSONObject dcConfig;

    private CarData(Context c) {
        ctx = c.getApplicationContext();
        dcConfig = readDCConfig();
    }

    // The POI build has no EvparkCar plugin. Only sync-web.sh can enable this in the installed bundle.
    private JSONObject readDCConfig() {
        try {
            byte[] bytes = readAll(ctx.getAssets().open("public/ucuzdc.json"));
            JSONObject config = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
            if (Integer.valueOf(1).equals(config.opt("ucuzdc")) && config.optJSONObject("ranges") != null
                    && config.optJSONObject("rules") != null) return config;
        } catch (Exception ignored) { }
        return null;
    }

    boolean cheapDCEnabled() { return dcConfig != null; }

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

    // A file that hangs must not hold up the others; ask() lets each be asked for once a minute at most
    private static final ExecutorService NET = Executors.newCachedThreadPool();
    private final Map<String, Long> asked = new HashMap<>();
    private final Set<Runnable> listeners = new CopyOnWriteArraySet<>();
    private final Handler main = new Handler(Looper.getMainLooper());

    private interface Got { void take(byte[] d) throws Exception; }

    /** r runs on the main thread when a newer file than the one in use has come from evpark.si, or the live status */
    void listen(Runnable r) { listeners.add(r); }
    void forget(Runnable r) { listeners.remove(r); }

    /** Asks for a file, at most once a minute; nobody waits for it. An answer we cannot use counts as none (null). */
    private void ask(String key, String url, Got got) {
        synchronized (asked) {
            Long t = asked.get(key);
            if (t != null && System.currentTimeMillis() - t < 60000) return;
            asked.put(key, System.currentTimeMillis());
        }
        NET.execute(() -> {
            try { got.take(fetch(url)); } catch (Exception ignored) { }
        });
    }

    private void fresh() {
        main.post(() -> { for (Runnable r : listeners) r.run(); });
    }

    /** A file of evpark.si, kept on the phone for maxAgeMs (speed cameras for the car screen's navigation) */
    String text(String path, long maxAgeMs) { return data(path, maxAgeMs); }

    /** What the phone has at once: the last copy from evpark.si, else the copy inside the app. An old one is renewed behind it: the
     *  driver must not look at a waiting screen because the car is in a tunnel or on a weak network. */
    private String data(String path, long maxAgeMs) {
        File f = new File(ctx.getCacheDir(), "car-" + path.replace('/', '-'));
        renew(path, f, maxAgeMs);
        try {
            if (f.exists()) return new String(readAll(new FileInputStream(f)), StandardCharsets.UTF_8);
        } catch (Exception ignored) { }
        try {
            return new String(readAll(ctx.getAssets().open("public/" + path)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    private void renew(String path, File f, long maxAgeMs) {
        if (f.exists() && System.currentTimeMillis() - f.lastModified() < maxAgeMs) return;
        ask(path, "https://evpark.si/" + path, d -> {
            if (d == null) return;
            if (f.exists() && Arrays.equals(d, readAll(new FileInputStream(f)))) { f.setLastModified(System.currentTimeMillis()); return; }
            new JSONObject(new String(d, StandardCharsets.UTF_8));  // a network's sign-in page is not our file
            File part = new File(f.getPath() + ".part");
            try (FileOutputStream o = new FileOutputStream(part)) { o.write(d); }
            if (!part.renameTo(f)) return;
            synchronized (this) {
                if (path.equals("tariffs.json")) tariffs = null;
                if (path.startsWith("stations/")) stations.remove(path.substring(9, path.length() - 5));
            }
            fresh();
        });
    }

    private synchronized List<St> load(String l) {
        String path = "stations/" + l + ".json";
        List<St> have = stations.get(l);
        if (have != null) {
            renew(path, new File(ctx.getCacheDir(), "car-" + path.replace('/', '-')), 86400000L);
            return have;
        }
        List<St> out = new ArrayList<>();
        try {
            String txt = data(path, 86400000L);
            if (txt == null) return out;
            JSONObject j = new JSONObject(txt);
            source.put(l, j.optString("src", ""));
            JSONArray ops = j.optJSONArray("ops"), s = j.getJSONArray("s"), pr = j.optJSONArray("pr");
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
                x.ownAc = own(pr, r.optInt(9, 0));
                x.ownDc = own(pr, r.optInt(10, 0));
                if (cheapDCEnabled()) x.dcLow = dcLow(pr, r);
                out.add(x);
            }
        } catch (Exception ignored) { }
        stations.put(l, out);
        return out;
    }

    /** The station's own price per kWh (index.html ownPr): place i of the file's price table, counted from 1; 0 when not published. */
    private static double own(JSONArray pr, int i) {
        JSONArray p = pr == null || i < 1 ? null : pr.optJSONArray(i - 1);
        return p == null ? 0 : p.optDouble(0, 0);
    }

    private static double amount(Object value) {
        double v = value instanceof Number ? ((Number) value).doubleValue() : 0;
        return v > 0 && v <= 100000 ? v : 0;
    }

    // pr is [upper, daily minimum, start fee, ...]. A broken reference must not fall back to a network rate.
    private static Double dcLow(JSONArray pr, JSONArray row) {
        if (row.isNull(10) || row.optDouble(10, -1) == 0) return null;
        double index = amount(row.opt(10));
        if (index < 1 || index != (int) index || pr == null) return 0.0;
        JSONArray p = pr.optJSONArray((int) index - 1);
        if (p == null || amount(p.opt(0)) == 0) return 0.0;
        return p.length() < 2 || p.optDouble(1, -1) == 0 ? amount(p.opt(0)) : amount(p.opt(1));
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
                // The nearest one's own price; another row of the same operator may add the kind it lacks
                if (hit.ownAc + hit.ownDc == 0) { hit.ownOp = s.op; hit.ownAc = s.ownAc; hit.ownDc = s.ownDc; }
                else if (hit.ownOp.equals(s.op)) {
                    if (hit.ownAc == 0) hit.ownAc = s.ownAc;
                    if (hit.ownDc == 0) hit.ownDc = s.ownDc;
                }
                continue;
            }
            if (out.size() >= n) {
                if (p[0] > out.get(out.size() - 1).dist + 0.2) break;
                continue;
            }
            Site x = new Site();
            x.lat = s.lat; x.lon = s.lon; x.dist = p[0]; x.name = s.name; x.pts = s.pts; x.dc = s.dc; x.kw = s.kw;
            if (!s.op.isEmpty()) x.ops.add(s.op);
            x.ownOp = s.op; x.ownAc = s.ownAc; x.ownDc = s.ownDc;
            out.add(x);
        }
        return out;
    }

    private final Set<String> noLive = new HashSet<>();

    /** The live file of this country has come, or it was asked for in vain */
    synchronized boolean liveKnown(String l) { return live.containsKey(l) || noLive.contains(l); }

    private void askLive(String l) {
        ask("live/" + l, "https://raw.githubusercontent.com/ugurbilgic06/Evpark-si/live/" + l + ".json", d -> {
            LiveFile nf = null;
            if (d != null) try {
                JSONObject j = new JSONObject(new String(d, StandardCharsets.UTF_8));
                nf = new LiveFile();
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
            } catch (Exception e) { nf = null; }
            synchronized (this) {
                noLive.add(l);
                if (nf != null) live.put(l, nf);
            }
            fresh();
        });
    }

    synchronized Live liveAt(String l, double lat, double lon) {
        if (!LIVE.contains(l)) return null;
        LiveFile f = live.get(l);
        if (f == null || System.currentTimeMillis() - f.fetched > 240000) askLive(l);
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

    private JSONObject tariff(String l) {
        try {
            if (tariffs == null || System.currentTimeMillis() - tariffsAt > 6 * 3600000L) {
                String t = data("tariffs.json", 6 * 3600000L);
                if (t != null) { tariffs = new JSONObject(t); tariffsAt = System.currentTimeMillis(); }
            }
            return tariffs == null ? null : tariffs.getJSONObject("countries").optJSONObject(l);
        } catch (Exception ignored) { return null; }
    }

    private static final class Offer {
        final St station;
        final double low, high, dist;
        Offer(St s, double low, double high, double dist) {
            this.station = s; this.low = low; this.high = high; this.dist = dist;
        }
    }

    /** One tariff snapshot. Only network lookup is shared by operator, never a price or a host match. */
    private final class DCPrices {
        final JSONObject ranges, rules;
        final JSONArray nets;
        final Map<String, JSONArray> networks = new HashMap<>();
        final String cur;
        final boolean suffix;

        DCPrices(String country, JSONObject c) {
            ranges = dcConfig.optJSONObject("ranges").optJSONObject(country);
            rules = dcConfig.optJSONObject("rules").optJSONObject(country);
            nets = c.optJSONArray("nets");
            cur = c.opt("cur") instanceof String ? c.optString("cur") : "";
            suffix = c.optInt("suffix", 0) != 0;
        }

        private JSONArray network(String op) {
            for (int i = 0; nets != null && i < nets.length(); i++) {
                JSONArray net = nets.optJSONArray(i);
                if (net == null) continue;
                String name = net.optString(0, "");
                JSONObject rule = rules == null ? null : rules.optJSONObject(name);
                if ((rule != null && op.equals(rule.opt("alias"))) || isNet(op, name)) return net;
            }
            return new JSONArray();
        }

        Offer quote(St s, double dist) {
            if (s.dc <= 0 || cur.isEmpty()) return null;
            double low, high;
            if (s.dcLow != null) { low = s.dcLow; high = s.ownDc; }
            else {
                JSONArray net = networks.computeIfAbsent(s.op, this::network);
                if (amount(net.opt(2)) == 0) return null;
                String name = net.optString(0, "");
                JSONObject rule = rules == null ? null : rules.optJSONObject(name);
                if (rule != null && rule.has("site") &&
                        !s.name.toLowerCase(Locale.ROOT).matches(rule.optString("site") + ".*")) return null;
                double through = rule == null ? 0 : rule.optDouble("through", 0);
                double lowThrough = rule == null ? 0 : rule.optDouble("lowThrough", 0);
                if ((through > 0 || lowThrough > 0) && !(s.kw > 0)) return null;
                JSONArray powers = rule == null ? null : rule.optJSONArray("powers");
                int endpoint = -1;
                if (powers != null) {
                    if (s.kw == powers.optDouble(0)) endpoint = 0;
                    else if (s.kw == powers.optDouble(1)) endpoint = 1;
                    else return null;
                }
                boolean lower = through > 0 && s.kw <= through;
                double v = amount(net.opt(lower ? 1 : 2));
                if (v == 0) return null;
                JSONArray p = lower ? rule.optJSONArray("prices") : ranges == null ? null : ranges.optJSONArray(name);
                // A changed 50 kW reference cannot establish a new 75 kW price.
                low = high = endpoint == 1 ? 0 : v;
                for (int j = 0; p != null && p.length() >= 2 && j < p.length(); j++) {
                    if (v != amount(p.opt(j))) continue;
                    low = amount(p.opt(0));
                    high = amount(p.opt(1));
                    if (endpoint >= 0) low = high = amount(p.opt(endpoint));
                    else if (lowThrough > 0 && s.kw <= lowThrough) high = low;
                    break;
                }
            }
            return low > 0 && low <= high && high <= 100000 ? new Offer(s, low, high, dist) : null;
        }

        String label(Offer a) {
            String value = (a.low == a.high ? "" : dcNumber(a.low, cur) + "–") + dcNumber(a.high, cur);
            return "DC " + money(value, cur, suffix) + "/kWh";
        }
    }

    /** Price each DC row before grouping or limiting. Keep the winning operator's own point, power and price together. */
    synchronized List<Site> cheapDC(String l, double lat, double lon, int n) {
        List<Site> out = new ArrayList<>();
        if (!cheapDCEnabled() || n <= 0) return out;
        JSONObject c = tariff(l);
        if (c == null) return out;
        DCPrices prices = new DCPrices(l, c);
        if (prices.cur.isEmpty()) return out;
        List<Offer> offers = new ArrayList<>();
        for (St s : load(l)) {
            if (s.dc <= 0) continue;
            double dist = km(lat, lon, s.lat, s.lon);
            if (!Double.isFinite(dist) || dist >= 50) continue;
            Offer offer = prices.quote(s, dist);
            if (offer != null) offers.add(offer);
        }
        // Upper price, then unrounded distance. Only now apply the host's place limit.
        offers.sort((a, b) -> a.high == b.high ? Double.compare(a.dist, b.dist) : Double.compare(a.high, b.high));
        for (Offer a : offers) {
            St s = a.station;
            boolean duplicate = false;
            for (Site x : out) if (km(x.lat, x.lon, s.lat, s.lon) <= 0.15) { duplicate = true; break; }
            if (duplicate) continue;
            Site x = new Site();
            x.lat = s.lat; x.lon = s.lon; x.dist = a.dist; x.name = s.name; x.pts = s.pts; x.dc = s.dc; x.kw = s.kw;
            if (!s.op.isEmpty()) x.ops.add(s.op);
            x.dcPrice = prices.label(a);
            out.add(x);
            if (out.size() == n) break;
        }
        return out;
    }

    /** {"Operator: AC x · DC y /kWh", "checked date"} from tariffs.json, or null when the operator is not in our list. Where the
     *  station's own price is published, that one, with null for the date and the name of the source. */
    synchronized String[] price(String l, Site s) {
        try {
            JSONObject c = tariff(l);
            if (c == null) return null;
            if (s.dcPrice != null) {
                // A refresh may change or withdraw both station and network rates.
                // Resolve the selected operator at this pin, not the new list winner.
                String op = s.ops.isEmpty() ? "" : s.ops.get(0);
                DCPrices prices = new DCPrices(l, c);
                for (St row : load(l)) {
                    if (row.lat != s.lat || row.lon != s.lon || row.kw != s.kw ||
                            !row.op.equals(op) || !row.name.equals(s.name)) continue;
                    Offer offer = prices.quote(row, s.dist);
                    if (offer == null) continue;
                    String price = prices.label(offer);
                    return row.dcLow == null ? new String[]{price, tariffs.optString("checked", "")}
                            : new String[]{price, null, source.getOrDefault(l, "")};
                }
                return null;
            }
            JSONArray nets = c.optJSONArray("nets");
            if (nets == null) return null;
            String cur = c.optString("cur", "");
            boolean suffix = c.optInt("suffix", 0) != 0;
            String mine = line(s.ownAc, s.ownDc, cur, suffix);
            if (mine != null) return new String[]{(s.ownOp.isEmpty() ? "" : s.ownOp + ": ") + mine, null, source.getOrDefault(l, "")};
            for (String op : s.ops) {
                for (int i = 0; i < nets.length(); i++) {
                    JSONArray n = nets.optJSONArray(i);
                    if (n == null) continue;
                    String name = n.optString(0, "");
                    if (!isNet(op, name)) continue;
                    String list = line(n.optDouble(1, 0), n.optDouble(2, 0), cur, suffix);
                    if (list != null) return new String[]{name + ": " + list, tariffs.optString("checked", "")};
                }
            }
        } catch (Exception ignored) { }
        return null;
    }

    private static String line(double ac, double dc, String cur, boolean suffix) {
        List<String> parts = new ArrayList<>();
        if (ac > 0) parts.add("AC " + fmt(ac, cur, suffix));
        if (dc > 0) parts.add("DC " + fmt(dc, cur, suffix));
        return parts.isEmpty() ? null : String.join(" · ", parts) + " /kWh";
    }

    private static String fmt(double v, String cur, boolean suffix) {
        // Like fx() and sym() on the phone: "0,54 €" in German, "€ 0,54" in Dutch, "€0.54" in English
        return money(v >= 100 ? String.valueOf(Math.round(v)) : String.format(Locale.ROOT, "%.2f", v), cur, suffix);
    }

    private static String dcNumber(double v, String cur) {
        int digits = cur.equals("¥") || cur.equals("₩") ? 0 : 2;
        BigDecimal p = BigDecimal.valueOf(v).setScale(4, RoundingMode.HALF_UP).stripTrailingZeros();
        return p.setScale(Math.max(digits, p.scale())).toPlainString();
    }

    private static String money(String n, String cur, boolean suffix) {
        String l = CarText.lang();
        if (l.matches("tr|de|es|fr|it|pt|nl|pl|ru")) n = n.replace('.', ',');
        return suffix || l.matches("de|es|fr|it|pt|pl|ru") ? n + "\u00a0" + cur : cur + ("nl".equals(l) ? "\u00a0" : "") + n;
    }
}
