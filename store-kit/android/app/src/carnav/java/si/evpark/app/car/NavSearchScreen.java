package si.evpark.app.car;

import android.location.Location;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.SearchTemplate;
import androidx.car.app.model.Template;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Search stays usable when the host disables the keyboard. Keep each category in the first six rows. */
final class NavSearchScreen extends Screen implements SearchTemplate.SearchCallback, DefaultLifecycleObserver {
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final NavScreen nav;
    private volatile Location here;
    private final List<CarState.Fav> initial = new ArrayList<>();
    private List<CarState.Fav> results = initial;
    private final int favouriteCount;
    private int revision;
    private Runnable debounce;

    NavSearchScreen(CarContext c, NavScreen nav, Location here) {
        super(c);
        this.nav = nav;
        getLifecycle().addObserver(this);
        List<CarState.Fav> recent = CarState.places(c, "recent");
        recent.addAll(CarState.places(c, "carRecent"));
        recent.sort((a, b) -> Long.compare(b.at, a.at));
        add(CarState.favs(c), NavText.t("Favourites"), 3);
        favouriteCount = initial.size();
        add(recent, NavText.t("Recent places"), initial.size() + 2);
        if (here != null) loadChargers(here);
        else nav.waitingSearch = this;
    }

    void loadChargers(Location here) {
        this.here = here;
        CarContext c = getCarContext();
        io.execute(() -> {
            List<CarState.Fav> stations = new ArrayList<>();
            double lat = here.getLatitude(), lon = here.getLongitude();
            try {
                CarData data = CarData.get(c);
                for (CarData.Site x : data.sites(data.country(lat, lon), lat, lon, 6, false)) {
                    stations.add(new CarState.Fav(NearScreen.title(x), NavText.shortKm(c, x.dist), x.lat, x.lon));
                }
            } catch (Exception ignored) { }
            main.post(() -> {
                if (io.isShutdown()) return;
                add(stations, NavText.t("Chargers"), 6);
                if (results == initial) invalidate();
            });
        });
    }

    private void add(List<CarState.Fav> places, String group, int limit) {
        for (CarState.Fav f : places) {
            if (initial.size() >= limit) break;
            boolean duplicate = false;
            for (CarState.Fav x : initial) if (x.lat == f.lat && x.lon == f.lon) duplicate = true;
            if (!duplicate) initial.add(new CarState.Fav(f.name.isEmpty() ? CarText.t("Charging station") : f.name,
                    group + (f.op.isEmpty() ? "" : " · " + f.op), f.lat, f.lon));
        }
    }

    @Override
    public void onDestroy(@NonNull LifecycleOwner owner) {
        if (nav.waitingSearch == this) nav.waitingSearch = null;
        revision++;
        main.removeCallbacksAndMessages(null);
        io.shutdownNow();
    }

    @Override
    public void onSearchTextChanged(@NonNull String text) {
        if (debounce != null) main.removeCallbacks(debounce);
        int id = ++revision;
        String query = text.trim();
        results = initial;
        invalidate();
        if (query.length() < 2) return;
        debounce = () -> io.execute(() -> {
            List<CarState.Fav> found = photon(query);
            main.post(() -> {
                if (revision != id) return;
                results = found;
                invalidate();
            });
        });
        main.postDelayed(debounce, 220);
    }

    @Override
    public void onSearchSubmitted(@NonNull String text) { onSearchTextChanged(text); }

    private List<CarState.Fav> photon(String query) {
        List<CarState.Fav> out = new ArrayList<>();
        Uri.Builder uri = Uri.parse("https://photon.komoot.io/api/").buildUpon()
                .appendQueryParameter("limit", "6").appendQueryParameter("q", query);
        if (here != null) uri.appendQueryParameter("lat", String.valueOf(here.getLatitude())).appendQueryParameter("lon", String.valueOf(here.getLongitude()));
        String lang = CarText.lang();
        if (Arrays.asList("de", "en", "fr", "it").contains(lang)) uri.appendQueryParameter("lang", lang);
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(uri.build().toString()).openConnection();
            h.setConnectTimeout(5000);
            h.setReadTimeout(5000);
            JSONArray a = new JSONObject(NavRouter.read(h.getInputStream())).getJSONArray("features");
            for (int i = 0; i < a.length(); i++) {
                JSONObject f = a.getJSONObject(i), p = f.getJSONObject("properties");
                JSONArray xy = f.getJSONObject("geometry").getJSONArray("coordinates");
                String street = (p.optString("street") + " " + p.optString("housenumber")).trim();
                String city = p.optString("city", p.optString("state"));
                String name = p.optString("name", street.isEmpty() ? city : street);
                if (name.isEmpty()) continue;
                if (!street.isEmpty() && !name.equals(street)) name += ", " + street;
                out.add(new CarState.Fav(name, city.equals(name) ? p.optString("country") : city, xy.getDouble(1), xy.getDouble(0)));
            }
        } catch (Exception ignored) {
        } finally {
            if (h != null) h.disconnect();
        }
        return out;
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        ItemList.Builder rows = new ItemList.Builder().setNoItemsMessage(NavText.t("Search places"));
        boolean remove = nav.hasStop() && results == initial;
        int count = Math.min(results.size(), remove ? 5 : 6);
        for (int i = 0; i <= count; i++) {
            if (remove && i == favouriteCount) rows.addItem(new Row.Builder().setTitle(NavText.t("Remove stop"))
                    .setOnClickListener(() -> nav.change(null, true)).build());
            if (i == count) break;
            CarState.Fav f = results.get(i);
            Row.Builder row = new Row.Builder().setTitle(f.name).setOnClickListener(() ->
                    getScreenManager().push(new Choices(getCarContext(), nav, f)));
            if (!f.op.isEmpty()) row.addText(f.op);
            rows.addItem(row.build());
        }
        return new SearchTemplate.Builder(this).setHeaderAction(Action.BACK).setSearchHint(NavText.t("Search places"))
                .setShowKeyboardByDefault(false).setItemList(rows.build()).build();
    }

    private static final class Choices extends Screen {
        private final NavScreen nav;
        private final CarState.Fav place;

        Choices(CarContext c, NavScreen nav, CarState.Fav place) {
            super(c);
            this.nav = nav;
            this.place = place;
        }

        @NonNull
        @Override
        public Template onGetTemplate() {
            ItemList.Builder rows = new ItemList.Builder();
            if (nav.guiding()) rows.addItem(new Row.Builder().setTitle(NavText.t("Add stop")).setOnClickListener(() -> nav.change(place, true)).build());
            rows.addItem(new Row.Builder().setTitle(NavText.t("Go here")).setOnClickListener(() -> nav.change(place, false)).build());
            if (nav.hasStop()) rows.addItem(new Row.Builder().setTitle(NavText.t("Remove stop")).setOnClickListener(() -> nav.change(null, true)).build());
            return new ListTemplate.Builder().setTitle(place.name).setHeaderAction(Action.BACK).setSingleList(rows.build()).build();
        }
    }
}
