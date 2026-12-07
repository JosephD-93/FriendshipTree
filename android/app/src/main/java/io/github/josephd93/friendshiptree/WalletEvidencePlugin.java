package io.github.josephd93.friendshiptree;

import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.*;

@CapacitorPlugin(name="WalletEvidence")
public class WalletEvidencePlugin extends Plugin {
    private boolean permitted(){
        if(Build.VERSION.SDK_INT>=27){
            NotificationManager nm=getContext().getSystemService(NotificationManager.class);
            return nm!=null&&nm.isNotificationListenerAccessGranted(new ComponentName(getContext(),WalletEvidenceService.class));
        }
        return NotificationManagerCompat.getEnabledListenerPackages(getContext()).contains(getContext().getPackageName());
    }
    @PluginMethod public void settings(PluginCall call){
        try{getActivity().startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));call.resolve();}
        catch(Exception e){call.reject("Notification access settings unavailable");}
    }
    @PluginMethod public void setEnabled(PluginCall call){
        synchronized(WalletEvidenceService.LOCK){
            try{
                boolean enabled=Boolean.TRUE.equals(call.getBoolean("enabled",false));
                JSONObject state=WalletEvidenceService.read(getContext());
                state.put("enabled",enabled);
                WalletEvidenceService.write(getContext(),state);call.resolve();
            }catch(Exception e){call.reject("Could not save Wallet evidence preference");}
        }
    }
    @PluginMethod public void status(PluginCall call){
        synchronized(WalletEvidenceService.LOCK){
            try{
                JSONObject state=WalletEvidenceService.read(getContext());
                JSONArray rows=WalletEvidenceService.prune(state.optJSONArray("records"),System.currentTimeMillis());
                if(state.has("records")&&state.optJSONArray("records").length()!=rows.length()){
                    state.put("records",rows);WalletEvidenceService.write(getContext(),state);
                }
                JSObject result=new JSObject();
                result.put("enabled",state.optBoolean("enabled",false));
                result.put("permission",permitted());
                result.put("connected",WalletEvidenceService.connected);
                result.put("lastSeen",state.optLong("lastSeen",0));
                result.put("skipped",state.optInt("skipped",0));
                result.put("records",rows);call.resolve(result);
            }catch(Exception e){call.reject("Could not read Wallet evidence");}
        }
    }
    @PluginMethod public void clear(PluginCall call){
        synchronized(WalletEvidenceService.LOCK){
            try{
                JSONObject state=WalletEvidenceService.read(getContext());
                WalletEvidenceService.write(getContext(),new JSONObject().put("enabled",state.optBoolean("enabled",false)));
                call.resolve();
            }catch(Exception e){call.reject("Could not clear Wallet evidence");}
        }
    }
}
