package io.github.josephd93.friendshiptree;

import android.Manifest;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.*;
import android.net.wifi.*;
import android.os.*;
import android.util.AtomicFile;
import androidx.core.content.ContextCompat;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

/** Local, opt-in connection evidence, only while the existing location service runs. */
final class WifiPlaceEvidence {
    static final Object LOCK=new Object();
    static final long KEEP=30L*86400000L, HEARTBEAT=120000L, MAX_GAP=15L*60000L;
    static Context service;
    static ConnectivityManager manager;
    static ConnectivityManager.NetworkCallback callback;
    static final Handler handler=new Handler(Looper.getMainLooper());
    static final Map<Network,Identity> connected=new HashMap<>();
    static Identity current;
    static String activeLink="";
    static long lastSeen=0;
    static final class Identity {
        final String name,ap,ssid;
        Identity(String name,String ap,String ssid){this.name=name;this.ap=ap;this.ssid=ssid;}
    }
    static boolean permitted(Context c){
        if(ContextCompat.checkSelfPermission(c,Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED)return false;
        android.location.LocationManager lm=(android.location.LocationManager)c.getSystemService(Context.LOCATION_SERVICE);
        return lm!=null&&(Build.VERSION.SDK_INT<28||lm.isLocationEnabled());
    }
    static AtomicFile file(Context c){return new AtomicFile(new File(c.getNoBackupFilesDir(),"wifi-place-evidence.json"));}
    static JSONObject read(Context c)throws Exception{
        AtomicFile f=file(c);if(!f.getBaseFile().exists()&&!new File(f.getBaseFile().getPath()+".bak").exists())return new JSONObject();
        return new JSONObject(new String(f.readFully(),StandardCharsets.UTF_8));
    }
    static void write(Context c,JSONObject s)throws Exception{
        AtomicFile f=file(c);FileOutputStream out=f.startWrite();try{out.write(s.toString().getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}catch(Exception e){f.failWrite(out);throw e;}
    }
    static JSONObject links(JSONObject s){JSONObject o=s.optJSONObject("links");return o==null?new JSONObject():o;}
    static JSONArray retained(JSONObject s,long now){
        JSONArray old=s.optJSONArray("intervals"),out=new JSONArray();
        if(old!=null)for(int i=Math.max(0,old.length()-2000);i<old.length();i++){JSONObject r=old.optJSONObject(i);if(r!=null&&r.optLong("end")>=now-KEEP&&r.optLong("end")<=now)out.put(r);}
        return out;
    }
    static String hash(String salt,String input)throws Exception{
        byte[] b=MessageDigest.getInstance("SHA-256").digest((salt+"|"+input).getBytes(StandardCharsets.UTF_8));StringBuilder out=new StringBuilder();
        for(byte v:b)out.append(String.format(Locale.ROOT,"%02x",v&255));return out.toString();
    }
    static Identity identify(Context c,WifiInfo info)throws Exception{
        if(info==null||!permitted(c))return null;
        String name=info.getSSID(),mac=info.getBSSID();
        if(name==null||name.isEmpty()||"<unknown ssid>".equalsIgnoreCase(name)||mac==null||"02:00:00:00:00:00".equals(mac)||"00:00:00:00:00:00".equals(mac)||!mac.matches("(?i)[a-f0-9]{2}(:[a-f0-9]{2}){5}"))return null;
        if(name.startsWith("\"")&&name.endsWith("\"")&&name.length()>1)name=name.substring(1,name.length()-1);
        if(name.isEmpty()||name.length()>100)return null;
        JSONObject state=read(c);String salt=state.optString("salt","");
        if(salt.isEmpty()){salt=UUID.randomUUID().toString();state.put("salt",salt);write(c,state);}
        return new Identity(name,hash(salt,"ap:"+mac.toLowerCase(Locale.ROOT)),hash(salt,"ssid:"+name));
    }
    static String linkFor(Identity i,JSONObject links){
        if(i==null)return "";if(links.has(i.ap))return i.ap;if(links.has(i.ssid))return i.ssid;return "";
    }
    // Extend only an already-observed connection. A restarted process or long
    // suspension creates a new interval; no assumed overnight connection.
    static void observe(long now)throws Exception{
        if(service==null)return;
        JSONObject s=read(service);JSONObject links=links(s);
        String id=s.optBoolean("enabled")&&permitted(service)?linkFor(current,links):"";
        if(id.equals(activeLink)&&now>=lastSeen&&now-lastSeen<HEARTBEAT&&!id.isEmpty())return;
        JSONArray rows=retained(s,now);JSONObject last=rows.optJSONObject(rows.length()-1);
        if(permitted(service)&&s.optBoolean("enabled")&&!activeLink.isEmpty()&&last!=null&&activeLink.equals(last.optString("link"))&&now>=lastSeen&&now-lastSeen<=MAX_GAP){
            last.put("end",now);
        }
        if(!id.isEmpty()){
            if(!id.equals(activeLink)||last==null||!id.equals(last.optString("link"))||now<lastSeen||now-lastSeen>MAX_GAP){
                JSONObject link=links.optJSONObject(id);
                if(link!=null)rows.put(new JSONObject().put("link",id).put("placeId",link.optString("placeId")).put("scope",link.optString("scope")).put("start",now).put("end",now));
            }
        }
        if(!activeLink.isEmpty()||!id.isEmpty()){s.put("intervals",retained(new JSONObject().put("intervals",rows),now));write(service,s);}
        activeLink=id;lastSeen=now;
    }
    static void choose()throws Exception{
        Identity next=null;
        // Multiple simultaneous Wi-Fi connections are ambiguous; never choose one arbitrarily.
        if(connected.size()==1)next=connected.values().iterator().next();
        current=next;observe(System.currentTimeMillis());
    }
    static void changed(Network n,NetworkCapabilities caps){
        synchronized(LOCK){if(service==null||callback==null)return;try{
            WifiInfo info=null;
            if(Build.VERSION.SDK_INT>=31&&caps.getTransportInfo() instanceof WifiInfo)info=(WifiInfo)caps.getTransportInfo();
            else if(Build.VERSION.SDK_INT<31){WifiManager w=(WifiManager)service.getApplicationContext().getSystemService(Context.WIFI_SERVICE);if(w!=null)info=w.getConnectionInfo();}
            Identity identity=identify(service,info);connected.put(n,identity);choose();
        }catch(Exception ignored){connected.put(n,null);current=null;try{observe(System.currentTimeMillis());}catch(Exception e){}}}
    }
    static ConnectivityManager.NetworkCallback makeCallback(){
        if(Build.VERSION.SDK_INT>=31)return new ConnectivityManager.NetworkCallback(ConnectivityManager.NetworkCallback.FLAG_INCLUDE_LOCATION_INFO){
            @Override public void onCapabilitiesChanged(Network n,NetworkCapabilities c){if(callback==this)changed(n,c);}
            @Override public void onLost(Network n){if(callback==this)lost(n);}
        };
        return new ConnectivityManager.NetworkCallback(){
            @Override public void onCapabilitiesChanged(Network n,NetworkCapabilities c){if(callback==this)changed(n,c);}
            @Override public void onLost(Network n){if(callback==this)lost(n);}
        };
    }
    static void lost(Network n){synchronized(LOCK){connected.remove(n);try{choose();}catch(Exception ignored){current=null;activeLink="";}}}
    static final Runnable heartbeat=new Runnable(){public void run(){synchronized(LOCK){if(service==null||callback==null)return;if(!permitted(service)){stopMonitor();return;}try{observe(System.currentTimeMillis());}catch(Exception ignored){}handler.postDelayed(this,HEARTBEAT);}}};
    static void attach(Context c){synchronized(LOCK){service=c;configure();}}
    static void configure(){
        synchronized(LOCK){
            if(service==null)return;
            try{
                if(!read(service).optBoolean("enabled")||!permitted(service)){stopMonitor();return;}
                if(callback!=null)return;
                manager=(ConnectivityManager)service.getSystemService(Context.CONNECTIVITY_SERVICE);if(manager==null)return;
                callback=makeCallback();NetworkRequest request=new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build();
                if(Build.VERSION.SDK_INT>=26)manager.registerNetworkCallback(request,callback,handler);else manager.registerNetworkCallback(request,callback);
                handler.postDelayed(heartbeat,HEARTBEAT);
            }catch(Exception e){stopMonitor();}
        }
    }
    static void stopMonitor(){
        handler.removeCallbacks(heartbeat);
        // A stopped service is not evidence of a disconnection: end at last observation.
        if(manager!=null&&callback!=null)try{manager.unregisterNetworkCallback(callback);}catch(Exception ignored){}
        callback=null;manager=null;connected.clear();current=null;activeLink="";lastSeen=0;
    }
    static void detach(){synchronized(LOCK){stopMonitor();service=null;}}
    static JSONObject status(Context c)throws Exception{
        synchronized(LOCK){
            JSONObject s=read(c);JSONArray kept=retained(s,System.currentTimeMillis());
            if(s.optJSONArray("intervals")!=null&&s.optJSONArray("intervals").length()!=kept.length()){s.put("intervals",kept);write(c,s);}
            JSONObject r=new JSONObject().put("enabled",s.optBoolean("enabled")).put("permission",permitted(c)).put("running",callback!=null).put("links",links(s)).put("intervals",kept);
            if(current!=null&&callback!=null&&permitted(c))r.put("current",new JSONObject().put("name",current.name).put("ap",current.ap).put("ssid",current.ssid));
            return r;
        }
    }
    static void enable(Context c,boolean value)throws Exception{
        synchronized(LOCK){JSONObject s=read(c);s.put("enabled",value);write(c,s);handler.post(WifiPlaceEvidence::configure);}
    }
    static void link(Context c,String place,String scope,String expected)throws Exception{
        synchronized(LOCK){
            if(!permitted(c)||current==null||callback==null||place.isEmpty()||place.length()>150||!("ap".equals(scope)||"network".equals(scope)))throw new IllegalArgumentException("Connect to Wi-Fi and choose a saved location first.");
            JSONObject s=read(c),links=links(s);String id="ap".equals(scope)?current.ap:current.ssid;
            if(!id.equals(expected))throw new IllegalArgumentException("Wi-Fi changed. Refresh and confirm the connection again.");
            JSONObject existing=links.optJSONObject(id);
            if(existing!=null&&!place.equals(existing.optString("placeId")))throw new IllegalArgumentException("Remove the old association before changing this network's place.");
            if(!links.has(id)&&links.length()>=200)throw new IllegalArgumentException("Wi-Fi association limit reached.");
            links.put(id,new JSONObject().put("placeId",place).put("scope",scope).put("name",current.name));s.put("links",links);write(c,s);observe(System.currentTimeMillis());
        }
    }
    static void unlink(Context c,String id)throws Exception{
        synchronized(LOCK){
            JSONObject s=read(c),links=links(s);links.remove(id);s.put("links",links);
            JSONArray rows=retained(s,System.currentTimeMillis()),next=new JSONArray();
            for(int i=0;i<rows.length();i++){JSONObject r=rows.getJSONObject(i);if(!id.equals(r.optString("link")))next.put(r);}
            s.put("intervals",next);if(id.equals(activeLink)){activeLink="";lastSeen=0;}write(c,s);
        }
    }
    static void clear(Context c)throws Exception{
        synchronized(LOCK){JSONObject old=read(c);write(c,new JSONObject().put("enabled",old.optBoolean("enabled")).put("salt",old.optString("salt")));activeLink="";lastSeen=0;}
    }
}
