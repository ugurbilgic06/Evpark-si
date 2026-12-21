package si.evpark.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * A link to a shared chargers' page, https://evpark.si/s/#CODE, that the person tapped in another app (bq in index.html). Android hands
 * Evpark such links only while the SiteLinks alias in AndroidManifest.xml is on: in builds with bq in app-flags.json. The event waits
 * until the page listens. The iPhone's EvparkLinksPlugin is in AppDelegate.swift.
 */
@CapacitorPlugin(name = "EvparkLinks")
public class EvparkLinksPlugin extends Plugin {

    /** Every intent the activity gets, the one that started it too. */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        Uri url = intent.getData();
        if (url == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        if (!"https".equals(url.getScheme()) || !"evpark.si".equals(url.getHost())) return;
        // Opened again from the list of recent apps: Android repeats the intent of a link that was opened before
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        JSObject data = new JSObject();
        data.put("url", url.toString());
        notifyListeners("open", data, true);
    }
}
