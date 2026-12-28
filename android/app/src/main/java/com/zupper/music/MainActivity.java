package com.zupper.music;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The Play build removes the self-updater and its install permission.
        if (getResources().getBoolean(R.bool.zupper_self_update)) {
            registerPlugin(AppUpdaterPlugin.class);
        }
        registerPlugin(ZupperStoragePlugin.class);
        registerPlugin(ZupperMediaPlugin.class);
        registerPlugin(ZupperAuthPlugin.class);
        super.onCreate(savedInstanceState);
        handleAuthIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthIntent(intent);
    }

    private void handleAuthIntent(Intent intent) {
        if (intent == null || intent.getData() == null) return;
        String url = intent.getData().toString();
        if (url.startsWith("com.zupper.music://callback")) {
            ZupperAuthPlugin.handleUrl(url);
        }
    }
}
