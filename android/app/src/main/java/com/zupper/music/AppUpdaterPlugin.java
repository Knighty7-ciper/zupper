package com.zupper.music;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void getVersion(PluginCall call) {
        JSObject result = new JSObject();
        try {
            PackageManager manager = getContext().getPackageManager();
            PackageInfo info = manager.getPackageInfo(getContext().getPackageName(), 0);
            result.put("versionName", info.versionName == null ? "1.1.0" : info.versionName);
            result.put("versionCode", PackageInfoCompat.getLongVersionCode(info));
        } catch (Exception error) {
            result.put("versionName", "1.1.0");
            result.put("versionCode", 0);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        final String updateUrl = call.getString("url");
        if (updateUrl == null || !updateUrl.startsWith("https://")) {
            call.reject("This update link is not valid.", "INVALID_URL");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (!getContext().getPackageManager().canRequestPackageInstalls()) {
                Intent settings = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())
                );
                settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(settings);
                call.reject(
                    "Allow Zupper to install updates, then tap Update again.",
                    "PERMISSION_REQUIRED"
                );
                return;
            }
        }

        executor.execute(() -> {
            HttpURLConnection connection = null;
            try {
                String currentUrl = updateUrl;
                int status = 0;
                for (int attempt = 0; attempt < 6; attempt += 1) {
                    URL url = new URL(currentUrl);
                    connection = (HttpURLConnection) url.openConnection();
                    connection.setInstanceFollowRedirects(false);
                    connection.setConnectTimeout(15000);
                    connection.setReadTimeout(30000);
                    connection.setRequestProperty("User-Agent", "Zupper-Updater");
                    connection.setRequestProperty("Accept", "application/octet-stream");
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
                            throw new IOException("The update link did not redirect correctly.");
                        }
                        currentUrl = new URL(url, location).toString();
                        continue;
                    }
                    break;
                }

                if (connection == null || status != HttpURLConnection.HTTP_OK) {
                    throw new IOException("The update download failed (" + status + ").");
                }

                long total = connection.getContentLengthLong();
                File directory = new File(getContext().getCacheDir(), "updates");
                if (!directory.exists() && !directory.mkdirs()) {
                    throw new IOException("Could not prepare update storage.");
                }
                File apkFile = new File(directory, "zupper-update.apk");
                if (apkFile.exists() && !apkFile.delete()) {
                    throw new IOException("Could not replace the old update file.");
                }

                try (
                    InputStream input = connection.getInputStream();
                    FileOutputStream output = new FileOutputStream(apkFile)
                ) {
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
                                progress.put("percent", percent);
                                notifyListeners("downloadProgress", progress);
                            }
                        }
                    }
                }

                if (total > 0 && apkFile.length() != total) {
                    throw new IOException("The update download was incomplete.");
                }

                PackageManager manager = getContext().getPackageManager();
                PackageInfo archive = manager.getPackageArchiveInfo(
                    apkFile.getAbsolutePath(),
                    0
                );
                if (
                    archive == null ||
                    !getContext().getPackageName().equals(archive.packageName)
                ) {
                    throw new IOException("The downloaded update package is invalid.");
                }

                PackageInfo installed = manager.getPackageInfo(
                    getContext().getPackageName(),
                    0
                );
                if (
                    PackageInfoCompat.getLongVersionCode(archive) <=
                    PackageInfoCompat.getLongVersionCode(installed)
                ) {
                    throw new IOException("You already have the latest version.");
                }

                Uri uri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent install = new Intent(Intent.ACTION_VIEW);
                install.setDataAndType(
                    uri,
                    "application/vnd.android.package-archive"
                );
                install.addFlags(
                    Intent.FLAG_GRANT_READ_URI_PERMISSION |
                    Intent.FLAG_ACTIVITY_NEW_TASK
                );
                getContext().startActivity(install);
                call.resolve();
            } catch (Exception error) {
                String message = error.getMessage();
                if (message == null || message.trim().isEmpty()) {
                    message = "The update could not be installed. Try again.";
                }
                call.reject(message, error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
