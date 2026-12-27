package com.zupper.music;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

/** Receives install session status and opens Zupper again after the update. */
public class ZupperInstallReceiver extends BroadcastReceiver {

    public static final String ACTION_INSTALL_STATUS = "com.zupper.music.action.INSTALL_STATUS";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())) {
            launchApp(context);
            return;
        }
        if (!ACTION_INSTALL_STATUS.equals(intent.getAction())) return;
        int status = intent.getIntExtra(
            PackageInstaller.EXTRA_STATUS,
            PackageInstaller.STATUS_FAILURE
        );
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class);
            } else {
                confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            }
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    context.startActivity(confirm);
                } catch (Exception ignored) {
                    // The user can still install from the Downloads folder.
                }
            }
        } else if (status == PackageInstaller.STATUS_SUCCESS) {
            launchApp(context);
        }
    }

    static void launchApp(Context context) {
        try {
            Intent launch = context.getPackageManager().getLaunchIntentForPackage(
                context.getPackageName()
            );
            if (launch != null) {
                launch.addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP
                );
                context.startActivity(launch);
            }
        } catch (Exception ignored) {
            // Some phones block background app starts. The new version is still installed.
        }
    }
}
