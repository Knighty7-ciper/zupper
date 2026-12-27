package com.zupper.music;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Opens Zupper again right after the app package is replaced. */
public class ZupperAppRestartReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent != null && Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())) {
            ZupperInstallReceiver.launchApp(context);
        }
    }
}
