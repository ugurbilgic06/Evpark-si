package si.evpark.app.ar;

import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.ar.core.ArCoreApk;

/** Opens the native camera guide (ARCore Geospatial) with the places the web page found around the user. */
@CapacitorPlugin(name = "ArGuide")
public class ArGuidePlugin extends Plugin {

    /** True when the app was built with an ARCore key and this phone supports ARCore. */
    @PluginMethod
    public void available(PluginCall call) {
        JSObject r = new JSObject();
        boolean key = false;
        try {
            ApplicationInfo ai = getContext().getPackageManager().getApplicationInfo(getContext().getPackageName(), PackageManager.GET_META_DATA);
            String k = ai.metaData == null ? null : ai.metaData.getString("com.google.android.ar.API_KEY");
            key = k != null && k.length() > 10;
        } catch (Exception ignored) {}
        ArCoreApk.Availability a = ArCoreApk.getInstance().checkAvailability(getContext());
        r.put("ok", key && a.isSupported());
        r.put("key", key);
        r.put("device", a.isSupported() || a.isTransient());
        call.resolve(r);
    }

    @PluginMethod
    public void open(PluginCall call) {
        Intent i = new Intent(getContext(), ArGuideActivity.class);
        i.putExtra("places", call.getArray("places", new com.getcapacitor.JSArray()).toString());
        i.putExtra("title", call.getString("title", "Camera guide"));
        i.putExtra("hint", call.getString("hint", ""));
        getActivity().startActivity(i);
        call.resolve();
    }
}
