package si.evpark.app;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(si.evpark.app.ar.ArGuidePlugin.class);
        registerPlugin(EvparkBarsPlugin.class);
        registerPlugin(si.evpark.app.car.EvparkVoicePlugin.class);
        registerPlugin(EvparkLinksPlugin.class);
        registerPlugin(EvparkCsvPlugin.class);
        // Navigation builds (CAR_NAV=1): the page hands trips to the Android Auto screen (src/carnav)
        try {
            registerPlugin(Class.forName("si.evpark.app.car.EvparkCarPlugin").asSubclass(Plugin.class));
        } catch (ClassNotFoundException | ClassCastException ignored) { }
        // Android ended the app in the background and starts it again with its first intent: a link in that one was opened before
        if (savedInstanceState != null && Intent.ACTION_VIEW.equals(getIntent().getAction())) setIntent(new Intent(Intent.ACTION_MAIN));
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // The back key and gesture: the page closes what lies on top or goes back to its map (evpBack in index.html). With nothing left
        // to close the app goes to the background, where a running navigation goes on. A page without evpBack (privacy, terms) goes back
        // to the one before it.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView page = getBridge().getWebView();
                page.evaluateJavascript("window.evpBack ? evpBack() : 2", done -> {
                    if ("2".equals(done) && page.canGoBack()) page.goBack();
                    else if (!"1".equals(done)) moveTaskToBack(true);
                });
            }
        });
    }

    /**
     * Someone who leaves the app while Android asks for a permission and comes back from its icon has not answered: the result is empty.
     * Capacitor takes that for a yes, and "Add a photo" would open the camera without the permission, which ends the app. So the
     * camera's real state goes on instead.
     */
    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        if (permissions.length == 0) {
            permissions = new String[] { Manifest.permission.CAMERA };
            grantResults = new int[] { checkSelfPermission(Manifest.permission.CAMERA) };
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }
}
