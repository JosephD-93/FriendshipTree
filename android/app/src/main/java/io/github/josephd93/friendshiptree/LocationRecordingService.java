package io.github.josephd93.friendshiptree;
import android.app.*;
import android.content.*;
import android.location.*;
import android.os.*;
import org.json.*;

/** User-started, visible foreground service; stores timestamped, accuracy-tagged points locally. */
public class LocationRecordingService extends Service implements LocationListener {
    static final String PREFS="ft_native_location_recorder";
    static final Object LOCK=new Object();
    static volatile boolean running=false;
    static final long MAX_GAP=3*60_000L;
    private long minimumStay=10*60_000L;
    private LocationManager manager;
    private String current="",label="";
    private long first=0,last=0,latest=0;
    private int outside=0;
    private LocationPointQueue pointQueue;
    private long lastPoint=0;
    private boolean quiet=false;
    private String quietPlace="",candidatePlace="";
    private long candidateSince=0;
    private static final long TRAVEL_INTERVAL=15_000L, KNOWN_GPS_INTERVAL=60_000L, KNOWN_NETWORK_INTERVAL=30_000L;
    private android.content.SharedPreferences prefs(){return getSharedPreferences(PREFS,MODE_PRIVATE);}
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if(!prefs().getBoolean("enabled",false)){stopSelf();return START_NOT_STICKY;}
        if(running)return START_STICKY;
        NotificationManager nm=getSystemService(NotificationManager.class);
        if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("ft_location","Location task recording",NotificationManager.IMPORTANCE_LOW));
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,"ft_location"):new Notification.Builder(this);
        startForeground(721,b.setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle("FriendshipTree location recording").setContentText("Recording location points for activity review").setContentIntent(open).setOngoing(true).build());
        manager=(LocationManager)getSystemService(LOCATION_SERVICE);pointQueue=new LocationPointQueue(this);
        try{
            if(!subscribe(false)){stopSelf();return START_NOT_STICKY;}
            running=true;
        }catch(SecurityException|IllegalArgumentException e){stopSelf();}
        return running?START_STICKY:START_NOT_STICKY;
    }
    private boolean subscribe(boolean lowPower){
        boolean requested=false;
        manager.removeUpdates(this);
        for(String provider:new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER}){
            if(manager.isProviderEnabled(provider)){
                long interval=lowPower?(LocationManager.GPS_PROVIDER.equals(provider)?KNOWN_GPS_INTERVAL:KNOWN_NETWORK_INTERVAL):TRAVEL_INTERVAL;
                manager.requestLocationUpdates(provider,interval,0f,this,Looper.getMainLooper());requested=true;
            }
        }
        return requested;
    }
    private void changeMode(boolean lowPower,String place){
        if(quiet==lowPower)return;
        try{
            if(subscribe(lowPower)){quiet=lowPower;quietPlace=lowPower?place:"";}
            else stopSelf();
        }catch(SecurityException|IllegalArgumentException e){android.util.Log.w("FT-Location","Could not change sampling mode",e);stopSelf();}
        candidatePlace="";candidateSince=0;
    }
    private void updateSampling(Location fix){
        // Ignore uncertain fixes for mode decisions, but still retain them as evidence.
        if(fix.getAccuracy()>40)return;
        try{
            JSONArray places=new JSONArray(prefs().getString("places","[]"));
            String inside="";int matches=0;
            boolean stayQuiet=false,quietPlaceExists=false;
            float[] distance=new float[1];
            for(int i=0;i<places.length();i++){
                JSONObject p=places.optJSONObject(i);if(p==null)continue;
                String id=p.optString("id","");double lat=p.optDouble("lat"),lng=p.optDouble("lng"),radius=p.optDouble("radius",75);
                if(id.isEmpty()||!Double.isFinite(lat)||!Double.isFinite(lng)||!Double.isFinite(radius)||radius<=0)continue;
                Location.distanceBetween(fix.getLatitude(),fix.getLongitude(),lat,lng,distance);
                // Enter quiet mode only when the uncertainty circle fits in a known place.
                if(distance[0]+fix.getAccuracy()+5<=radius){inside=id;matches++;}
                if(id.equals(quietPlace)){
                    quietPlaceExists=true;
                    // A reliable reading approaching the edge restores faster sampling.
                    stayQuiet=distance[0]+fix.getAccuracy()<radius;
                }
            }
            if(quiet){
                if(!quietPlaceExists||!stayQuiet)changeMode(false,"");
                return;
            }
            if(matches!=1){candidatePlace="";candidateSince=0;return;}
            if(!inside.equals(candidatePlace)){candidatePlace=inside;candidateSince=fix.getTime();return;}
            if(fix.getTime()-candidateSince>=60_000L)changeMode(true,inside);
        }catch(JSONException|IllegalArgumentException e){android.util.Log.w("FT-Location","Could not read place boundaries",e);}
    }
    @Override public void onLocationChanged(Location fix){
        long time=fix.getTime();if(time<=latest||System.currentTimeMillis()-time>120_000L||!fix.hasAccuracy()||fix.getAccuracy()>100)return;
        latest=time;
        if(time-lastPoint>=30_000L){try{pointQueue.add(fix);lastPoint=time;}catch(Exception e){android.util.Log.w("FT-Location","Point storage failed",e);}}
        updateSampling(fix);
        // Legacy completed visits are retained in the queue. New samples are decoded in JS.
    }
    private void finish(){
        if(!current.isEmpty()&&last-first>=minimumStay){
            synchronized(LOCK){
                try{
                    JSONArray queue=new JSONArray(prefs().getString("queue","[]"));
                    JSONObject visit=new JSONObject().put("id",current+":"+first+":"+last).put("placeId",current).put("label",label).put("startMs",first).put("endMs",last);
                    queue.put(visit);if(!prefs().edit().putString("queue",queue.toString()).commit())android.util.Log.e("FT-Location","Visit storage failed");
                }catch(JSONException e){android.util.Log.e("FT-Location","Visit storage failed",e);}
            }
        }
        current="";label="";first=last=0;outside=0;
    }
    @Override public void onProviderEnabled(String provider){}
    @Override public void onProviderDisabled(String provider){}
    @Override public void onStatusChanged(String provider,int status,Bundle extras){}
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onDestroy(){if(manager!=null)manager.removeUpdates(this);finish();if(pointQueue!=null)pointQueue.close();running=false;super.onDestroy();}
}
