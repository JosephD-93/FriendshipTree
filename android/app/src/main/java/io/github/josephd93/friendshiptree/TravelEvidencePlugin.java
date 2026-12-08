package io.github.josephd93.friendshiptree;
import android.Manifest;
import android.bluetooth.*;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import org.json.*;
import java.util.*;

@CapacitorPlugin(name="TravelEvidence",permissions={
    @Permission(alias="motion",strings={Manifest.permission.ACTIVITY_RECOGNITION}),
    @Permission(alias="bluetooth",strings={Manifest.permission.BLUETOOTH_CONNECT})
})
public class TravelEvidencePlugin extends Plugin {
    @Override public void load(){
        try{if(TravelEvidence.motionPermission(getContext())&&TravelEvidence.read(getContext()).optBoolean("motion"))TravelEvidence.register(getContext()).addOnFailureListener(e->android.util.Log.w("FT-Travel","Motion registration unavailable"));}catch(Exception ignored){}
    }
    @PluginMethod public void status(PluginCall call){
        synchronized(TravelEvidence.LOCK){try{
            JSONObject state=TravelEvidence.read(getContext());JSONArray kept=TravelEvidence.retained(state,System.currentTimeMillis());if(state.optJSONArray("intervals")!=null&&kept.length()!=state.optJSONArray("intervals").length()){state.put("intervals",kept);TravelEvidence.write(getContext(),state);}JSObject r=new JSObject();
            r.put("motion",state.optBoolean("motion")&&TravelEvidence.motionPermission(getContext()));r.put("car",state.optString("car",""));r.put("intervals",TravelEvidence.visible(state,System.currentTimeMillis()));
            r.put("wifi",WifiPlaceEvidence.status(getContext()));
            r.put("bluetoothPermission",TravelEvidence.bluetoothPermission(getContext()));r.put("recorderRunning",LocationRecordingService.running);
            call.resolve(r);
        }catch(Exception e){call.reject("Could not read travel evidence");}}
    }
    @PluginMethod public void motion(PluginCall call){
        if(Boolean.TRUE.equals(call.getBoolean("enabled",false))){
            if(!TravelEvidence.motionPermission(getContext())){requestPermissionForAlias("motion",call,"motionPermissionResult");return;}
            enableMotion(call);return;
        }
        synchronized(TravelEvidence.LOCK){try{
            JSONObject state=TravelEvidence.read(getContext());state.put("motion",false);
            JSONArray rows=TravelEvidence.retained(state,System.currentTimeMillis());
            for(String mode:new String[]{"vehicle","cycling","walking","running","still"})TravelEvidence.close(rows,mode,System.currentTimeMillis());
            state.put("intervals",rows);TravelEvidence.write(getContext(),state);
        }catch(Exception e){call.reject("Could not disable motion evidence");return;}}
        try{TravelEvidence.unregister(getContext());}catch(Exception ignored){}call.resolve();
    }
    @PermissionCallback private void motionPermissionResult(PluginCall call){if(!TravelEvidence.motionPermission(getContext())){call.reject("Physical activity permission was not granted");return;}enableMotion(call);}
    private void enableMotion(PluginCall call){
        try{TravelEvidence.register(getContext()).addOnSuccessListener(v->{
            synchronized(TravelEvidence.LOCK){try{JSONObject state=TravelEvidence.read(getContext());state.put("motion",true);TravelEvidence.write(getContext(),state);call.resolve();}catch(Exception e){call.reject("Could not save motion preference");}}
        }).addOnFailureListener(e->call.reject("Android activity recognition is unavailable",e));}catch(Exception e){call.reject("Could not register activity recognition",e);}
    }
    @PluginMethod public void devices(PluginCall call){
        if(!TravelEvidence.bluetoothPermission(getContext())){requestPermissionForAlias("bluetooth",call,"bluetoothPermissionResult");return;}
        listDevices(call);
    }
    @PermissionCallback private void bluetoothPermissionResult(PluginCall call){if(!TravelEvidence.bluetoothPermission(getContext())){call.reject("Nearby devices permission was not granted");return;}listDevices(call);}
    private void listDevices(PluginCall call){
        try{BluetoothAdapter adapter=BluetoothAdapter.getDefaultAdapter();JSArray devices=new JSArray();if(adapter!=null)for(BluetoothDevice d:adapter.getBondedDevices()){
            JSObject row=new JSObject();row.put("id",TravelEvidence.carId(d));row.put("name",d.getName()==null?"Paired device":d.getName());devices.put(row);
        }JSObject result=new JSObject();result.put("devices",devices);call.resolve(result);}catch(Exception e){call.reject("Could not list paired devices");}
    }
    @PluginMethod public void car(PluginCall call){
        String id=call.getString("id","");
        if(!id.isEmpty()&&(!TravelEvidence.bluetoothPermission(getContext())||!id.matches("[a-f0-9]{64}"))){call.reject("Choose a paired Bluetooth device");return;}
        try{
            if(!id.isEmpty()){BluetoothAdapter adapter=BluetoothAdapter.getDefaultAdapter();boolean found=false;if(adapter!=null)for(BluetoothDevice d:adapter.getBondedDevices())if(id.equals(TravelEvidence.carId(d)))found=true;if(!found){call.reject("Device no longer paired");return;}}
            synchronized(TravelEvidence.LOCK){JSONObject state=TravelEvidence.read(getContext());JSONArray rows=TravelEvidence.retained(state,System.currentTimeMillis());TravelEvidence.close(rows,"car",System.currentTimeMillis());state.put("intervals",rows);state.put("car",id);TravelEvidence.write(getContext(),state);}
            TravelEvidence.observeConnectedCar(getContext());
            call.resolve();
        }catch(Exception e){call.reject("Could not save car preference");}
    }
    @PluginMethod public void refreshCar(PluginCall call){TravelEvidence.observeConnectedCar(getContext());call.resolve();}
    @PluginMethod public void wifiEnable(PluginCall call){
        try{boolean enabled=Boolean.TRUE.equals(call.getBoolean("enabled",false));
            if(enabled&&!WifiPlaceEvidence.permitted(getContext())){call.reject("Grant precise location permission to FriendshipTree and turn on device location first.");return;}
            WifiPlaceEvidence.enable(getContext(),enabled);call.resolve();
        }catch(Exception e){call.reject("Could not change Wi-Fi tracking");}
    }
    @PluginMethod public void wifiLink(PluginCall call){
        try{WifiPlaceEvidence.link(getContext(),call.getString("placeId",""),call.getString("scope","ap"),call.getString("expected",""));call.resolve();}
        catch(Exception e){call.reject(e.getMessage()==null?"Could not link Wi-Fi":e.getMessage());}
    }
    @PluginMethod public void wifiUnlink(PluginCall call){
        try{WifiPlaceEvidence.unlink(getContext(),call.getString("id",""));call.resolve();}catch(Exception e){call.reject("Could not remove Wi-Fi link");}
    }
    @PluginMethod public void wifiClear(PluginCall call){
        try{WifiPlaceEvidence.clear(getContext());call.resolve();}catch(Exception e){call.reject("Could not clear Wi-Fi evidence");}
    }
}
