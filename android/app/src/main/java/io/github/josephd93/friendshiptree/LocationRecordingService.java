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
            boolean requested=false;
            for(String provider:new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER}){
                if(manager.isProviderEnabled(provider)){manager.requestLocationUpdates(provider,15_000L,0f,this,Looper.getMainLooper());requested=true;}
            }
            if(!requested){stopSelf();return START_NOT_STICKY;}
            running=true;
        }catch(SecurityException|IllegalArgumentException e){stopSelf();}
        return running?START_STICKY:START_NOT_STICKY;
    }
    @Override public void onLocationChanged(Location fix){
        long time=fix.getTime();if(time<=latest||System.currentTimeMillis()-time>120_000L||!fix.hasAccuracy()||fix.getAccuracy()>100)return;
        latest=time;
        if(time-lastPoint>=30_000L){try{pointQueue.add(fix);lastPoint=time;}catch(Exception e){android.util.Log.w("FT-Location","Point storage failed",e);}}
        if(!current.isEmpty()&&time-last>MAX_GAP)finish();
        try{
            JSONArray places=new JSONArray(prefs().getString("places","[]"));
            JSONObject match=null;boolean uncertain=false;float[] d=new float[1];
            for(int i=0;i<places.length();i++){
                JSONObject p=places.getJSONObject(i);Location.distanceBetween(fix.getLatitude(),fix.getLongitude(),p.getDouble("lat"),p.getDouble("lng"),d);
                double radius=p.optDouble("radius",75);
                if(d[0]+fix.getAccuracy()<=radius){if(match!=null){uncertain=true;break;}match=p;}
                else if(d[0]-fix.getAccuracy()<=radius)uncertain=true;
            }
            if(uncertain)return;
            String id=match==null?"":match.getString("id");
            if(id.equals(current)&&!id.isEmpty()){last=time;outside=0;return;}
            if(!current.isEmpty()){
                if(++outside<2)return;
                finish();
            }
            if(match!=null){current=id;label=match.optString("name",id);first=last=time;minimumStay=Math.max(1,match.optInt("minMinutes",10))*60_000L;outside=0;}
        }catch(JSONException e){android.util.Log.w("FT-Location","Invalid place configuration",e);}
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
