package si.evpark.app.car;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * A route from our server with an optional stop. NO_ROUTE: the server's map does not cover this trip (a 4xx answer, or a route that ends more than 500 m short).
 */
final class NavRouter {
    static final int OK = 0, NO_ROUTE = 1, FAILED = 2;

    interface Done { void done(NavRoute r, int err); }

    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private NavRouter() { }

    static void request(Context c, double fla, double flo, double tla, double tlo, Double heading, CarState.Fav via, Done done) {
        request(c, fla, flo, tla, tlo, heading, via, null, false, done);
    }

    static void request(Context c, double fla, double flo, double tla, double tlo, Double heading, CarState.Fav via, List<NavRoute> options, boolean wide, Done done) {
        String base = CarState.routeURL(c), kind = CarState.routeKind(c);
        IO.execute(() -> {
            NavRoute route = null;
            int err = FAILED;
            HttpURLConnection h = null;
            try {
                String url;
                if (kind.equals("osrm")) {
                    url = base + "/route/v1/driving/" + flo + "," + fla + ";" + (via == null ? "" : via.lon + "," + via.lat + ";") + tlo + "," + tla + "?overview=full&geometries=geojson&steps=true"
                            + (options != null ? "&alternatives=2" : "")
                            + (heading != null ? "&bearings=" + Math.round(heading) + (via == null ? ",60;" : ",60;;") : "");
                } else {
                    JSONObject a = new JSONObject().put("lat", fla).put("lon", flo).put("search_cutoff", 2000);
                    if (heading != null) a.put("heading", Math.round(heading)).put("heading_tolerance", 60);
                    JSONObject b = new JSONObject().put("lat", tla).put("lon", tlo).put("search_cutoff", 2000);
                    JSONArray locations = new JSONArray().put(a);
                    if (via != null) locations.put(new JSONObject().put("lat", via.lat).put("lon", via.lon).put("search_cutoff", 2000));
                    locations.put(b);
                    if (wide) for (int i = 0; i < locations.length(); i++) locations.getJSONObject(i).put("radius", 60);
                    JSONObject q = new JSONObject().put("locations", locations).put("costing", "auto")
                            .put("format", "osrm").put("shape_format", "geojson").put("units", "kilometers");
                    if (options != null) q.put("alternates", 2);
                    url = base + "/route?json=" + URLEncoder.encode(q.toString(), "UTF-8");
                }
                h = (HttpURLConnection) new URL(url).openConnection();
                h.setConnectTimeout(12000);
                h.setReadTimeout(12000);
                h.setUseCaches(false);
                int code = h.getResponseCode();
                if (code >= 400 && code < 500 && code != 429) {
                    err = NO_ROUTE;
                    if (!wide && code == 400 && kind.equals("valhalla") && h.getErrorStream() != null) {
                        try {
                            if ("NoRoute".equals(new JSONObject(read(h.getErrorStream())).optString("code"))) {
                                request(c, fla, flo, tla, tlo, heading, via, options, true, done);
                                return;
                            }
                        } catch (Exception ignored) { }
                    }
                } else if (code == 200) {
                    JSONObject json = new JSONObject(read(h.getInputStream()));
                    NavRoute r = NavRoute.parse(json, kind, via);
                    if (r != null) {
                        int last = r.size() - 1;
                        if (NavRoute.m(r.la[last], r.lo[last], tla, tlo) > 500) err = NO_ROUTE;
                        else {
                            route = r;
                            err = OK;
                            if (options != null) {
                                options.add(r);
                                JSONArray routes = json.getJSONArray("routes");
                                for (int i = 1; i < Math.min(3, routes.length()); i++) {
                                    try {
                                        JSONObject one = new JSONObject().put("routes", new JSONArray().put(routes.get(i)));
                                        NavRoute other = NavRoute.parse(one, kind, via);
                                        if (other == null) continue;
                                        int end = other.size() - 1;
                                        if (NavRoute.m(other.la[end], other.lo[end], tla, tlo) <= 500) options.add(other);
                                    } catch (Exception ignored) { }
                                }
                                options.sort((a, b) -> Double.compare(a.duration(), b.duration()));
                                route = options.get(0);
                            }
                        }
                    }
                }
            } catch (Exception ignored) {
                err = FAILED;
            } finally {
                if (h != null) h.disconnect();
            }
            final NavRoute fr = route;
            final int fe = err;
            MAIN.post(() -> done.done(fr, fe));
        });
    }

    /** The phone's route, handed over with its trip (null: it cannot be read) */
    static void handed(Context c, String s, CarState.Fav via, Done done) {
        String kind = CarState.routeKind(c);
        IO.execute(() -> {
            NavRoute r = null;
            try {
                r = NavRoute.parse(new JSONObject(s), kind, via);
            } catch (Exception ignored) { }
            final NavRoute fr = r;
            MAIN.post(() -> done.done(fr, fr == null ? FAILED : OK));
        });
    }

    static String read(InputStream in) throws Exception {
        try (InputStream i = in) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            int n;
            while ((n = i.read(buf)) > 0) o.write(buf, 0, n);
            return new String(o.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
