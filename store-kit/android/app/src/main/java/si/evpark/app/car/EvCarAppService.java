package si.evpark.app.car;

import android.content.Intent;
import android.content.pm.ApplicationInfo;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.car.app.CarAppService;
import androidx.car.app.Screen;
import androidx.car.app.ScreenManager;
import androidx.car.app.Session;
import androidx.car.app.validation.HostValidator;

/** Android Auto entry point (category: POI). Declared in AndroidManifest.xml. */
public final class EvCarAppService extends CarAppService {
    @NonNull
    @Override
    public HostValidator createHostValidator() {
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) return HostValidator.ALLOW_ALL_HOSTS_VALIDATOR;
        return new HostValidator.Builder(getApplicationContext()).addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample).build();
    }

    @NonNull
    @Override
    public Session onCreateSession() {
        return new Session() {
            @NonNull
            @Override
            public Screen onCreateScreen(@NonNull Intent intent) {
                getCarContext().getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
                    @Override public void handleOnBackPressed() {
                        CarScreen.host(() -> {
                            ScreenManager stack = getCarContext().getCarService(ScreenManager.class);
                            Screen top = stack.getTop();
                            // In 1.7.0 pop removes the screen before invalidate and lifecycle
                            // dispatch. Restore it if the host refused that transition.
                            if (!CarScreen.host(stack::pop) && stack.getTop() != top) stack.push(top);
                        });
                    }
                });
                return new HomeScreen(getCarContext());
            }
        };
    }
}
