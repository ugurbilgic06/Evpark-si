package si.evpark.app.car;

import android.location.Location;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Action;
import androidx.car.app.model.CarIcon;
import androidx.car.app.model.GridItem;
import androidx.car.app.model.GridTemplate;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.Template;
import androidx.core.graphics.drawable.IconCompat;
import androidx.lifecycle.LifecycleOwner;

import si.evpark.app.R;

/** First car screen: one large picture button per tool. "Free now" needs a live feed. */
final class HomeScreen extends CarScreen {
    private boolean live, checked;
    private final int max;

    HomeScreen(@NonNull CarContext c) {
        super(c);
        max = limit(ConstraintManager.CONTENT_LIMIT_TYPE_GRID, 3, 3);
    }

    @Override
    public void onStart(@NonNull LifecycleOwner owner) {
        if (checked || max < 3) return;
        Location last = NearScreen.lastKnown(getCarContext());
        if (last == null) return;
        CarData data = new CarData(getCarContext());
        read(4000, () -> data.offersLive(last.getLatitude(), last.getLongitude()), has -> {
            checked = has != null;
            if (Boolean.TRUE.equals(has)) { live = true; update(); }
        });
    }

    // On Back the host allows the same grid template with updated contents.
    void countryFound(String country) {
        live = CarData.hasLive(country);
        checked = true;
    }

    private GridItem tool(String label, int icon, int mode) {
        return new GridItem.Builder().setTitle(CarText.t(label))
                .setImage(new CarIcon.Builder(IconCompat.createWithResource(getCarContext(), icon)).build())
                .setOnClickListener(() -> {
                    if (acceptTap()) push(new NearScreen(getCarContext(), mode, this));
                }).build();
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        ItemList.Builder list = new ItemList.Builder()
                .addItem(tool("Nearest charger", R.drawable.car_near, NearScreen.NEAR));
        if (max >= 2) list.addItem(tool("Fast charger", R.drawable.car_fast, NearScreen.FAST));
        if (max >= 3 && live) list.addItem(tool("Free now", R.drawable.car_free, NearScreen.FREE));
        return new GridTemplate.Builder().setTitle("evpark.si").setHeaderAction(Action.APP_ICON).setSingleList(list.build()).build();
    }
}
