package si.evpark.app.car;

import android.content.Context;
import android.util.JsonReader;
import android.util.JsonToken;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.InterruptedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.PriorityQueue;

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
        int pts, dc, order;
    }

    static final class Live { int f, b, o, df, dn; long at; String src; }

    static final class Result {
        final String country;
        final List<Site> sites = new ArrayList<>();
        Result(String country) { this.country = country; }
    }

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

    private final CarFiles files;

    CarData(Context c) { files = new CarFiles(c); }

    static double km(double a, double b, double c, double d) {
        double x = Math.toRadians(d - b) * Math.cos(Math.toRadians((a + c) / 2)), y = Math.toRadians(c - a);
        return Math.sqrt(x * x + y * y) * 6371;
    }

    static boolean hasLive(String l) { return LIVE.contains(l); }

    static boolean valid(double lat, double lon) {
        return Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    }

    private static List<String> countries(double lat, double lon) {
        List<String> keys = new ArrayList<>(CENTERS.keySet());
        keys.sort(Comparator.comparingDouble(l -> km(lat, lon, CENTERS.get(l)[0], CENTERS.get(l)[1])));
        return keys.subList(0, 2);
    }

    boolean offersLive(double lat, double lon) throws Exception {
        if (Collections.disjoint(countries(lat, lon), LIVE)) return false;
        return hasLive(find(lat, lon, 1, NearScreen.NEAR).country);
    }

    // The country feeds contain up to tens of thousands of rows. Keep only nearby
    // candidates, including room for the 150 m merges before taking the first 40.
    private static final int CANDIDATES = 1024;
    private static final Comparator<Site> BY_DISTANCE = Comparator.comparingDouble((Site s) -> s.dist)
            .thenComparingInt(s -> s.order);

    private static void endRow(JsonReader r) throws IOException {
        while (r.hasNext()) r.skipValue();
        r.endArray();
        if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
    }

    private static String label(String s) {
        return s.substring(0, Math.min(100, s.length())).replace('\n', ' ').replace('\r', ' ').trim();
    }

    private static List<Site> stations(InputStream in, double lat, double lon, boolean fast) throws IOException {
        JsonReader r = new JsonReader(new InputStreamReader(in, StandardCharsets.UTF_8));
        List<String> ops = new ArrayList<>();
        PriorityQueue<Site> near = new PriorityQueue<>(BY_DISTANCE.reversed());
        int validRows = 0;
        r.beginObject();
        while (r.hasNext()) {
            String field = r.nextName();
            if (field.equals("ops")) {
                r.beginArray();
                while (r.hasNext()) {
                    if (ops.size() >= 30000) throw new IOException("Too many operators");
                    ops.add(label(r.nextString()));
                }
                r.endArray();
            } else if (field.equals("s")) {
                r.beginArray();
                while (r.hasNext()) {
                    r.beginArray();
                    double a = r.nextDouble(), b = r.nextDouble();
                    if (!valid(a, b)) { endRow(r); continue; }
                    if (!r.hasNext()) throw new IOException("Incomplete station");
                    validRows++;
                    // A latitude difference of 0.45 degrees already exceeds 50 km.
                    if (Math.abs(a - lat) > .45) { endRow(r); continue; }
                    double dist = km(lat, lon, a, b);
                    if (dist >= 50 || (near.size() == CANDIDATES && dist >= near.peek().dist)) {
                        endRow(r);
                        continue;
                    }
                    Site s = new Site();
                    s.lat = a; s.lon = b; s.dist = dist; s.order = validRows;
                    s.kw = r.nextDouble();
                    s.pts = Math.max(1, r.nextInt());
                    int op = r.nextInt();
                    if (op >= 0 && op < ops.size() && !ops.get(op).isEmpty()) s.ops.add(ops.get(op));
                    if (r.peek() == JsonToken.NULL) { r.nextNull(); s.name = ""; }
                    else s.name = label(r.nextString());
                    s.dc = r.hasNext() && r.peek() != JsonToken.NULL ? r.nextInt() : (s.kw >= 50 ? s.pts : 0);
                    endRow(r);
                    if (fast && (s.dc <= 0 || s.kw < 50)) continue;
                    if (near.size() == CANDIDATES) near.poll();
                    near.add(s);
                }
                r.endArray();
            } else r.skipValue();
        }
        r.endObject();
        if (validRows == 0 || r.peek() != JsonToken.END_DOCUMENT) throw new IOException("Invalid stations");
        List<Site> out = new ArrayList<>(near);
        out.sort(BY_DISTANCE);
        return out;
    }

    /** Prefer the closest matching station in the two nearest countries. */
    Result find(double lat, double lon, int max, int mode) throws Exception {
        List<Site> near = null;
        String country = "";
        for (String l : countries(lat, lon)) {
            if (mode == NearScreen.FREE && !hasLive(l)) continue;
            List<Site> rows;
            try {
                rows = files.local("stations/" + l + ".json", 86400000L,
                        in -> stations(in, lat, lon, mode == NearScreen.FAST));
            } catch (Exception e) {
                if (Thread.currentThread().isInterrupted()) throw e;
                continue;
            }
            if (near == null || (!rows.isEmpty() && (near.isEmpty() || rows.get(0).dist < near.get(0).dist))) {
                country = l;
                near = rows;
            }
        }
        if (near == null && mode != NearScreen.FREE) throw new IOException("No station files");
        Result result = new Result(country);
        if (near == null || near.isEmpty()) return result;
        int n = mode == NearScreen.FREE ? 40 : max;
        for (Site s : near) {
            Site hit = null;
            for (Site o : result.sites) if (km(o.lat, o.lon, s.lat, s.lon) <= 0.15) { hit = o; break; }
            if (hit != null) {
                hit.pts += s.pts; hit.dc += s.dc; hit.kw = Math.max(hit.kw, s.kw);
                if (!s.ops.isEmpty() && !hit.ops.contains(s.ops.get(0))) hit.ops.add(s.ops.get(0));
                if (hit.name.isEmpty()) hit.name = s.name;
            } else if (result.sites.size() < n) result.sites.add(s);
            else if (s.dist > result.sites.get(n - 1).dist + 0.2) break;
        }
        if (mode != NearScreen.FREE) return result;
        Live[] status = live(country, result.sites);
        Result free = new Result(country);
        if (status != null) {
            for (int i = 0; i < status.length && free.sites.size() < max; i++)
                if (status[i].f > 0) free.sites.add(result.sites.get(i));
        }
        return free;
    }

    Live liveAt(String country, Site site) {
        if (!hasLive(country)) return null;
        Live[] status = live(country, Collections.singletonList(site));
        if (status == null) return null;
        Live x = status[0];
        return x.f + x.b + x.o > 0 ? x : null;
    }

    /** Scan one snapshot, accumulating only the places on this screen. */
    private Live[] live(String country, List<Site> sites) {
        return files.live(country, in -> {
            JsonReader r = new JsonReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            Live[] out = new Live[sites.size()];
            for (int i = 0; i < out.length; i++) out[i] = new Live();
            String src = "";
            long at = 0;
            boolean found = false;
            r.beginObject();
            while (r.hasNext()) {
                String field = r.nextName();
                if (field.equals("d")) at = Instant.parse(r.nextString()).toEpochMilli();
                else if (field.equals("src")) src = label(r.nextString());
                else if (field.equals("p")) {
                    r.beginArray();
                    while (r.hasNext()) {
                        r.beginArray();
                        double a = r.nextDouble(), b = r.nextDouble();
                        int[] counts = null;
                        for (int i = 0; i < sites.size(); i++) {
                            Site s = sites.get(i);
                            if (Math.abs(a - s.lat) > .002 || km(s.lat, s.lon, a, b) > .15) continue;
                            if (counts == null) {
                                counts = new int[6];
                                for (int j = 0; j < counts.length; j++) counts[j] = r.nextInt();
                            }
                            Live x = out[i];
                            x.f += counts[0]; x.b += counts[1]; x.o += counts[2];
                            x.df += counts[4]; x.dn += counts[5];
                        }
                        endRow(r);
                    }
                    r.endArray();
                    found = true;
                } else r.skipValue();
            }
            r.endObject();
            long age = System.currentTimeMillis() - at;
            if (!found || age < 0 || age > 3 * 3600000L || r.peek() != JsonToken.END_DOCUMENT) return null;
            for (Live x : out) { x.at = at; x.src = src; }
            return out;
        });
    }

    private static String norm(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9ğüşıöçé]+", " ").trim();
    }

    /** {"Operator: AC x · DC y /kWh", "checked date"} from tariffs.json, or null when the operator is not in our list. */
    String[] price(String l, List<String> ops) {
        if (ops.isEmpty()) return null;
        try {
            JSONObject tariffs = files.local("tariffs.json", 6 * 3600000L, in -> {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                int n;
                while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
                JSONObject j = new JSONObject(out.toString("UTF-8"));
                return j.optJSONObject("countries") != null ? j : null;
            });
            if (tariffs == null) return null;
            JSONObject c = tariffs.getJSONObject("countries").optJSONObject(l);
            if (c == null) return null;
            JSONArray nets = c.optJSONArray("nets");
            if (nets == null) return null;
            String cur = c.optString("cur", "");
            boolean suffix = c.optInt("suffix", 0) != 0;
            for (String op : ops) {
                String o = norm(op);
                if (o.isEmpty()) continue;
                String first = o.split(" ")[0];
                for (int i = 0; i < nets.length(); i++) {
                    JSONArray n = nets.optJSONArray(i);
                    if (n == null) continue;
                    String name = n.optString(0, ""), w = norm(name).split(" ")[0];
                    if (w.isEmpty() || !(o.equals(w) || first.equals(w) || o.startsWith(w))) continue;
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
