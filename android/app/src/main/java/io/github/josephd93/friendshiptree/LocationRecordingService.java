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
    // Positive clearance is inside the site; require an uncertainty margin
    // before slowing down. Polygons use a local metre projection.
    private double boundaryClearance(Location fix,JSONObject place){
        double lat=place.optDouble("lat"),lng=place.optDouble("lng"),radius=place.optDouble("radius",75);
        if(!Double.isFinite(lat)||!Double.isFinite(lng)||!Double.isFinite(radius)||radius<=0)return Double.NEGATIVE_INFINITY;
        JSONArray boundary=place.optJSONArray("boundary");
        if(boundary!=null&&boundary.length()>=3&&boundary.length()<=64){
            int n=boundary.length();double[] x=new double[n],y=new double[n];boolean valid=true;
            double metres=6371000*Math.PI/180,lonMetres=metres*Math.cos(Math.toRadians(fix.getLatitude()));
            for(int i=0;i<n;i++){
                JSONObject point=boundary.optJSONObject(i);if(point==null){valid=false;break;}
                double a=point.optDouble("lat"),b=point.optDouble("lng");
                if(!Double.isFinite(a)||!Double.isFinite(b)||Math.abs(a)>85||Math.abs(b)>180){valid=false;break;}
                x[i]=(b-fix.getLongitude())*lonMetres;y[i]=(a-fix.getLatitude())*metres;
            }
            if(valid){
                boolean inside=false;double nearest=Double.POSITIVE_INFINITY;
                for(int i=0,j=n-1;i<n;j=i++){
                    double dx=x[i]-x[j],dy=y[i]-y[j],length=dx*dx+dy*dy;
                    double t=length>0?Math.max(0,Math.min(1,-(x[j]*dx+y[j]*dy)/length)):0;
                    nearest=Math.min(nearest,Math.hypot(x[j]+t*dx,y[j]+t*dy));
                    if((y[j]>0)!=(y[i]>0)&&x[j]-y[j]*dx/dy>0)inside=!inside;
                }
                return inside?nearest:-nearest;
            }
        }
        float[] distance=new float[1];Location.distanceBetween(fix.getLatitude(),fix.getLongitude(),lat,lng,distance);
        return radius-distance[0];
    }
    private boolean hasContainingParent(JSONObject place,java.util.Map<String,JSONObject> known,java.util.Map<String,Double> clearance,double margin){
        java.util.HashSet<String> seen=new java.util.HashSet<>();seen.add(place.optString("id"));
        String parent=place.optString("parentId","");
        while(!parent.isEmpty()&&seen.add(parent)){
            JSONObject outer=known.get(parent);if(outer==null)break;
            if(clearance.getOrDefault(parent,Double.NEGATIVE_INFINITY)>=margin)return true;
            parent=outer.optString("parentId","");
        }
        return false;
    }
    private void updateSampling(Location fix){
        // Ignore uncertain fixes for mode decisions, but still retain them as evidence.
        if(fix.getAccuracy()>40)return;
        try{
            JSONArray places=new JSONArray(prefs().getString("places","[]"));
            String inside="";int matches=0;
            boolean stayQuiet=false,quietPlaceExists=false;
            java.util.Map<String,JSONObject> known=new java.util.HashMap<>();
            java.util.Map<String,Double> clearance=new java.util.HashMap<>();
            for(int i=0;i<places.length();i++){
                JSONObject p=places.optJSONObject(i);if(p==null)continue;
                String id=p.optString("id","");
                if(id.isEmpty())continue;
                known.put(id,p);clearance.put(id,boundaryClearance(fix,p));
            }
            for(java.util.Map.Entry<String,JSONObject> entry:known.entrySet()){
                String id=entry.getKey();double distance=clearance.get(id);
                // A nested building does not compete with its containing campus
                // for power management, though JS can resolve its precise identity.
                if(distance>=fix.getAccuracy()+5&&!hasContainingParent(entry.getValue(),known,clearance,fix.getAccuracy()+5)){inside=id;matches++;}
                if(id.equals(quietPlace)){
                    quietPlaceExists=true;
                    stayQuiet=distance>fix.getAccuracy();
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
