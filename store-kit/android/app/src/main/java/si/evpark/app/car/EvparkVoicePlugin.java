package si.evpark.app.car;

import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Locale;

/** Also available to phone-only builds. */
@CapacitorPlugin(name = "EvparkVoice")
public class EvparkVoicePlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private GuidanceVoice voice;

    @PluginMethod
    public void prompt(PluginCall call) {
        main.post(() -> {
            String text = call.getString("text", "");
            if (text == null || text.isEmpty()) {
                if (voice != null) voice.hush();
                call.resolve();
            } else {
                if (voice == null) voice = new GuidanceVoice(getContext());
                voice.speak(text, Locale.forLanguageTag(call.getString("lang", "en-GB")),
                        Boolean.TRUE.equals(call.getBoolean("after", false)), ok -> {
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
