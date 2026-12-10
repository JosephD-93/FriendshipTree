package io.github.josephd93.friendshiptree;

import android.app.Notification;
import android.app.Person;
import android.os.Build;
import android.os.Bundle;
import android.os.Parcelable;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import org.json.*;

/** Explicit short-lived experiment. In-memory, aggregate metadata only.
 * No notification content, sender names, identifiers, message timestamps,
 * notification keys or conversation records are stored or exported. */
final class SocialNotificationDiagnostic {
    static final long WINDOW_MS=120000L, RESULT_MS=900000L;
    private static String app="",test="";
    private static long started=0,stopped=0;
    private static boolean running=false,interrupted=false;
    private static int posts=0,removals=0,messagePosts=0,structured=0,selfMatches=0,noSender=0,replyHistory=0,group=0,other=0,errors=0;
    private static long lastObserved=-1;
    static boolean validTest(String value){return "send".equals(value)||"reply".equals(value)||"receive".equals(value);}
    static synchronized void start(String pkg,String mode){
        if(!ConversationEvidence.supported(pkg)||!validTest(mode))throw new IllegalArgumentException("Unsupported diagnostic");
        clear();app=pkg;test=mode;started=SystemClock.elapsedRealtime();running=true;
    }
    static synchronized void clear(){
        app="";test="";started=0;stopped=0;running=false;interrupted=false;
        posts=removals=messagePosts=structured=selfMatches=noSender=replyHistory=group=other=errors=0;lastObserved=-1;
    }
    private static void expire(){
        long now=SystemClock.elapsedRealtime();
        if(running&&now-started>=WINDOW_MS){running=false;stopped=started+WINDOW_MS;}
        if(!running&&!app.isEmpty()&&now-stopped>=RESULT_MS)clear();
    }
    static synchronized void stop(boolean lostConnection){
        expire();if(running){running=false;stopped=SystemClock.elapsedRealtime();interrupted=lostConnection;}
    }
    static synchronized void observe(StatusBarNotification sbn,boolean removed){
        expire();
        if(!running||sbn==null||!app.equals(sbn.getPackageName()))return;
        // Only callbacks that arrive during the explicitly started test.
        lastObserved=Math.max(0,(SystemClock.elapsedRealtime()-started)/1000);
        if(removed){removals=Math.min(10000,removals+1);return;}
        posts=Math.min(10000,posts+1);
        try{
            Notification n=sbn.getNotification();if(n==null)return;
            boolean message=Notification.CATEGORY_MESSAGE.equals(n.category);
            if(message)messagePosts=Math.min(10000,messagePosts+1);
            if((n.flags&Notification.FLAG_GROUP_SUMMARY)!=0){group=Math.min(10000,group+1);return;}
            Bundle e=n.extras;if(e==null){other=Math.min(10000,other+1);return;}
            // Only check presence of the field; never retrieve the reply text.
            if(e.containsKey(Notification.EXTRA_REMOTE_INPUT_HISTORY))replyHistory=Math.min(10000,replyHistory+1);
            if(Build.VERSION.SDK_INT<28){other=Math.min(10000,other+1);return;}
            Parcelable[] messages=e.getParcelableArray(Notification.EXTRA_MESSAGES);
            if(messages==null||messages.length==0||!(messages[messages.length-1] instanceof Bundle)){other=Math.min(10000,other+1);return;}
            structured=Math.min(10000,structured+1);
            Bundle latest=(Bundle)messages[messages.length-1];
            Person sender=latest.getParcelable("sender_person"),self=e.getParcelable(Notification.EXTRA_MESSAGING_PERSON);
            // Android MessagingStyle may omit a sender for a self-authored message,
            // but missing metadata alone cannot prove this. Compare only stable
            // keys/URIs in memory; never access names or retain the values.
            if(sender==null){noSender=Math.min(10000,noSender+1);return;}
            if(self!=null&&(same(sender.getKey(),self.getKey())||same(sender.getUri(),self.getUri())))selfMatches=Math.min(10000,selfMatches+1);
        }catch(Exception ignored){errors=Math.min(10000,errors+1);}
    }
    private static boolean same(String a,String b){return a!=null&&!a.isEmpty()&&a.equals(b);}
    static synchronized JSONObject status()throws JSONException{
        expire();long now=SystemClock.elapsedRealtime();
        return new JSONObject().put("app",app).put("test",test).put("running",running).put("interrupted",interrupted)
            .put("remainingSeconds",running?Math.max(0,(WINDOW_MS-(now-started)+999)/1000):0)
            .put("posts",posts).put("removals",removals).put("messagePosts",messagePosts).put("structured",structured)
            .put("selfMatches",selfMatches).put("noSender",noSender).put("replyHistory",replyHistory).put("group",group)
            .put("other",other).put("errors",errors).put("lastObservedSeconds",lastObserved);
    }
}
