package si.evpark.app;

import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.drawable.ColorDrawable;
import android.view.View;
import android.view.Window;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The strips around the page, behind the clock, the navigation buttons and the camera cutout. Capacitor's SystemBars keeps the page clear
 * of them by padding the window, so the window's own colour shows there. The page hands over the colours at its top and bottom edge
 * (barTint in index.html): the top strip takes the first, the bottom one and the sides the second. The clock and the buttons follow:
 * light on a dark strip, dark on a light one, as CapacitorView.swift does on the iPhone.
 */
@CapacitorPlugin(name = "EvparkBars")
public class EvparkBarsPlugin extends Plugin {

    private Strips strips;

    @PluginMethod
    public void paint(PluginCall call) {
        final int top, bottom;
        try {
            top = Color.parseColor(call.getString("top"));
            bottom = Color.parseColor(call.getString("bottom"));
        } catch (RuntimeException e) {
            call.reject("top and bottom must be #rrggbb");
            return;
        }
        getBridge().executeOnMainThread(() -> {
            if (strips == null) strips = new Strips(decor());
            strips.top = top;
            strips.bottom = bottom;
            strips.invalidateSelf();
            show();
            call.resolve();
        });
    }

    /** After a rotation or a switch to dark mode SystemBars posts its own icon style once more; two posts put this after it. */
    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        decor().post(() -> decor().post(this::show));
    }

    private View decor() {
        return getActivity().getWindow().getDecorView();
    }

    private void show() {
        if (strips == null) return;
        Window window = getActivity().getWindow();
        View decor = window.getDecorView();
        if (decor.getBackground() != strips) {
            // A new background makes the window drop its padding, and the page would slide under the bars: SystemBars has to set it again.
            decor.setBackground(strips);
            ViewCompat.requestApplyInsets(decor);
        }
        WindowInsetsControllerCompat icons = WindowCompat.getInsetsController(window, decor);
        icons.setAppearanceLightStatusBars(!dark(strips.top));
        icons.setAppearanceLightNavigationBars(!dark(strips.bottom));
    }

    private static boolean dark(int c) {
        return 0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c) < 128;
    }

    /**
     * The window's background: the page covers all of it but the strips. The top one is as high as the padding SystemBars gives it.
     * A ColorDrawable, so that SystemBars' own setBackgroundColor recolours it, which does nothing here, instead of replacing it.
     */
    private static final class Strips extends ColorDrawable {

        int top, bottom;
        private final View decor;
        private final Paint paint = new Paint();

        Strips(View decor) {
            super(Color.BLACK);
            this.decor = decor;
        }

        @Override
        public void draw(Canvas canvas) {
            Rect b = getBounds();
            paint.setColor(bottom);
            canvas.drawRect(b, paint);
            paint.setColor(top);
            canvas.drawRect(b.left, b.top, b.right, b.top + decor.getPaddingTop(), paint);
        }
    }
}
