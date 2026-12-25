package si.evpark.app.car;

import android.content.Context;

/** The car has its own mute switch, independent of the phone's. */
final class NavVoice extends GuidanceVoice {
    NavVoice(Context c) { super(c); }

    void say(String text) { say(text, false); }

    void say(String text, boolean after) {
        if (!CarState.muted(ctx)) speak(text, NavText.voice(ctx), after,
                CarState.voice(ctx), CarState.speed(ctx), ok -> { });
    }
}
