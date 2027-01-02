package si.evpark.app.car;

import android.content.Context;
import android.os.SystemClock;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Serve local snapshots immediately. Only live availability has no bundled copy. */
final class CarFiles {
    interface Parser<T> { T read(InputStream in) throws Exception; }

    private static final ExecutorService DOWNLOADS = Executors.newSingleThreadExecutor();
    private static final ExecutorService LIVE = Executors.newSingleThreadExecutor();
    private static final Map<String, Future<?>> pending = new HashMap<>();
    private final Context ctx;

    CarFiles(Context c) { ctx = c.getApplicationContext(); }

    private File cache(String path) {
        return new File(ctx.getCacheDir(), "car-" + path.replace('/', '-'));
    }

    private static int maxBytes(String path) {
        return path.equals("tariffs.json") ? 128 * 1024 : 12 * 1024 * 1024;
    }

    private static <T> T cached(File file, String path, Parser<T> parser) {
        if (!file.isFile() || file.length() > maxBytes(path)) return null;
        try (InputStream in = new FileInputStream(file)) {
            return parser.read(in);
        } catch (Exception e) { return null; }
    }

    <T> T local(String path, long age, Parser<T> parser) throws Exception {
        File f = cache(path);
        T value = cached(f, path, parser);
        if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
        if (value != null && System.currentTimeMillis() - f.lastModified() < age) return value;
        try {
            if (value != null) return value;
            try (InputStream in = ctx.getAssets().open("public/" + path)) { return parser.read(in); }
        } finally {
            if (!Thread.currentThread().isInterrupted()) refresh(path, f, parser, false);
        }
    }

    <T> T live(String country, Parser<T> parser) {
        String path = "live/" + country + ".json";
        File f = cache(path);
        T value = cached(f, path, parser);
        if (Thread.currentThread().isInterrupted()) return null;
        if (value != null && System.currentTimeMillis() - f.lastModified() < 240000) return value;
        // Reuse the validation scan on a cold start. A concurrent search may have
        // started the download for different sites, in which case read its file.
        AtomicReference<T> fresh = new AtomicReference<>();
        Future<?> download = refresh(path, f, in -> {
            T parsed = parser.read(in);
            fresh.set(parsed);
            return parsed;
        }, true);
        if (value != null) return value;
        // One short wait per search, independent of the number of stations.
        try {
            download.get(1500, TimeUnit.MILLISECONDS);
            return fresh.get() != null ? fresh.get() : cached(f, path, parser);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception ignored) { }
        return null;
    }

    private static synchronized Future<?> refresh(String path, File f, Parser<?> parser, boolean live) {
        Future<?> old = pending.get(path);
        if (old != null && !old.isDone()) return old;
        Future<?> next = (live ? LIVE : DOWNLOADS).submit(() -> {
            String base = live ? "https://raw.githubusercontent.com/ugurbilgic06/Evpark-si/"
                    : "https://evpark.si/";
            HttpURLConnection c = null;
            File temp = new File(f.getPath() + ".tmp");
            try {
                long deadline = SystemClock.elapsedRealtime() + 10000;
                c = (HttpURLConnection) new URL(base + path).openConnection();
                c.setConnectTimeout(3000);
                c.setReadTimeout(3000);
                c.setUseCaches(false);
                if (c.getResponseCode() != 200) return;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(temp)) {
                    byte[] buf = new byte[32768];
                    int count = 0, n;
                    while ((n = in.read(buf)) != -1) {
                        if ((count += n) > maxBytes(path) || SystemClock.elapsedRealtime() >= deadline) return;
                        out.write(buf, 0, n);
                    }
                }
                // Never let a partial download or an HTTP 200 error page replace good data.
                if (cached(temp, path, parser) != null && !temp.renameTo(f))
                    throw new IOException("Cannot publish car cache");
            } catch (Exception e) {
                Log.d("EvparkAuto", "Refresh unavailable", e);
            } finally {
                temp.delete();
                if (c != null) c.disconnect();
            }
        });
        pending.put(path, next);
        return next;
    }
}
