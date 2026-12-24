package si.evpark.app.car;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RectF;

import androidx.car.app.model.CarColor;
import androidx.car.app.model.CarIcon;
import androidx.core.graphics.drawable.IconCompat;

import java.util.HashMap;
import java.util.Map;

/** Pictures for the car screen, drawn white on transparent: maneuver arrows, the map buttons and the position puck. */
final class NavIcons {
    private static final int S = 128;
    private static final Map<String, Bitmap> CACHE = new HashMap<>();

    private NavIcons() { }

    static CarIcon icon(Bitmap b) { return new CarIcon.Builder(IconCompat.createWithBitmap(b)).build(); }

    /** For buttons: the car tints them to suit its theme */
    static CarIcon button(Bitmap b) { return new CarIcon.Builder(IconCompat.createWithBitmap(b)).setTint(CarColor.DEFAULT).build(); }

    private static Paint stroke(float w) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(Color.WHITE);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(w);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        return p;
    }

    private static Paint fill() {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(Color.WHITE);
        p.setStyle(Paint.Style.FILL);
        return p;
    }

    /** Filled arrowhead with its tip at (x, y), pointing along angle a (degrees, 0 = up, clockwise) */
    private static void head(Canvas c, float x, float y, double a, float len, float half) {
        double r = Math.toRadians(a), dx = Math.sin(r), dy = -Math.cos(r);
        float bx = (float) (x - dx * len), by = (float) (y - dy * len);
        Path p = new Path();
        p.moveTo(x, y);
        p.lineTo((float) (bx - dy * half), (float) (by + dx * half));
        p.lineTo((float) (bx + dy * half), (float) (by - dx * half));
        p.close();
        c.drawPath(p, fill());
    }

    /** A stem up from the bottom, then a bend by angle a (degrees; negative = left) ending in an arrowhead */
    private static Bitmap turn(double a) {
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        float px = 64, py = 70;
        double r = Math.toRadians(a);
        float len = Math.abs(a) > 100 ? 34 : 40;
        float ex = (float) (px + Math.sin(r) * len), ey = (float) (py - Math.cos(r) * len);
        Path p = new Path();
        p.moveTo(64, 118);
        p.lineTo(px, py);
        p.lineTo(ex, ey);
        c.drawPath(p, stroke(14));
        head(c, (float) (ex + Math.sin(r) * 22), (float) (ey - Math.cos(r) * 22), a, 30, 22);
        return b;
    }

    private static Bitmap uturn() {
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Path p = new Path();
        p.moveTo(84, 118);
        p.lineTo(84, 52);
        p.arcTo(new RectF(44, 32, 84, 72), 0, -180, false);
        p.lineTo(44, 74);
        c.drawPath(p, stroke(14));
        head(c, 44, 106, 180, 30, 22);
        return b;
    }

    private static Bitmap roundabout() {
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawCircle(64, 60, 22, stroke(11));
        Path p = new Path();
        p.moveTo(64, 120);
        p.lineTo(64, 82);
        c.drawPath(p, stroke(14));
        Path q = new Path();
        q.moveTo(80, 44);
        q.lineTo(96, 28);
        c.drawPath(q, stroke(14));
        head(c, 110, 14, 45, 28, 20);
        return b;
    }

    private static Bitmap pin() {
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Path p = new Path();
        p.moveTo(64, 120);
        p.lineTo(36, 64);
        p.arcTo(new RectF(34, 18, 94, 78), 160, 220, false);
        p.close();
        c.drawPath(p, fill());
        Paint hole = new Paint(Paint.ANTI_ALIAS_FLAG);
        hole.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.CLEAR));
        c.drawCircle(64, 48, 11, hole);
        return b;
    }

    /** The maneuver's picture on the guidance card, in the notification and on the car's instrument cluster */
    static synchronized Bitmap maneuver(NavRoute.Step s) {
        String t = s.type, m = s.mod, key;
        if (t.equals("arrive") || t.equals("stop")) key = "pin";
        else if (t.startsWith("roundabout") || t.startsWith("rotary") || t.startsWith("exit r")) key = "ring";
        else if (m.equals("uturn")) key = "u";
        else if (m.equals("sharp left")) key = "-135";
        else if (m.equals("sharp right")) key = "135";
        else if (m.equals("left")) key = "-90";
        else if (m.equals("right")) key = "90";
        else if (m.equals("slight left")) key = "-45";
        else if (m.equals("slight right")) key = "45";
        else key = "0";
        Bitmap b = CACHE.get(key);
        if (b == null) {
            switch (key) {
                case "pin": b = pin(); break;
                case "ring": b = roundabout(); break;
                case "u": b = uturn(); break;
                default: b = turn(Double.parseDouble(key)); break;
            }
            CACHE.put(key, b);
        }
        return b;
    }

    private static synchronized Bitmap cached(String key) { return CACHE.get(key); }

    private static synchronized Bitmap keep(String key, Bitmap b) {
        CACHE.put(key, b);
        return b;
    }

    static Bitmap search() {
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawCircle(54, 54, 32, stroke(12));
        c.drawLine(78, 78, 106, 106, stroke(12));
        return b;
    }

    static Bitmap dimension(boolean flat) {
        String label = (flat ? "2" : "3") + ("tr".equals(CarText.lang()) ? "B" : "D");
        Bitmap b = cached(label);
        if (b != null) return b;
        b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Paint p = fill();
        p.setTextAlign(Paint.Align.CENTER);
        p.setFakeBoldText(true);
        p.setTextSize(76);
        new Canvas(b).drawText(label, 64, 91, p);
        return keep(label, b);
    }

    static Bitmap plus() {
        Bitmap b = cached("plus");
        if (b != null) return b;
        b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawLine(64, 30, 64, 98, stroke(14));
        c.drawLine(30, 64, 98, 64, stroke(14));
        return keep("plus", b);
    }

    static Bitmap minus() {
        Bitmap b = cached("minus");
        if (b != null) return b;
        b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        new Canvas(b).drawLine(30, 64, 98, 64, stroke(14));
        return keep("minus", b);
    }

    static Bitmap close() {
        Bitmap b = cached("close");
        if (b != null) return b;
        b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawLine(38, 38, 90, 90, stroke(13));
        c.drawLine(90, 38, 38, 90, stroke(13));
        return keep("close", b);
    }

    /** Recentre: a target */
    static Bitmap locate() {
        Bitmap b = cached("locate");
        if (b != null) return b;
        b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawCircle(64, 64, 32, stroke(10));
        c.drawCircle(64, 64, 13, fill());
        c.drawLine(64, 12, 64, 30, stroke(10));
        c.drawLine(64, 98, 64, 116, stroke(10));
        c.drawLine(12, 64, 30, 64, stroke(10));
        c.drawLine(98, 64, 116, 64, stroke(10));
        return keep("locate", b);
    }

    /** The voice on (sound waves) or muted (a cross) */
    static Bitmap speaker(boolean on) {
        String key = on ? "spk1" : "spk0";
        Bitmap b = cached(key);
        if (b != null) return b;
        b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Path p = new Path();
        p.moveTo(18, 48);
        p.lineTo(40, 48);
        p.lineTo(66, 24);
        p.lineTo(66, 104);
        p.lineTo(40, 80);
        p.lineTo(18, 80);
        p.close();
        c.drawPath(p, fill());
        if (on) {
            c.drawArc(new RectF(58, 40, 90, 88), -50, 100, false, stroke(9));
            c.drawArc(new RectF(56, 22, 112, 106), -50, 100, false, stroke(9));
        } else {
            c.drawLine(82, 48, 110, 80, stroke(10));
            c.drawLine(110, 48, 82, 80, stroke(10));
        }
        return keep(key, b);
    }

    /** A favourite in the chargers list */
    static Bitmap star() {
        Bitmap b = cached("star");
        if (b != null) return b;
        b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Path p = new Path();
        for (int i = 0; i < 10; i++) {
            double r = i % 2 == 0 ? 54 : 22, a = Math.toRadians(-90 + i * 36);
            float x = (float) (64 + Math.cos(a) * r), y = (float) (68 + Math.sin(a) * r);
            if (i == 0) p.moveTo(x, y);
            else p.lineTo(x, y);
        }
        p.close();
        new Canvas(b).drawPath(p, fill());
        return keep("star", b);
    }

    /** A speed camera alert */
    static Bitmap camera() {
        Bitmap b = cached("cam");
        if (b != null) return b;
        b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawRoundRect(new RectF(14, 38, 114, 106), 14, 14, fill());
        c.drawRect(new RectF(44, 24, 84, 40), fill());
        Paint hole = new Paint(Paint.ANTI_ALIAS_FLAG);
        hole.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.CLEAR));
        c.drawCircle(64, 72, 22, hole);
        c.drawCircle(64, 72, 12, fill());
        return keep("cam", b);
    }

    /** You on the map: a blue disc with a white border and an arrow the way you drive */
    static Bitmap puck() {
        Bitmap b = cached("puck");
        if (b != null) return b;
        int s = 96;
        b = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        // 48 dp on the car's map whatever the phone's own density is (a new bitmap takes the phone's, and the marker came out tiny)
        b.setDensity(320);
        Canvas c = new Canvas(b);
        Paint blue = new Paint(Paint.ANTI_ALIAS_FLAG);
        blue.setColor(Color.rgb(0x2F, 0x6B, 0xFF));
        c.drawCircle(48, 48, 40, fill());
        c.drawCircle(48, 48, 33, blue);
        Path p = new Path();
        p.moveTo(48, 22);
        p.lineTo(66, 66);
        p.lineTo(48, 56);
        p.lineTo(30, 66);
        p.close();
        c.drawPath(p, fill());
        return keep("puck", b);
    }
}
