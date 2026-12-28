package io.github.josephd93.friendshiptree;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.AtomicFile;
import androidx.work.*;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

// A manually confirmed, immutable upload snapshot. No OAuth tokens are stored.
// Each item is checkpointed before advancing; only private staging files are deleted.
final class PhotoUploadQueue {
    static final Object LOCK=new Object();
    static final String WORK="ft-photo-upload-v1";
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("ft_photo_upload_v1",Context.MODE_PRIVATE);}
    static File root(Context c){return new File(c.getNoBackupFilesDir(),"ft-photo-upload-v1");}
    static File dir(Context c,String session){if(!session.matches("[a-f0-9-]{36}"))throw new IllegalArgumentException("Invalid session");return new File(root(c),session);}
    static File item(Context c,String session,int index){return new File(dir(c,session),index+".json");}
    static AtomicFile manifest(Context c,String session){return new AtomicFile(new File(dir(c,session),"manifest.json"));}
    static JSONObject read(Context c,String session)throws Exception{return new JSONObject(new String(manifest(c,session).readFully(),StandardCharsets.UTF_8));}
    static void write(AtomicFile f,byte[] bytes)throws Exception{
        FileOutputStream out=f.startWrite();
        try{out.write(bytes);f.finishWrite(out);}catch(Exception e){f.failWrite(out);throw e;}
    }
    static void save(Context c,String session,JSONObject m)throws Exception{write(manifest(c,session),m.toString().getBytes(StandardCharsets.UTF_8));}
    static String current(Context c){return prefs(c).getString("session","");}
    static boolean active(Context c,String session){return !session.isEmpty()&&session.equals(current(c))&&"queued".equals(prefs(c).getString("phase",""));}
    static void requireActive(Context c,String session)throws IOException{if(!active(c,session))throw new IOException("Photo upload no longer active");}
    static void remove(File f){File[] children=f.listFiles();if(children!=null)for(File child:children)remove(child);f.delete();}
    static void cancel(Context c)throws Exception{
        synchronized(LOCK){
            String session=current(c);
            if(!prefs(c).edit().remove("session").putString("phase","cancelled").putString("status","Cancelled; uploaded photos retained").commit())throw new IOException("Could not cancel photo queue");
            WorkManager.getInstance(c).cancelUniqueWork(WORK);
            if(!session.isEmpty())remove(dir(c,session));
        }
    }
    static void bind(Context c,String permission,String email)throws Exception{
        if(permission==null||permission.isEmpty()||email==null||email.isEmpty())throw new IOException("Missing Google Drive account");
        synchronized(LOCK){
            SharedPreferences p=prefs(c);String old=p.getString("permission","");
            if(!old.isEmpty()&&(!old.equals(permission)||!email.equalsIgnoreCase(p.getString("email",""))))cancel(c);
            if(!p.edit().putString("permission",permission).putString("email",email).commit())throw new IOException("Could not bind Drive account");
            if(active(c,current(c)))schedule(c);
        }
    }
    static String begin(Context c,String permission,String email,String folder,boolean wifi)throws Exception{
        synchronized(LOCK){
            if(permission==null||permission.isEmpty()||email==null||email.isEmpty()||folder==null||!folder.matches("[A-Za-z0-9_-]{1,250}"))throw new IOException("Missing Drive identity");
            bind(c,permission,email);
            if(active(c,current(c)))throw new IOException("A photo upload is already queued");
            // Discard only an uncommitted staging attempt or completed private queue.
            String old=current(c);if(!old.isEmpty())remove(dir(c,old));
            String session=UUID.randomUUID().toString();
            if(!dir(c,session).mkdirs())throw new IOException("Could not create private staging folder");
            JSONObject m=new JSONObject().put("permission",permission).put("email",email).put("folder",folder).put("wifi",wifi).put("items",new JSONArray()).put("index",0).put("doneBytes",0L).put("totalBytes",0L);
            save(c,session,m);
            if(!prefs(c).edit().putString("session",session).putString("phase","staging").putString("status","Preparing photo upload").putLong("eta",-1).commit())throw new IOException("Could not save photo queue");
            return session;
        }
    }
    static void add(Context c,String session,String name,String payload)throws Exception{
        synchronized(LOCK){
            if(!session.equals(current(c))||!"staging".equals(prefs(c).getString("phase","")))throw new IOException("Staging session no longer active");
            if(name==null||!name.matches("photo-(blob|ref)-sha256-[a-f0-9]{64}\\.json")||payload==null||payload.length()>43*1024*1024)throw new IOException("Invalid photo item");
            JSONObject m=read(c,session);JSONArray items=m.getJSONArray("items");
            if(items.length()>=40000)throw new IOException("Photo queue limit exceeded");
            byte[] bytes=payload.getBytes(StandardCharsets.UTF_8);
            if(dir(c,session).getUsableSpace()<bytes.length+32L*1024*1024)throw new IOException("Not enough free storage to prepare upload");
            JSONObject data=new JSONObject(payload);boolean blob=name.startsWith("photo-blob-");
            String id=data.getString(blob?"blobId":"refId");
            if(!name.equals("photo-"+(blob?"blob":"ref")+"-"+id+".json")||data.optInt("version")!=1)throw new IOException("Photo item identity mismatch");
            write(new AtomicFile(item(c,session,items.length())),bytes);
            items.put(new JSONObject().put("name",name).put("bytes",bytes.length));
            m.put("totalBytes",m.getLong("totalBytes")+bytes.length);save(c,session,m);
        }
    }
    static void commit(Context c,String session)throws Exception{
        synchronized(LOCK){
            if(!session.equals(current(c))||!"staging".equals(prefs(c).getString("phase","")))throw new IOException("Staging session no longer active");
            JSONObject m=read(c,session);if(m.getJSONArray("items").length()==0)throw new IOException("Nothing to upload");
            if(!prefs(c).edit().putBoolean("wifi",m.getBoolean("wifi")).putString("phase","queued").putString("status","Queued; waiting for network").putLong("eta",-1).commit())throw new IOException("Could not commit photo queue");
            schedule(c);
        }
    }
    static void schedule(Context c){
        if(!active(c,current(c)))return;
        NetworkType type=(TravelNetworkPolicy.enabled(c)||prefs(c).getBoolean("wifi",true))?NetworkType.UNMETERED:NetworkType.CONNECTED;
        WorkManager.getInstance(c).enqueueUniqueWork(WORK,ExistingWorkPolicy.KEEP,new OneTimeWorkRequest.Builder(PhotoUploadWorker.class)
            .setInputData(new Data.Builder().putString("session",current(c)).build())
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(type).build())
            .setBackoffCriteria(BackoffPolicy.LINEAR,15,TimeUnit.SECONDS).build());
    }
    static void message(Context c,String session,String status,long eta){
        synchronized(LOCK){if(active(c,session))prefs(c).edit().putString("status",status).putLong("eta",eta).commit();}
    }
    static void advance(Context c,String session,JSONObject m,int index,long bytes,long eta)throws Exception{
        synchronized(LOCK){requireActive(c,session);
            m.put("index",index+1).put("doneBytes",m.getLong("doneBytes")+bytes);
            save(c,session,m); // durable checkpoint precedes deletion
            item(c,session,index).delete();
            message(c,session,"Uploading in background",eta);
        }
    }
    static void finish(Context c,String session)throws Exception{
        synchronized(LOCK){requireActive(c,session);
            if(!prefs(c).edit().putString("phase","complete").putString("status","Background photo upload complete").putLong("eta",0).commit())throw new IOException("Could not save completion");
            // Keep manifest for final progress; remove any staged payloads.
            File[] fs=dir(c,session).listFiles();if(fs!=null)for(File f:fs)if(f.getName().matches("[0-9]+\\.json"))f.delete();
        }
    }
    static JSONObject status(Context c)throws Exception{
        synchronized(LOCK){
            SharedPreferences p=prefs(c);String session=current(c),phase=p.getString("phase","idle");
            JSONObject result=new JSONObject().put("phase",phase).put("status",p.getString("status","No queued upload")).put("permission",p.getString("permission","")).put("etaSeconds",p.getLong("eta",-1));
            if(!session.isEmpty()){
                JSONObject m=read(c,session);
                result.put("done",m.getInt("index")).put("total",m.getJSONArray("items").length()).put("doneBytes",m.getLong("doneBytes")).put("totalBytes",m.getLong("totalBytes")).put("wifi",m.getBoolean("wifi"));
            }
            return result;
        }
    }
}
