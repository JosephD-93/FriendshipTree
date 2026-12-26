package io.github.josephd93.friendshiptree;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import android.util.Base64;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.security.KeyStore;
import java.io.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

@CapacitorPlugin(name="InboxCredentials")
public class InboxCredentialsPlugin extends Plugin {
 private static final String ALIAS="ft_ai_inbox_credentials_v1";
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private AtomicFile file(){return new AtomicFile(new File(getContext().getNoBackupFilesDir(),"ai-inbox-credentials.enc"));}
 private KeyStore store() throws Exception {KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);return ks;}
 private SecretKey key(boolean create)throws Exception{
  KeyStore ks=store();if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
  if(!create)throw new IOException("Missing encryption key");
  KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
  kg.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
   .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
  return kg.generateKey();
 }
 private void validate(String url,String token)throws Exception{
  URI u=new URI(url);
  if(!"https".equals(u.getScheme())||u.getHost()==null||u.getUserInfo()!=null||u.getQuery()!=null||u.getFragment()!=null||!(u.getPath().isEmpty()||u.getPath().equals("/"))||url.length()>512||!token.matches("[A-Za-z0-9._~+/=\\-]{8,256}"))throw new IOException("Invalid connection");
 }
 @PluginMethod public void save(PluginCall call){worker.execute(()->{
  try{
   String url=call.getString("url",""),token=call.getString("key","");validate(url,token);
   Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key(true));
   byte[] plain=new JSONObject().put("url",url).put("key",token).toString().getBytes(StandardCharsets.UTF_8);
   JSONObject sealed=new JSONObject().put("iv",Base64.encodeToString(c.getIV(),Base64.NO_WRAP)).put("data",Base64.encodeToString(c.doFinal(plain),Base64.NO_WRAP));
   AtomicFile f=file();FileOutputStream out=f.startWrite();try{out.write(sealed.toString().getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}catch(Exception e){f.failWrite(out);throw e;}
   call.resolve();
  }catch(Exception e){call.reject("Could not securely remember inbox connection.");}
 });}
 @PluginMethod public void load(PluginCall call){worker.execute(()->{
  try{
   byte[] raw;try{raw=file().readFully();}catch(FileNotFoundException absent){JSObject empty=new JSObject();empty.put("configured",false);call.resolve(empty);return;}
   if(raw.length>8192)throw new IOException("Invalid saved connection");
   JSONObject sealed=new JSONObject(new String(raw,StandardCharsets.UTF_8));
   Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,Base64.decode(sealed.getString("iv"),Base64.NO_WRAP)));
   JSONObject plain=new JSONObject(new String(c.doFinal(Base64.decode(sealed.getString("data"),Base64.NO_WRAP)),StandardCharsets.UTF_8));
   String url=plain.getString("url"),token=plain.getString("key");validate(url,token);
   JSObject result=new JSObject();result.put("configured",true);result.put("url",url);result.put("key",token);call.resolve(result);
  }catch(Exception e){call.reject("Saved inbox connection unavailable. Disconnect and re-enter the original inbox key.");}
 });}
 @PluginMethod public void clear(PluginCall call){worker.execute(()->{
  try{file().delete();store().deleteEntry(ALIAS);call.resolve();}catch(Exception e){call.reject("Could not clear saved inbox connection.");}
 });}
}
