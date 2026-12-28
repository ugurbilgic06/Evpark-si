package si.evpark.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.text.Layout;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.StaticLayout;
import android.text.TextDirectionHeuristics;
import android.text.TextPaint;
import android.text.style.AbsoluteSizeSpan;
import android.text.style.StyleSpan;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** The system picker supplies the only writable URI. No storage permission or shared cache file. */
@CapacitorPlugin(name = "EvparkCsv")
public class EvparkCsvPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        if (call.getString("csv") == null) {
            call.reject("Missing CSV");
            return;
        }
        pick(call, "text/csv", "evpark-charges.csv");
    }

    private boolean reportEnabled() {
        try (InputStream flag = getContext().getAssets().open("public/siterapor/enabled")) {
            return flag.read() == '1' && flag.read() == -1;
        } catch (IOException e) {
            return false;
        }
    }

    @PluginMethod
    public void saveReport(PluginCall call) {
        if (!reportEnabled()) {
            call.reject("Report disabled");
            return;
        }
        String title = call.getString("title"), text = call.getString("text");
        if (title == null || title.isEmpty() || title.length() > 120 ||
                text == null || text.isEmpty() || text.length() > 6000) {
            call.reject("Invalid report");
            return;
        }
        pick(call, "application/pdf", "evpark-site.pdf");
    }

    private void pick(PluginCall call, String type, String name) {
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(type)
            .putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, picker, "selected");
    }

    // One A4 page, using Android's own shaping and fallback fonts for all
    // scripts. Only the report text crosses the bridge, never a WebView image.
    private static void writeReport(PluginCall call, OutputStream out) throws IOException {
        String title = call.getString("title");
        boolean rtl = Boolean.TRUE.equals(call.getBoolean("rtl", false));
        SpannableString lines = new SpannableString(title + "\n\n" + call.getString("text"));
        lines.setSpan(new AbsoluteSizeSpan(18), 0, title.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        lines.setSpan(new StyleSpan(Typeface.BOLD), 0, title.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        TextPaint paint = new TextPaint(TextPaint.ANTI_ALIAS_FLAG);
        paint.setTextSize(12);
        StaticLayout layout = StaticLayout.Builder.obtain(lines, 0, lines.length(), paint, 511)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL)
            .setTextDirection(rtl ? TextDirectionHeuristics.RTL : TextDirectionHeuristics.LTR)
            .setLineSpacing(2, 1).build();
        PdfDocument pdf = new PdfDocument();
        try {
            PdfDocument.Page page = pdf.startPage(new PdfDocument.PageInfo.Builder(595, 842, 1).create());
            try {
                float scale = Math.min(1f, 758f / layout.getHeight());
                page.getCanvas().translate(42 + (rtl ? 511 * (1-scale) : 0), 42);
                page.getCanvas().scale(scale, scale);
                layout.draw(page.getCanvas());
            } finally {
                pdf.finishPage(page);
            }
            pdf.writeTo(out);
        } finally {
            pdf.close();
        }
    }

    @ActivityCallback
    private void selected(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.resolve();
            return;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (uri == null || !"content".equals(uri.getScheme())) {
            call.reject("Missing document");
            return;
        }
        getBridge().execute(() -> {
            boolean report = "saveReport".equals(call.getMethodName());
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "w")) {
                if (out == null) throw new IOException();
                if (report) writeReport(call, out);
                else out.write(call.getString("csv").getBytes(StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException e) {
                call.reject(report ? "PDF export failed" : "CSV export failed");
                return;
            }
            call.resolve();
        });
    }
}
