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
import java.util.ArrayList;
import java.util.List;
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
    private final ArrayDeque<Runnable> listings = new ArrayDeque<>();
    private Locale selected;
    private float rate = 1f;
    private int n;

    GuidanceVoice(Context c) {
        ctx = c.getApplicationContext();
        audio = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(attrs).build();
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
                finishListings();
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
            finishListings();
        });
    }

    private static boolean installed(Voice v, Locale locale) {
        return v != null && v.getLocale() != null && locale.getLanguage().equals(v.getLocale().getLanguage())
                && !v.isNetworkConnectionRequired() && v.getName() != null && !v.getName().isEmpty()
                && (v.getFeatures() == null || !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED));
    }

    // Listing must neither change the engine's voice nor be cancelled by a navigation prompt.
    void listVoices(Locale locale, Consumer<List<String>> done) {
        if (!ready && !failed && tts != null) {
            listings.addLast(() -> listVoices(locale, done));
            return;
        }
        List<String> names = new ArrayList<>();
        Set<Voice> voices = ready ? tts.getVoices() : null;
        if (voices != null) {
            for (Voice v : voices) if (installed(v, locale)) names.add(v.getName());
        }
        names.sort(null);
        done.accept(names);
    }

    private void finishListings() {
        while (!listings.isEmpty()) listings.removeFirst().run();
    }

    private void choose(Locale locale, String name) {
        if (name != null && !name.isEmpty()) {
            // Voice packs can disappear while the trip or the settings panel is open.
            Set<Voice> available = tts.getVoices();
            if (available != null) for (Voice v : available) {
                if (installed(v, locale) && name.equals(v.getName())) {
                    selected = null;
                    if (tts.setVoice(v) == TextToSpeech.SUCCESS) return;
                    break;
                }
            }
        }
        // Original automatic choice, including the device and language default exclusions.
        if (locale.equals(selected)) return;
        if (tts.setLanguage(locale) < 0) { selected = null; return; }
        selected = locale;
        Voice normal = tts.getVoice(), device = tts.getDefaultVoice(), fallback = null;
        Set<Voice> voices = tts.getVoices();
        if (voices == null) return;
        for (Voice v : voices) {
            if (!installed(v, locale)
                    || (device != null && device.getName().equals(v.getName()))
                    || (normal != null && normal.getName().equals(v.getName()))) continue;
            if (locale.equals(v.getLocale()) || locale.getCountry().equals(v.getLocale().getCountry())) {
                if (tts.setVoice(v) == TextToSpeech.SUCCESS) return;
            } else if (fallback == null) fallback = v;
        }
        if (fallback != null) tts.setVoice(fallback);
    }

    private void drain(boolean play) {
        while (!pending.isEmpty()) pending.removeFirst().accept(play);
    }

    /** after: waits for the sentence being said (a camera warning must not cut a turn short) */
    void speak(String text, Locale locale, boolean after, String name, String speed, Consumer<Boolean> done) {
        if (text == null || text.isEmpty()) { done.accept(true); return; }
        if (failed || tts == null) { done.accept(false); return; }
        if (!ready) {
            if (!after) drain(false);
            pending.addLast(play -> {
                if (play) speak(text, locale, after, name, speed, done);
                else done.accept(!failed); // A superseded or muted prompt must not trigger fallback.
            });
            return;
        }
        choose(locale, name);
        float nextRate = "slow".equals(speed) ? 0.8f : "fast".equals(speed) ? 1.2f : 1f;
        if (rate != nextRate && tts.setSpeechRate(nextRate) == TextToSpeech.SUCCESS) rate = nextRate;
        audio.requestAudioFocus(focus);
        int mode = after ? TextToSpeech.QUEUE_ADD : TextToSpeech.QUEUE_FLUSH;
        if (tts.playEarcon("evpark", mode, null, "cue" + (++n)) == TextToSpeech.SUCCESS) mode = TextToSpeech.QUEUE_ADD;
        boolean accepted = tts.speak(text, mode, null, "evp" + n) == TextToSpeech.SUCCESS;
        if (!accepted) release();
        done.accept(accepted);
    }

    void hush() {
        drain(false);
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
        finishListings();
    }
}
