package io.github.josephd93.friendshiptree;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import android.util.Base64;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.security.KeyStore;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

@CapacitorPlugin(name="RailHistory")
public class RailHistoryPlugin extends Plugin {
 private static final String ALIAS="ft_rail_history_v1";
 private static final String ENDPOINT="https://api1.raildata.org.uk/1010-historical-service-performance-_hsp_v1/api/v1/serviceMetrics";
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private AtomicFile file(){return new AtomicFile(new File(getContext().getNoBackupFilesDir(),"rail-history-key.json"));}
 private SecretKey key() throws Exception {
  KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
  if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
  KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
  kg.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());return kg.generateKey();
 }
 private void save(String token)throws Exception{
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());JSONObject data=new JSONObject().put("iv",Base64.encodeToString(c.getIV(),Base64.NO_WRAP)).put("data",Base64.encodeToString(c.doFinal(token.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP));
  AtomicFile f=file();FileOutputStream out=f.startWrite();try{out.write(data.toString().getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}catch(Exception e){f.failWrite(out);throw e;}
 }
 private String read()throws Exception{
  if(!file().getBaseFile().exists())return "";
  JSONObject o=new JSONObject(new String(file().readFully(),StandardCharsets.UTF_8));Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(o.getString("iv"),Base64.NO_WRAP)));return new String(c.doFinal(Base64.decode(o.getString("data"),Base64.NO_WRAP)),StandardCharsets.UTF_8);
 }
 @PluginMethod public void status(PluginCall call){worker.execute(()->{try{JSObject r=new JSObject();r.put("configured",!read().isEmpty());call.resolve(r);}catch(Exception e){call.reject("Stored key unavailable. Clear it and enter a new key.");}});}
 @PluginMethod public void clear(PluginCall call){worker.execute(()->{try{file().delete();KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);ks.deleteEntry(ALIAS);call.resolve();}catch(Exception e){call.reject("Could not clear saved rail key.");}});}
 @PluginMethod public void test(PluginCall call){query(call,false);}
 @PluginMethod public void search(PluginCall call){query(call,true);}
 private void query(PluginCall call,boolean search){
  worker.execute(()->{
   HttpURLConnection conn=null;
   try{
    String token=search?"":call.getString("key","").trim();boolean replacing=!token.isEmpty();if(!replacing)token=read();
    if(!token.matches("[A-Za-z0-9._~+/=\\-]{8,512}")){call.reject("Enter the HSP consumer key from your active subscription.");return;}
    String from=call.getString("from","").trim().toUpperCase(java.util.Locale.ROOT),to=call.getString("to","").trim().toUpperCase(java.util.Locale.ROOT);
    String date=call.getString("date",""),start=call.getString("start",""),end=call.getString("end","");
    if(!from.matches("[A-Z]{3}")||!to.matches("[A-Z]{3}")||from.equals(to)||!start.matches("([01][0-9]|2[0-3]):[0-5][0-9]")||!end.matches("([01][0-9]|2[0-3]):[0-5][0-9]")||start.compareTo(end)>=0){call.reject("Enter two different three-letter station codes and a same-day time window.");return;}
    LocalDate day=LocalDate.parse(date),today=LocalDate.now(java.time.ZoneId.of("Europe/London"));if(day.isAfter(today)||(!search&&!day.isBefore(today))||day.isBefore(today.minusYears(1))){call.reject("Choose a historical date within the last year, before today.");return;}
    String days=day.getDayOfWeek().getValue()==6?"SATURDAY":day.getDayOfWeek().getValue()==7?"SUNDAY":"WEEKDAY";
    JSONObject body=new JSONObject().put("from_loc",from).put("to_loc",to).put("from_time",start.replace(":","")).put("to_time",end.replace(":","")).put("from_date",date).put("to_date",date).put("days",days).put("toc_filter",new JSONArray()).put("tolerance",new JSONArray().put("0"));
    if(!TravelNetworkPolicy.foreground(getContext(),"api1.raildata.org.uk")){call.reject("Rail lookup paused. Allow foreground internet in Data usage settings.");return;}
    conn=(HttpURLConnection)new URL(ENDPOINT).openConnection();conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(15000);conn.setReadTimeout(45000);conn.setRequestMethod("POST");conn.setRequestProperty("Content-Type","application/json");conn.setRequestProperty("Accept","application/json");conn.setRequestProperty("x-apikey",token);conn.setDoOutput(true);
    byte[] bytes=body.toString().getBytes(StandardCharsets.UTF_8);conn.setFixedLengthStreamingMode(bytes.length);try(OutputStream out=conn.getOutputStream()){out.write(bytes);}
    int status=conn.getResponseCode();
    if(status==401||status==403){call.reject("Rail Data Marketplace rejected the consumer key ("+status+"). Check the HSP subscription and key.");return;}
    if(status==429){call.reject("Rail data rate limit reached. Try again later.");return;}
    if(status!=200){call.reject("Rail data service returned HTTP "+status+". No key was saved.");return;}
    ByteArrayOutputStream buffer=new ByteArrayOutputStream();try(InputStream in=conn.getInputStream()){byte[] chunk=new byte[8192];int n;while((n=in.read(chunk))!=-1){if(buffer.size()+n>2*1024*1024)throw new IOException("Response too large");buffer.write(chunk,0,n);}}
    JSONObject data=new JSONObject(buffer.toString("UTF-8"));JSONArray services=data.optJSONArray("Services");if(services==null){call.reject("Unexpected HSP response. No key was saved.");return;}
    if(replacing)save(token);JSObject result=new JSObject();result.put("services",services.length());if(search)result.put("groups",services);result.put("configured",true);call.resolve(result);
   }catch(java.net.SocketTimeoutException e){call.reject("Rail service timed out. Try a shorter window or try again later.");}
   catch(Exception e){call.reject("Could not connect to HSP. Check the date, internet connection and subscription.");}
   finally{if(conn!=null)conn.disconnect();}
  });
 }
 @PluginMethod public void details(PluginCall call){
  worker.execute(()->{HttpURLConnection conn=null;try{
   String rid=call.getString("rid","");if(!rid.matches("[A-Za-z0-9]{1,16}")){call.reject("Invalid rail service identifier.");return;}
   String token=read();if(token.isEmpty()){call.reject("Set up your rail key first.");return;}
   if(!TravelNetworkPolicy.foreground(getContext(),"api1.raildata.org.uk")){call.reject("Rail lookup paused. Allow foreground internet in Data usage settings.");return;}
    conn=(HttpURLConnection)new URL(ENDPOINT.replace("serviceMetrics","serviceDetails")).openConnection();conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(15000);conn.setReadTimeout(20000);conn.setRequestMethod("POST");conn.setRequestProperty("Content-Type","application/json");conn.setRequestProperty("Accept","application/json");conn.setRequestProperty("x-apikey",token);conn.setDoOutput(true);
   byte[] bytes=new JSONObject().put("rid",rid).toString().getBytes(StandardCharsets.UTF_8);conn.setFixedLengthStreamingMode(bytes.length);try(OutputStream out=conn.getOutputStream()){out.write(bytes);}
   int status=conn.getResponseCode();if(status!=200){call.reject("Rail details returned HTTP "+status);return;}
   ByteArrayOutputStream buffer=new ByteArrayOutputStream();try(InputStream in=conn.getInputStream()){byte[] chunk=new byte[8192];int n;while((n=in.read(chunk))!=-1){if(buffer.size()+n>2*1024*1024)throw new IOException("Response too large");buffer.write(chunk,0,n);}}
   JSObject result=new JSObject();result.put("details",new JSONObject(buffer.toString("UTF-8")));call.resolve(result);
  }catch(Exception e){call.reject("Could not retrieve actual rail times.");}finally{if(conn!=null)conn.disconnect();}});
 }
}
