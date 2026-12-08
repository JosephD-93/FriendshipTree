package io.github.josephd93.friendshiptree;

import android.Manifest;
import android.app.PendingIntent;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothProfile;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.AtomicFile;
import androidx.core.content.ContextCompat;
import com.google.android.gms.location.*;
import com.google.android.gms.tasks.Task;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

/** Compact local activity intervals. Never requests GPS or Bluetooth discovery. */
final class TravelEvidence {
    static final Object LOCK=new Object();
    static final long RETENTION=30L*86400000L,MAX_ACTIVITY=3L*3600000L,MAX_CAR=6L*3600000L;
    static AtomicFile file(Context c){return new AtomicFile(new File(c.getNoBackupFilesDir(),"travel-evidence.json"));}
    static JSONObject read(Context c)throws Exception{
        AtomicFile f=file(c);
        if(!f.getBaseFile().exists()&&!new File(f.getBaseFile().getPath()+".bak").exists())return new JSONObject();
        return new JSONObject(new String(f.readFully(),StandardCharsets.UTF_8));
    }
    static void write(Context c,JSONObject state)throws Exception{
        AtomicFile f=file(c);FileOutputStream out=f.startWrite();
        try{out.write(state.toString().getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}
        catch(Exception e){f.failWrite(out);throw e;}
    }
    static boolean motionPermission(Context c){return Build.VERSION.SDK_INT<29||ContextCompat.checkSelfPermission(c,Manifest.permission.ACTIVITY_RECOGNITION)==PackageManager.PERMISSION_GRANTED;}
    static boolean bluetoothPermission(Context c){return Build.VERSION.SDK_INT<31||ContextCompat.checkSelfPermission(c,Manifest.permission.BLUETOOTH_CONNECT)==PackageManager.PERMISSION_GRANTED;}
    static String carId(BluetoothDevice device)throws Exception{
        byte[] bytes=MessageDigest.getInstance("SHA-256").digest(device.getAddress().getBytes(StandardCharsets.UTF_8));
        StringBuilder id=new StringBuilder();for(byte b:bytes)id.append(String.format(Locale.ROOT,"%02x",b&255));return id.toString();
    }
    static PendingIntent callback(Context c){
        Intent i=new Intent(c,TravelTransitionReceiver.class).setAction("io.github.josephd93.friendshiptree.TRAVEL_TRANSITION");
        return PendingIntent.getBroadcast(c,7821,i,PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0));
    }
    static Task<Void> register(Context c){
        List<ActivityTransition> transitions=new ArrayList<>();
        for(int type:new int[]{DetectedActivity.IN_VEHICLE,DetectedActivity.ON_BICYCLE,DetectedActivity.WALKING,DetectedActivity.RUNNING,DetectedActivity.STILL}){
            for(int transition:new int[]{ActivityTransition.ACTIVITY_TRANSITION_ENTER,ActivityTransition.ACTIVITY_TRANSITION_EXIT})
                transitions.add(new ActivityTransition.Builder().setActivityType(type).setActivityTransition(transition).build());
        }
        return ActivityRecognition.getClient(c).requestActivityTransitionUpdates(new ActivityTransitionRequest(transitions),callback(c));
    }
    static Task<Void> unregister(Context c){return ActivityRecognition.getClient(c).removeActivityTransitionUpdates(callback(c));}
    static JSONArray retained(JSONObject state,long now){
        JSONArray old=state.optJSONArray("intervals"),out=new JSONArray();
        if(old!=null)for(int i=Math.max(0,old.length()-999);i<old.length();i++){
            JSONObject row=old.optJSONObject(i);if(row!=null&&row.optLong("start")>=now-RETENTION&&row.optLong("start")<=now)out.put(row);
        }
        return out;
    }
    static long limit(String mode){return "car".equals(mode)?MAX_CAR:MAX_ACTIVITY;}
    static void close(JSONArray rows,String mode,long t)throws JSONException{
        for(int i=0;i<rows.length();i++){JSONObject r=rows.getJSONObject(i);if(r.optBoolean("open")&&(mode==null||mode.equals(r.optString("mode")))){
            if(t>=r.optLong("start")){r.put("end",Math.min(t,r.optLong("start")+limit(r.optString("mode"))));r.put("open",false);}
        }}
    }
    static void record(Context c,String mode,boolean enter,long t,boolean car)throws Exception{
        synchronized(LOCK){
            JSONObject state=read(c);
            if(car?state.optString("car").isEmpty():!state.optBoolean("motion"))return;
            long now=System.currentTimeMillis();if(t>now+1000||t<now-RETENTION)return;t=Math.min(t,now);
            JSONArray rows=retained(state,now);
            if(enter){
                for(int i=0;i<rows.length();i++){JSONObject r=rows.getJSONObject(i);if(mode.equals(r.optString("mode"))&&r.optBoolean("open")&&t>=r.optLong("start")&&t-r.optLong("start")<limit(mode))return;}
                if(!car){for(String m:new String[]{"vehicle","cycling","walking","running","still"})close(rows,m,t);}
                else close(rows,"car",t);
                rows.put(new JSONObject().put("mode",mode).put("start",t).put("end",t).put("open",true));
            }else close(rows,mode,t);
            state.put("intervals",rows);write(c,state);
        }
    }
    static JSONArray visible(JSONObject state,long now)throws JSONException{
        JSONArray out=new JSONArray(),rows=retained(state,now);
        for(int i=0;i<rows.length();i++){JSONObject r=rows.getJSONObject(i);long start=r.optLong("start"),end=r.optBoolean("open")?Math.min(now,start+limit(r.optString("mode"))):r.optLong("end");
            if(end>start)out.put(new JSONObject().put("mode",r.optString("mode")).put("start",start).put("end",end));
        }
        return out;
    }
    static BroadcastReceiver listenCar(Context c){
        BroadcastReceiver receiver=new BroadcastReceiver(){
            @Override public void onReceive(Context context,Intent intent){
                String action=intent.getAction();if(!BluetoothDevice.ACTION_ACL_CONNECTED.equals(action)&&!BluetoothDevice.ACTION_ACL_DISCONNECTED.equals(action))return;
                if(!bluetoothPermission(context))return;
                try{
                    BluetoothDevice device=intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);if(device==null)return;
                    synchronized(LOCK){if(!carId(device).equals(read(context).optString("car")))return;record(context,"car",BluetoothDevice.ACTION_ACL_CONNECTED.equals(action),System.currentTimeMillis(),true);}
                }catch(Exception ignored){}
            }
        };
        IntentFilter filter=new IntentFilter();filter.addAction(BluetoothDevice.ACTION_ACL_CONNECTED);filter.addAction(BluetoothDevice.ACTION_ACL_DISCONNECTED);
        try{ContextCompat.registerReceiver(c,receiver,filter,ContextCompat.RECEIVER_EXPORTED);return receiver;}catch(Exception e){return null;}
    }
    // Probe only connected audio profiles, without discovering nearby devices.
    // A positive match establishes evidence from now, never retroactively.
    static void observeConnectedCar(Context context){
        Context c=context.getApplicationContext();
        if(!LocationRecordingService.running||!bluetoothPermission(c))return;
        try{
            if(read(c).optString("car").isEmpty())return;
            BluetoothAdapter adapter=BluetoothAdapter.getDefaultAdapter();if(adapter==null||!adapter.isEnabled())return;
            for(int profile:new int[]{BluetoothProfile.A2DP,BluetoothProfile.HEADSET}){
                adapter.getProfileProxy(c,new BluetoothProfile.ServiceListener(){
                    @Override public void onServiceConnected(int kind,BluetoothProfile proxy){
                        try{
                            if(!LocationRecordingService.running||!bluetoothPermission(c))return;
                            synchronized(LOCK){
                                String id=read(c).optString("car");
                                for(BluetoothDevice d:proxy.getConnectedDevices())if(!id.isEmpty()&&id.equals(carId(d))){
                                    record(c,"car",true,System.currentTimeMillis(),true);break;
                                }
                            }
                        }catch(Exception ignored){}finally{try{adapter.closeProfileProxy(kind,proxy);}catch(Exception ignored){}}
                    }
                    @Override public void onServiceDisconnected(int kind){}
                },profile);
            }
        }catch(Exception ignored){}
    }
    static void stopCar(Context c){synchronized(LOCK){try{JSONObject state=read(c);JSONArray rows=retained(state,System.currentTimeMillis());close(rows,"car",System.currentTimeMillis());state.put("intervals",rows);write(c,state);}catch(Exception ignored){}}}
}
