package io.github.josephd93.friendshiptree;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name="NativePhotoLibrary")
public class NativePhotoLibraryPlugin extends Plugin {
    private void reject(PluginCall call,Exception e){call.reject(e.getMessage()==null?"Native photo library operation failed":e.getMessage());}
    @PluginMethod public void begin(PluginCall call){
        try(NativePhotoLibrary library=new NativePhotoLibrary(getContext())){
            JSObject result=new JSObject();result.put("session",library.begin(call.getInt("expected",-1)));call.resolve(result);
        }catch(Exception e){reject(call,e);}
    }
    @PluginMethod public void stage(PluginCall call){
        try(NativePhotoLibrary library=new NativePhotoLibrary(getContext())){
            call.resolve(new JSObject(library.stage(call.getString("session"),call.getString("store"),call.getString("key"),call.getString("id"),call.getString("mime"),call.getInt("bytes",0),call.getString("metadata"),call.getString("dataUrl")).toString()));
        }catch(Exception e){reject(call,e);}
    }
    @PluginMethod public void commit(PluginCall call){
        try(NativePhotoLibrary library=new NativePhotoLibrary(getContext())){call.resolve(new JSObject(library.commit(call.getString("session"),call.getInt("issues",-1)).toString()));}catch(Exception e){reject(call,e);}
    }
    @PluginMethod public void storeBlob(PluginCall call){
        try(NativePhotoLibrary library=new NativePhotoLibrary(getContext())){
            boolean created=library.storeBlob(call.getString("id"),call.getString("mime"),call.getInt("bytes",0),call.getString("dataUrl"));
            JSObject result=new JSObject();result.put("verified",true);result.put("created",created);call.resolve(result);
        }catch(Exception e){reject(call,e);}
    }
    @PluginMethod public void readBlob(PluginCall call){
        try(NativePhotoLibrary library=new NativePhotoLibrary(getContext())){
            call.resolve(new JSObject(library.readBlob(call.getString("id"),call.getString("mime"),call.getInt("bytes",0)).toString()));
        }catch(Exception e){reject(call,e);}
    }
    @PluginMethod public void purgeGalleryPhoto(PluginCall call){
        try(NativePhotoLibrary library=new NativePhotoLibrary(getContext())){call.resolve(new JSObject(library.purgeGalleryPhoto(call.getString("key"),call.getString("id")).toString()));}catch(Exception e){reject(call,e);}
    }
    @PluginMethod public void status(PluginCall call){
        try(NativePhotoLibrary library=new NativePhotoLibrary(getContext())){call.resolve(new JSObject(library.status().toString()));}catch(Exception e){reject(call,e);}
    }
}
