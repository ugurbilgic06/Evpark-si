package si.evpark.app.car;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** A route with its maneuvers placed along the line (navParse, navSnap, navRemT and navCamsFit in index.html; CarNav.swift on iPhone). */
final class NavRoute {
    static final class Step {
        double at;
        final String type, mod, name, ref;
        final int exit;
        final double dur;

        Step(double at, String type, String mod, int exit, String name, String ref, double dur) {
            this.at = at;
            this.type = type;
            this.mod = mod;
            this.exit = exit;
            this.name = name;
            this.ref = ref;
            this.dur = dur;
        }
    }

    static final class Snap {
        double d = 1e9, at, la, lo, b;
        int i;
    }

    static final class Cam {
        final double at, la, lo;
        String ms;

        Cam(double at, String ms, double la, double lo) {
            this.at = at;
            this.ms = ms;
            this.la = la;
            this.lo = lo;
        }
    }

    final double[] la, lo, cum;
    final List<Step> st;
    final double dist;
    final int stopIndex;

    private NavRoute(double[] la, double[] lo, double[] cum, List<Step> st, int stopIndex) {
        this.la = la;
        this.lo = lo;
        this.cum = cum;
        this.st = st;
        this.stopIndex = stopIndex;
        dist = cum[cum.length - 1];
    }

    int size() { return la.length; }

    double duration() { return time(0, dist); }

    // navZoom/navBend: zoom levels relative to the speed and the driver's own setting.
    double approach(int step, int si, double along, double speed) {
        Step s = st.get(step);
        double near = speed > 25 ? 700 : speed > 14 ? 350 : 160;
        if (s.at - along < near && !s.type.matches("arrive|depart|new name") && !s.mod.equals("straight")
                && (!s.type.equals("continue") || s.mod.matches(".*(left|right|uturn).*"))) return 1;
        double end = along + Math.max(150, speed * 10), prev = -1, sum = 0;
        for (int i = si; i + 1 < size() && cum[i] < end; i++) {
            if (cum[i + 1] - cum[i] < 5) continue;
            double b = bearing(la[i], lo[i], la[i + 1], lo[i + 1]);
            if (prev >= 0) sum += Math.abs((b - prev + 540) % 360 - 180);
            prev = b;
        }
        return sum > 40 ? 0.6 : 0;
    }

    /** Metres between two points (the same short-distance sum as nvM in index.html) */
    static double m(double la1, double lo1, double la2, double lo2) {
        double x = (lo2 - lo1) * Math.cos((la1 + la2) * Math.PI / 360), y = la2 - la1;
        return Math.sqrt(x * x + y * y) * 111195;
    }

    static double bearing(double la1, double lo1, double la2, double lo2) {
        double k = Math.PI / 180;
        double y = Math.sin((lo2 - lo1) * k) * Math.cos(la2 * k);
        double x = Math.cos(la1 * k) * Math.sin(la2 * k) - Math.sin(la1 * k) * Math.cos(la2 * k) * Math.cos((lo2 - lo1) * k);
        return (Math.atan2(y, x) / k + 360) % 360;
    }

    /** Encoded polyline (precision 6 for Valhalla, 5 for OSRM) as {lat, lon} pairs */
    static List<double[]> polyline(String s, double f) {
        List<double[]> out = new ArrayList<>();
        int i = 0, la = 0, lo = 0, n = s.length();
        while (i < n) {
            int[] r = new int[2];
            for (int j = 0; j < 2; j++) {
                int sh = 0, v = 0, c = 32;
                while (c >= 32 && i < n) {
                    c = s.charAt(i++) - 63;
                    v |= (c & 31) << sh;
                    sh += 5;
                }
                r[j] = (v & 1) != 0 ? ~(v >> 1) : v >> 1;
            }
            la += r[0];
            lo += r[1];
            out.add(new double[]{la / f, lo / f});
        }
        return out;
    }

    /** st.get(i).at is how far along the route maneuver i is */
    static NavRoute parse(JSONObject o, String kind, CarState.Fav via) {
        JSONArray routes = o.optJSONArray("routes");
        JSONObject r = routes == null ? null : routes.optJSONObject(0);
        if (r == null) return null;
        List<double[]> co = new ArrayList<>();
        Object geo = r.opt("geometry");
        if (geo instanceof JSONObject) {
            JSONArray cs = ((JSONObject) geo).optJSONArray("coordinates");
            for (int i = 0; cs != null && i < cs.length(); i++) {
                JSONArray p = cs.optJSONArray(i);
                if (p == null || p.length() < 2) continue;
                double a = p.optDouble(1, Double.NaN), b = p.optDouble(0, Double.NaN);
                if (!Double.isNaN(a) && !Double.isNaN(b)) co.add(new double[]{a, b});
            }
        } else if (geo instanceof String) {
            co = polyline((String) geo, kind.equals("valhalla") ? 1e6 : 1e5);
        }
        int n = co.size();
        if (n < 2) return null;
        double[] la = new double[n], lo = new double[n], cum = new double[n];
        for (int i = 0; i < n; i++) {
            la[i] = co.get(i)[0];
            lo[i] = co.get(i)[1];
            if (i > 0) cum[i] = cum[i - 1] + m(la[i - 1], lo[i - 1], la[i], lo[i]);
        }
        double tot = cum[n - 1], rd = r.optDouble("distance", 0), sc = rd > 0 ? tot / rd : 1, S = 0;
        int p = 0, stopIndex = -1;
        List<Step> st = new ArrayList<>();
        JSONArray legs = r.optJSONArray("legs");
        for (int g = 0; legs != null && g < legs.length(); g++) {
            JSONObject lg = legs.optJSONObject(g);
            JSONArray steps = lg == null ? null : lg.optJSONArray("steps");
            for (int q = 0; steps != null && q < steps.length(); q++) {
                JSONObject s = steps.optJSONObject(q);
                if (s == null) continue;
                JSONObject mv = s.optJSONObject("maneuver");
                if (mv == null) mv = new JSONObject();
                double e = S * sc, bd = 1e9;
                int bi = -1;
                while (p < n - 1 && cum[p] < e - 400) p++;
                JSONArray l = mv.optJSONArray("location");
                boolean hasLoc = l != null && l.length() >= 2;
                double lla = hasLoc ? l.optDouble(1) : 0, llo = hasLoc ? l.optDouble(0) : 0;
                for (int k = p; k < n && cum[k] <= e + 400; k++) {
                    double d = hasLoc ? m(la[k], lo[k], lla, llo) : Math.abs(cum[k] - e);
                    if (d < bd || (d == bd && bi >= 0 && Math.abs(cum[k] - e) < Math.abs(cum[bi] - e))) {
                        bd = d;
                        bi = k;
                    }
                }
                double a = bi < 0 ? Math.min(e, tot) : cum[bi];
                if (!st.isEmpty() && a < st.get(st.size() - 1).at) a = st.get(st.size() - 1).at;
                S += s.optDouble("distance", 0);
                String type = mv.optString("type", "turn");
                if (type.equals("arrive") && g + 1 < legs.length()) {
                    if (g != 0 || via == null || bi < 0 || !hasLoc
                            || !(m(lla, llo, via.lat, via.lon) <= 500 && m(la[bi], lo[bi], via.lat, via.lon) <= 500)) return null;
                    stopIndex = bi;
                    type = "stop";
                }
                st.add(new Step(a, type, mv.optString("modifier", ""), mv.optInt("exit", 0),
                        s.optString("name", ""), s.optString("ref", ""), s.optDouble("duration", 0)));
            }
        }
        // Always a start and an arrival, so the step before the current one exists
        if (st.isEmpty() || st.size() == 1 && st.get(0).type.equals("arrive")) st.add(0, new Step(0, "depart", "", 0, "", "", r.optDouble("duration", 0)));
        if (!st.get(st.size() - 1).type.equals("arrive")) st.add(new Step(tot, "arrive", "", 0, "", "", 0));
        if (via != null && stopIndex < 0) return null;
        return new NavRoute(la, lo, cum, st, stopIndex);
    }

    /** Where you are on the route: the nearest point of the line just around the last one, or anywhere when you have left it */
    Snap snap(double pla, double plo, int si, int legStart, boolean pending, double lim) {
        Snap best = new Snap();
        best.la = pla;
        best.lo = plo;
        int end = pending ? stopIndex : size() - 1;
        if (end == 0) {
            best.la = la[0];
            best.lo = lo[0];
            best.d = m(pla, plo, la[0], lo[0]);
            return best;
        }
        scan(best, pla, plo, Math.max(legStart, si - 2), end, lim);
        if (best.d > 100) scan(best, pla, plo, legStart, end, Double.POSITIVE_INFINITY);
        return best;
    }

    private void scan(Snap best, double pla, double plo, int a, int end, double lim) {
        double kx = Math.cos(pla * Math.PI / 180) * 111195;
        for (int i = a; i < end && cum[i] <= lim; i++) {
            double ax = (lo[i] - plo) * kx, ay = (la[i] - pla) * 111195;
            double dx = (lo[i + 1] - lo[i]) * kx, dy = (la[i + 1] - la[i]) * 111195;
            double L = dx * dx + dy * dy, t = L > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
            double d = Math.hypot(ax + t * dx, ay + t * dy);
            if (d < best.d) {
                best.d = d;
                best.i = i;
                best.at = cum[i] + t * (cum[i + 1] - cum[i]);
                best.la = la[i] + t * (la[i + 1] - la[i]);
                best.lo = lo[i] + t * (lo[i + 1] - lo[i]);
                best.b = bearing(la[i], lo[i], la[i + 1], lo[i + 1]);
            }
        }
    }

    /** Driving time between two points of the route, from the time of each step (navRemT in index.html) */
    double time(double a0, double b0) {
        double t = 0;
        for (int i = 0; i < st.size(); i++) {
            double a = st.get(i).at, b = i + 1 < st.size() ? st.get(i + 1).at : dist;
            double lo = Math.max(a, a0), hi = Math.min(b, b0);
            if (hi > lo && b > a) t += st.get(i).dur * (hi - lo) / (b - a);
        }
        return t;
    }

    /** The point the given distance along the route, with the road's bearing there (for the test drive) */
    double[] at(double d) {
        int i = 0;
        while (i < cum.length - 2 && cum[i + 1] < d) i++;
        double seg = cum[i + 1] - cum[i], t = seg > 0 ? Math.max(0, Math.min(1, (d - cum[i]) / seg)) : 0;
        return new double[]{la[i] + t * (la[i + 1] - la[i]), lo[i] + t * (lo[i + 1] - lo[i]), bearing(la[i], lo[i], la[i + 1], lo[i + 1])};
    }

    /** Speed cameras on the route; two within 100 m of each other (two on one pole) are one warning. list: {lat, lon} and the limit */
    List<Cam> cams(List<double[]> pts, List<String> ms) {
        double lo0 = 180, la0 = 90, lo1 = -180, la1 = -90;
        for (int i = 0; i < la.length; i++) {
            lo0 = Math.min(lo0, lo[i]);
            la0 = Math.min(la0, la[i]);
            lo1 = Math.max(lo1, lo[i]);
            la1 = Math.max(la1, la[i]);
        }
        List<Cam> out = new ArrayList<>();
        for (int c = 0; c < pts.size(); c++) {
            double cla = pts.get(c)[0], clo = pts.get(c)[1];
            if (clo < lo0 - 0.01 || clo > lo1 + 0.01 || cla < la0 - 0.01 || cla > la1 + 0.01) continue;
            double kx = Math.cos(cla * Math.PI / 180) * 111195, best = 1e9, at = 0;
            for (int i = 0; i < la.length - 1; i++) {
                if (Math.min(lo[i], lo[i + 1]) - clo > 0.004 || clo - Math.max(lo[i], lo[i + 1]) > 0.004
                        || Math.min(la[i], la[i + 1]) - cla > 0.003 || cla - Math.max(la[i], la[i + 1]) > 0.003) continue;
                double ax = (lo[i] - clo) * kx, ay = (la[i] - cla) * 111195;
                double dx = (lo[i + 1] - lo[i]) * kx, dy = (la[i + 1] - la[i]) * 111195;
                double L = dx * dx + dy * dy, t = L > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
                double d = Math.hypot(ax + t * dx, ay + t * dy);
                if (d < best) {
                    best = d;
                    at = cum[i] + t * (cum[i + 1] - cum[i]);
                }
            }
            if (best < 25) out.add(new Cam(at, ms.get(c), cla, clo));
        }
        out.sort((x, y) -> Double.compare(x.at, y.at));
        List<Cam> merged = new ArrayList<>();
        for (Cam c : out) {
            Cam prev = merged.isEmpty() ? null : merged.get(merged.size() - 1);
            if (prev != null && c.at - prev.at < 100) {
                if (prev.ms.isEmpty()) prev.ms = c.ms;
                continue;
            }
            merged.add(c);
        }
        return merged;
    }
}
