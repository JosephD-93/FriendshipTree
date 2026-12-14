package io.github.josephd93.friendshiptree;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.content.Intent;
import android.graphics.Color;
@CapacitorPlugin(name="QuickLog")
public class QuickLogPlugin extends Plugin {
 @PluginMethod public void read(PluginCall call){try{JSObject out=new JSObject();out.put("entries",QuickLogWidget.pending(getContext()));call.resolve(out);}catch(Exception e){call.reject("Unable to read quick logs",e);}}
 @PluginMethod public void acknowledge(PluginCall call){try{org.json.JSONArray ids=call.getArray("ids");if(ids==null)throw new Exception("Missing IDs");QuickLogWidget.acknowledge(getContext(),ids);call.resolve();}catch(Exception e){call.reject("Unable to acknowledge quick logs",e);}}
 @PluginMethod public void open(PluginCall call){String key=call.getString("kind","drink");if(QuickLogWidget.index(key)<0){call.reject("Unknown log type");return;}Intent i=new Intent(getContext(),QuickLogWidget.EntryActivity.class).putExtra("category",key).putExtra("day",call.getString("day")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);getContext().startActivity(i);call.resolve();}
 @PluginMethod public void configureDrinks(PluginCall call){try{JSObject presets=call.getObject("presets"),palette=call.getObject("palette");if(presets==null||palette==null||presets.toString().length()>40000||palette.toString().length()>4000)throw new Exception("Invalid drink presets");if(!QuickLogWidget.prefs(getContext()).edit().putString("drink-presets",presets.toString()).putString("drink-palette",palette.toString()).commit())throw new Exception("Storage unavailable");call.resolve();}catch(Exception e){call.reject("Unable to update widget presets",e);}}
 @PluginMethod public void appearance(PluginCall call){try{int ink=Color.parseColor(call.getString("ink","#d7ddd8"));QuickLogWidget.prefs(getContext()).edit().putInt("ink",ink).apply();QuickLogWidget.refresh(getContext());call.resolve();}catch(Exception e){call.reject("Invalid widget colour",e);}}
}
