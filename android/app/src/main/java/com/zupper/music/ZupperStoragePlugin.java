package com.zupper.music;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "ZupperStorage",
    permissions = {
        @Permission(alias = "audio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "read", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }),
        @Permission(
            alias = "legacy",
            strings = {
                Manifest.permission.READ_EXTERNAL_STORAGE,
                Manifest.permission.WRITE_EXTERNAL_STORAGE
            }
        )
    }
)
public class ZupperStoragePlugin extends Plugin {

    private static final String FOLDER_NAME = "Zupper Music";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private String activeAlias() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return "audio";
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return "read";
        }
        return "legacy";
    }

    private JSObject permissionResult() {
        String alias = activeAlias();
        JSObject result = new JSObject();
        result.put("granted", getPermissionState(alias) == PermissionState.GRANTED);
        return result;
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        call.resolve(permissionResult());
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        String alias = activeAlias();
        if (getPermissionState(alias) == PermissionState.GRANTED) {
            call.resolve(permissionResult());
            return;
        }
        requestPermissionForAlias(alias, call, "storagePermissionCallback");
    }

    @PermissionCallback
    private void storagePermissionCallback(PluginCall call) {
        call.resolve(permissionResult());
    }

    @PluginMethod
    public void downloadAudio(PluginCall call) {
        final String urlString = call.getString("url");
        final String mime = call.getString("mime", "audio/mpeg");
        final String downloadId = call.getString("id", "track");
        final String fileName = sanitizeFileName(call.getString("fileName", "Untitled"));

        if (
            urlString == null ||
            !(urlString.startsWith("https://") || urlString.startsWith("http://"))
        ) {
            call.reject("This song link is not valid.", "INVALID_URL");
            return;
        }

        if (
            Build.VERSION.SDK_INT <= Build.VERSION_CODES.P &&
            getPermissionState("legacy") != PermissionState.GRANTED
        ) {
            call.reject(
                "Allow storage access so Zupper can save songs to Downloads/Zupper Music.",
                "PERMISSION_REQUIRED"
            );
            return;
        }

        executor.execute(() -> {
            HttpURLConnection connection = null;
            Uri insertedUri = null;
            File tempFile = null;
            try {
                String currentUrl = urlString;
                int status = 0;
                for (int attempt = 0; attempt < 8; attempt += 1) {
                    URL url = new URL(currentUrl);
                    connection = (HttpURLConnection) url.openConnection();
                    connection.setInstanceFollowRedirects(false);
                    connection.setConnectTimeout(15000);
                    connection.setReadTimeout(30000);
                    connection.setRequestProperty("User-Agent", "Zupper-Music");
                    connection.setRequestProperty("Accept", "audio/mpeg, audio/*");
                    status = connection.getResponseCode();
                    if (
                        status == HttpURLConnection.HTTP_MOVED_PERM ||
                        status == HttpURLConnection.HTTP_MOVED_TEMP ||
                        status == HttpURLConnection.HTTP_SEE_OTHER ||
                        status == 307 ||
                        status == 308
                    ) {
                        String location = connection.getHeaderField("Location");
                        connection.disconnect();
                        if (location == null) {
                            throw new IOException("The song link did not redirect correctly.");
                        }
                        currentUrl = new URL(url, location).toString();
                        continue;
                    }
                    break;
                }

                if (connection == null || status != HttpURLConnection.HTTP_OK) {
                    throw new IOException("Could not download this song right now. Try again in a moment.");
                }

                String contentType = connection.getContentType();
                if (contentType != null) {
                    String lower = contentType.toLowerCase();
                    if (
                        lower.startsWith("text/") ||
                        lower.startsWith("application/json") ||
                        lower.startsWith("application/xml")
                    ) {
                        throw new IOException("This song is not available to download right now.");
                    }
                }

                long total = connection.getContentLengthLong();
                long size;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = getContext().getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    values.put(
                        MediaStore.MediaColumns.RELATIVE_PATH,
                        Environment.DIRECTORY_DOWNLOADS + "/" + FOLDER_NAME
                    );
                    values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    insertedUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (insertedUri == null) {
                        throw new IOException("Could not create the song file in Downloads/Zupper Music.");
                    }
                    try (
                        InputStream input = connection.getInputStream();
                        OutputStream output = resolver.openOutputStream(insertedUri)
                    ) {
                        if (output == null) {
                            throw new IOException("Could not open the song file in Downloads/Zupper Music.");
                        }
                        size = copyWithProgress(input, output, total, downloadId);
                    }
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    resolver.update(insertedUri, done, null, null);

                    JSObject result = new JSObject();
                    result.put("uri", insertedUri.toString());
                    result.put("path", "Downloads/" + FOLDER_NAME + "/" + fileName);
                    result.put("size", size);
                    result.put("fileName", fileName);
                    call.resolve(result);
                } else {
                    File downloads = Environment.getExternalStoragePublicDirectory(
                        Environment.DIRECTORY_DOWNLOADS
                    );
                    File folder = new File(downloads, FOLDER_NAME);
                    if (!folder.exists() && !folder.mkdirs()) {
                        throw new IOException("Could not create the Zupper Music folder in Downloads.");
                    }
                    File target = new File(folder, fileName);
                    if (target.exists()) {
                        target.delete();
                    }
                    tempFile = new File(folder, "." + fileName + ".part");
                    try (
                        InputStream input = connection.getInputStream();
                        FileOutputStream output = new FileOutputStream(tempFile)
                    ) {
                        size = copyWithProgress(input, output, total, downloadId);
                    }
                    if (!tempFile.renameTo(target)) {
                        throw new IOException("Could not save the song file to Downloads.");
                    }
                    tempFile = null;

                    JSObject result = new JSObject();
                    result.put("uri", Uri.fromFile(target).toString());
                    result.put("path", target.getAbsolutePath());
                    result.put("size", size);
                    result.put("fileName", fileName);
                    call.resolve(result);
                }
            } catch (Exception error) {
                if (insertedUri != null) {
                    try {
                        getContext().getContentResolver().delete(insertedUri, null, null);
                    } catch (Exception ignored) {
                        // The pending file may already be gone.
                    }
                }
                if (tempFile != null && tempFile.exists()) {
                    tempFile.delete();
                }
                String message = error.getMessage();
                if (message == null || message.trim().isEmpty()) {
                    message = "Could not download this song right now.";
                }
                call.reject(message, error);
            } finally {
                if (connection != null) {
                    connection.disconnect();
                }
            }
        });
    }

    @PluginMethod
    public void readAudio(PluginCall call) {
        final String uriString = call.getString("uri");
        final String path = call.getString("path");
        final String mime = call.getString("mime", "audio/mpeg");

        executor.execute(() -> {
            try {
                InputStream input = openInput(uriString, path);
                if (input == null) {
                    throw new IOException("The downloaded song file is missing from Downloads.");
                }
                ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                try (InputStream stream = input) {
                    byte[] chunk = new byte[32768];
                    int read;
                    while ((read = stream.read(chunk)) != -1) {
                        buffer.write(chunk, 0, read);
                    }
                }
                byte[] bytes = buffer.toByteArray();
                if (bytes.length == 0) {
                    throw new IOException("The downloaded song file is empty.");
                }
                JSObject result = new JSObject();
                result.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP));
                result.put("mime", mime);
                result.put("size", bytes.length);
                call.resolve(result);
            } catch (Exception error) {
                String message = error.getMessage();
                if (message == null || message.trim().isEmpty()) {
                    message = "The downloaded song file could not be read.";
                }
                call.reject(message, error);
            }
        });
    }

    @PluginMethod
    public void deleteAudio(PluginCall call) {
        final String uriString = call.getString("uri");
        final String path = call.getString("path");

        executor.execute(() -> {
            try {
                if (uriString != null && uriString.startsWith("content://")) {
                    getContext().getContentResolver().delete(Uri.parse(uriString), null, null);
                } else if (uriString != null && uriString.startsWith("file://")) {
                    File file = new File(Uri.parse(uriString).getPath());
                    if (file.exists()) {
                        file.delete();
                    }
                } else if (path != null) {
                    File file = new File(path);
                    if (file.exists()) {
                        file.delete();
                    }
                }
                call.resolve();
            } catch (Exception error) {
                call.reject("Could not delete the downloaded song file.", error);
            }
        });
    }

    private InputStream openInput(String uriString, String path) throws IOException {
        IOException firstError = null;
        if (uriString != null && uriString.startsWith("content://")) {
            try {
                InputStream input = getContext().getContentResolver().openInputStream(Uri.parse(uriString));
                if (input != null) return input;
            } catch (Exception error) {
                firstError = new IOException(error.getMessage());
            }
        }
        if (uriString != null && uriString.startsWith("file://")) {
            try {
                InputStream input = new FileInputStream(new File(Uri.parse(uriString).getPath()));
                return input;
            } catch (Exception error) {
                firstError = new IOException(error.getMessage());
            }
        }
        // The old link can go stale after an app update. Try the Downloads file
        // by its path and then by its name in MediaStore.
        List<File> candidates = new ArrayList<>();
        if (path != null && !path.isEmpty()) {
            if (path.startsWith("/")) {
                candidates.add(new File(path));
            } else {
                File downloads = Environment.getExternalStoragePublicDirectory(
                    Environment.DIRECTORY_DOWNLOADS
                );
                String relative = path.startsWith("Downloads/")
                    ? path.substring("Downloads/".length())
                    : path;
                candidates.add(new File(downloads, relative));
                candidates.add(new File(path));
            }
            if (uriString != null) {
                String name = new File(path).getName();
                InputStream byName = openMediaStoreByName(name);
                if (byName != null) return byName;
            }
        }
        for (File candidate : candidates) {
            try {
                if (candidate.exists()) return new FileInputStream(candidate);
            } catch (Exception ignored) {
                // Try the next place.
            }
        }
        if (uriString != null) {
            try {
                InputStream input = new FileInputStream(new File(uriString));
                return input;
            } catch (Exception error) {
                if (firstError == null) firstError = new IOException(error.getMessage());
            }
        }
        if (firstError != null) throw firstError;
        return null;
    }

    private InputStream openMediaStoreByName(String name) {
        if (name == null || name.isEmpty()) return null;
        Uri collection = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? MediaStore.Downloads.EXTERNAL_CONTENT_URI
            : MediaStore.Files.getContentUri("external");
        try (
            Cursor cursor = getContext()
                .getContentResolver()
                .query(
                    collection,
                    new String[] { MediaStore.MediaColumns._ID },
                    MediaStore.MediaColumns.DISPLAY_NAME + "=?",
                    new String[] { name },
                    null
                )
        ) {
            if (cursor != null && cursor.moveToFirst()) {
                long id = cursor.getLong(0);
                Uri uri = ContentUris.withAppendedId(collection, id);
                return getContext().getContentResolver().openInputStream(uri);
            }
        } catch (Exception ignored) {
            // MediaStore lookup is best-effort.
        }
        return null;
    }

    private long copyWithProgress(
        InputStream input,
        OutputStream output,
        long total,
        String downloadId
    ) throws IOException {
        byte[] buffer = new byte[32768];
        int read;
        long done = 0;
        int lastPercent = -1;
        while ((read = input.read(buffer)) != -1) {
            output.write(buffer, 0, read);
            done += read;
            if (total > 0) {
                int percent = (int) Math.min(100, (done * 100) / total);
                if (percent != lastPercent) {
                    lastPercent = percent;
                    JSObject progress = new JSObject();
                    progress.put("id", downloadId);
                    progress.put("percent", percent);
                    notifyListeners("downloadProgress", progress);
                }
            }
        }
        output.flush();
        return done;
    }

    private String sanitizeFileName(String value) {
        String clean = value == null ? "Untitled" : value;
        clean = clean.replaceAll("[\\\\/:*?\"<>|\\u0000-\\u001f]+", " ");
        clean = clean.replaceAll("\\s+", " ").trim();
        if (clean.length() > 90) {
            clean = clean.substring(0, 90).trim();
        }
        if (clean.isEmpty()) {
            clean = "Untitled";
        }
        if (!clean.toLowerCase().endsWith(".mp3")) {
            clean = clean + ".mp3";
        }
        return clean;
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
