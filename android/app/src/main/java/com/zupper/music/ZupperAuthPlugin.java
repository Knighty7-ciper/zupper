package com.zupper.music;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Passes the Spotify login redirect (com.zupper.music://callback#...) to JavaScript. */
@CapacitorPlugin(name = "ZupperAuth")
public class ZupperAuthPlugin extends Plugin {

    private static volatile ZupperAuthPlugin instance;
    private static volatile String pendingUrl = null;

    @Override
    public void load() {
        super.load();
        instance = this;
        if (pendingUrl != null) emitUrl(pendingUrl);
    }

    public static void handleUrl(String url) {
        if (url == null || url.isEmpty()) return;
        pendingUrl = url;
        emitUrl(url);
    }

    private static void emitUrl(String url) {
        final ZupperAuthPlugin plugin = instance;
        if (plugin == null || plugin.getBridge() == null) return;
        plugin
            .getBridge()
            .executeOnMainThread(() -> {
                try {
                    JSObject data = new JSObject();
                    data.put("url", url);
                    plugin.notifyListeners("urlOpen", data);
                } catch (Exception ignored) {}
            });
    }

    @PluginMethod
    public void getLaunchUrl(PluginCall call) {
        if (pendingUrl == null) {
            call.resolve();
            return;
        }
        String url = pendingUrl;
        pendingUrl = null;
        JSObject data = new JSObject();
        data.put("url", url);
        call.resolve(data);
    }

    @PluginMethod
    public void clear(PluginCall call) {
        pendingUrl = null;
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
        super.handleOnDestroy();
    }
}
