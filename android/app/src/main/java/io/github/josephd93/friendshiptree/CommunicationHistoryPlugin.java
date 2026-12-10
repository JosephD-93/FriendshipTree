package io.github.josephd93.friendshiptree;
import android.Manifest;
import android.database.Cursor;
import android.provider.CallLog;
import android.provider.Telephony;
import android.net.Uri;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;

@CapacitorPlugin(name="CommunicationHistory",permissions={
 @Permission(alias="calls",strings={Manifest.permission.READ_CALL_LOG}),
 @Permission(alias="sms",strings={Manifest.permission.READ_SMS})
})
public class CommunicationHistoryPlugin extends Plugin {
 @PluginMethod public void status(PluginCall call){
  JSObject result=new JSObject();result.put("calls",getPermissionState("calls")==PermissionState.GRANTED);result.put("sms",getPermissionState("sms")==PermissionState.GRANTED);call.resolve(result);
 }
 @PluginMethod public void authorize(PluginCall call){
  String source=call.getString("source","");
  if(!source.equals("calls")&&!source.equals("sms")){call.reject("Unknown source");return;}
  requestPermissionForAlias(source,call,"permissionResult");
 }
 @PermissionCallback private void permissionResult(PluginCall call){history(call);}
 @PluginMethod public void history(PluginCall call){
  String source=call.getString("source","");
  if(!source.equals("calls")&&!source.equals("sms")){call.reject("Unknown source");return;}
  if(getPermissionState(source)!=PermissionState.GRANTED){call.reject("Permission not granted");return;}
  boolean calls=source.equals("calls");
  long since=Math.max(0,call.getLong("since",System.currentTimeMillis()-30L*86400000L));
  long until=Math.min(System.currentTimeMillis()+1,call.getLong("until",System.currentTimeMillis()+1));
  Uri uri=calls?CallLog.Calls.CONTENT_URI:Telephony.Sms.CONTENT_URI;
  String[] cols=calls?new String[]{"_id","number","date","type","duration"}:new String[]{"_id","address","date","type"};
  JSArray rows=new JSArray();
  try(Cursor cursor=getContext().getContentResolver().query(uri,cols,"date >= ? AND date < ?",new String[]{Long.toString(since),Long.toString(until)},"date DESC")){
   if(cursor!=null)while(cursor.moveToNext()&&rows.length()<5000){
    int type=cursor.getInt(3);
    if(calls?(type!=1&&type!=2&&type!=3):(type!=1&&type!=2))continue;
    String number=cursor.getString(1);if(number==null||number.isEmpty())continue;
    JSObject row=new JSObject();row.put("id",source+":"+cursor.getString(0));row.put("number",number);row.put("ts",cursor.getLong(2));row.put("direction",type==2?"outgoing":type==3?"missed":"incoming");
    if(calls)row.put("durationSeconds",cursor.getLong(4));rows.put(row);
   }
   JSObject result=new JSObject();result.put("rows",rows);result.put("limit",5000);call.resolve(result);
  }catch(Exception e){call.reject("Communication history unavailable");}
 }
}
