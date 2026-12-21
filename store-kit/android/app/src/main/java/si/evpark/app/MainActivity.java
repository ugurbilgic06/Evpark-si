package si.evpark.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(si.evpark.app.ar.ArGuidePlugin.class);
        registerPlugin(EvparkBarsPlugin.class);
        // Navigation builds (CAR_NAV=1): the page hands trips to the Android Auto screen (src/carnav)
        try {
            registerPlugin(Class.forName("si.evpark.app.car.EvparkCarPlugin").asSubclass(Plugin.class));
        } catch (ClassNotFoundException | ClassCastException ignored) { }
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
