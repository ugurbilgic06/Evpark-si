package si.evpark.app.car;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Action;
import androidx.car.app.model.CarColor;
import androidx.car.app.model.Pane;
import androidx.car.app.model.PaneTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import androidx.lifecycle.LifecycleOwner;

/** One charging place. Directions remains available even if all optional data fails. */
final class PlaceScreen extends CarScreen {
    private final CarData.Site site;
    private final String country;
    private final int max;
    private Details details;

    private static final class Details {
        CarData.Live live;
        String[] price;
    }

    PlaceScreen(@NonNull CarContext c, CarData.Site s, String country) {
        super(c);
        site = s;
        this.country = country;
        max = limit(ConstraintManager.CONTENT_LIMIT_TYPE_PANE, 3, 3);
        if (max == 1 || (site.ops.isEmpty() && !CarData.hasLive(country))) details = new Details();
    }

    @Override
    public void onStart(@NonNull LifecycleOwner owner) {
        if (details != null) return;
        CarData data = new CarData(getCarContext());
        read(2500, () -> {
            Details d = new Details();
            d.price = data.price(country, site.ops);
            d.live = data.liveAt(country, site);
            return d;
        }, d -> {
            details = d == null ? new Details() : d;
            update();
        });
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        Pane.Builder p = new Pane.Builder();
        p.addAction(new Action.Builder().setTitle(CarText.t("Directions")).setBackgroundColor(CarColor.PRIMARY)
                .setOnClickListener(() -> navigate("geo:" + site.lat + "," + site.lon)).build());
        if (details == null) p.setLoading(true);
        else {
            String ops = String.join(", ", site.ops);
            p.addRow(new Row.Builder().setTitle(ops.isEmpty() ? CarText.t("Charging station") : ops)
                    .addText(NearScreen.withDistance(site.dist, CarText.t("%d charge points", site.pts))).build());
            CarData.Live live = details.live;
            if (live != null && max >= 2) {
                Row.Builder r = new Row.Builder().setTitle(CarText.t("Free now: %d of %d", live.f, live.f + live.b + live.o));
                if (live.dn > 0) r.addText(CarText.t("Fast DC free: %d of %d", live.df, live.dn));
                r.addText(CarText.t("Live status, %d min ago", Math.max(1, (System.currentTimeMillis() - live.at) / 60000)) + (live.src.isEmpty() ? "" : " · " + live.src));
                p.addRow(r.build());
            }
            String[] price = details.price;
            if (price != null && max >= (live == null ? 2 : 3))
                p.addRow(new Row.Builder().setTitle(price[0]).addText(CarText.t("List price, checked %@. Confirm at the charger.", price[1])).build());
        }
        return new PaneTemplate.Builder(p.build()).setTitle(NearScreen.title(site)).setHeaderAction(Action.BACK).build();
    }
}
