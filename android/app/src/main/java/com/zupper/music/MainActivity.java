package com.zupper.music;

import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private long lastRecoveryAt = 0;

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
        getWindow().setBackgroundDrawable(new ColorDrawable(Color.parseColor("#0B090E")));
        if (getBridge() != null) {
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.setBackgroundColor(Color.parseColor("#0B090E"));
            }
            // The system can stop the WebView renderer in the background on
            // low-memory phones. Open a fresh screen instead of a black page.
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    reopen();
                    return true;
                }
            });
        }
        handleAuthIntent(getIntent());
    }

    private void reopen() {
        long now = System.currentTimeMillis();
        if (now - lastRecoveryAt < 4000) return;
        lastRecoveryAt = now;
        try {
            Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (launch == null) launch = new Intent(this, MainActivity.class);
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            startActivity(launch);
        } catch (Exception ignored) {
            // The next launch opens the app again.
        }
        finish();
    }

    @Override
    public void onResume() {
        super.onResume();
        // If the screen comes back from the background empty, reload the
        // bundled app. Music keeps playing in the native service meanwhile.
        try {
            final WebView webView = getBridge() == null ? null : getBridge().getWebView();
            if (webView == null) return;
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                if (isFinishing() || isDestroyed() || webView.getVisibility() != View.VISIBLE) {
                    return;
                }
                try {
                    webView.evaluateJavascript(
                        "(function(){var r=document.getElementById('root');return !!(r && r.children && r.children.length > 0);})()",
                        value -> {
                            if ("false".equals(value)) {
                                long now = System.currentTimeMillis();
                                if (now - lastRecoveryAt > 8000) {
                                    lastRecoveryAt = now;
                                    webView.reload();
                                }
                            }
                        }
                    );
                } catch (Exception ignored) {
                    // The renderer will be recreated on the next launch.
                }
            }, 2500);
        } catch (Exception ignored) {
            // Never block the screen from opening.
        }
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
