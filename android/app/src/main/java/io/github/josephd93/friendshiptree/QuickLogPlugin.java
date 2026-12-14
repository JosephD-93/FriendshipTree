package io.github.josephd93.friendshiptree;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.content.Intent;
import android.graphics.Color;
@CapacitorPlugin(name="QuickLog")
public class QuickLogPlugin extends Plugin {
 // One short-lived, in-memory navigation request; never a saved symptom or widget queue item.
 private static String requestedKind=null,requestedDay=null;
 private static long requestedAt=0;
 static synchronized void requestProtected(String kind,String day){if(!QuickLogWidget.protectedKind(kind))return;requestedKind=kind;requestedDay=day;requestedAt=System.currentTimeMillis();}
 @PluginMethod public void takeProtectedRequest(PluginCall call){JSObject result=new JSObject();synchronized(QuickLogPlugin.class){long age=System.currentTimeMillis()-requestedAt;if(requestedKind!=null&&age>=0&&age<120000){result.put("kind",requestedKind);result.put("at",requestedAt);if(requestedDay!=null)result.put("day",requestedDay);}requestedKind=requestedDay=null;requestedAt=0;}call.resolve(result);}
 @PluginMethod public void severityTick(PluginCall call){Integer level=call.getInt("level",0);if(level==null||level<1||level>10){call.reject("Invalid severity");return;}getActivity().runOnUiThread(()->{android.view.View view=getBridge().getWebView();if(view!=null&&view.isShown()&&view.hasWindowFocus()){int feedback=level==10?(android.os.Build.VERSION.SDK_INT>=30?android.view.HapticFeedbackConstants.CONFIRM:android.view.HapticFeedbackConstants.LONG_PRESS):android.view.HapticFeedbackConstants.CLOCK_TICK;view.performHapticFeedback(feedback);}call.resolve();});}

 @PluginMethod public void gestureFeedback(PluginCall call){
  String kind=call.getString("kind","tick"), strength=call.getString("strength","normal");
  if(!java.util.Arrays.asList("tick","activate","maximum").contains(kind)||!java.util.Arrays.asList("soft","normal","strong").contains(strength)){call.reject("Invalid haptic");return;}
  getActivity().runOnUiThread(()->{android.view.View view=getBridge().getWebView();if(view!=null&&view.isShown()&&view.hasWindowFocus()){
   int tick=android.view.HapticFeedbackConstants.CLOCK_TICK, pulse=android.view.HapticFeedbackConstants.LONG_PRESS;
   int feedback="strong".equals(strength)?pulse:"soft".equals(strength)?tick:"tick".equals(kind)?tick:pulse;
   view.performHapticFeedback(feedback);
   if("maximum".equals(kind))view.postDelayed(()->{if(view.isShown()&&view.hasWindowFocus())view.performHapticFeedback(feedback);},85);
  }call.resolve();});
 }
 @PluginMethod public void widgetStudioList(PluginCall call){try{JSObject out=new JSObject();out.put("widgets",WidgetStudio.list(getContext()));call.resolve(out);}catch(Exception e){call.reject("Unable to list widgets",e);}}
 @PluginMethod public void widgetStudioSave(PluginCall call){try{Integer id=call.getInt("id");JSObject config=call.getObject("config");if(id==null||config==null)throw new Exception("Missing widget configuration");WidgetStudio.save(getContext(),id,config);call.resolve();}catch(Exception e){call.reject("Unable to update widget",e);}}
 @PluginMethod public void widgetHaptics(PluginCall call){String mode=call.getString("mode","normal");if(!java.util.Arrays.asList("off","soft","normal","strong").contains(mode)){call.reject("Invalid haptic mode");return;}QuickLogWidget.prefs(getContext()).edit().putString("gesture-haptics",mode).apply();call.resolve();}
 @PluginMethod public void read(PluginCall call){try{JSObject out=new JSObject();out.put("entries",QuickLogWidget.pending(getContext()));call.resolve(out);}catch(Exception e){call.reject("Unable to read quick logs",e);}}
 @PluginMethod public void acknowledge(PluginCall call){try{org.json.JSONArray ids=call.getArray("ids");if(ids==null)throw new Exception("Missing IDs");QuickLogWidget.acknowledge(getContext(),ids);call.resolve();}catch(Exception e){call.reject("Unable to acknowledge quick logs",e);}}
 @PluginMethod public void open(PluginCall call){String key=call.getString("kind","drink");if(QuickLogWidget.index(key)<0){call.reject("Unknown log type");return;}Intent i=new Intent(getContext(),QuickLogWidget.EntryActivity.class).putExtra("category",key).putExtra("day",call.getString("day")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);getContext().startActivity(i);call.resolve();}
 @PluginMethod public void configureDrinks(PluginCall call){try{JSObject presets=call.getObject("presets"),palette=call.getObject("palette");if(presets==null||palette==null||presets.toString().length()>40000||palette.toString().length()>4000)throw new Exception("Invalid drink presets");if(!QuickLogWidget.prefs(getContext()).edit().putString("drink-presets",presets.toString()).putString("drink-palette",palette.toString()).commit())throw new Exception("Storage unavailable");call.resolve();}catch(Exception e){call.reject("Unable to update widget presets",e);}}
 @PluginMethod public void appearance(PluginCall call){try{int ink=Color.parseColor(call.getString("ink","#d7ddd8"));QuickLogWidget.prefs(getContext()).edit().putInt("ink",ink).apply();QuickLogWidget.refresh(getContext());call.resolve();}catch(Exception e){call.reject("Invalid widget colour",e);}}
}
