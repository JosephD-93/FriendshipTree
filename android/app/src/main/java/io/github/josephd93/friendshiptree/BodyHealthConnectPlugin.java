package io.github.josephd93.friendshiptree;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.OutcomeReceiver;
import android.os.ext.SdkExtensions;
import android.health.connect.HealthConnectManager;
import android.health.connect.HealthConnectException;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.InstantRecord;
import android.health.connect.datatypes.WeightRecord;
import android.health.connect.datatypes.HeightRecord;
import android.health.connect.datatypes.BodyFatRecord;
import android.health.connect.datatypes.LeanBodyMassRecord;
import android.health.connect.datatypes.BoneMassRecord;
import android.health.connect.datatypes.BodyWaterMassRecord;
import android.health.connect.datatypes.BasalMetabolicRateRecord;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.time.Instant;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// Read-only framework Health Connect. No new Android library or network connection.
@CapacitorPlugin(name="BodyHealthConnect", permissions={
 @Permission(alias="weight",strings={"android.permission.health.READ_WEIGHT"}),
 @Permission(alias="height",strings={"android.permission.health.READ_HEIGHT"}),
 @Permission(alias="fat",strings={"android.permission.health.READ_BODY_FAT"}),
 @Permission(alias="lean",strings={"android.permission.health.READ_LEAN_BODY_MASS"}),
 @Permission(alias="bone",strings={"android.permission.health.READ_BONE_MASS"}),
 @Permission(alias="waterMass",strings={"android.permission.health.READ_BODY_WATER_MASS"}),
 @Permission(alias="bmr",strings={"android.permission.health.READ_BASAL_METABOLIC_RATE"})
})
public class BodyHealthConnectPlugin extends Plugin {
 private static final String[] KEYS={"weight","height","fat","lean","bone","waterMass","bmr"};
 private static final String[] PERMISSIONS={"WEIGHT","HEIGHT","BODY_FAT","LEAN_BODY_MASS","BONE_MASS","BODY_WATER_MASS","BASAL_METABOLIC_RATE"};
 private final ExecutorService executor=Executors.newSingleThreadExecutor();
 private boolean supported(){return Build.VERSION.SDK_INT>=34 && (Build.VERSION.SDK_INT>=35||SdkExtensions.getExtensionVersion(34)>=7) && getContext().getSystemService(Context.HEALTHCONNECT_SERVICE)!=null;}
 private boolean granted(int i){return getContext().checkSelfPermission("android.permission.health.READ_"+PERMISSIONS[i])==PackageManager.PERMISSION_GRANTED;}
 private int index(String key){for(int i=0;i<KEYS.length;i++)if(KEYS[i].equals(key))return i;return -1;}
 private void report(PluginCall call){
  JSObject out=new JSObject();JSArray allowed=new JSArray();boolean ok=supported();
  if(ok)for(int i=0;i<KEYS.length;i++)if(granted(i))allowed.put(KEYS[i]);
  out.put("supported",ok);out.put("allowed",allowed);call.resolve(out);
 }
 @PluginMethod public void status(PluginCall call){report(call);}
 @PluginMethod public void authorize(PluginCall call){
  if(!supported()){report(call);return;}
  ArrayList<String> missing=new ArrayList<>();for(int i=0;i<KEYS.length;i++)if(!granted(i))missing.add(KEYS[i]);
  if(missing.isEmpty()){report(call);return;}
  requestPermissionForAliases(missing.toArray(new String[0]),call,"permissionResult");
 }
 @PermissionCallback private void permissionResult(PluginCall call){report(call);}
 @PluginMethod public void managePermissions(PluginCall call){
  if(!supported()){call.reject("Android 14 or later Health Connect required");return;}
  try{Intent intent=new Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS").putExtra(Intent.EXTRA_PACKAGE_NAME,getContext().getPackageName());getActivity().startActivity(intent);call.resolve();}
  catch(Exception e){call.reject("Open Health Connect app permissions in Android settings");}
 }
 @PluginMethod public void read(PluginCall call){
  String key=call.getString("key","");int i=index(key);
  if(!supported()||i<0){call.reject("Unsupported body measurement","UNSUPPORTED");return;}
  if(!granted(i)){call.reject("Read permission not granted","PERMISSION");return;}
  try{
   Instant from=Instant.parse(call.getString("from","")),to=Instant.parse(call.getString("to",""));
   if(!from.isBefore(to)||Duration.between(from,to).compareTo(Duration.ofDays(31))>0||to.isAfter(Instant.now().plusSeconds(60)))throw new IllegalArgumentException();
   HealthConnectManager manager=getContext().getSystemService(HealthConnectManager.class);
   if(manager==null){call.reject("Health Connect unavailable","UNSUPPORTED");return;}
   TimeInstantRangeFilter range=new TimeInstantRangeFilter.Builder().setStartTime(from).setEndTime(to).build();
   JSArray samples=new JSArray();HashSet<Long> seen=new HashSet<>();
   switch(key){
    case "weight":readPage(call,manager,WeightRecord.class,range,key,-1,samples,seen);break;
    case "height":readPage(call,manager,HeightRecord.class,range,key,-1,samples,seen);break;
    case "fat":readPage(call,manager,BodyFatRecord.class,range,key,-1,samples,seen);break;
    case "lean":readPage(call,manager,LeanBodyMassRecord.class,range,key,-1,samples,seen);break;
    case "bone":readPage(call,manager,BoneMassRecord.class,range,key,-1,samples,seen);break;
    case "waterMass":readPage(call,manager,BodyWaterMassRecord.class,range,key,-1,samples,seen);break;
    case "bmr":readPage(call,manager,BasalMetabolicRateRecord.class,range,key,-1,samples,seen);break;
   }
  }catch(SecurityException e){call.reject("Health Connect permission not granted","PERMISSION");}
  catch(Exception e){call.reject("Unable to read Health Connect body measurements","READ_FAILED");}
 }
 private <T extends InstantRecord> void readPage(PluginCall call,HealthConnectManager manager,Class<T> type,TimeInstantRangeFilter range,String key,long page,JSArray samples,HashSet<Long> seen){
  try{
   ReadRecordsRequestUsingFilters.Builder<T> b=new ReadRecordsRequestUsingFilters.Builder<>(type).setTimeRangeFilter(range).setPageSize(500);
   if(page!=-1)b.setPageToken(page);
   manager.readRecords(b.build(),executor,new OutcomeReceiver<ReadRecordsResponse<T>,HealthConnectException>(){
    @Override public void onResult(ReadRecordsResponse<T> response){
     try{
      for(T record:response.getRecords()){
       JSObject row=new JSObject();row.put("startDate",record.getTime().toString());row.put("sourceId",record.getMetadata().getDataOrigin().getPackageName());row.put("recordId",record.getMetadata().getId());
       row.put("value",value(record));samples.put(row);
      }
      long next=response.getNextPageToken();
      if(next==-1){JSObject out=new JSObject();out.put("samples",samples);call.resolve(out);}
      else if(seen.size()>=20||!seen.add(next)){call.reject("Health Connect result exceeded safe page limit","INCOMPLETE");}
      else readPage(call,manager,type,range,key,next,samples,seen);
     }catch(Exception e){call.reject("Health Connect returned an unreadable body measurement","READ_FAILED");}
    }
    @Override public void onError(HealthConnectException error){call.reject("Health Connect read failed; check permissions and availability","READ_FAILED");}
   });
  }catch(SecurityException e){call.reject("Health Connect read permission not granted","PERMISSION");}
  catch(Exception e){call.reject("Health Connect read unavailable","READ_FAILED");}
 }
 private double value(InstantRecord r){
  if(r instanceof WeightRecord)return ((WeightRecord)r).getWeight().getInGrams()/1000.0;
  if(r instanceof HeightRecord)return ((HeightRecord)r).getHeight().getInMeters()*100.0;
  if(r instanceof BodyFatRecord)return ((BodyFatRecord)r).getPercentage().getValue();
  if(r instanceof LeanBodyMassRecord)return ((LeanBodyMassRecord)r).getMass().getInGrams()/1000.0;
  if(r instanceof BoneMassRecord)return ((BoneMassRecord)r).getMass().getInGrams()/1000.0;
  if(r instanceof BodyWaterMassRecord)return ((BodyWaterMassRecord)r).getBodyWaterMass().getInGrams()/1000.0;
  if(r instanceof BasalMetabolicRateRecord)return ((BasalMetabolicRateRecord)r).getBasalMetabolicRate().getInWatts()*86400.0/4184.0;
  throw new IllegalArgumentException("Unexpected type");
 }
}
