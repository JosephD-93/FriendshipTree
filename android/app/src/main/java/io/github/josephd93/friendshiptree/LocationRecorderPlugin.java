package io.github.josephd93.friendshiptree;
import android.Manifest;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.core.content.ContextCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import org.json.*;

@CapacitorPlugin(name="LocationRecorder", permissions={@Permission(alias="location",strings={Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION})})
public class LocationRecorderPlugin extends Plugin {
    private SharedPreferences prefs(){return getContext().getSharedPreferences(LocationRecordingService.PREFS,0);}
    @PluginMethod public void start(PluginCall call){
        if(getPermissionState("location")!=PermissionState.GRANTED){requestPermissionForAlias("location",call,"locationResult");return;}
        startGranted(call);
    }
    @PermissionCallback private void locationResult(PluginCall call){startGranted(call);}
    private void startGranted(PluginCall call){
        if(ContextCompat.checkSelfPermission(getContext(),Manifest.permission.ACCESS_FINE_LOCATION)!=android.content.pm.PackageManager.PERMISSION_GRANTED){call.reject("Precise location permission is required for recognised-place matching.");return;}
        JSArray places=call.getArray("places",new JSArray());
        try{
            if(!prefs().edit().putString("places",places.toString()).putBoolean("enabled",true).commit()){call.reject("Could not save recording preference");return;}
            if(!LocationRecordingService.running)ContextCompat.startForegroundService(getContext(),new Intent(getContext(),LocationRecordingService.class));
            call.resolve();
        }catch(Exception e){call.reject("Could not start location recording",e);}
    }
    @PluginMethod public void configure(PluginCall call){prefs().edit().putString("places",call.getArray("places",new JSArray()).toString()).commit();call.resolve();}
    @PluginMethod public void stop(PluginCall call){if(!prefs().edit().putBoolean("enabled",false).commit()){call.reject("Could not save recording preference");return;}getContext().stopService(new Intent(getContext(),LocationRecordingService.class));call.resolve();}
    @PluginMethod public void status(PluginCall call){JSObject result=new JSObject();result.put("running",LocationRecordingService.running);result.put("enabled",prefs().getBoolean("enabled",LocationRecordingService.running));result.put("permission",ContextCompat.checkSelfPermission(getContext(),Manifest.permission.ACCESS_FINE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED);call.resolve(result);}
    @PluginMethod public void restore(PluginCall call){
        if(!prefs().getBoolean("enabled",LocationRecordingService.running)){call.resolve();return;}
        if(ContextCompat.checkSelfPermission(getContext(),Manifest.permission.ACCESS_FINE_LOCATION)!=android.content.pm.PackageManager.PERMISSION_GRANTED){call.resolve();return;}
        JSArray places=call.getArray("places",new JSArray());
        try{prefs().edit().putString("places",places.toString()).putBoolean("enabled",true).commit();if(!LocationRecordingService.running)ContextCompat.startForegroundService(getContext(),new Intent(getContext(),LocationRecordingService.class));call.resolve();}catch(Exception e){call.reject("Recording could not resume",e);}
    }
    @PluginMethod public void pendingPoints(PluginCall call){try(LocationPointQueue q=new LocationPointQueue(getContext())){JSObject r=new JSObject();r.put("points",q.pending());call.resolve(r);}catch(Exception e){call.reject("Could not read location points",e);}}
    @PluginMethod public void acknowledgePoints(PluginCall call){Long through=call.getLong("through");if(through==null||through<=0){call.reject("Invalid sample timestamp");return;}try(LocationPointQueue q=new LocationPointQueue(getContext())){q.acknowledge(through);call.resolve();}catch(Exception e){call.reject("Could not acknowledge location points",e);}}
    @PluginMethod public void clearPoints(PluginCall call){try(LocationPointQueue q=new LocationPointQueue(getContext())){q.clear();call.resolve();}catch(Exception e){call.reject("Could not clear location points",e);}}
    @PluginMethod public void pending(PluginCall call){
        synchronized(LocationRecordingService.LOCK){
            try{JSObject result=new JSObject();result.put("visits",new JSArray(prefs().getString("queue","[]")));call.resolve(result);}catch(Exception e){call.reject("Could not read recorded visits",e);}
        }
    }
    @PluginMethod public void acknowledge(PluginCall call){
        synchronized(LocationRecordingService.LOCK){
            try{
                JSONArray old=new JSONArray(prefs().getString("queue","[]"));JSArray ids=call.getArray("ids",new JSArray());java.util.HashSet<String> seen=new java.util.HashSet<>();
                for(int i=0;i<ids.length();i++)seen.add(ids.getString(i));
                JSONArray next=new JSONArray();for(int i=0;i<old.length();i++){JSONObject v=old.getJSONObject(i);if(!seen.contains(v.getString("id")))next.put(v);}
                if(!prefs().edit().putString("queue",next.toString()).commit()){call.reject("Could not acknowledge visits");return;}call.resolve();
            }catch(Exception e){call.reject("Could not acknowledge visits",e);}
        }
    }
}
