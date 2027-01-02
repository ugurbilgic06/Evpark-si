package si.evpark.app.car;

import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.CarToast;
import androidx.car.app.Screen;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.versioning.CarAppApiLevels;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.Lifecycle;
import androidx.lifecycle.LifecycleOwner;

import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Consumer;

/** Main-thread screen state. Only local reads run on this queue, never downloads. */
abstract class CarScreen extends Screen implements DefaultLifecycleObserver {
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    final Handler main = new Handler(Looper.getMainLooper());
    final int api;
    private Future<?> work;
    private int generation;
    private long lastTap;

    CarScreen(CarContext context) {
        super(context);
        int level;
        try { level = context.getCarAppApiLevel(); }
        catch (RuntimeException e) { level = CarAppApiLevels.LEVEL_1; }
        api = level;
        getLifecycle().addObserver(this);
    }

    final boolean visible() {
        if (!getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.STARTED)) return false;
        try { return getScreenManager().getTop() == this; }
        catch (RuntimeException e) { return false; } // Session is being torn down.
    }

    final boolean acceptTap() {
        long now = SystemClock.elapsedRealtime();
        if (!visible() || (lastTap != 0 && now - lastTap < 500)) return false;
        lastTap = now;
        return true;
    }

    // RemoteUtils rethrows exceptions from callbacks on the main thread.
    static boolean host(Runnable call) {
        try {
            call.run();
            return true;
        } catch (RuntimeException e) {
            Log.w("EvparkAuto", "Car host request failed", e);
            return false;
        }
    }

    final void update() {
        if (visible() && !host(this::invalidate)) {
            main.postDelayed(() -> { if (visible()) host(this::invalidate); }, 500);
        }
    }

    final void push(Screen next) {
        // ScreenManager pushes before it calls the host to invalidate.
        if (!host(() -> getScreenManager().push(next)))
            host(() -> { if (getScreenManager().getTop() == next) next.finish(); });
    }

    final void toast(String key) {
        host(() -> CarToast.makeText(getCarContext(), CarText.t(key), CarToast.LENGTH_SHORT).show());
    }

    final void navigate(String geo) {
        if (acceptTap() && !host(() -> getCarContext().startCarApp(
                new Intent(CarContext.ACTION_NAVIGATE, Uri.parse(geo)))))
            toast("Directions unavailable");
    }

    final int limit(int type, int fallback, int cap) {
        if (api >= CarAppApiLevels.LEVEL_2) {
            try {
                int n = getCarContext().getCarService(ConstraintManager.class).getContentLimit(type);
                if (n > 0) return Math.min(n, cap);
            } catch (RuntimeException e) { Log.w("EvparkAuto", "No host limit", e); }
        }
        return fallback;
    }

    /** Deliver once, including on timeout or failure. Back cancels both the read and its result. */
    final <T> void read(int timeoutMs, Callable<T> task, Consumer<T> done) {
        int request = ++generation;
        Runnable timeout = () -> {
            if (generation != request) return;
            generation++;
            if (work != null) work.cancel(true);
            if (visible()) done.accept(null);
        };
        main.postDelayed(timeout, timeoutMs);
        work = IO.submit(() -> {
            T result = null;
            try { result = task.call(); }
            catch (Exception e) { Log.w("EvparkAuto", "Car data unavailable", e); }
            T value = result;
            main.post(() -> {
                if (generation != request) return;
                generation++;
                main.removeCallbacks(timeout);
                if (visible()) done.accept(value);
            });
        });
    }

    @Override
    public void onStop(@NonNull LifecycleOwner owner) {
        generation++;
        if (work != null) work.cancel(true);
        main.removeCallbacksAndMessages(null);
    }
}
