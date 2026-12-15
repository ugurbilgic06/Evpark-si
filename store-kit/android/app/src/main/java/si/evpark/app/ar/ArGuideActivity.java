package si.evpark.app.ar;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;
import com.google.ar.core.ArCoreApk;
import com.google.ar.core.Config;
import com.google.ar.core.Coordinates2d;
import com.google.ar.core.Earth;
import com.google.ar.core.Frame;
import com.google.ar.core.GeospatialPose;
import com.google.ar.core.Session;
import com.google.ar.core.TrackingState;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.List;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Camera guide with ARCore Geospatial: Google's street imagery fixes the phone's position and heading to a few metres
 * and degrees, so the names of the places the page sent sit on the buildings the camera is looking at.
 */
public class ArGuideActivity extends Activity implements GLSurfaceView.Renderer {
    private static final class Place { String n, x; double la, lo; TextView tag; }

    private GLSurfaceView gl;
    private FrameLayout root;
    private TextView status, card;
    private Session session;
    private final List<Place> places = new ArrayList<>();
    private int tex, prog;
    private FloatBuffer quad, uv;
    private boolean asked;
    private long lastUi;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        root = new FrameLayout(this);
        gl = new GLSurfaceView(this);
        gl.setPreserveEGLContextOnPause(true);
        gl.setEGLContextClientVersion(2);
        gl.setRenderer(this);
        gl.setRenderMode(GLSurfaceView.RENDERMODE_CONTINUOUSLY);
        root.addView(gl);
        status = pill(getIntent().getStringExtra("hint"), 0xCC0B0D10, Color.WHITE);
        FrameLayout.LayoutParams sp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        sp.topMargin = dp(48);
        root.addView(status, sp);
        Button close = new Button(this);
        close.setText("×");
        close.setTextSize(22);
        close.setOnClickListener(v -> finish());
        FrameLayout.LayoutParams cp = new FrameLayout.LayoutParams(dp(56), dp(56), Gravity.TOP | Gravity.END);
        cp.topMargin = dp(40); cp.rightMargin = dp(12);
        root.addView(close, cp);
        card = pill("", 0xF2FFFFFF, 0xFF0B0D10);
        card.setVisibility(View.GONE);
        card.setOnClickListener(v -> v.setVisibility(View.GONE));
        FrameLayout.LayoutParams kp = new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM);
        kp.setMargins(dp(14), 0, dp(14), dp(28));
        root.addView(card, kp);
        setContentView(root);
        try {
            JSONArray a = new JSONArray(getIntent().getStringExtra("places"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i); Place p = new Place();
                p.n = o.optString("n"); p.x = o.optString("x"); p.la = o.optDouble("la"); p.lo = o.optDouble("lo");
                if (Double.isNaN(p.la) || p.n.isEmpty()) continue;
                p.tag = pill(p.n, 0xC70B0D10, Color.WHITE);
                p.tag.setVisibility(View.GONE);
                final Place pl = p;
                p.tag.setOnClickListener(v -> { card.setText(pl.n + (pl.x.isEmpty() ? "" : "\n\n" + pl.x)); card.setVisibility(View.VISIBLE); });
                root.addView(p.tag, new FrameLayout.LayoutParams(-2, -2));
                places.add(p);
            }
        } catch (Exception ignored) {}
    }

    private TextView pill(String t, int bg, int fg) {
        TextView v = new TextView(this);
        v.setText(t); v.setTextColor(fg); v.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        v.setPadding(dp(12), dp(8), dp(12), dp(8));
        GradientDrawable d = new GradientDrawable(); d.setColor(bg); d.setCornerRadius(dp(14)); d.setStroke(dp(1), 0xFFF5B800);
        v.setBackground(d);
        return v;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    @Override
    protected void onResume() {
        super.onResume();
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            if (!asked) { asked = true; requestPermissions(new String[]{Manifest.permission.CAMERA, Manifest.permission.ACCESS_FINE_LOCATION}, 1); }
            return;
        }
        try {
            if (session == null) {
                if (ArCoreApk.getInstance().requestInstall(this, true) == ArCoreApk.InstallStatus.INSTALL_REQUESTED) return;
                session = new Session(this);
                if (!session.isGeospatialModeSupported(Config.GeospatialMode.ENABLED)) { status.setText("ARCore Geospatial is not supported on this phone."); return; }
                Config c = session.getConfig();
                c.setGeospatialMode(Config.GeospatialMode.ENABLED);
                c.setFocusMode(Config.FocusMode.AUTO);
                session.configure(c);
            }
            session.resume();
            gl.onResume();
        } catch (Exception e) {
            status.setText("ARCore: " + e.getClass().getSimpleName());
        }
    }

    @Override
    public void onRequestPermissionsResult(int rc, String[] p, int[] r) {
        super.onRequestPermissionsResult(rc, p, r);
        if (r.length == 0 || r[0] != PackageManager.PERMISSION_GRANTED) finish();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (session != null) { gl.onPause(); session.pause(); }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (session != null) { session.close(); session = null; }
    }

    // ---- camera image as the background ----
    private static final String VS = "attribute vec4 p; attribute vec2 t; varying vec2 v; void main(){ gl_Position = p; v = t; }";
    private static final String FS = "#extension GL_OES_EGL_image_external : require\nprecision mediump float; varying vec2 v; uniform samplerExternalOES s; void main(){ gl_FragColor = texture2D(s, v); }";
    private static final float[] NDC = {-1f, -1f, 1f, -1f, -1f, 1f, 1f, 1f};

    private static int shader(int type, String src) { int s = GLES20.glCreateShader(type); GLES20.glShaderSource(s, src); GLES20.glCompileShader(s); return s; }
    private static FloatBuffer buf(int n) { return ByteBuffer.allocateDirect(n * 4).order(ByteOrder.nativeOrder()).asFloatBuffer(); }

    @Override
    public void onSurfaceCreated(GL10 g, EGLConfig c) {
        GLES20.glClearColor(0f, 0f, 0f, 1f);
        int[] t = new int[1]; GLES20.glGenTextures(1, t, 0); tex = t[0];
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        prog = GLES20.glCreateProgram();
        GLES20.glAttachShader(prog, shader(GLES20.GL_VERTEX_SHADER, VS));
        GLES20.glAttachShader(prog, shader(GLES20.GL_FRAGMENT_SHADER, FS));
        GLES20.glLinkProgram(prog);
        quad = buf(8); quad.put(NDC).position(0);
        uv = buf(8);
    }

    @Override
    public void onSurfaceChanged(GL10 g, int w, int h) {
        GLES20.glViewport(0, 0, w, h);
        if (session != null) session.setDisplayGeometry(getWindowManager().getDefaultDisplay().getRotation(), w, h);
    }

    @Override
    public void onDrawFrame(GL10 g) {
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
        if (session == null) return;
        try {
            session.setCameraTextureName(tex);
            Frame f = session.update();
            if (f.hasDisplayGeometryChanged()) f.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES, quad, Coordinates2d.TEXTURE_NORMALIZED, uv);
            if (f.getTimestamp() == 0) return;
            quad.position(0); uv.position(0);
            GLES20.glUseProgram(prog);
            GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex);
            int ap = GLES20.glGetAttribLocation(prog, "p"), at = GLES20.glGetAttribLocation(prog, "t");
            GLES20.glVertexAttribPointer(ap, 2, GLES20.GL_FLOAT, false, 0, quad);
            GLES20.glVertexAttribPointer(at, 2, GLES20.GL_FLOAT, false, 0, uv);
            GLES20.glEnableVertexAttribArray(ap); GLES20.glEnableVertexAttribArray(at);
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
            GLES20.glDisableVertexAttribArray(ap); GLES20.glDisableVertexAttribArray(at);
            long now = System.currentTimeMillis();
            if (now - lastUi < 150) return;
            lastUi = now;
            Earth e = session.getEarth();
            if (e == null || e.getTrackingState() != TrackingState.TRACKING) return;
            GeospatialPose pose = e.getCameraGeospatialPose();
            runOnUiThread(() -> place(pose));
        } catch (Exception ignored) {}
    }

    /** Puts each place's label where its bearing falls in the camera's field of view. */
    @SuppressWarnings("deprecation")
    private void place(GeospatialPose pose) {
        double hd = pose.getHeading(), la = pose.getLatitude(), lo = pose.getLongitude(), acc = pose.getHeadingAccuracy();
        status.setText(acc < 15 ? String.format("± %.0f m · ± %.0f°", pose.getHorizontalAccuracy(), acc) : getIntent().getStringExtra("hint"));
        int w = root.getWidth(), h = root.getHeight(), row = 0;
        for (Place p : places) {
            double d = dist(la, lo, p.la, p.lo), off = ((bearing(la, lo, p.la, p.lo) - hd + 540) % 360) - 180;
            boolean show = acc < 25 && Math.abs(off) < 30 && d < 1500;
            p.tag.setVisibility(show ? View.VISIBLE : View.GONE);
            if (!show) continue;
            p.tag.setText(p.n + "  ·  " + (d < 1000 ? Math.round(d) + " m" : String.format("%.1f km", d / 1000)));
            p.tag.setX((float) (w / 2.0 + off / 30.0 * w / 2.0 - p.tag.getWidth() / 2.0));
            p.tag.setY((float) (h * 0.38 + (row++ % 4) * dp(46)));
        }
    }

    private static double bearing(double a1, double o1, double a2, double o2) {
        double f1 = Math.toRadians(a1), f2 = Math.toRadians(a2), dl = Math.toRadians(o2 - o1);
        return (Math.toDegrees(Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl))) + 360) % 360;
    }

    private static double dist(double a1, double o1, double a2, double o2) {
        double x = Math.toRadians(o2 - o1) * Math.cos(Math.toRadians((a1 + a2) / 2)), y = Math.toRadians(a2 - a1);
        return Math.sqrt(x * x + y * y) * 6371000;
    }
}
