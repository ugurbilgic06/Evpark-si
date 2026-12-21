package si.evpark.app.car;

/**
 * The phone and the car screen: the page hands its trip to the car screen, and the car screen says when it is guiding, so
 * the phone stays quiet (EvparkCarPlugin passes both ways). Main thread only.
 */
final class CarLink {
    interface Listener { void guiding(boolean on); }

    static NavScreen nav;
    static Listener listener;
    static boolean guiding;

    private CarLink() { }

    static void setGuiding(boolean on) {
        if (on == guiding) return;
        guiding = on;
        if (listener != null) listener.guiding(on);
    }

    /** A trip started on the phone (lat null: the phone ended its trip). False when no car screen shows Evpark's navigation. */
    static boolean navigate(Double lat, Double lon, String name) {
        NavScreen n = nav;
        if (n == null) return false;
        if (lat != null && lon != null) n.go(lat, lon, name, true, true);
        else n.phoneEnded();
        return true;
    }
}
