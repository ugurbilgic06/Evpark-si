package si.evpark.app.car;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

/** Short prompts over the car's audio as navigation guidance; music is turned down meanwhile. */
final class NavVoice implements TextToSpeech.OnInitListener {
    private final Context ctx;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final AudioManager audio;
    private final AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    private final AudioFocusRequest focus;
    private TextToSpeech tts;
    private boolean ready;
    private String pending;
    private int n;

    NavVoice(Context c) {
        ctx = c.getApplicationContext();
        audio = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(attrs).build();
        tts = new TextToSpeech(ctx, this);
    }

    @Override
    public void onInit(int status) {
        main.post(() -> {
            if (tts == null || status != TextToSpeech.SUCCESS) return;
            ready = true;
            tts.setAudioAttributes(attrs);
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { release(); }
                @Override public void onStop(String id, boolean interrupted) { release(); }
                @SuppressWarnings("deprecation") @Override public void onError(String id) { release(); }
            });
            if (pending != null) {
                String p = pending;
                pending = null;
                say(p);
            }
        });
    }

    void say(String text) { say(text, false); }

    /** after: waits for the sentence being said (a camera warning must not cut a turn short) */
    void say(String text, boolean after) {
        if (text == null || text.isEmpty() || CarState.muted(ctx)) return;
        if (!ready) {
            pending = text;
            return;
        }
        tts.setLanguage(NavText.voice(ctx));
        audio.requestAudioFocus(focus);
        tts.speak(text, after ? TextToSpeech.QUEUE_ADD : TextToSpeech.QUEUE_FLUSH, null, "evp" + (++n));
    }

    void hush() {
        pending = null;
        if (tts != null && ready) tts.stop();
        release();
    }

    /** Music back to full volume once nothing is being said */
    private void release() {
        main.postDelayed(() -> {
            if (tts == null || !tts.isSpeaking()) audio.abandonAudioFocusRequest(focus);
        }, 400);
    }

    void shutdown() {
        hush();
        if (tts != null) tts.shutdown();
        tts = null;
        ready = false;
    }
}
