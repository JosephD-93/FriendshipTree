package io.github.josephd93.friendshiptree;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name="PhoneSleep")
public class PhoneSleepPlugin extends Plugin {
    private boolean allowed(){
        AppOpsManager ops=(AppOpsManager)getContext().getSystemService(Context.APP_OPS_SERVICE);
        if(ops==null||Build.VERSION.SDK_INT<28)return false;
        return ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,Process.myUid(),getContext().getPackageName())==AppOpsManager.MODE_ALLOWED;
    }
    @PluginMethod public void status(PluginCall call){
        JSObject result=new JSObject();result.put("granted",allowed());call.resolve(result);
    }
    @PluginMethod public void openSettings(PluginCall call){
        try{getActivity().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));call.resolve();}
        catch(Exception e){call.reject("Could not open Android Usage Access settings",e);}
    }
    // JSON whole-number epoch milliseconds are commonly decoded as Long, not Double.
    static Long timestampMillis(Object value){
        if(!(value instanceof Number))return null;
        double n=((Number)value).doubleValue();
        if(!Double.isFinite(n)||n<0||n>9007199254740991d||n!=Math.rint(n))return null;
        return ((Number)value).longValue();
    }
    @PluginMethod public void read(PluginCall call){
        JSObject result=new JSObject();JSArray out=new JSArray();result.put("granted",allowed());result.put("events",out);
        if(!allowed()){call.resolve(result);return;}
        Long from=timestampMillis(call.getData().opt("from")),to=timestampMillis(call.getData().opt("to"));
        if(from==null||to==null||to<=from||to-from>26*60*60*1000L){call.reject("Invalid overnight time range");return;}
        try{
            UsageStatsManager manager=(UsageStatsManager)getContext().getSystemService(Context.USAGE_STATS_SERVICE);
            long end=Math.min(to.longValue(),System.currentTimeMillis());
            if(end<=from.longValue()){call.resolve(result);return;}
            if(manager==null){call.reject("Android usage history service unavailable");return;}
            UsageEvents events=manager.queryEvents(from.longValue(),end);
            if(events!=null){
                UsageEvents.Event event=new UsageEvents.Event();
                while(events.hasNextEvent()){
                    events.getNextEvent(event);
                    int type=event.getEventType();String name=null;
                    if(type==UsageEvents.Event.KEYGUARD_HIDDEN)name="unlock";
                    else if(type==UsageEvents.Event.SCREEN_NON_INTERACTIVE)name="off";
                    else if(type==UsageEvents.Event.SCREEN_INTERACTIVE)name="on";
                    else if(type==UsageEvents.Event.DEVICE_STARTUP||type==UsageEvents.Event.DEVICE_SHUTDOWN)name="restart";
                    // Do not read or return package names, app history, or content.
                    if(name!=null){JSObject item=new JSObject();item.put("type",name);item.put("time",event.getTimeStamp());out.put(item);}
                }
            }
            call.resolve(result);
        }catch(Exception e){call.reject("Could not read phone activity",e);}
    }
}
