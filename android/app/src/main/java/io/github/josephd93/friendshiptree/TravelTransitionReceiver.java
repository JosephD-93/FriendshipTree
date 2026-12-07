package io.github.josephd93.friendshiptree;
import android.content.*;
import android.os.SystemClock;
import com.google.android.gms.location.*;
public class TravelTransitionReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent){
        if(!"io.github.josephd93.friendshiptree.TRAVEL_TRANSITION".equals(intent.getAction())||!TravelEvidence.motionPermission(context)||!ActivityTransitionResult.hasResult(intent))return;
        ActivityTransitionResult result=ActivityTransitionResult.extractResult(intent);if(result==null)return;
        for(ActivityTransitionEvent event:result.getTransitionEvents()){
            String mode;
            switch(event.getActivityType()){
                case DetectedActivity.IN_VEHICLE:mode="vehicle";break;
                case DetectedActivity.ON_BICYCLE:mode="cycling";break;
                case DetectedActivity.WALKING:mode="walking";break;
                case DetectedActivity.RUNNING:mode="running";break;
                case DetectedActivity.STILL:mode="still";break;
                default:continue;
            }
            long age=SystemClock.elapsedRealtimeNanos()-event.getElapsedRealTimeNanos();
            if(age<0||age>30L*86400000000000L)continue;
            try{TravelEvidence.record(context,mode,event.getTransitionType()==ActivityTransition.ACTIVITY_TRANSITION_ENTER,System.currentTimeMillis()-age/1000000L,false);}catch(Exception ignored){}
        }
    }
}
