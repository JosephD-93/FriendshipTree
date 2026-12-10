package io.github.josephd93.friendshiptree;

import android.app.Notification;
import android.app.Person;
import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.StatusBarNotification;
import android.service.notification.NotificationListenerService;
import android.util.AtomicFile;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Separate opt-in metadata store. Never reads message text, titles or attachments. */
final class ConversationEvidence {
    static final Object LOCK=new Object();
    static final long RETENTION=30L*86400000L, SESSION=30L*60000L;
    static boolean supported(String p){return "com.whatsapp".equals(p)||"com.facebook.orca".equals(p)||"com.google.android.apps.messaging".equals(p)||"com.instagram.android".equals(p);}
    static AtomicFile file(Context c){return new AtomicFile(new File(c.getNoBackupFilesDir(),"conversation-evidence.json"));}
    static JSONObject read(Context c)throws Exception{
        AtomicFile f=file(c);
        if(!f.getBaseFile().exists()&&!new File(f.getBaseFile().getPath()+".bak").exists())return new JSONObject();
        return new JSONObject(new String(f.readFully(),StandardCharsets.UTF_8));
    }
    static void write(Context c,JSONObject value)throws Exception{
        AtomicFile f=file(c);FileOutputStream out=f.startWrite();
        try{out.write(value.toString().getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}
        catch(Exception e){f.failWrite(out);throw e;}
    }
    static JSONArray rows(JSONObject state,long now){
        JSONArray old=state.optJSONArray("sessions"),next=new JSONArray();
        if(old!=null)for(int i=Math.max(0,old.length()-500);i<old.length();i++){
            JSONObject r=old.optJSONObject(i);
            if(r!=null&&r.optLong("end")>=now-RETENTION&&r.optLong("end")<=now)next.put(r);
        }
        return next;
    }
    static JSONObject apps(JSONObject state){JSONObject a=state.optJSONObject("apps");return a==null?new JSONObject():a;}
    static JSONObject links(JSONObject state){JSONObject a=state.optJSONObject("links");return a==null?new JSONObject():a;}
    static String identity(String pkg,Person sender)throws Exception{
        String key=sender.getKey(),uri=sender.getUri();
        String stable=key!=null&&!key.isEmpty()?"key:"+key:uri!=null&&!uri.isEmpty()?"uri:"+uri:null;
        if(stable==null)return null; // Display names alone are not reliable identity.
        byte[] digest=MessageDigest.getInstance("SHA-256").digest((pkg+"|"+stable).getBytes(StandardCharsets.UTF_8));
        StringBuilder result=new StringBuilder();for(byte b:digest)result.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
        return result.toString();
    }
    static void callPosted(Context c,JSONObject state,StatusBarNotification sbn,Notification n)throws Exception{
        Bundle e=n.extras;if(e==null)return;
        Person person=e.getParcelable("android.callPerson");if(person==null||person.getName()==null)return;
        String id=identity(sbn.getPackageName(),person);if(id==null)return;
        int type=e.getInt("android.callType",0);
        if(type!=1&&type!=2)return;
        long now=System.currentTimeMillis();JSONArray records=rows(state,now);
        JSONObject row=null;
        for(int i=records.length()-1;i>=0;i--){JSONObject r=records.optJSONObject(i);if(r!=null&&sbn.getKey().equals(r.optString("notificationKey"))&&!r.optBoolean("closed")&&id.equals(r.optString("identity"))){row=r;break;}}
        if(row==null){row=new JSONObject().put("id",java.util.UUID.randomUUID().toString()).put("identity",id).put("app",sbn.getPackageName()).put("sender",person.getName().toString()).put("kind","call").put("notificationKey",sbn.getKey()).put("start",now).put("end",now);records.put(row);}
        if(type==2&&!row.has("ongoingAt"))row.put("ongoingAt",now);
        if(type==1)row.put("incomingObserved",true);
        row.put("video",e.getBoolean("android.callIsVideo",false)).put("end",now).put("needsReview",true);
        state.put("sessions",records);write(c,state);
    }
    static void removed(Context c,StatusBarNotification sbn,int reason){
        if(sbn==null||!supported(sbn.getPackageName()))return;
        synchronized(LOCK){try{
            JSONObject state=read(c);if(!apps(state).optBoolean(sbn.getPackageName(),false))return;
            long now=System.currentTimeMillis();JSONArray records=rows(state,now);
            for(int i=records.length()-1;i>=0;i--){JSONObject r=records.optJSONObject(i);if(r!=null&&sbn.getKey().equals(r.optString("notificationKey"))&&!r.optBoolean("closed")){
                r.put("closed",true).put("end",now);
                r.put("removalReason",reason);
                long elapsed=now-r.optLong("ongoingAt",now);
                // App removal can support an observed interval; dismissal, timeout or
                // interruption does not establish that a call actually ended.
                if(reason==NotificationListenerService.REASON_APP_CANCEL&&r.has("ongoingAt")&&elapsed>0&&elapsed<=12L*3600000L)r.put("estimatedDurationSeconds",elapsed/1000);
                else r.remove("estimatedDurationSeconds");
                state.put("sessions",records);write(c,state);break;
            }}
        }catch(Exception ignored){}}
    }
    static void interrupted(Context c){
        synchronized(LOCK){try{
            JSONObject state=read(c);JSONArray records=rows(state,System.currentTimeMillis());boolean changed=false;
            for(int i=0;i<records.length();i++){JSONObject r=records.optJSONObject(i);if(r!=null&&"call".equals(r.optString("kind"))&&!r.optBoolean("closed")){r.put("closed",true).put("interrupted",true);r.remove("estimatedDurationSeconds");changed=true;}}
            if(changed){state.put("sessions",records);write(c,state);}
        }catch(Exception ignored){}}
    }
    static void posted(Context c,StatusBarNotification sbn){
        if(Build.VERSION.SDK_INT<28||sbn==null||!supported(sbn.getPackageName()))return;
        String pkg=sbn.getPackageName();
        synchronized(LOCK){
            try{
                JSONObject state=read(c);
                if(!apps(state).optBoolean(pkg,false))return;
                Notification n=sbn.getNotification();if(n!=null&&Notification.CATEGORY_CALL.equals(n.category)){callPosted(c,state,sbn,n);return;}if(n==null||(n.flags&Notification.FLAG_GROUP_SUMMARY)!=0||!Notification.CATEGORY_MESSAGE.equals(n.category))return;
                Bundle e=n.extras;
                if(e==null||!e.containsKey(Notification.EXTRA_IS_GROUP_CONVERSATION)||e.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION,true))return;
                Parcelable[] messages=e.getParcelableArray(Notification.EXTRA_MESSAGES);
                if(messages==null||messages.length==0||!(messages[messages.length-1] instanceof Bundle))return;
                Bundle latest=(Bundle)messages[messages.length-1];
                Person sender=latest.getParcelable("sender_person");
                Person self=e.getParcelable(Notification.EXTRA_MESSAGING_PERSON);
                if(sender==null||sender.getName()==null)return;
                String id=identity(pkg,sender);if(id==null)return;
                if(self!=null&&(id.equals(identity(pkg,self))||sender.getName().toString().equals(self.getName()==null?"":self.getName().toString())))return;
                long now=System.currentTimeMillis(),t=latest.getLong("time",0);
                if(t<=0||t>now||now-t>120000L)return;
                String name=sender.getName().toString().trim();
                if(name.isEmpty()||name.length()>100||name.matches(".*[\\r\\n].*"))return;
                JSONArray records=rows(state,now);JSONObject prior=null;
                for(int i=records.length()-1;i>=0;i--){JSONObject r=records.optJSONObject(i);if(r!=null&&!r.has("kind")&&id.equals(r.optString("identity"))){prior=r;break;}}
                if(prior!=null&&t<=prior.optLong("end"))return;
                if(prior!=null&&t-prior.optLong("end")<SESSION){
                    prior.put("end",t).put("incomingCount",Math.max(1,prior.optInt("incomingCount",1))+1);
                }else{
                    records.put(new JSONObject().put("id",java.util.UUID.randomUUID().toString()).put("identity",id).put("app",pkg).put("sender",name).put("start",t).put("end",t).put("incomingCount",1));
                }
                state.put("sessions",rows(new JSONObject().put("sessions",records),now));write(c,state);
            }catch(Exception ignored){/* Never log notification contents. */}
        }
    }
}
