package com.zupper.music;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

@CapacitorPlugin(name = "ZupperMedia")
public class ZupperMediaPlugin extends Plugin {

    private static volatile ZupperMediaPlugin instance;

    @Override
    public void load() {
        super.load();
        instance = this;
    }

    /** Called by the playback service to send state to JavaScript. */
    public static void emit(String event, String json) {
        ZupperMediaPlugin plugin = instance;
        if (plugin == null || plugin.getBridge() == null) return;
        plugin
            .getBridge()
            .executeOnMainThread(() -> {
                try {
                    plugin.notifyListeners(event, new JSObject(json));
                } catch (Exception ignored) {
                    // WebView may be gone while the service keeps playing.
                }
            });
    }

    private void send(String action, JSONObject payload, boolean startForeground) {
        Context context = getContext();
        Intent intent = new Intent(context, ZupperMediaService.class).setAction(action);
        if (payload != null) intent.putExtra(ZupperMediaService.EXTRA_PAYLOAD, payload.toString());
        if (startForeground) {
            ContextCompat.startForegroundService(context, intent);
        } else if (ZupperMediaService.isRunning()) {
            context.startService(intent);
        }
    }

    @PluginMethod
    public void setQueue(PluginCall call) {
        try {
            JSONObject payload = new JSONObject();
            JSArray tracks = call.getArray("tracks");
            payload.put("tracks", tracks == null ? new JSArray() : tracks);
            payload.put("index", call.getInt("index", 0));
            payload.put("repeat", call.getString("repeat", "off"));
            payload.put("shuffle", Boolean.TRUE.equals(call.getBoolean("shuffle", false)));
            payload.put("autoplay", !Boolean.FALSE.equals(call.getBoolean("autoplay", true)));
            send(ZupperMediaService.ACTION_SET_QUEUE, payload, true);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not start playback.", error);
        }
    }

    @PluginMethod
    public void playIndex(PluginCall call) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("index", call.getInt("index", 0));
            send(ZupperMediaService.ACTION_PLAY_INDEX, payload, true);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not play this song.", error);
        }
    }

    @PluginMethod
    public void pause(PluginCall call) {
        send(ZupperMediaService.ACTION_PAUSE, null, false);
        call.resolve();
    }

    @PluginMethod
    public void resume(PluginCall call) {
        if (!ZupperMediaService.isRunning()) {
            call.reject("Nothing is in the player.", "NO_QUEUE");
            return;
        }
        send(ZupperMediaService.ACTION_RESUME, null, true);
        call.resolve();
    }

    @PluginMethod
    public void togglePlay(PluginCall call) {
        if (!ZupperMediaService.isRunning()) {
            call.reject("Nothing is in the player.", "NO_QUEUE");
            return;
        }
        send(ZupperMediaService.ACTION_TOGGLE_PLAY, null, true);
        call.resolve();
    }

    @PluginMethod
    public void next(PluginCall call) {
        send(ZupperMediaService.ACTION_NEXT, null, false);
        call.resolve();
    }

    @PluginMethod
    public void previous(PluginCall call) {
        send(ZupperMediaService.ACTION_PREVIOUS, null, false);
        call.resolve();
    }

    @PluginMethod
    public void seek(PluginCall call) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("position", call.getDouble("position", 0.0));
            send(ZupperMediaService.ACTION_SEEK, payload, false);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not seek.", error);
        }
    }

    @PluginMethod
    public void setOptions(PluginCall call) {
        try {
            JSONObject payload = new JSONObject();
            if (call.getData().has("repeat")) payload.put("repeat", call.getString("repeat", "off"));
            if (call.getData().has("shuffle")) payload.put("shuffle", Boolean.TRUE.equals(call.getBoolean("shuffle", false)));
            send(ZupperMediaService.ACTION_OPTIONS, payload, false);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not update playback options.", error);
        }
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("volume", call.getDouble("volume", 1.0));
            send(ZupperMediaService.ACTION_VOLUME, payload, false);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not change the volume.", error);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (ZupperMediaService.isRunning()) {
            send(ZupperMediaService.ACTION_STOP, null, false);
        }
        call.resolve();
    }

    @PluginMethod
    public void setFavourite(PluginCall call) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("id", call.getString("id", ""));
            payload.put("favourite", Boolean.TRUE.equals(call.getBoolean("favourite", false)));
            send(ZupperMediaService.ACTION_SET_FAVOURITE, payload, false);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not update favourites.", error);
        }
    }

    @PluginMethod
    public void getState(PluginCall call) {
        try {
            call.resolve(new JSObject(ZupperMediaService.getStateJson()));
        } catch (Exception error) {
            call.reject("Could not read playback state.", error);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
        super.handleOnDestroy();
    }
}
