package com.newgaza.citygame;

import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** No network, wall clock or permission. elapsedRealtime includes deep sleep.
 * Unknown boot identity must disable cross-launch time credit, not guess it. */
@CapacitorPlugin(name = "NewGazaClock")
public class NewGazaClockPlugin extends Plugin {
    @PluginMethod public void sample(PluginCall call) {
        int bootCount = -1;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            try {
                bootCount = Settings.Global.getInt(getContext().getContentResolver(), Settings.Global.BOOT_COUNT, -1);
            } catch (Exception ignored) {
                // Some OEMs restrict this read. Session-only timing stays safe.
            }
        }
        JSObject result = new JSObject();
        result.put("bootCount", bootCount);
        result.put("elapsedMs", SystemClock.elapsedRealtime());
        call.resolve(result);
    }
}
