package io.github.josephd93.friendshiptree;
import android.app.usage.NetworkStats;
import android.app.usage.NetworkStatsManager;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.Process;
import android.content.Intent;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name="TravelNetwork")
public class TravelNetworkPlugin extends Plugin {
 @PluginMethod public void status(PluginCall call){
  JSObject result=new JSObject();
  try{
   ConnectivityManager cm=(ConnectivityManager)getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
   NetworkCapabilities caps=cm.getNetworkCapabilities(cm.getActiveNetwork());
   boolean online=caps!=null&&caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
   boolean wifi=online&&caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)&&!caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN);
   result.put("online",online);result.put("wifi",wifi);result.put("metered",cm.isActiveNetworkMetered());
   result.put("type",!online?"offline":wifi?"wifi":caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)?"mobile":"other");
   call.resolve(result);
  }catch(Exception e){call.reject("Network status unavailable");}
 }
 private long[] totals(NetworkStatsManager manager,int type,long from,long to,boolean device) throws Exception {
  if(device){NetworkStats.Bucket b=manager.querySummaryForDevice(type,null,from,to);if(b==null)throw new IllegalStateException("Usage unavailable");return new long[]{b.getRxBytes(),b.getTxBytes()};}
  long rx=0,tx=0;
  try(NetworkStats stats=manager.queryDetailsForUid(type,null,from,to,Process.myUid())){
   if(stats==null)throw new IllegalStateException("Usage unavailable");
   NetworkStats.Bucket bucket=new NetworkStats.Bucket();
   while(stats.hasNextBucket()){if(!stats.getNextBucket(bucket))break;rx+=bucket.getRxBytes();tx+=bucket.getTxBytes();}
  }
  return new long[]{rx,tx};
 }
 @PluginMethod public void usage(PluginCall call){
  Long from=call.getLong("from"),to=call.getLong("to");boolean device=Boolean.TRUE.equals(call.getBoolean("device",false));
  if(from==null||to==null||from<0||to<=from||to-from>1000L*60*60*24*370){call.reject("Invalid usage interval");return;}
  getBridge().execute(()->{
   try{
    if(Build.VERSION.SDK_INT<29)throw new IllegalStateException();
    NetworkStatsManager manager=(NetworkStatsManager)getContext().getSystemService(Context.NETWORK_STATS_SERVICE);
    JSObject result=new JSObject();
    for(int type:new int[]{ConnectivityManager.TYPE_WIFI,ConnectivityManager.TYPE_MOBILE}){
     long[] values=totals(manager,type,from,to,device);JSObject entry=new JSObject();entry.put("download",values[0]);entry.put("upload",values[1]);result.put(type==ConnectivityManager.TYPE_WIFI?"wifi":"mobile",entry);
    }
    call.resolve(result);
   }catch(Exception e){call.reject("Android usage statistics unavailable. Device totals may require Usage access.");}
  });
 }
 @PluginMethod public void openUsageAccess(PluginCall call){try{getActivity().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));call.resolve();}catch(Exception e){call.reject("Usage access settings unavailable");}}
}
