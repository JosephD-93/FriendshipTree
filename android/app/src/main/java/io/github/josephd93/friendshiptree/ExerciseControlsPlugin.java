package io.github.josephd93.friendshiptree;
import android.Manifest;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.*;
@CapacitorPlugin(name="ExerciseControls",permissions={@Permission(alias="notifications",strings={Manifest.permission.POST_NOTIFICATIONS})})
public class ExerciseControlsPlugin extends Plugin {
 @PluginMethod public void status(PluginCall call){try{JSONObject s=ExerciseControls.state(getContext());JSObject out=new JSObject();out.put("active",ExerciseControls.active(s));out.put("type",s.optString("type"));out.put("sessionKeys",ExerciseControls.active(s)?ExerciseControls.sessionKeys(s):new JSONArray());out.put("count",s.optInt("count"));out.put("startedAt",s.optLong("startedAt"));out.put("currentExercise",ExerciseControls.configured(s)&&ExerciseControls.gym(s)?ExerciseControls.row(s).optString("name"):"");out.put("pending",ExerciseControls.queue(getContext()).length());out.put("canUndo",s.has("undoId"));out.put("restStart",s.optLong("restStart"));out.put("restSeconds",s.optInt("restSeconds"));out.put("notifications",ExerciseControls.canNotify(getContext()));out.put("configured",ExerciseControls.configured(s));out.put("notificationPosted",ExerciseControls.posted(getContext())!=null);out.put("promotionAllowed",ExerciseControls.promotionAllowed(getContext()));out.put("promoted",ExerciseControls.promoted(getContext()));out.put("fullControls",s.optBoolean("fullControls"));call.resolve(out);}catch(Exception e){call.reject("Unable to read workout controls",e);}}
 @PluginMethod public void consumeResume(PluginCall call){
  try{
   android.app.Activity activity=getActivity();android.content.Intent intent=activity==null?null:activity.getIntent();JSObject out=new JSObject();out.put("requested",false);
   if(intent!=null){String token=intent.getStringExtra(ExerciseControls.RESUME_WORKOUT_TOKEN);if(token!=null){JSONObject s=ExerciseControls.state(getContext());if(ExerciseControls.active(s)&&ExerciseControls.gym(s)&&token.equals(s.optString("token"))){out.put("requested",true);out.put("sessionKeys",ExerciseControls.sessionKeys(s));}intent.removeExtra(ExerciseControls.RESUME_WORKOUT_TOKEN);}}
   call.resolve(out);
  }catch(Exception e){call.reject("Unable to resume active workout",e);}
 }
 @PluginMethod public void start(PluginCall call){if(Build.VERSION.SDK_INT>=33&&getPermissionState("notifications")!=PermissionState.GRANTED){requestPermissionForAlias("notifications",call,"notificationResult");return;}startNow(call);}
 @PermissionCallback private void notificationResult(PluginCall call){startNow(call);}
 private void startNow(PluginCall call){try{JSObject config=call.getObject("config");if(config==null)throw new Exception("Missing workout configuration");ExerciseControls.start(getContext(),config);status(call);}catch(Exception e){call.reject(e.getMessage(),e);}}
 @PluginMethod public void configure(PluginCall call){try{JSObject cfg=call.getObject("config");if(cfg==null)throw new Exception("Missing workout configuration");ExerciseControls.configure(getContext(),cfg);status(call);}catch(Exception e){call.reject(e.getMessage(),e);}}
 @PluginMethod public void updateTechnique(PluginCall call){try{JSONArray keys=call.getArray("sessionKeys");Long start=call.getLong("startMs");String name=call.getString("name");JSObject setup=call.getObject("setup");if(keys==null||start==null||name==null||setup==null)throw new Exception("Missing technique configuration");ExerciseControls.updateTechnique(getContext(),keys,start,name,setup);status(call);}catch(Exception e){call.reject(e.getMessage(),e);}}
 @PluginMethod public void presentation(PluginCall call){try{ExerciseControls.presentation(getContext(),Boolean.TRUE.equals(call.getBoolean("full")));status(call);}catch(Exception e){call.reject(e.getMessage(),e);}}
 @PluginMethod public void show(PluginCall call){try{ExerciseControls.show(getContext());status(call);}catch(Exception e){call.reject(e.getMessage(),e);}}
 @PluginMethod public void finish(PluginCall call){try{ExerciseControls.finish(getContext());call.resolve();}catch(Exception e){call.reject(e.getMessage(),e);}}
 @PluginMethod public void read(PluginCall call){try{JSObject out=new JSObject();out.put("entries",ExerciseControls.claimQueue(getContext()));call.resolve(out);}catch(Exception e){call.reject("Unable to read queued workout entries",e);}}
 @PluginMethod public void acknowledge(PluginCall call){try{JSONArray ids=call.getArray("ids");if(ids==null)throw new Exception("Missing IDs");ExerciseControls.acknowledge(getContext(),ids);call.resolve();}catch(Exception e){call.reject("Unable to acknowledge workout entries",e);}}
}
