package io.github.josephd93.friendshiptree;

import android.content.Context;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.util.AtomicFile;
import android.util.Base64;
import org.json.JSONObject;
import java.io.*;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.UUID;

// Private content-addressed binary storage. Legacy IndexedDB remains authoritative
// during this migration pilot. No automatic deletion of source records or blobs.
final class NativePhotoLibrary extends SQLiteOpenHelper {
    private static final Object LOCK=new Object();
    private final Context context;
    NativePhotoLibrary(Context c){super(c,"ft_native_photo_library_v1.db",null,1);context=c.getApplicationContext();}
    @Override public void onCreate(SQLiteDatabase db){
        db.execSQL("CREATE TABLE snapshots (id TEXT PRIMARY KEY, state TEXT NOT NULL, expected INTEGER NOT NULL, issues INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)");
        db.execSQL("CREATE TABLE records (snapshot TEXT NOT NULL, store TEXT NOT NULL, record_key TEXT NOT NULL, blob TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, metadata TEXT NOT NULL, PRIMARY KEY(snapshot,store,record_key))");
        db.execSQL("CREATE TABLE settings (name TEXT PRIMARY KEY,value TEXT NOT NULL)");
    }
    @Override public void onUpgrade(SQLiteDatabase db,int oldVersion,int newVersion){throw new IllegalStateException("Unsupported library schema");}
    private File root()throws IOException{
        File f=new File(context.getFilesDir(),"ft-photo-blobs-v1");
        if(!f.isDirectory()&&!f.mkdirs())throw new IOException("Could not create native photo directory");return f;
    }
    private File file(String id)throws IOException{
        if(id==null||!id.matches("sha256-[a-f0-9]{64}"))throw new IOException("Invalid image ID");
        return new File(root(),id.substring(7)+".bin");
    }
    private static String hex(byte[] hash){
        StringBuilder s=new StringBuilder("sha256-");for(byte b:hash)s.append(String.format(Locale.ROOT,"%02x",b&255));return s.toString();
    }
    private static String digest(byte[] bytes)throws Exception{return hex(MessageDigest.getInstance("SHA-256").digest(bytes));}
    private static String digest(File f)throws Exception{
        MessageDigest md=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new FileInputStream(f)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)md.update(b,0,n);}return hex(md.digest());
    }
    private static void verify(File f,String hash,long bytes)throws Exception{
        if(!f.isFile()||f.length()!=bytes||!hash.equals(digest(f)))throw new IOException("Native image verification failed");
    }
    private static boolean staging(SQLiteDatabase db,String id){
        try(Cursor c=db.rawQuery("SELECT state FROM snapshots WHERE id=?",new String[]{id})){return c.moveToFirst()&&"staging".equals(c.getString(0));}
    }
    String begin(int expected)throws Exception{
        if(expected<0||expected>100000)throw new IOException("Invalid record count");
        synchronized(LOCK){
            SQLiteDatabase db=getWritableDatabase();String id=UUID.randomUUID().toString();
            db.beginTransaction();
            try{
                // Incomplete metadata can be discarded; verified binary files remain reusable.
                db.execSQL("DELETE FROM records WHERE snapshot IN (SELECT id FROM snapshots WHERE state='staging')");
                db.execSQL("DELETE FROM snapshots WHERE state='staging'");
                db.execSQL("INSERT INTO snapshots(id,state,expected,created) VALUES(?,?,?,?)",new Object[]{id,"staging",expected,System.currentTimeMillis()});
                db.setTransactionSuccessful();
            }finally{db.endTransaction();}
            return id;
        }
    }
    // Immutable blobs are also used by normal app saves. Existing valid bytes are
    // reused; a corrupted native copy can be repaired only using matching source bytes.
    boolean storeBlob(String id,String mime,int bytes,String dataUrl)throws Exception{
        if(mime==null||!mime.matches("image/[a-z0-9.+-]+")||bytes<=0||bytes>30*1024*1024)throw new IOException("Invalid native photo metadata");
        synchronized(LOCK){
            File target=file(id);
            if(target.isFile()){
                try{verify(target,id,bytes);return false;}catch(IOException e){if(dataUrl==null)throw e;}
            }
            if(dataUrl==null||dataUrl.length()>43*1024*1024)throw new IOException("Missing image bytes");
            int comma=dataUrl.indexOf(',');
            if(comma<0||!dataUrl.substring(0,comma).equalsIgnoreCase("data:"+mime+";base64"))throw new IOException("Image encoding differs");
            byte[] raw=Base64.decode(dataUrl.substring(comma+1),Base64.DEFAULT);
            if(raw.length!=bytes||!id.equals(digest(raw)))throw new IOException("Source image verification failed");
            if(root().getUsableSpace()<bytes+32L*1024*1024)throw new IOException("Not enough free storage to copy photo");
            AtomicFile atomic=new AtomicFile(target);FileOutputStream out=atomic.startWrite();
            try{out.write(raw);atomic.finishWrite(out);}catch(Exception e){atomic.failWrite(out);throw e;}
            verify(target,id,bytes);return true;
        }
    }
    JSONObject readBlob(String id,String mime,int bytes)throws Exception{
        if(mime==null||!mime.matches("image/[a-z0-9.+-]+")||bytes<=0||bytes>30*1024*1024)throw new IOException("Invalid native photo metadata");
        synchronized(LOCK){
            File target=file(id);
            if(!target.isFile())return new JSONObject().put("found",false);
            verify(target,id,bytes);
            byte[] raw=new AtomicFile(target).readFully();
            if(raw.length!=bytes||!id.equals(digest(raw)))throw new IOException("Native image changed during read");
            return new JSONObject().put("found",true).put("dataUrl","data:"+mime+";base64,"+Base64.encodeToString(raw,Base64.NO_WRAP));
        }
    }
    JSONObject stage(String session,String store,String key,String id,String mime,int bytes,String metadata,String dataUrl)throws Exception{
        if(!"photos".equals(store)&&!"gallery".equals(store))throw new IOException("Unknown photo store");
        if(key==null||key.isEmpty()||key.length()>500||mime==null||!mime.matches("image/[a-z0-9.+-]+")||bytes<=0||bytes>30*1024*1024||metadata==null)throw new IOException("Invalid photo record");
        JSONObject record=new JSONObject(metadata);
        if(record.has("dataUrl")||!key.equals(record.optString("photos".equals(store)?"nodeId":"key")))throw new IOException("Photo record metadata differs");
        synchronized(LOCK){
            SQLiteDatabase db=getWritableDatabase();if(!staging(db,session))throw new IOException("Migration session expired");
            boolean created=storeBlob(id,mime,bytes,dataUrl);
            ContentValues values=new ContentValues();values.put("snapshot",session);values.put("store",store);values.put("record_key",key);values.put("blob",id);values.put("mime",mime);values.put("bytes",bytes);values.put("metadata",metadata);
            db.insertOrThrow("records",null,values);
            return new JSONObject().put("created",created).put("verified",true);
        }
    }
    JSONObject commit(String session,int issues)throws Exception{
        synchronized(LOCK){
            SQLiteDatabase db=getWritableDatabase();if(!staging(db,session)||issues<0)throw new IOException("Migration session expired");
            int expected;
            try(Cursor c=db.rawQuery("SELECT expected FROM snapshots WHERE id=?",new String[]{session})){if(!c.moveToFirst())throw new IOException("Missing snapshot");expected=c.getInt(0);}
            int count;
            try(Cursor c=db.rawQuery("SELECT COUNT(*) FROM records WHERE snapshot=?",new String[]{session})){c.moveToFirst();count=c.getInt(0);}
            if(count+issues!=expected)throw new IOException("Incomplete migration inventory");
            try(Cursor c=db.rawQuery("SELECT DISTINCT blob,bytes FROM records WHERE snapshot=?",new String[]{session})){
                while(c.moveToNext())verify(file(c.getString(0)),c.getString(0),c.getLong(1));
            }
            db.beginTransaction();
            try{
                db.execSQL("UPDATE snapshots SET state=?,issues=? WHERE id=?",new Object[]{issues==0?"verified":"partial",issues,session});
                db.execSQL("INSERT OR REPLACE INTO settings(name,value) VALUES('latest',?)",new Object[]{session});
                // Retain previous snapshots and blobs until an explicit, separately tested cleanup.
                db.setTransactionSuccessful();
            }finally{db.endTransaction();}
            return status();
        }
    }
    JSONObject purgeGalleryPhoto(String key,String id)throws Exception{
        if(key==null||key.isEmpty()||key.length()>500)throw new IOException("Invalid photo key");
        synchronized(LOCK){
            SQLiteDatabase db=getWritableDatabase();file(id);
            // A previous snapshot may have older bytes for this same gallery key.
            java.util.LinkedHashSet<String> blobs=new java.util.LinkedHashSet<>();blobs.add(id);
            try(Cursor c=db.rawQuery("SELECT DISTINCT blob FROM records WHERE store='gallery' AND record_key=?",new String[]{key})){while(c.moveToNext())blobs.add(c.getString(0));}
            // Only remove the current blob; older distinct images may still be public.
            if(blobs.size()!=1)throw new IOException("Older native photo versions require separate review");
            try(Cursor c=db.rawQuery("SELECT COUNT(*) FROM records WHERE blob=? AND NOT (store='gallery' AND record_key=?)",new String[]{id,key})){c.moveToFirst();if(c.getInt(0)>0)throw new IOException("Native image is also referenced by another record");}
            try(Cursor c=db.rawQuery("SELECT COUNT(*) FROM snapshots WHERE state='staging'",null)){c.moveToFirst();if(c.getInt(0)>0)throw new IOException("Finish native photo migration before protecting a photo");}
            db.execSQL("PRAGMA secure_delete=ON");
            db.beginTransaction();try{
                db.delete("records","store='gallery' AND record_key=?",new String[]{key});
                db.execSQL("UPDATE snapshots SET expected=(SELECT COUNT(*) FROM records WHERE snapshot=snapshots.id)+issues");
                db.setTransactionSuccessful();
            }finally{db.endTransaction();}
            File target=file(id);
            new AtomicFile(target).delete();
            if(target.exists()||new File(target.getPath()+".bak").exists()||new File(target.getPath()+".new").exists())throw new IOException("Native image deletion not verified");
            try(Cursor c=db.rawQuery("SELECT COUNT(*) FROM records WHERE store='gallery' AND record_key=?",new String[]{key})){c.moveToFirst();if(c.getInt(0)>0)throw new IOException("Native metadata deletion not verified");}
            return new JSONObject().put("verified",true);
        }
    }
    JSONObject status()throws Exception{
        synchronized(LOCK){
            SQLiteDatabase db=getReadableDatabase();String id;
            try(Cursor c=db.rawQuery("SELECT value FROM settings WHERE name='latest'",null)){if(!c.moveToFirst())return new JSONObject().put("state","not started");id=c.getString(0);}
            JSONObject out=new JSONObject().put("snapshot",id);
            try(Cursor c=db.rawQuery("SELECT state,expected,issues,created FROM snapshots WHERE id=?",new String[]{id})){
                if(!c.moveToFirst())throw new IOException("Missing migration snapshot");
                out.put("state",c.getString(0)).put("expected",c.getInt(1)).put("issues",c.getInt(2)).put("created",c.getLong(3));
            }
            try(Cursor c=db.rawQuery("SELECT COUNT(*),COALESCE(SUM(bytes),0) FROM records WHERE snapshot=?",new String[]{id})){c.moveToFirst();out.put("records",c.getInt(0)).put("sourceBytes",c.getLong(1));}
            try(Cursor c=db.rawQuery("SELECT COUNT(*),COALESCE(SUM(bytes),0) FROM (SELECT DISTINCT blob,bytes FROM records WHERE snapshot=?)",new String[]{id})){c.moveToFirst();out.put("unique",c.getInt(0)).put("uniqueBytes",c.getLong(1));}
            return out;
        }
    }
}
