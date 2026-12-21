package si.evpark.app.car;

import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Action;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.SectionedItemList;
import androidx.car.app.model.Template;
import androidx.car.app.versioning.CarAppApiLevels;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Where to drive: the phone's favourites, then fast and nearby chargers. A row plans the route and shows it on the map. */
final class ChargersScreen extends Screen {
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();

    private static final class Item {
        final String title, text;
        final double lat, lon;
        final boolean fav;

        Item(String title, String text, double lat, double lon, boolean fav) {
            this.title = title;
            this.text = text;
            this.lat = lat;
            this.lon = lon;
            this.fav = fav;
        }
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private final NavScreen nav;
    private List<Item> favs, fast, near;
    private boolean loading = true;

    ChargersScreen(@NonNull CarContext c, NavScreen nav, double lat, double lon) {
        super(c);
        this.nav = nav;
        load(lat, lon);
    }

    private int limit() {
        try {
            if (getCarContext().getCarAppApiLevel() >= CarAppApiLevels.LEVEL_2)
                return Math.max(6, Math.min(15, getCarContext().getCarService(ConstraintManager.class).getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_LIST)));
        } catch (Exception ignored) { }
        return 6;
    }

    private static boolean same(double a, double b, double c, double d) { return CarData.km(a, b, c, d) < 0.05; }

    private String line(CarData.Site x) {
        String power = x.kw > 0 ? Math.round(x.kw) + " kW " + (x.dc > 0 ? "DC" : "AC") : "AC";
        String op = x.ops.isEmpty() || x.ops.get(0).equals(x.name) ? "" : " · " + x.ops.get(0);
        return NavText.shortKm(getCarContext(), x.dist) + " · " + power + op;
    }

    private void load(double lat, double lon) {
        CarContext c = getCarContext();
        int max = limit(), per = Math.max(2, max / 3);
        IO.execute(() -> {
            List<Item> f = new ArrayList<>(), q = new ArrayList<>(), n = new ArrayList<>();
            List<CarState.Fav> all = new ArrayList<>(CarState.favs(c));
            all.sort((a, b) -> Double.compare(CarData.km(lat, lon, a.lat, a.lon), CarData.km(lat, lon, b.lat, b.lon)));
            for (CarState.Fav x : all) {
                if (f.size() >= Math.min(4, per)) break;
                String sub = NavText.shortKm(c, CarData.km(lat, lon, x.lat, x.lon)) + (x.op.isEmpty() || x.op.equals(x.name) ? "" : " · " + x.op);
                f.add(new Item(x.name.isEmpty() ? CarText.t("Charging station") : x.name, sub, x.lat, x.lon, true));
            }
            try {
                CarData d = CarData.get(c);
                String l = d.country(lat, lon);
                for (CarData.Site x : d.sites(l, lat, lon, per + 2, true)) {
                    if (q.size() >= per) break;
                    boolean dup = false;
                    for (Item i : f) if (same(i.lat, i.lon, x.lat, x.lon)) dup = true;
                    if (!dup) q.add(new Item(NearScreen.title(x), line(x), x.lat, x.lon, false));
                }
                int room = Math.max(1, max - f.size() - q.size());
                for (CarData.Site x : d.sites(l, lat, lon, room + q.size() + f.size(), false)) {
                    if (n.size() >= room) break;
                    boolean dup = false;
                    for (Item i : f) if (same(i.lat, i.lon, x.lat, x.lon)) dup = true;
                    for (Item i : q) if (same(i.lat, i.lon, x.lat, x.lon)) dup = true;
                    if (!dup) n.add(new Item(NearScreen.title(x), line(x), x.lat, x.lon, false));
                }
            } catch (Exception ignored) { }
            main.post(() -> {
                favs = f;
                fast = q;
                near = n;
                loading = false;
                invalidate();
            });
        });
    }

    private ItemList rows(List<Item> items) {
        ItemList.Builder b = new ItemList.Builder();
        for (Item x : items) {
            Row.Builder r = new Row.Builder().setTitle(x.title).addText(x.text).setOnClickListener(() -> nav.go(x.lat, x.lon, x.title, false, false));
            if (x.fav) r.setImage(NavIcons.button(NavIcons.star()));
            b.addItem(r.build());
        }
        return b.build();
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        ListTemplate.Builder b = new ListTemplate.Builder().setTitle(NavText.t("Chargers")).setHeaderAction(Action.BACK);
        if (loading) return b.setLoading(true).build();
        boolean any = false;
        if (!favs.isEmpty()) { b.addSectionedList(SectionedItemList.create(rows(favs), NavText.t("Favourites"))); any = true; }
        if (!fast.isEmpty()) { b.addSectionedList(SectionedItemList.create(rows(fast), CarText.t("Fast charger"))); any = true; }
        if (!near.isEmpty()) { b.addSectionedList(SectionedItemList.create(rows(near), CarText.t("Nearest charger"))); any = true; }
        if (!any) b.setSingleList(new ItemList.Builder().setNoItemsMessage(CarText.t("No stations here. Move the map.")).build());
        return b.build();
    }
}
