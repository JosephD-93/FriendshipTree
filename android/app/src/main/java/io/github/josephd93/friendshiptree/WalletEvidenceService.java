package io.github.josephd93.friendshiptree;

import android.app.Notification;
import android.content.Context;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.AtomicFile;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** Local, opt-in evidence. Does not start GPS, read old notifications, or transmit any data. */
public class WalletEvidenceService extends NotificationListenerService {
    static final String WALLET="com.google.android.apps.walletnfcrel";
    static final Object LOCK=new Object();
    static final long RETENTION=30L*86400000L;
    static volatile boolean connected=false;
    static AtomicFile file(Context c){return new AtomicFile(new File(c.getNoBackupFilesDir(),"wallet-location-evidence.json"));}
    static JSONObject read(Context c) throws Exception {
        AtomicFile f=file(c);
        if(!f.getBaseFile().exists()&&!new File(f.getBaseFile().getPath()+".bak").exists())return new JSONObject();
        return new JSONObject(new String(f.readFully(),StandardCharsets.UTF_8));
    }
    static void write(Context c,JSONObject value) throws Exception{
        AtomicFile f=file(c);FileOutputStream out=f.startWrite();
        try{out.write(value.toString().getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}
        catch(Exception e){f.failWrite(out);throw e;}
    }
    static JSONArray prune(JSONArray old,long now){
        JSONArray next=new JSONArray();
        if(old!=null)for(int i=Math.max(0,old.length()-499);i<old.length();i++){
            JSONObject v=old.optJSONObject(i);
            if(v!=null&&v.optLong("t")>=now-RETENTION&&v.optLong("t")<=now)next.put(v);
        }
        return next;
    }
    @Override public void onListenerConnected(){super.onListenerConnected();connected=true;}
    @Override public void onListenerDisconnected(){connected=false;SocialNotificationDiagnostic.stop(true);ConversationEvidence.interrupted(this);super.onListenerDisconnected();}
    @Override public void onDestroy(){connected=false;SocialNotificationDiagnostic.stop(true);ConversationEvidence.interrupted(this);super.onDestroy();}
    @Override public void onNotificationRemoved(StatusBarNotification sbn,RankingMap rankingMap,int reason){SocialNotificationDiagnostic.observe(sbn,true);ConversationEvidence.removed(this,sbn,reason);}
    @Override public void onNotificationPosted(StatusBarNotification sbn){
        // Independently opted-in evidence processors; unsupported packages are ignored.
        if(sbn==null)return;
        if(MonzoPaymentEvidence.PACKAGE.equals(sbn.getPackageName())){MonzoPaymentEvidence.posted(this,sbn);return;}
        if(!WALLET.equals(sbn.getPackageName())){SocialNotificationDiagnostic.observe(sbn,false);ConversationEvidence.posted(this,sbn);return;}
        long now=System.currentTimeMillis(),t=sbn.getPostTime();
        if(t<=0||t>now||now-t>120000L)return;
        synchronized(LOCK){
            try{
                JSONObject state=read(this);
                if(!state.optBoolean("enabled",false))return;
                Notification n=sbn.getNotification();
                if(n==null||(n.flags&Notification.FLAG_GROUP_SUMMARY)!=0)return;
                Bundle extras=n.extras;
                if(extras==null)return;
                state.put("lastSeen",now);
                CharSequence title=extras.getCharSequence(Notification.EXTRA_TITLE);
                CharSequence body=extras.getCharSequence(Notification.EXTRA_TEXT);
                String merchant=WalletMerchantParser.merchant(title==null?null:title.toString(),body==null?null:body.toString());
                JSONArray rows=prune(state.optJSONArray("records"),now);
                if(merchant!=null){
                    boolean duplicate=false;
                    for(int i=0;i<rows.length();i++){
                        JSONObject row=rows.optJSONObject(i);
                        if(row!=null&&merchant.equalsIgnoreCase(row.optString("merchant"))&&Math.abs(t-row.optLong("t"))<90000L){duplicate=true;break;}
                    }
                    if(!duplicate)rows.put(new JSONObject().put("merchant",merchant).put("t",t));
                }else state.put("skipped",Math.min(9999,state.optInt("skipped")+1));
                state.put("records",rows);
                write(this,state);
            }catch(Exception ignored){/* No notification contents in diagnostics or logs. */}
        }
    }
}
