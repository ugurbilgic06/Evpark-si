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
    public void voicePack(PluginCall call) {
        // Capacitor invokes plugin methods on its worker thread.
        try {
            JSObject result = new JSObject();
            result.put("ready", VoicePack.install(getContext(), call.getString("id", ""), call.getString("raw")));
            call.resolve(result);
        } catch (Exception e) { call.reject("Voice pack unavailable"); }
    }

    @PluginMethod
    public void prompt(PluginCall call) {
        main.post(() -> {
            String text = call.getString("text", "");
            if (text == null || text.isEmpty()) {
                if (voice != null) voice.hush();
                call.resolve();
            } else {
                long until = call.getData().optLong("until", 0);
                String pack = call.getString("pack", "");
                JSONArray phrases = call.getArray("parts");
                String[] parts = new String[phrases == null ? 0 : phrases.length()];
                for (int i = 0; i < parts.length; i++) parts[i] = phrases.optString(i);
                engine().speak(text, Locale.forLanguageTag(call.getString("lang", "en-GB")),
                        Boolean.TRUE.equals(call.getBoolean("after", false)),
                        call.getString("voice", ""), call.getString("speed", "normal"),
                        () -> until == 0 || until > System.currentTimeMillis() ? pack : "", parts, ok -> {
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
