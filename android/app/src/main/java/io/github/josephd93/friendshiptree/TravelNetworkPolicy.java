package io.github.josephd93.friendshiptree;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.SystemClock;
import java.io.IOException;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

// The durable preference is shared by WebView and native workers; exceptions never persist.
final class TravelNetworkPolicy {
 private static final ConcurrentHashMap<String,Long> grants=new ConcurrentHashMap<>();
 static boolean enabled(Context c){return c.getSharedPreferences("ft_network_policy",Context.MODE_PRIVATE).getBoolean("wifiOnly",false);}
 static void set(Context c,boolean enabled){c.getSharedPreferences("ft_network_policy",Context.MODE_PRIVATE).edit().putBoolean("wifiOnly",enabled).commit();grants.clear();}
 static boolean wifi(Context c){try{
  ConnectivityManager m=(ConnectivityManager)c.getSystemService(Context.CONNECTIVITY_SERVICE);
  NetworkCapabilities n=m.getNetworkCapabilities(m.getActiveNetwork());
  return n!=null&&n.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)&&n.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)&&!n.hasTransport(NetworkCapabilities.TRANSPORT_VPN)&&!m.isActiveNetworkMetered();
 }catch(Exception e){return false;}}
 static boolean automatic(Context c){return !enabled(c)||wifi(c);}
 static void requireAutomatic(Context c)throws IOException{if(!automatic(c))throw new IOException("Network paused until unmetered Wi-Fi");}
 static void grant(String host){if(host==null||host.isEmpty())return;grants.put(host.toLowerCase(Locale.ROOT),SystemClock.elapsedRealtime()+120000L);}
 static void revoke(){grants.clear();}
 static boolean foreground(Context c,String host){if(automatic(c))return true;long now=SystemClock.elapsedRealtime();return grants.getOrDefault("*",0L)>now||(host!=null&&grants.getOrDefault(host.toLowerCase(Locale.ROOT),0L)>now);}
}
