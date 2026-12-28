package io.github.josephd93.friendshiptree;

import android.accounts.Account;
import android.content.Context;
import android.os.SystemClock;
import android.util.Base64;
import androidx.annotation.NonNull;
import androidx.work.*;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Tasks;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.TimeUnit;

// Network-constrained WorkManager job, independent of the Activity/WebView.
// Only creates immutable Drive items, using durable reserved IDs for lost responses.
public class PhotoUploadWorker extends Worker {
    private static final String API="https://www.googleapis.com/drive/v3";
    private static final String SCOPE="https://www.googleapis.com/auth/drive.file";
    private String session="";
    public PhotoUploadWorker(@NonNull Context c,@NonNull WorkerParameters p){super(c,p);}
    private static String enc(String s)throws Exception{return URLEncoder.encode(s,"UTF-8");}
    private static String q(String s){return s.replace("\\","\\\\").replace("'","\\'");}
    private static final class HttpError extends IOException{
        final int code;HttpError(int code){super("Drive HTTP "+code);this.code=code;}
    }
    private static final class Conflict extends IOException{Conflict(String m){super(m);}}
    private void guard()throws IOException{
        TravelNetworkPolicy.requireAutomatic(getApplicationContext());
        if(isStopped())throw new IOException("Worker stopped");
        PhotoUploadQueue.requireActive(getApplicationContext(),session);
    }
    private byte[] request(String token,String url,String method,String type,byte[] prefix,File file,byte[] suffix,int max)throws Exception{
        guard();
        HttpURLConnection conn=(HttpURLConnection)new URL(url).openConnection();
        try{
            conn.setConnectTimeout(20000);conn.setReadTimeout(45000);conn.setInstanceFollowRedirects(false);
            conn.setRequestMethod(method);conn.setRequestProperty("Authorization","Bearer "+token);
            if(prefix!=null){
                conn.setDoOutput(true);conn.setRequestProperty("Content-Type",type);
                conn.setFixedLengthStreamingMode((long)prefix.length+(file==null?0:file.length())+(suffix==null?0:suffix.length));
                try(OutputStream out=conn.getOutputStream()){
                    out.write(prefix);
                    if(file!=null)try(InputStream in=new FileInputStream(file)){byte[] b=new byte[64*1024];int n;while((n=in.read(b))!=-1){guard();out.write(b,0,n);}}
                    if(suffix!=null)out.write(suffix);
                }
            }
            int code=conn.getResponseCode();if(code<200||code>=300)throw new HttpError(code);
            try(InputStream in=conn.getInputStream();ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                byte[] b=new byte[32*1024];int n;while((n=in.read(b))!=-1){guard();if(bytes.size()+n>max)throw new Conflict("Unexpected Drive file size");bytes.write(b,0,n);}return bytes.toByteArray();
            }
        }finally{conn.disconnect();}
    }
    private JSONObject json(String token,String url)throws Exception{return new JSONObject(new String(request(token,url,"GET",null,null,null,null,1024*1024),StandardCharsets.UTF_8));}
    private JSONObject media(String token,String id)throws Exception{return new JSONObject(new String(request(token,API+"/files/"+enc(id)+"?alt=media","GET",null,null,null,null,45*1024*1024),StandardCharsets.UTF_8));}
    private List<String> find(String token,String folder,String name)throws Exception{
        List<String> ids=new ArrayList<>();String page=null;
        String query="'"+q(folder)+"' in parents and trashed=false and name='"+q(name)+"'";
        do{
            JSONObject r=json(token,API+"/files?spaces=drive&pageSize=100&fields=nextPageToken,files(id)&q="+enc(query)+(page==null?"":"&pageToken="+enc(page)));
            JSONArray fs=r.getJSONArray("files");for(int i=0;i<fs.length();i++)ids.add(fs.getJSONObject(i).getString("id"));
            if(ids.size()>100)throw new Conflict("Too many duplicate Drive items");
            page=r.optString("nextPageToken","");if(page.isEmpty())page=null;
        }while(page!=null);
        return ids;
    }
    private static String hash(byte[] data)throws Exception{
        byte[] digest=MessageDigest.getInstance("SHA-256").digest(data);StringBuilder s=new StringBuilder("sha256-");
        for(byte b:digest)s.append(String.format(Locale.ROOT,"%02x",b&255));return s.toString();
    }
    private static String blobFingerprint(JSONObject j)throws Exception{
        String url=j.getString("dataUrl");int comma=url.indexOf(',');
        if(comma<0||!url.substring(0,comma).matches("(?i)data:image/[a-z0-9.+-]+;base64"))throw new Conflict("Invalid photo encoding");
        byte[] bytes=Base64.decode(url.substring(comma+1),Base64.DEFAULT);
        String digest=hash(bytes);if(bytes.length==0||!digest.equals(j.getString("blobId"))||j.optInt("version")!=1)throw new Conflict("Photo hash verification failed");
        return digest+"|"+url.substring(0,comma).toLowerCase(Locale.ROOT)+"|"+bytes.length;
    }
    private static boolean same(Object a,Object b)throws JSONException{
        if(a instanceof JSONObject&&b instanceof JSONObject){
            JSONObject x=(JSONObject)a,y=(JSONObject)b;
            if(x.length()!=y.length())return false;
            Iterator<String> keys=x.keys();while(keys.hasNext()){String k=keys.next();if(!y.has(k)||!same(x.get(k),y.get(k)))return false;}return true;
        }
        if(a instanceof JSONArray&&b instanceof JSONArray){
            JSONArray x=(JSONArray)a,y=(JSONArray)b;if(x.length()!=y.length())return false;
            for(int i=0;i<x.length();i++)if(!same(x.get(i),y.get(i)))return false;return true;
        }
        return Objects.equals(a,b);
    }
    private void verify(String token,String id,JSONObject expected,boolean blob)throws Exception{
        JSONObject actual=media(token,id);
        if(blob){if(!blobFingerprint(expected).equals(blobFingerprint(actual)))throw new Conflict("Cloud photo differs; no replacement made");}
        else {
            // Profile references may have an empty meta object in a normalized index.
            if("photos".equals(expected.optString("store"))){if(!expected.has("meta"))expected.put("meta",new JSONObject());if(!actual.has("meta"))actual.put("meta",new JSONObject());}
            if(!same(expected,actual))throw new Conflict("Cloud photo association differs; no replacement made");
        }
    }
    private void upload(String token,String folder,String name,String id,File file)throws Exception{
        guard();
        JSONObject meta=new JSONObject().put("id",id).put("name",name).put("parents",new JSONArray().put(folder)).put("mimeType","application/json");
        byte[] body=meta.toString().getBytes(StandardCharsets.UTF_8);
        HttpURLConnection conn=(HttpURLConnection)new URL("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id").openConnection();
        String location;
        try{
            conn.setConnectTimeout(20000);conn.setReadTimeout(45000);conn.setInstanceFollowRedirects(false);
            conn.setRequestMethod("POST");conn.setRequestProperty("Authorization","Bearer "+token);
            conn.setRequestProperty("Content-Type","application/json; charset=UTF-8");
            conn.setRequestProperty("X-Upload-Content-Type","application/json");
            conn.setRequestProperty("X-Upload-Content-Length",Long.toString(file.length()));
            conn.setDoOutput(true);conn.setFixedLengthStreamingMode(body.length);
            try(OutputStream out=conn.getOutputStream()){out.write(body);}
            int code=conn.getResponseCode();if(code<200||code>=300)throw new HttpError(code);
            location=conn.getHeaderField("Location");
        }finally{conn.disconnect();}
        if(location==null)throw new IOException("Drive did not return an upload session");
        URL url=new URL(location);
        if(!"https".equalsIgnoreCase(url.getProtocol())||!"www.googleapis.com".equalsIgnoreCase(url.getHost()))throw new Conflict("Unexpected Drive upload endpoint");
        // A lost session retries the current file, never the completed queue.
        request(token,location,"PUT","application/json",new byte[0],file,null,1024*1024);
    }
    private void transfer(Context c,String token,JSONObject m,int i)throws Exception{
        guard();JSONObject entry=m.getJSONArray("items").getJSONObject(i);String name=entry.getString("name"),folder=m.getString("folder");
        File file=PhotoUploadQueue.item(c,session,i);
        if(file.length()!=entry.getLong("bytes"))throw new Conflict("Staged photo is missing or damaged");
        byte[] content=new android.util.AtomicFile(file).readFully();
        JSONObject expected=new JSONObject(new String(content,StandardCharsets.UTF_8));boolean blob=name.startsWith("photo-blob-");
        if(blob)blobFingerprint(expected);
        List<String> ids=find(token,folder,name);
        if(!ids.isEmpty()){for(String id:ids)verify(token,id,expected,blob);return;}
        String id=entry.optString("id","");
        if(id.isEmpty()){
            id=json(token,API+"/files/generateIds?count=1&space=drive").getJSONArray("ids").getString(0);
            synchronized(PhotoUploadQueue.LOCK){guard();entry.put("id",id);PhotoUploadQueue.save(c,session,m);}
        }else{
            try{
                JSONObject meta=json(token,API+"/files/"+enc(id)+"?fields=id,name,parents,trashed");
                JSONArray parents=meta.optJSONArray("parents");
                if(meta.optBoolean("trashed")||!name.equals(meta.optString("name"))||parents==null||parents.length()!=1||!folder.equals(parents.getString(0)))throw new Conflict("Reserved Drive item differs");
                verify(token,id,expected,blob);return;
            }catch(HttpError e){if(e.code!=404)throw e;}
        }
        try{upload(token,folder,name,id,file);}
        catch(HttpError e){if(e.code!=409)throw e;}
        verify(token,id,expected,blob);
    }
    @NonNull @Override public Result doWork(){
        Context c=getApplicationContext();session=getInputData().getString("session");if(session==null)return Result.success();
        if(!PhotoUploadQueue.active(c,session))return Result.success();
        if(!TravelNetworkPolicy.automatic(c)){PhotoUploadQueue.message(c,session,"Waiting for Wi-Fi",-1);return Result.retry();}
        try{
            JSONObject m;synchronized(PhotoUploadQueue.LOCK){guard();m=PhotoUploadQueue.read(c,session);}
            PhotoUploadQueue.message(c,session,"Connecting to Google Drive",-1);
            AuthorizationRequest auth=AuthorizationRequest.builder().setAccount(new Account(m.getString("email"),"com.google")).setRequestedScopes(Collections.singletonList(new Scope(SCOPE))).setOptOutIncludingGrantedScopes(true).build();
            AuthorizationResult result=Tasks.await(Identity.getAuthorizationClient(c).authorize(auth),30,TimeUnit.SECONDS);
            if(result.hasResolution()||result.getAccessToken()==null){PhotoUploadQueue.message(c,session,"Google permission needed; reconnect Drive and resume",-1);return Result.success();}
            String token=result.getAccessToken();
            JSONObject user=json(token,API+"/about?fields=user(permissionId,emailAddress)").getJSONObject("user");
            if(!m.getString("permission").equals(user.optString("permissionId"))||!m.getString("email").equalsIgnoreCase(user.optString("emailAddress"))){PhotoUploadQueue.message(c,session,"Drive account mismatch; reconnect and resume",-1);return Result.success();}
            JSONObject folder=json(token,API+"/files/"+enc(m.getString("folder"))+"?fields=name,mimeType,trashed");
            if(folder.optBoolean("trashed")||!"Photo Library v1".equals(folder.optString("name"))||!"application/vnd.google-apps.folder".equals(folder.optString("mimeType")))throw new Conflict("Photo library folder changed");
            long start=SystemClock.elapsedRealtime(),baseBytes=m.getLong("doneBytes");
            int baseIndex=m.getInt("index");JSONArray items=m.getJSONArray("items");
            PhotoUploadQueue.message(c,session,"Uploading in background",-1);
            for(int i=baseIndex;i<items.length();i++){
                guard();
                if(i>baseIndex&&SystemClock.elapsedRealtime()-start>5*60*1000){PhotoUploadQueue.message(c,session,"Checkpoint saved; continuing in next background task",-1);return Result.retry();}
                transfer(c,token,m,i);
                long bytes=items.getJSONObject(i).getLong("bytes"),done=m.getLong("doneBytes")+bytes;
                // Weighted work includes fixed overhead per item; ETA is based only on this active worker.
                double completed=(done-baseBytes)+(i+1-baseIndex)*65536.0;
                double remaining=(m.getLong("totalBytes")-done)+(items.length()-i-1)*65536.0;
                long eta=completed>0?(long)Math.ceil((SystemClock.elapsedRealtime()-start)/1000.0*remaining/completed):-1;
                PhotoUploadQueue.advance(c,session,m,i,bytes,eta);
            }
            PhotoUploadQueue.finish(c,session);return Result.success();
        }catch(Conflict|JSONException e){PhotoUploadQueue.message(c,session,"Upload paused: "+e.getMessage()+"; no photos replaced",-1);return Result.success();}
        catch(HttpError e){
            if(e.code==403||e.code==404){PhotoUploadQueue.message(c,session,"Drive access or quota issue ("+e.code+"); reconnect and resume",-1);return Result.success();}
            PhotoUploadQueue.message(c,session,"Waiting to retry Drive upload ("+e.code+")",-1);return Result.retry();
        }
        catch(Exception e){PhotoUploadQueue.message(c,session,"Upload interrupted; will retry when possible",-1);return Result.retry();}
    }
    @Override public void onStopped(){if(session!=null&&!session.isEmpty())PhotoUploadQueue.message(getApplicationContext(),session,"Waiting for network or Android background scheduling",-1);}
}
