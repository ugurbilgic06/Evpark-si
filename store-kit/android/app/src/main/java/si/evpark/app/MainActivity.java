package si.evpark.app;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(si.evpark.app.ar.ArGuidePlugin.class);
        registerPlugin(EvparkBarsPlugin.class);
        registerPlugin(EvparkLinksPlugin.class);
        // Navigation builds (CAR_NAV=1): the page hands trips to the Android Auto screen (src/carnav)
        try {
            registerPlugin(Class.forName("si.evpark.app.car.EvparkCarPlugin").asSubclass(Plugin.class));
        } catch (ClassNotFoundException | ClassCastException ignored) { }
        // Android ended the app in the background and starts it again with its first intent: a link in that one was opened before
        if (savedInstanceState != null && Intent.ACTION_VIEW.equals(getIntent().getAction())) setIntent(new Intent(Intent.ACTION_MAIN));
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
