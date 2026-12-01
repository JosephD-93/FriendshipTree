package io.github.josephd93.friendshiptree;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

@CapacitorPlugin(name="TaskWidget")
public class TaskWidgetPlugin extends Plugin {
    @PluginMethod public void exchange(PluginCall call){
        try {
            JSONArray tasks=TaskWidgetStore.exchange(getContext(),call.getArray("seed"),call.getArray("upserts"),call.getArray("removals"));
            TaskWidgetProvider.refresh(getContext());
            JSObject result=new JSObject();result.put("tasks",tasks);call.resolve(result);
        }catch(Exception e){call.reject("Unable to exchange tasks",e);}
    }
}
