package si.evpark.app.car;

import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;

import java.util.Locale;

/** Also available to phone-only builds. */
@CapacitorPlugin(name = "EvparkVoice")
public class EvparkVoicePlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private GuidanceVoice voice;

    private GuidanceVoice engine() {
        if (voice == null) voice = new GuidanceVoice(getContext());
        return voice;
    }

    @PluginMethod
    public void listVoices(PluginCall call) {
        main.post(() -> engine().listVoices(Locale.forLanguageTag(call.getString("lang", "en-GB")), names -> {
            JSObject result = new JSObject();
            result.put("voices", new JSONArray(names));
            call.resolve(result);
        }));
    }

    @PluginMethod
    public void prompt(PluginCall call) {
        main.post(() -> {
            String text = call.getString("text", "");
            if (text == null || text.isEmpty()) {
                if (voice != null) voice.hush();
                call.resolve();
            } else {
                engine().speak(text, Locale.forLanguageTag(call.getString("lang", "en-GB")),
                        Boolean.TRUE.equals(call.getBoolean("after", false)),
                        call.getString("voice", ""), call.getString("speed", "normal"), ok -> {
                            if (ok) call.resolve();
                            else call.reject("Android TTS unavailable");
                        });
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        main.post(() -> {
            if (voice != null) voice.shutdown();
            voice = null;
        });
    }
}
