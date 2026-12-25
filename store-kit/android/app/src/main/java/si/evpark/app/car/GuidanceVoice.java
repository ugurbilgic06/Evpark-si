package si.evpark.app.car;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import java.util.ArrayDeque;
import java.util.Locale;
import java.util.Set;
import java.util.function.Consumer;

import si.evpark.app.R;

/** Short prompts over the car's audio as navigation guidance; music is turned down meanwhile. */
class GuidanceVoice implements TextToSpeech.OnInitListener {
    final Context ctx;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final AudioManager audio;
    private final AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    private final AudioFocusRequest focus;
    private TextToSpeech tts;
    private boolean ready, failed;
    private final ArrayDeque<Consumer<Boolean>> pending = new ArrayDeque<>();
    private Locale selected;
    private int n;

    GuidanceVoice(Context c) {
        ctx = c.getApplicationContext();
        audio = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(attrs)
                .setOnAudioFocusChangeListener(this::focusChanged, main).build();
        try { tts = new TextToSpeech(ctx, this); }
        catch (RuntimeException e) { failed = true; }
    }

    @Override
    public void onInit(int status) {
        main.post(() -> {
            if (tts == null) return;
            if (status != TextToSpeech.SUCCESS) {
                failed = true;
                drain(false);
                return;
            }
            ready = true;
            tts.setAudioAttributes(attrs);
            tts.addEarcon("evpark", ctx.getPackageName(), R.raw.evpark);
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { release(); }
                @Override public void onStop(String id, boolean interrupted) { release(); }
                @SuppressWarnings("deprecation") @Override public void onError(String id) { release(); }
            });
            drain(true);
        });
    }

    private void choose(Locale locale) {
        if (locale.equals(selected)) return;
        if (tts.setLanguage(locale) < 0) { selected = null; return; }
        selected = locale;
        Voice normal = tts.getVoice(), device = tts.getDefaultVoice(), fallback = null;
        Set<Voice> voices = tts.getVoices();
        if (voices == null) return;
        for (Voice v : voices) {
            if (!locale.getLanguage().equals(v.getLocale().getLanguage()) || v.isNetworkConnectionRequired()
                    || (device != null && device.getName().equals(v.getName()))
                    || (normal != null && normal.getName().equals(v.getName()))
                    || (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))) continue;
            if (locale.equals(v.getLocale()) || locale.getCountry().equals(v.getLocale().getCountry())) {
                if (tts.setVoice(v) == TextToSpeech.SUCCESS) return;
            } else if (fallback == null) fallback = v;
        }
        if (fallback != null) tts.setVoice(fallback);
    }

    /** after: waits for the sentence being said (a camera warning must not cut a turn short) */
    void speak(String text, Locale locale, boolean after) {
        speak(text, locale, after, ok -> { });
    }

    private void drain(boolean play) {
        while (!pending.isEmpty()) pending.removeFirst().accept(play);
    }

    void speak(String text, Locale locale, boolean after, Consumer<Boolean> done) {
        if (text == null || text.isEmpty()) { done.accept(true); return; }
        if (failed || tts == null) { done.accept(false); return; }
        if (!ready) {
            if (!after) drain(false);
            pending.addLast(play -> {
                if (play) speak(text, locale, after, done);
                else done.accept(!failed); // A superseded or muted prompt must not trigger fallback.
            });
            return;
        }
        choose(locale);
        if (audio.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            // A phone call, say: nothing may be played now, and the fallback voice must not talk over it either
            if (!after) tts.stop();
            done.accept(true);
            return;
        }
        int mode = after ? TextToSpeech.QUEUE_ADD : TextToSpeech.QUEUE_FLUSH;
        if (tts.playEarcon("evpark", mode, null, "cue" + (++n)) == TextToSpeech.SUCCESS) mode = TextToSpeech.QUEUE_ADD;
        boolean accepted = tts.speak(text, mode, null, "evp" + n) == TextToSpeech.SUCCESS;
        if (!accepted) release();
        done.accept(accepted);
    }

    /** A call or another app took the sound: what is queued would be out of date by the time it comes back */
    private void focusChanged(int change) {
        if (change != AudioManager.AUDIOFOCUS_LOSS && change != AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) return;
        if (tts != null && ready) tts.stop();
        audio.abandonAudioFocusRequest(focus);
    }

    void hush() {
        drain(false);
        if (tts != null && ready) tts.stop();
        release();
    }

    /** Music back to full volume once nothing is being said */
    private void release() {
        main.post(() -> {
            int last = n; // A prompt given in the meantime has asked for the sound again and gives it back itself
            main.postDelayed(() -> {
                if (last == n && (tts == null || !tts.isSpeaking())) audio.abandonAudioFocusRequest(focus);
            }, 400);
        });
    }

    void shutdown() {
        hush();
        if (tts != null) tts.shutdown();
        tts = null;
        ready = false;
    }
}
