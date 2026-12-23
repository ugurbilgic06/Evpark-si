package si.evpark.app.car;

/**
 * The phone and the car screen: the page hands its trip to the car screen, and the car screen says when it is guiding, so
 * the phone stays quiet (EvparkCarPlugin passes both ways). Main thread only.
 */
final class CarLink {
    /**
     * guiding, and why the car says so. "opened": the car screen came up, a trip already running on the phone is handed over.
     * "ended": the trip was ended in the car, the phone ends it too. "arrived": the car has said so, the phone need not.
     */
    interface Listener { void guiding(boolean on, String why); }

    interface Edited { void changed(CarState.Fav dest, CarState.Fav via); }
    static Edited edited;
    static NavScreen nav;
    static Listener listener;
    static boolean guiding;

    private CarLink() { }

    static void opened(NavScreen n) {
        nav = n;
        if (listener != null) listener.guiding(guiding, "opened");
    }

    static void setGuiding(boolean on) { setGuiding(on, ""); }

    static void setGuiding(boolean on, String why) {
        if (why.equals("ended") || why.equals("arrived")) CarState.freeOver();
        if (on == guiding) return;
        guiding = on;
        if (listener != null) listener.guiding(on, why);
    }

    /** A trip started on the phone (lat null: the phone ended its trip). False when no car screen shows Evpark's navigation. */
    static boolean navigate(Double lat, Double lon, String name, String route, double at, CarState.Fav via, boolean edit, String trip) {
        if (lat == null || lon == null) CarState.freeOver();
        NavScreen n = nav;
        if (n == null) return false;
        if (lat != null && lon != null) {
            if (edit && (trip == null || !trip.equals(n.phoneTrip))) return true;
            n.phoneTrip = trip;
            n.go(lat, lon, name, true, true, route, at, via, edit);
        } else n.phoneEnded();
        return true;
    }
}
