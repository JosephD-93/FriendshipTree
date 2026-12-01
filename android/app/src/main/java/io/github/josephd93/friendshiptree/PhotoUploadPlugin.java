package io.github.josephd93.friendshiptree;
import com.getcapacitor.*;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name="PhotoUpload")
public class PhotoUploadPlugin extends Plugin {
    private void error(PluginCall call,Exception e){call.reject(e.getMessage()==null?"Photo queue operation failed":e.getMessage());}
    private void resolveStatus(PluginCall call)throws Exception{call.resolve(new JSObject(PhotoUploadQueue.status(getContext()).toString()));}
    @PluginMethod public void bind(PluginCall call){try{PhotoUploadQueue.bind(getContext(),call.getString("permission",""),call.getString("email",""));resolveStatus(call);}catch(Exception e){error(call,e);}}
    @PluginMethod public void begin(PluginCall call){try{String session=PhotoUploadQueue.begin(getContext(),call.getString("permission"),call.getString("email"),call.getString("folder"),Boolean.TRUE.equals(call.getBoolean("wifi",true)));JSObject result=new JSObject();result.put("session",session);call.resolve(result);}catch(Exception e){error(call,e);}}
    @PluginMethod public void add(PluginCall call){try{PhotoUploadQueue.add(getContext(),call.getString("session",""),call.getString("name"),call.getString("payload"));call.resolve();}catch(Exception e){error(call,e);}}
    @PluginMethod public void commit(PluginCall call){try{PhotoUploadQueue.commit(getContext(),call.getString("session",""));resolveStatus(call);}catch(Exception e){error(call,e);}}
    @PluginMethod public void cancel(PluginCall call){try{
        synchronized(PhotoUploadQueue.LOCK){
            String session=call.getString("session");
            if(session==null||session.equals(PhotoUploadQueue.current(getContext())))PhotoUploadQueue.cancel(getContext());
        }
        resolveStatus(call);
    }catch(Exception e){error(call,e);}}
    @PluginMethod public void abort(PluginCall call){try{
        synchronized(PhotoUploadQueue.LOCK){
            if(call.getString("session","").equals(PhotoUploadQueue.current(getContext()))&&"staging".equals(PhotoUploadQueue.prefs(getContext()).getString("phase","")))PhotoUploadQueue.cancel(getContext());
        }
        resolveStatus(call);
    }catch(Exception e){error(call,e);}}
    @PluginMethod public void networkStatus(PluginCall call){try{
        ConnectivityManager manager=(ConnectivityManager)getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        Network active=manager==null?null:manager.getActiveNetwork();
        NetworkCapabilities caps=active==null?null:manager.getNetworkCapabilities(active);
        JSObject result=new JSObject();
        result.put("wifi",caps!=null&&caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI));
        result.put("validated",caps!=null&&caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED));
        call.resolve(result);
    }catch(Exception e){error(call,e);}}
    @PluginMethod public void status(PluginCall call){try{resolveStatus(call);}catch(Exception e){error(call,e);}}
    @PluginMethod public void resume(PluginCall call){try{
        synchronized(PhotoUploadQueue.LOCK){
            String permission=call.getString("permission","");
            if(!permission.equals(PhotoUploadQueue.prefs(getContext()).getString("permission","")))throw new IllegalArgumentException("Photo queue account mismatch");
            PhotoUploadQueue.schedule(getContext());
        }
        resolveStatus(call);
    }catch(Exception e){error(call,e);}}
}
