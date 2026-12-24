package si.evpark.app.car;

import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The page (index.html) and the car screen (NavScreen). The page sends what it knows: Plus, the app's language, miles or
 * kilometres, the camera warning choice, favourites and the route server. It can hand its trip to the car screen, and it
 * hears when the car screen is guiding, so the phone stays quiet. Registered in MainActivity in navigation builds only.
 */
@CapacitorPlugin(name = "EvparkCar")
public class EvparkCarPlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());

    @Override
    public void load() {
        main.post(() -> CarLink.edited = (dest, via) -> {
            JSObject o = new JSObject();
            o.put("why", "edited");
            o.put("guiding", true);
            o.put("d", place(dest));
            if (via != null) o.put("v", place(via));
            notifyListeners("car", o);
        });
        main.post(() -> CarLink.listener = (on, why) -> {
            JSObject o = new JSObject();
            o.put("guiding", on);
            o.put("why", why);
            notifyListeners("car", o);
        });
    }

    private static JSObject place(CarState.Fav x) {
        JSObject o = new JSObject();
        o.put("n", x.name);
        o.put("la", x.lat);
        o.put("lo", x.lon);
        return o;
    }

    @PluginMethod
    public void state(PluginCall call) {
        main.post(() -> {
            CarState.save(getContext(), call.getData());
            if (CarLink.nav != null) CarLink.nav.refresh();
            JSObject r = new JSObject();
            r.put("pendingFavs", CarState.pendingFavs(getContext()));
            r.put("car", CarLink.nav != null);
            r.put("guiding", CarLink.guiding);
            call.resolve(r);
        });
    }

    /**
     * {la, lo, n, r, at, v?}: the phone started a trip there, on its route r and at metres along it; {stop: true}: the phone ended it.
     * car: false when no car screen shows Evpark.
     */
    @PluginMethod
    public void navigate(PluginCall call) {
        boolean stop = Boolean.TRUE.equals(call.getBoolean("stop", false));
        Double la = call.getDouble("la"), lo = call.getDouble("lo");
        String n = call.getString("n", ""), route = call.getString("r");
        double at = call.getDouble("at", 0.0);
        CarState.Fav via = CarState.place(call.getObject("v"));
        String trip = call.getString("trip");
        boolean edit = Boolean.TRUE.equals(call.getBoolean("edit", false));
        String name = n == null ? "" : n.length() > 60 ? n.substring(0, 60) : n;
        main.post(() -> {
            boolean car = CarLink.navigate(stop ? null : la, stop ? null : lo, name, route, at, via, edit, trip);
            JSObject r = new JSObject();
            r.put("car", car);
            r.put("guiding", CarLink.guiding);
            call.resolve(r);
        });
    }
}
