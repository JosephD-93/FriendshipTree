package io.github.josephd93.friendshiptree;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
@CapacitorPlugin(name="DriveAutoBackup")
public class DriveAutoBackupPlugin extends Plugin {
    @PluginMethod public void configure(PluginCall call){
        try{DriveAutoQueue.configure(getContext(),call.getString("account"),call.getString("permission"));call.resolve(new JSObject(DriveAutoQueue.status(getContext()).toString()));}
        catch(Exception e){call.reject("Could not enable automatic Drive backup: "+e.getMessage());}
    }
    @PluginMethod public void disable(PluginCall call){
        try{DriveAutoQueue.disable(getContext());call.resolve(new JSObject(DriveAutoQueue.status(getContext()).toString()));}
        catch(Exception e){call.reject("Could not disable automatic Drive backup");}
    }
    @PluginMethod public void stage(PluginCall call){
        try{DriveAutoQueue.stage(getContext(),call.getString("payload"));call.resolve(new JSObject(DriveAutoQueue.status(getContext()).toString()));}
        catch(Exception e){call.reject("Could not queue automatic backup: "+e.getMessage());}
    }
    @PluginMethod public void status(PluginCall call){
        try{call.resolve(new JSObject(DriveAutoQueue.status(getContext()).toString()));}
        catch(Exception e){call.reject("Could not read automatic backup status");}
    }
}
