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
 @PluginMethod public void setPolicy(PluginCall call){
  TravelNetworkPolicy.set(getContext(),Boolean.TRUE.equals(call.getBoolean("wifiOnly",false)));TravelDataHomeWidget.refresh(getContext());call.resolve();
 }
 @PluginMethod public void syncWidgetTheme(PluginCall call){
  try{HomeWidgetTheme.save(getContext(),call.getString("mode","app"),call.getString("bg","#142330"),call.getString("tile","#223746"),call.getString("text","#e8f1f5"),call.getString("accent","#43bfa5"),Boolean.TRUE.equals(call.getBoolean("force",false)));call.resolve();}catch(Exception e){call.reject("Widget appearance unavailable");}
 }
 @PluginMethod public void currencyWidgetRate(PluginCall call){try{call.resolve(new JSObject(TravelCurrencyWidget.snapshot(getContext()).toString()));}catch(Exception e){call.reject("Currency rate unavailable");}}
 @PluginMethod public void syncCurrencyWidget(PluginCall call){
  try{TravelCurrencyWidget.sync(getContext(),call.getString("base","GBP"),call.getString("target","EUR"),call.getString("rate","0"),call.getLong("updated",0L),call.getString("date",""),call.getString("homeInk","#43bfa5"),call.getString("localInk","#719fdd"));TravelCurrencyWidget.syncThird(getContext(),call.getString("third",""),call.getString("thirdRate","0"),call.getLong("thirdUpdated",0L),call.getString("thirdInk","#A4B5C1"));call.resolve();}catch(Exception e){call.reject("Currency widget unavailable");}
 }
 @PluginMethod public void syncUsageWidget(PluginCall call){
  try{TravelDataHomeWidget.sync(getContext(),Boolean.TRUE.equals(call.getBoolean("device",false)),Boolean.TRUE.equals(call.getBoolean("wifi",true)),Boolean.TRUE.equals(call.getBoolean("mobile",true)),Boolean.TRUE.equals(call.getBoolean("tether",false)),call.getDouble("limit",0.0),call.getArray("wakes"));call.resolve();}catch(Exception e){call.reject("Usage widget unavailable");}
 }
 @PluginMethod public void allowOnce(PluginCall call){
  String host=call.getString("host","");
  if(!host.equals("*")&&!host.matches("(?i)[a-z0-9.-]{1,253}")){call.reject("Invalid network destination");return;}
  TravelNetworkPolicy.grant(host);call.resolve();
 }
 @PluginMethod public void allowed(PluginCall call){JSObject result=new JSObject();result.put("allowed",TravelNetworkPolicy.foreground(getContext(),call.getString("host","")));call.resolve(result);}
 @PluginMethod public void revoke(PluginCall call){TravelNetworkPolicy.revoke();call.resolve();}
 @PluginMethod public void status(PluginCall call){
  JSObject result=new JSObject();
  try{
   ConnectivityManager cm=(ConnectivityManager)getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
   NetworkCapabilities caps=cm.getNetworkCapabilities(cm.getActiveNetwork());
   boolean online=caps!=null&&caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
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
 // Android reports tethering as one special UID, not individual hotspot clients.
 private JSObject mobileTethering(NetworkStatsManager manager,long from,long to){
  try(NetworkStats stats=manager.querySummary(ConnectivityManager.TYPE_MOBILE,null,from,to)){
   if(stats==null)return null;
   long rx=0,tx=0;boolean found=false;NetworkStats.Bucket b=new NetworkStats.Bucket();
   while(stats.hasNextBucket()){if(!stats.getNextBucket(b))break;if(b.getUid()==NetworkStats.Bucket.UID_TETHERING){found=true;rx+=b.getRxBytes();tx+=b.getTxBytes();}}
   if(!found)return null;
   JSObject out=new JSObject();out.put("download",rx);out.put("upload",tx);return out;
  }catch(Exception e){return null;}
 }
 @PluginMethod public void usage(PluginCall call){
  Long from=call.getLong("from"),to=call.getLong("to");boolean device=Boolean.TRUE.equals(call.getBoolean("device",false));boolean tether=device&&Boolean.TRUE.equals(call.getBoolean("tether",false));
  if(from==null||to==null||from<0||to<=from||to-from>1000L*60*60*24*370){call.reject("Invalid usage interval");return;}
  getBridge().execute(()->{
   try{
    if(Build.VERSION.SDK_INT<29)throw new IllegalStateException();
    NetworkStatsManager manager=(NetworkStatsManager)getContext().getSystemService(Context.NETWORK_STATS_SERVICE);
    JSObject result=new JSObject();
    for(int type:new int[]{ConnectivityManager.TYPE_WIFI,ConnectivityManager.TYPE_MOBILE}){
     long[] values=totals(manager,type,from,to,device);JSObject entry=new JSObject();entry.put("download",values[0]);entry.put("upload",values[1]);result.put(type==ConnectivityManager.TYPE_WIFI?"wifi":"mobile",entry);
    }
    if(tether){JSObject shared=mobileTethering(manager,from,to);if(shared!=null)result.put("tether",shared);}
    call.resolve(result);
   }catch(Exception e){call.reject("Android usage statistics unavailable. Device totals may require Usage access.");}
  });
 }
 @PluginMethod public void openUsageAccess(PluginCall call){try{getActivity().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));call.resolve();}catch(Exception e){call.reject("Usage access settings unavailable");}}
}
