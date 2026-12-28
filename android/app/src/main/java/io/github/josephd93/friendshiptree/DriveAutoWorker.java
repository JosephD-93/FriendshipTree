package io.github.josephd93.friendshiptree;

import android.accounts.Account;
import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Tasks;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;

// Native worker can run without a WebView or Activity. All uploads are new recovery snapshots.
public class DriveAutoWorker extends Worker {
    private static final ReentrantLock RUN=new ReentrantLock();
    private static final String API="https://www.googleapis.com/drive/v3";
    private static final String FOLDER="application/vnd.google-apps.folder";
    private static final String SCOPE="https://www.googleapis.com/auth/drive.file";
    public DriveAutoWorker(@NonNull Context c,@NonNull WorkerParameters p){super(c,p);}
    private static String enc(String s)throws Exception{return URLEncoder.encode(s,"UTF-8");}
    private static String q(String s){return s.replace("\\","\\\\").replace("'","\\'");}
    private JSONObject request(String token,String url,String method,String type,byte[] body)throws Exception{
        TravelNetworkPolicy.requireAutomatic(getApplicationContext());
        HttpURLConnection connection=(HttpURLConnection)new URL(url).openConnection();
        try{
            connection.setConnectTimeout(20000);connection.setReadTimeout(45000);connection.setInstanceFollowRedirects(false);
            connection.setRequestMethod(method);connection.setRequestProperty("Authorization","Bearer "+token);
            if(body!=null){connection.setDoOutput(true);connection.setRequestProperty("Content-Type",type);connection.setFixedLengthStreamingMode(body.length);try(OutputStream out=connection.getOutputStream()){for(int offset=0;offset<body.length;offset+=32768){TravelNetworkPolicy.requireAutomatic(getApplicationContext());out.write(body,offset,Math.min(32768,body.length-offset));}}}
            int code=connection.getResponseCode();
            if(code==401||code==403)throw new IOException("Drive permission or quota error ("+code+")");
            if(code<200||code>=300)throw new IOException("Drive HTTP "+code);
            try(InputStream in=connection.getInputStream();ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                byte[] buffer=new byte[8192];int n;while((n=in.read(buffer))!=-1){TravelNetworkPolicy.requireAutomatic(getApplicationContext());bytes.write(buffer,0,n);if(bytes.size()>2_000_000)throw new IOException("Unexpected Drive response size");}
                return new JSONObject(bytes.toString("UTF-8"));
            }
        }finally{connection.disconnect();}
    }
    private JSONObject get(String token,String url)throws Exception{return request(token,url,"GET",null,null);}
    private String find(String token,String name,String parent,boolean folder)throws Exception{
        String query="name='"+q(name)+"' and trashed=false"+(folder?" and mimeType='"+FOLDER+"'":"")+(parent==null?"":" and '"+q(parent)+"' in parents");
        JSONObject result=get(token,API+"/files?q="+enc(query)+"&spaces=drive&fields=files(id,name)&pageSize=100&orderBy=createdTime");
        JSONArray items=result.getJSONArray("files");return items.length()==0?null:items.getJSONObject(0).getString("id");
    }
    private void ensureActive(Context c,String permission)throws Exception{
        TravelNetworkPolicy.requireAutomatic(c);
        if(isStopped()||!DriveAutoQueue.active(c,permission))throw new IOException("Backup disabled or account changed");
    }
    private String folder(Context c,String permission,String token,String name,String parent)throws Exception{return folder(c,permission,token,name,parent,null);}
    private String folder(Context c,String permission,String token,String name,String parent,JSONObject properties)throws Exception{
        ensureActive(c,permission);String existing=find(token,name,parent,true);if(existing!=null)return existing;
        JSONObject meta=new JSONObject().put("name",name).put("mimeType",FOLDER);
        if(parent!=null)meta.put("parents",new JSONArray().put(parent));
        if(properties!=null)meta.put("appProperties",properties);
        ensureActive(c,permission);
        return request(token,API+"/files?fields=id","POST","application/json; charset=UTF-8",meta.toString().getBytes(StandardCharsets.UTF_8)).getString("id");
    }
    private void uploadManifest(Context c,String permission,String token,String parent,JSONObject m)throws Exception{
        ensureActive(c,permission);
        if(find(token,"manifest.json",parent,false)!=null)return; // Same dated queue item retried after lost response.
        String boundary="ft_"+UUID.randomUUID().toString().replace("-","");
        JSONObject meta=new JSONObject().put("name","manifest.json").put("mimeType","application/json").put("parents",new JSONArray().put(parent));
        String body="--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+meta+"\r\n--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+m+"\r\n--"+boundary+"--\r\n";
        ensureActive(c,permission);
        request(token,"https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id","POST","multipart/related; boundary="+boundary,body.getBytes(StandardCharsets.UTF_8));
    }
    @NonNull @Override public Result doWork(){
        if(!RUN.tryLock())return Result.retry();
        Context c=getApplicationContext();String permission="";
        try{
            JSONObject item;String email,device;
            synchronized(DriveAutoQueue.LOCK){
                SharedPreferences p=DriveAutoQueue.prefs(c);
                if(!p.getBoolean("enabled",false))return Result.success();
                permission=p.getString("permission","");email=p.getString("account","");device=p.getString("device","");
                item=DriveAutoQueue.read(c);if(item==null)return Result.success();
                if(!permission.equals(item.getString("permission"))||email.isEmpty()||permission.isEmpty())return Result.failure();
            }
            if(!TravelNetworkPolicy.automatic(c)){DriveAutoQueue.statusIfActive(c,permission,"Waiting for Wi-Fi");return Result.retry();}
            DriveAutoQueue.statusIfActive(c,permission,"Uploading in background");
            AuthorizationRequest auth=AuthorizationRequest.builder().setAccount(new Account(email,"com.google")).setRequestedScopes(Collections.singletonList(new Scope(SCOPE))).setOptOutIncludingGrantedScopes(true).build();
            AuthorizationResult result=Tasks.await(Identity.getAuthorizationClient(c).authorize(auth),30,TimeUnit.SECONDS);
            if(result.hasResolution()||result.getAccessToken()==null){DriveAutoQueue.statusIfActive(c,permission,"Google permission needed — reconnect in the app");return Result.success();}
            String token=result.getAccessToken();
            JSONObject user=get(token,API+"/about?fields=user(permissionId,emailAddress)").getJSONObject("user");
            if(!permission.equals(user.optString("permissionId"))||!email.equalsIgnoreCase(user.optString("emailAddress"))){DriveAutoQueue.statusIfActive(c,permission,"Account mismatch — reconnect in the app");return Result.success();}
            ensureActive(c,permission);
            String digest=item.getString("hash");
            String root=folder(c,permission,token,"FriendshipTree Sync",null);
            SimpleDateFormat fmt=new SimpleDateFormat("yyyy-MM-dd'T'HH-mm-ss-SSS'Z'",Locale.ROOT);fmt.setTimeZone(TimeZone.getTimeZone("UTC"));
            Date created=new Date(item.getLong("created"));String stamp=fmt.format(created);
            String sourceDevice=GoogleDriveAuthorizationPlugin.backupDeviceName(c);
            String snapshot=folder(c,permission,token,"snapshot-auto-"+stamp+"-"+device+"-"+digest.substring(0,12),root,new JSONObject().put("sourceDevice",sourceDevice));
            String photos=folder(c,permission,token,"photos",snapshot);
            SimpleDateFormat iso=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",Locale.ROOT);iso.setTimeZone(TimeZone.getTimeZone("UTC"));
            JSONObject manifest=item.getJSONObject("payload");
            manifest.put("format","FriendshipTreeDriveSnapshot").put("version",1).put("backupFormatVersion",5).put("exportedAt",iso.format(created))
                .put("profilePhotoKeys",new JSONArray()).put("galleryPhotoKeys",new JSONArray())
                .put("selection",new JSONObject().put("appData",true).put("profilePhotos",false).put("galleryPhotos",false))
                .put("counts",new JSONObject().put("profilePhotos",0).put("galleryPhotos",0))
                .put("driveSnapshot",new JSONObject().put("version",1).put("snapshotFolderId",snapshot).put("photosFolderId",photos).put("complete",true))
                .put("automatic",true).put("sourceDevice",sourceDevice);
            uploadManifest(c,permission,token,snapshot,manifest);
            return DriveAutoQueue.complete(c,permission,digest)?Result.retry():Result.success();
        }catch(Exception error){
            DriveAutoQueue.statusIfActive(c,permission,"Upload pending — will retry when possible");
            return Result.retry();
        }finally{RUN.unlock();}
    }
}
