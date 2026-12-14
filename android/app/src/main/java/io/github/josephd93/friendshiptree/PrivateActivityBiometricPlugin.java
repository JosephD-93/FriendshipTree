package io.github.josephd93.friendshiptree;

import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONObject;

@CapacitorPlugin(name="PrivateActivityBiometric")
public class PrivateActivityBiometricPlugin extends Plugin {
    private boolean running=false;
    private boolean supported() {
        if (Build.VERSION.SDK_INT < 30) return false;
        BiometricManager manager=getContext().getSystemService(BiometricManager.class);
        return manager!=null && manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)==BiometricManager.BIOMETRIC_SUCCESS;
    }
    private String id(PluginCall call) {
        String id=call.getString("vaultId");
        if(id==null || !id.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")) throw new IllegalArgumentException();
        return "health".equals(call.getString("scope"))?"health."+id:id;
    }
    private String alias(String id) { return "ft.personal.biometric."+id; }
    private AtomicFile file(String id) { return new AtomicFile(new File(getContext().getNoBackupFilesDir(),alias(id))); }
    private KeyStore keys() throws Exception { KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);return ks; }
    @PluginMethod public void status(PluginCall call) {
        try { String id=id(call);JSObject r=new JSObject();r.put("available",supported());r.put("enrolled",file(id).getBaseFile().exists()&&keys().containsAlias(alias(id)));call.resolve(r); }
        catch(Exception e){call.reject("Biometric status unavailable");}
    }
    @PluginMethod public void forget(PluginCall call) {
        try { String id=id(call); if(running){call.reject("Authentication in progress");return;}keys().deleteEntry(alias(id));file(id).delete();call.resolve(); }
        catch(Exception e){call.reject("Could not clear fingerprint enrolment");}
    }
    @PluginMethod public void enroll(PluginCall call) { getActivity().runOnUiThread(()->prompt(call,true)); }
    @PluginMethod public void unlock(PluginCall call) { getActivity().runOnUiThread(()->prompt(call,false)); }
    private void prompt(PluginCall call, boolean enroll) {
        if(running){call.reject("Authentication already running");return;}
        if(!supported()){call.reject("Strong biometrics unavailable; use your access code");return;}
        running=true;
        try {
            final String id=id(call); final AtomicFile store=file(id); final String secret=call.getString("secret");
            KeyStore ks=keys(); Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            byte[] encrypted=null;
            if(enroll) {
                if(secret==null||secret.length()<(id.startsWith("health.")?4:6)||secret.length()>128||store.getBaseFile().exists())throw new IllegalArgumentException();
                ks.deleteEntry(alias(id));
                KeyGenerator generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
                generator.init(new KeyGenParameterSpec.Builder(alias(id),KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256).setUserAuthenticationRequired(true)
                    .setUserAuthenticationParameters(0,KeyProperties.AUTH_BIOMETRIC_STRONG)
                    .setInvalidatedByBiometricEnrollment(true).build());
                cipher.init(Cipher.ENCRYPT_MODE,generator.generateKey());
            } else {
                JSONObject data=new JSONObject(new String(store.readFully(),StandardCharsets.UTF_8));
                SecretKey key=(SecretKey)ks.getKey(alias(id),null);
                if(key==null)throw new IllegalStateException();
                encrypted=Base64.decode(data.getString("cipher"),Base64.NO_WRAP);
                cipher.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,Base64.decode(data.getString("iv"),Base64.NO_WRAP)));
            }
            final byte[] sealed=encrypted;
            final CancellationSignal cancel=new CancellationSignal();
            BiometricPrompt prompt=new BiometricPrompt.Builder(getActivity())
                .setTitle(id.startsWith("health.")?"Health records":"Calendar access").setSubtitle("Authenticate to continue")
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .setNegativeButton("Use access code",getActivity().getMainExecutor(),(dialog,which)->cancel.cancel()).build();
            prompt.authenticate(new BiometricPrompt.CryptoObject(cipher),cancel,getActivity().getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
                @Override public void onAuthenticationError(int code,CharSequence msg){running=false;call.reject("Fingerprint authentication cancelled or unavailable");}
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result){
                    try{
                        Cipher authenticated=result.getCryptoObject().getCipher();
                        authenticated.updateAAD(id.getBytes(StandardCharsets.UTF_8));
                        JSObject response=new JSObject();
                        if(enroll){
                            byte[] value=authenticated.doFinal(secret.getBytes(StandardCharsets.UTF_8));
                            JSONObject data=new JSONObject();data.put("iv",Base64.encodeToString(authenticated.getIV(),Base64.NO_WRAP));data.put("cipher",Base64.encodeToString(value,Base64.NO_WRAP));
                            FileOutputStream stream=store.startWrite();try{stream.write(data.toString().getBytes(StandardCharsets.UTF_8));store.finishWrite(stream);}catch(Exception e){store.failWrite(stream);throw e;}
                            response.put("enrolled",true);
                        }else{response.put("secret",new String(authenticated.doFinal(sealed),StandardCharsets.UTF_8));}
                        call.resolve(response);
                    }catch(Exception e){call.reject("Fingerprint key unavailable. Use your access code and re-enrol.");}
                    finally{running=false;}
                }
            });
        }catch(Exception e){running=false;call.reject("Fingerprint key unavailable. Use your access code and re-enrol.");}
    }
}
