package si.evpark.app.car;

import android.content.Intent;
import android.content.res.Configuration;

import androidx.annotation.NonNull;
import androidx.car.app.Screen;
import androidx.car.app.Session;

/**
 * The car session in navigation builds (CAR_NAV=1). EvCarAppService loads it by name; builds without it keep the
 * chargers-only car screen. "Navigate to" from the Assistant or another app arrives here (onCreateScreen, onNewIntent).
 */
public final class NavSession extends Session {
    private NavScreen nav;

    public NavSession() { }

    @NonNull
    @Override
    public Screen onCreateScreen(@NonNull Intent intent) {
        nav = new NavScreen(getCarContext());
        nav.open(intent);
        return nav;
    }

    @Override
    public void onNewIntent(@NonNull Intent intent) {
        if (nav != null) nav.open(intent);
    }

    @Override
    public void onCarConfigurationChanged(@NonNull Configuration c) {
        if (nav != null) nav.darkChanged();
    }
}
