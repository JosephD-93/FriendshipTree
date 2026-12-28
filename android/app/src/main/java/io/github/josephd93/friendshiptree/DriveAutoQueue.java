package io.github.josephd93.friendshiptree;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.AtomicFile;
import androidx.work.*;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

// Private, durable latest-state queue. No OAuth tokens are persisted.
final class DriveAutoQueue {
    static final String NOW="ft-drive-auto-now", PERIODIC="ft-drive-auto-periodic";
    static final Object LOCK=new Object();
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("ft_drive_auto",Context.MODE_PRIVATE);}
    static AtomicFile file(Context c){return new AtomicFile(new File(c.getNoBackupFilesDir(),"ft-drive-pending.json"));}
    static JSONObject read(Context c)throws Exception{
        AtomicFile f=file(c);
        if(!f.getBaseFile().exists()&&!new File(f.getBaseFile().getPath()+".bak").exists())return null;
        return new JSONObject(new String(f.readFully(),StandardCharsets.UTF_8));
    }
    static String hash(String value)throws Exception{
        byte[] bytes=MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        StringBuilder b=new StringBuilder();for(byte v:bytes)b.append(String.format(java.util.Locale.ROOT,"%02x",v&255));return b.toString();
    }
    static void configure(Context c,String account,String permission)throws Exception{
        if(account==null||account.isEmpty()||permission==null||permission.isEmpty())throw new IllegalArgumentException("Drive account identity is missing");
        synchronized(LOCK){
            SharedPreferences p=prefs(c);
            if(!permission.equals(p.getString("permission",""))||!account.equals(p.getString("account",""))){
                file(c).delete();
                if(!p.edit().remove("lastHash").remove("lastAt").putString("account",account).putString("permission",permission).commit())throw new Exception("Could not save account binding");
            }
            String device=p.getString("device","");
            if(device.isEmpty())device=UUID.randomUUID().toString().substring(0,8);
            if(!p.edit().putBoolean("enabled",true).putString("device",device).putString("status","Ready").commit())throw new Exception("Could not enable backup");
        }
        schedule(c);
    }
    static void disable(Context c){
        synchronized(LOCK){prefs(c).edit().putBoolean("enabled",false).putString("status","Disabled").commit();file(c).delete();}
        WorkManager.getInstance(c).cancelUniqueWork(NOW);
        WorkManager.getInstance(c).cancelUniqueWork(PERIODIC);
    }
    static boolean stage(Context c,String payload)throws Exception{
        boolean queued=false;
        synchronized(LOCK){
            SharedPreferences p=prefs(c);if(!p.getBoolean("enabled",false))return false;
            if(payload==null||payload.length()>8_000_000)throw new IllegalArgumentException("Snapshot too large for automatic record backup");
            JSONObject data=new JSONObject(payload);
            if(!data.has("localStorageData")||!data.has("nodes")||!data.has("links")||!data.has("dimensions"))throw new IllegalArgumentException("Incomplete record snapshot");
            String digest=hash(payload);JSONObject previous=read(c);
            if(previous!=null&&digest.equals(previous.optString("hash"))){queued=true;}
            else if(previous==null&&digest.equals(p.getString("lastHash",""))){return false;}
            else{
                JSONObject item=new JSONObject().put("hash",digest).put("created",System.currentTimeMillis()).put("permission",p.getString("permission","")).put("payload",data);
                AtomicFile f=file(c);FileOutputStream out=f.startWrite();
                try{out.write(item.toString().getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}
                catch(Exception e){f.failWrite(out);throw e;}
                p.edit().putString("status","Pending upload").commit();queued=true;
            }
        }
        if(queued)schedule(c);
        return queued;
    }
    static void schedule(Context c){
        Constraints network=new Constraints.Builder().setRequiredNetworkType(TravelNetworkPolicy.enabled(c)?NetworkType.UNMETERED:NetworkType.CONNECTED).build();
        WorkManager wm=WorkManager.getInstance(c);
        wm.enqueueUniqueWork(NOW,ExistingWorkPolicy.KEEP,new OneTimeWorkRequest.Builder(DriveAutoWorker.class).setConstraints(network).setInitialDelay(60,TimeUnit.SECONDS).setBackoffCriteria(BackoffPolicy.EXPONENTIAL,30,TimeUnit.SECONDS).build());
        wm.enqueueUniquePeriodicWork(PERIODIC,ExistingPeriodicWorkPolicy.KEEP,new PeriodicWorkRequest.Builder(DriveAutoWorker.class,15,TimeUnit.MINUTES).setInitialDelay(15,TimeUnit.MINUTES).setConstraints(network).build());
    }
    static JSONObject status(Context c)throws Exception{
        synchronized(LOCK){
            SharedPreferences p=prefs(c);JSONObject q=read(c);
            return new JSONObject().put("enabled",p.getBoolean("enabled",false)).put("pending",q!=null).put("account",p.getString("account","")).put("status",p.getString("status","Disabled")).put("lastAt",p.getLong("lastAt",0));
        }
    }
    static boolean active(Context c,String permission){
        SharedPreferences p=prefs(c);return p.getBoolean("enabled",false)&&permission.equals(p.getString("permission",""));
    }
    static void statusIfActive(Context c,String permission,String status){
        synchronized(LOCK){if(active(c,permission))prefs(c).edit().putString("status",status).commit();}
    }
    static boolean complete(Context c,String permission,String digest)throws Exception{
        synchronized(LOCK){
            if(!active(c,permission))return false;
            SharedPreferences p=prefs(c);JSONObject q=read(c);
            if(!p.edit().putString("lastHash",digest).putLong("lastAt",System.currentTimeMillis()).putString("status","Upload complete").commit())throw new Exception("Could not record completion");
            if(q!=null&&digest.equals(q.optString("hash"))){file(c).delete();return false;}
            if(q!=null){p.edit().putString("status","Newer changes pending").commit();return true;}
            return false;
        }
    }
}
