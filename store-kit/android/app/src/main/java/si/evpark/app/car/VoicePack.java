package si.evpark.app.car;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;

/** Publish the index last. Interrupted writes cannot replace a working clip. */
final class VoicePack {
    private VoicePack() { }

    private static File directory(Context ctx, String id) throws IOException {
        if (!id.matches("[a-z]{2}-[1-6]")) throw new IOException();
        return new File(ctx.getNoBackupFilesDir(), "voice-v1/" + id);
    }

    private static String hash(byte[] bytes) throws Exception {
        return Base64.encodeToString(MessageDigest.getInstance("SHA-256").digest(bytes),
                Base64.NO_WRAP | Base64.URL_SAFE | Base64.NO_PADDING);
    }

    private static void write(File file, byte[] bytes) throws IOException {
        File tmp = new File(file.getParentFile(), "incoming");
        Files.write(tmp.toPath(), bytes);
        Files.move(tmp.toPath(), file.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
    }

    static synchronized boolean install(Context ctx, String id, String raw) throws Exception {
        File dir = directory(ctx, id), index = new File(dir, "index.json");
        if (raw == null) {
            if (!index.isFile()) return false;
            try {
                JSONObject saved = read(dir);
                for (java.util.Iterator<String> it = saved.keys(); it.hasNext();) {
                    if (checked(dir, saved.getString(it.next())) == null) return false;
                }
                return saved.length() > 0;
            } catch (Exception damaged) { return false; }
        }
        if (raw.length() > 8000000) return false;
        JSONObject pack = new JSONObject(raw), keys = new JSONObject();
        JSONArray clips = pack.getJSONArray("clips");
        if (pack.getInt("version") != 1 || !id.equals(pack.getString("id"))
                || clips.length() < 1 || clips.length() > 256) return false;
        Files.createDirectories(dir.toPath());
        for (int i = 0; i < clips.length(); i++) {
            JSONObject clip = clips.getJSONObject(i);
            byte[] bytes = Base64.decode(clip.getString("audio"), Base64.DEFAULT);
            String name = hash(bytes);
            JSONArray phrases = clip.getJSONArray("keys");
            if (bytes.length < 16 || bytes.length > 128000 || !name.equals(clip.getString("sha256"))
                    || !"ftyp".equals(new String(bytes, 4, 4, StandardCharsets.US_ASCII))
                    || phrases.length() < 1 || phrases.length() > 8) return false;
            for (int j = 0; j < phrases.length(); j++) {
                String key = phrases.getString(j);
                if (key.isEmpty() || key.length() > 256 || keys.has(key)) return false;
                keys.put(key, name);
            }
            write(new File(dir, name + ".m4a"), bytes);
        }
        write(index, keys.toString().getBytes(StandardCharsets.UTF_8));
        return true;
    }

    private static JSONObject read(File dir) throws Exception {
        return new JSONObject(new String(Files.readAllBytes(new File(dir, "index.json").toPath()), StandardCharsets.UTF_8));
    }

    private static File checked(File dir, String name) throws Exception {
        if (!name.matches("[A-Za-z0-9_-]{43}")) return null;
        File file = new File(dir, name + ".m4a");
        return name.equals(hash(Files.readAllBytes(file.toPath()))) ? file : null;
    }

    static List<File> resolve(Context ctx, String id, String language, String[] parts) {
        if (!id.startsWith(language + "-") || parts.length == 0) return null;
        try {
            ConnectivityManager cm = ctx.getSystemService(ConnectivityManager.class);
            NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork());
            if (caps == null || !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)) return null;
            File dir = directory(ctx, id);
            JSONObject keys = read(dir);
            List<File> files = new ArrayList<>();
            for (String part : parts) {
                File f = checked(dir, keys.getString(part));
                if (f == null) return null;
                files.add(f);
            }
            return files;
        } catch (Exception ignored) { return null; }
    }
}
