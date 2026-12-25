package si.evpark.app.car;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.content.res.AssetFileDescriptor;
import java.io.File;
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
import java.util.function.Supplier;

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
    private String lastSpeech;
    private final ArrayDeque<Consumer<Boolean>> waiting = new ArrayDeque<>();
    private final List<MediaPlayer> players = new ArrayList<>();
    private int prepared;
    private Consumer<Boolean> playbackDone;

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
                advance();
                finishListings();
                return;
            }
            ready = true;
            tts.setAudioAttributes(attrs);
            tts.addEarcon("evpark", ctx.getPackageName(), R.raw.evpark);
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { speechEnded(id); }
                @Override public void onStop(String id, boolean interrupted) { speechEnded(id); }
                @SuppressWarnings("deprecation") @Override public void onError(String id) { speechEnded(id); }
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

    private void speechEnded(String id) {
        main.post(() -> {
            if (id != null && id.equals(lastSpeech)) {
                lastSpeech = null;
                advance();
            }
            release();
        });
    }

    private void advance() {
        if (players.isEmpty() && lastSpeech == null && !waiting.isEmpty()) waiting.removeFirst().accept(true);
    }

    private void stopPlayers(boolean success) {
        for (MediaPlayer player : players) player.release();
        players.clear();
        prepared = 0;
        Consumer<Boolean> finish = playbackDone;
        playbackDone = null;
        if (finish != null) finish.accept(success);
        release();
    }

    // Prepare all pieces together. A bad or missing piece falls back to the whole utterance.
    private void play(List<File> files, float speed, Consumer<Boolean> finish) {
        playbackDone = finish;
        try {
            if (audio.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
                stopPlayers(true); // Nothing may be played now; true: no fallback voice either
                advance();
                return;
            }
            for (int i = -1; i < files.size(); i++) {
                MediaPlayer player = new MediaPlayer();
                players.add(player);
                player.setAudioAttributes(attrs);
                if (i < 0) {
                    try (AssetFileDescriptor fd = ctx.getResources().openRawResourceFd(R.raw.evpark)) {
                        player.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength());
                    }
                } else player.setDataSource(files.get(i).getAbsolutePath());
                player.setOnErrorListener((p, what, extra) -> {
                    if (players.contains(p)) { stopPlayers(false); advance(); }
                    return true;
                });
                player.setOnPreparedListener(p -> {
                    if (players.contains(p) && ++prepared == players.size()) startPlayer(0, speed);
                });
                player.setOnCompletionListener(p -> {
                    int index = players.indexOf(p);
                    if (index < 0) return;
                    if (index + 1 < players.size()) startPlayer(index + 1, speed);
                    else { stopPlayers(true); advance(); }
                });
                player.prepareAsync();
            }
        } catch (Exception e) { stopPlayers(false); advance(); }
    }

    private void startPlayer(int index, float speed) {
        try {
            MediaPlayer player = players.get(index);
            if (index > 0 && speed != 1f) player.setPlaybackParams(new PlaybackParams().setSpeed(speed).setPitch(1f));
            player.start();
        } catch (RuntimeException e) { stopPlayers(false); advance(); }
    }

    /** after: a camera warning waits for a turn, including when only one prompt has recordings. */
    void speak(String text, Locale locale, boolean after, String name, String speed,
               Supplier<String> choice, String[] parts, Consumer<Boolean> done) {
        if (text == null || text.isEmpty()) { done.accept(true); return; }
        String pack = choice.get();
        if (!after) {
            while (!waiting.isEmpty()) waiting.removeFirst().accept(false);
            if (!players.isEmpty()) stopPlayers(true);
        } else if (!players.isEmpty() || (!pack.isEmpty() && (lastSpeech != null || !pending.isEmpty()))) {
            waiting.addLast(run -> {
                if (run) speak(text, locale, true, name, speed, choice, parts, done);
                else done.accept(true);
            });
            return;
        }
        List<File> files = VoicePack.resolve(ctx, pack, locale.getLanguage(), parts);
        if (files == null) {
            phone(text, locale, after, name, speed, done);
            return;
        }
        if (!after) {
            lastSpeech = null;
            drain(false);
            if (ready) tts.stop();
        }
        play(files, "slow".equals(speed) ? 0.8f : "fast".equals(speed) ? 1.2f : 1f, ok -> {
            if (ok) done.accept(true);
            else phone(text, locale, false, name, speed, done);
        });
    }

    private void phone(String text, Locale locale, boolean after, String name, String speed, Consumer<Boolean> done) {
        if (failed || tts == null) { done.accept(false); return; }
        if (!ready) {
            if (!after) drain(false);
            pending.addLast(play -> {
                if (play) phone(text, locale, after, name, speed, done);
                else done.accept(!failed); // A superseded or muted prompt must not trigger fallback.
            });
            return;
        }
        choose(locale, name);
        float nextRate = "slow".equals(speed) ? 0.8f : "fast".equals(speed) ? 1.2f : 1f;
        if (rate != nextRate && tts.setSpeechRate(nextRate) == TextToSpeech.SUCCESS) rate = nextRate;
        if (audio.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            // A phone call, say: nothing may be played now, and the fallback voice must not talk over it either
            if (!after) tts.stop();
            done.accept(true);
            return;
        }
        int mode = after ? TextToSpeech.QUEUE_ADD : TextToSpeech.QUEUE_FLUSH;
        if (tts.playEarcon("evpark", mode, null, "cue" + (++n)) == TextToSpeech.SUCCESS) mode = TextToSpeech.QUEUE_ADD;
        lastSpeech = "evp" + n;
        boolean accepted = tts.speak(text, mode, null, lastSpeech) == TextToSpeech.SUCCESS;
        if (!accepted) speechEnded(lastSpeech);
        done.accept(accepted);
    }

    /** A call or another app took the sound: what is queued would be out of date by the time it comes back */
    private void focusChanged(int change) {
        if (change != AudioManager.AUDIOFOCUS_LOSS && change != AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) return;
        while (!waiting.isEmpty()) waiting.removeFirst().accept(true);
        if (!players.isEmpty()) stopPlayers(true);
        lastSpeech = null;
        if (tts != null && ready) tts.stop();
        audio.abandonAudioFocusRequest(focus);
    }

    void hush() {
        while (!waiting.isEmpty()) waiting.removeFirst().accept(false);
        if (!players.isEmpty()) stopPlayers(true);
        lastSpeech = null;
        drain(false);
        if (tts != null && ready) tts.stop();
        release();
    }

    /** Music back to full volume once nothing is being said */
    private void release() {
        main.post(() -> {
            int last = n; // A prompt given in the meantime has asked for the sound again and gives it back itself
            main.postDelayed(() -> {
                if (last == n && players.isEmpty() && (tts == null || !tts.isSpeaking())) audio.abandonAudioFocusRequest(focus);
            }, 400);
        });
    }

    void shutdown() {
        hush();
        if (tts != null) tts.shutdown();
        tts = null;
        ready = false;
        finishListings();
    }
}
