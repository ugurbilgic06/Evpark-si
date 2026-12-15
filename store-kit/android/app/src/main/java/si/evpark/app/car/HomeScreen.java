package si.evpark.app.car;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.CarIcon;
import androidx.car.app.model.GridItem;
import androidx.car.app.model.GridTemplate;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.Template;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.drawable.IconCompat;

import java.util.concurrent.Executors;

import si.evpark.app.R;

/** First car screen: one large picture button per tool. "Free now" shows only where the country publishes live status. */
final class HomeScreen extends Screen {
    private boolean live;

    HomeScreen(@NonNull CarContext c) {
        super(c);
        checkLive();
    }

    // Uses the last known position only when location is already allowed; the map screens ask for permission.
    @SuppressLint("MissingPermission")
    private void checkLive() {
        CarContext c = getCarContext();
        if (ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
                && ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) return;
        LocationManager lm = ContextCompat.getSystemService(c, LocationManager.class);
        if (lm == null) return;
        Location best = null;
        for (String p : lm.getProviders(true)) {
            Location l = lm.getLastKnownLocation(p);
            if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
        }
        if (best == null) return;
        final double lat = best.getLatitude(), lon = best.getLongitude();
        Handler main = new Handler(Looper.getMainLooper());
        Executors.newSingleThreadExecutor().execute(() -> {
            boolean has = CarData.hasLive(CarData.get(c).country(lat, lon));
            main.post(() -> { if (has != live) { live = has; invalidate(); } });
        });
    }

    private GridItem tool(String label, int icon, int mode) {
        return new GridItem.Builder().setTitle(CarText.t(label))
                .setImage(new CarIcon.Builder(IconCompat.createWithResource(getCarContext(), icon)).build())
                .setOnClickListener(() -> getScreenManager().push(new NearScreen(getCarContext(), mode))).build();
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        ItemList.Builder list = new ItemList.Builder()
                .addItem(tool("Nearest charger", R.drawable.car_near, NearScreen.NEAR))
                .addItem(tool("Fast charger", R.drawable.car_fast, NearScreen.FAST));
        if (live) list.addItem(tool("Free now", R.drawable.car_free, NearScreen.FREE));
        return new GridTemplate.Builder().setTitle("evpark.si").setHeaderAction(Action.APP_ICON).setSingleList(list.build()).build();
    }
}
