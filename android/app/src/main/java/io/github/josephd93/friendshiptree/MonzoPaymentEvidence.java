package io.github.josephd93.friendshiptree;

import android.app.Notification;
import android.content.Context;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import android.util.AtomicFile;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

final class MonzoPaymentEvidence {
    static final String PACKAGE="co.uk.getmondo";
    static final Object LOCK=new Object();
    private static final long RETENTION=90L*86400000L;
    private static AtomicFile file(Context c){return new AtomicFile(new File(c.getNoBackupFilesDir(),"monzo-payment-evidence.json"));}
    static JSONObject read(Context c)throws Exception{AtomicFile f=file(c);if(!f.getBaseFile().exists()&&!new File(f.getBaseFile().getPath()+".bak").exists())return new JSONObject();return new JSONObject(new String(f.readFully(),StandardCharsets.UTF_8));}
    static void write(Context c,JSONObject value)throws Exception{AtomicFile f=file(c);FileOutputStream out=f.startWrite();try{out.write(value.toString().getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}catch(Exception e){f.failWrite(out);throw e;}}
    static JSONArray prune(JSONArray old,long now){JSONArray next=new JSONArray();if(old!=null)for(int i=Math.max(0,old.length()-500);i<old.length();i++){JSONObject r=old.optJSONObject(i);if(r!=null&&r.optLong("t")>=now-RETENTION&&r.optLong("t")<=now)next.put(r);}return next;}
    private static String digest(String s)throws Exception{byte[] bytes=MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));StringBuilder out=new StringBuilder();for(byte b:bytes)out.append(String.format(Locale.US,"%02x",b&255));return out.toString();}
    private static String stamp(long t,String format){SimpleDateFormat f=new SimpleDateFormat(format,Locale.US);f.setTimeZone(TimeZone.getDefault());return f.format(new Date(t));}
    static void posted(Context context,StatusBarNotification sbn){
        if(sbn==null||!PACKAGE.equals(sbn.getPackageName()))return;
        long now=System.currentTimeMillis(),t=sbn.getPostTime();if(t<=0||t>now||now-t>120000L)return;
        synchronized(LOCK){try{
            JSONObject state=read(context);if(!state.optBoolean("enabled",false))return;
            Notification n=sbn.getNotification();if(n==null||(n.flags&Notification.FLAG_GROUP_SUMMARY)!=0||n.extras==null)return;
            Bundle e=n.extras;CharSequence title=e.getCharSequence(Notification.EXTRA_TITLE),body=e.getCharSequence(Notification.EXTRA_TEXT);
            MonzoPurchaseParser.Purchase purchase=MonzoPurchaseParser.parse(title==null?null:title.toString(),body==null?null:body.toString());
            JSONArray rows=prune(state.optJSONArray("records"),now);state.put("lastSeen",now);
            if(purchase==null)state.put("skipped",Math.min(9999,state.optInt("skipped")+1));
            else{
                String id=digest(sbn.getKey()+"|"+t+"|"+purchase.merchant+"|"+purchase.pence);
                boolean duplicate=false;for(int i=0;i<rows.length();i++){JSONObject r=rows.optJSONObject(i);if(r!=null&&(id.equals(r.optString("id"))||purchase.merchant.equalsIgnoreCase(r.optString("merchant"))&&purchase.pence==r.optLong("pence")&&Math.abs(t-r.optLong("t"))<15000L)){duplicate=true;break;}}
                if(!duplicate){if(rows.length()>=500){JSONArray trimmed=new JSONArray();for(int i=1;i<rows.length();i++)trimmed.put(rows.get(i));rows=trimmed;}rows.put(new JSONObject().put("id",id).put("t",t).put("day",stamp(t,"yyyy-MM-dd")).put("time",stamp(t,"HH:mm")).put("merchant",purchase.merchant).put("pence",purchase.pence).put("currency","GBP"));}
            }
            state.put("records",rows);write(context,state);
        }catch(Exception ignored){/* No notification content in diagnostics. */}}
    }
}
