package si.evpark.app.car;

import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.CarToast;
import androidx.car.app.HostException;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.CarColor;
import androidx.car.app.model.Pane;
import androidx.car.app.model.PaneTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;

import java.util.concurrent.Executors;

/** One charging place: operators, live free/busy where published, list price where we have it, and Directions. */
final class PlaceScreen extends Screen {
    private final CarData.Site site;
    private final String country;
    private CarData.Live live;
    private String[] price;
    private boolean loading = true;

    PlaceScreen(@NonNull CarContext c, CarData.Site s, String country) {
        super(c);
        site = s;
        this.country = country;
        Handler main = new Handler(Looper.getMainLooper());
        Executors.newSingleThreadExecutor().execute(() -> {
            CarData d = CarData.get(c);
            CarData.Live lv = d.liveAt(country, s.lat, s.lon);
            String[] pr = d.price(country, s.ops);
            main.post(() -> { live = lv; price = pr; loading = false; invalidate(); });
        });
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        Pane.Builder p = new Pane.Builder();
        if (loading) p.setLoading(true);
        else {
            String ops = String.join(", ", site.ops);
            p.addRow(new Row.Builder().setTitle(ops.isEmpty() ? CarText.t("Charging station") : ops)
                    .addText(NearScreen.dist(site.dist) + " · " + CarText.t("%d charge points", site.pts)).build());
            if (live != null) {
                Row.Builder r = new Row.Builder().setTitle(CarText.t("Free now: %d of %d", live.f, live.f + live.b + live.o));
                if (live.dn > 0) r.addText(CarText.t("Fast DC free: %d of %d", live.df, live.dn));
                r.addText(CarText.t("Live status, %d min ago", Math.max(1, (System.currentTimeMillis() - live.at) / 60000)) + (live.src.isEmpty() ? "" : " · " + live.src));
                p.addRow(r.build());
            }
            if (price != null)
                p.addRow(new Row.Builder().setTitle(price[0]).addText(CarText.t("List price, checked %@. Confirm at the charger.", price[1])).build());
            p.addAction(new Action.Builder().setTitle(CarText.t("Directions")).setBackgroundColor(CarColor.PRIMARY)
                    .setOnClickListener(() -> {
                        try {
                            getCarContext().startCarApp(new Intent(CarContext.ACTION_NAVIGATE,
                                    Uri.parse("geo:" + site.lat + "," + site.lon + "?q=" + site.lat + "," + site.lon)));
                        } catch (HostException e) {
                            try {
                                CarToast.makeText(getCarContext(), CarText.t("Directions unavailable"), CarToast.LENGTH_SHORT).show();
                            } catch (HostException ignored) { }
                        }
                    }).build());
        }
        return new PaneTemplate.Builder(p.build()).setTitle(NearScreen.title(site)).setHeaderAction(Action.BACK).build();
    }
}
