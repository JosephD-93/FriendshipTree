package io.github.josephd93.friendshiptree;

import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name="AppIcon")
public class AppIconPlugin extends Plugin {
    private static final String[] IDS={"hero","mind","side","hero_circle","mind_circle","side_circle"};
    private static final String[] ALIASES={"LauncherHero","LauncherMind","LauncherSide","LauncherHeroCircle","LauncherMindCircle","LauncherSideCircle"};
    private ComponentName component(int index){
        String pkg=getContext().getPackageName();
        return new ComponentName(pkg,pkg+"."+ALIASES[index]);
    }
    private boolean enabled(PackageManager pm,int index){
        int state=pm.getComponentEnabledSetting(component(index));
        return state==PackageManager.COMPONENT_ENABLED_STATE_ENABLED ||
               (state==PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && index==0);
    }
    private JSObject status(PackageManager pm){
        int active=-1,count=0;
        for(int i=0;i<IDS.length;i++)if(enabled(pm,i)){active=i;count++;}
        JSObject result=new JSObject();
        result.put("icon",active>=0?IDS[active]:"hero");
        result.put("consistent",count==1);
        return result;
    }
    @PluginMethod public void getIcon(PluginCall call){
        try{call.resolve(status(getContext().getPackageManager()));}
        catch(Exception e){call.reject("Unable to read app icon",e);}
    }
    @PluginMethod public void setIcon(PluginCall call){
        String id=call.getString("icon","");
        int chosen=-1;
        for(int i=0;i<IDS.length;i++)if(IDS[i].equals(id))chosen=i;
        if(chosen<0){call.reject("Unknown app icon");return;}
        PackageManager pm=getContext().getPackageManager();
        try {
            if(Build.VERSION.SDK_INT>=33){
                List<PackageManager.ComponentEnabledSetting> changes=new ArrayList<>();
                for(int i=0;i<IDS.length;i++)changes.add(new PackageManager.ComponentEnabledSetting(component(i),i==chosen?PackageManager.COMPONENT_ENABLED_STATE_ENABLED:PackageManager.COMPONENT_ENABLED_STATE_DISABLED,PackageManager.DONT_KILL_APP));
                pm.setComponentEnabledSettings(changes);
            }else{
                // Enable the destination first so there is never a missing launcher entry.
                pm.setComponentEnabledSetting(component(chosen),PackageManager.COMPONENT_ENABLED_STATE_ENABLED,PackageManager.DONT_KILL_APP);
                for(int i=0;i<IDS.length;i++)if(i!=chosen)pm.setComponentEnabledSetting(component(i),PackageManager.COMPONENT_ENABLED_STATE_DISABLED,PackageManager.DONT_KILL_APP);
            }
            JSObject result=status(pm);
            if(!result.optBoolean("consistent")||!id.equals(result.optString("icon"))){call.reject("Launcher icon change could not be verified");return;}
            call.resolve(result);
        }catch(Exception e){call.reject("Unable to change the launcher icon",e);}
    }
}
