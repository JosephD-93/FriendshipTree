package io.github.josephd93.friendshiptree;
import android.app.PendingIntent;
import android.app.usage.*;
import android.appwidget.*;
import android.content.*;
import android.net.*;
import android.os.*;
import android.view.View;
import android.widget.RemoteViews;
import java.util.*;
import java.util.concurrent.*;

public class TravelDataHomeWidget extends AppWidgetProvider {
 private static final ExecutorService EXEC=Executors.newSingleThreadExecutor();
 private static SharedPreferences p(Context c){return c.getSharedPreferences("ft_native_data_widget",0);}
 static void sync(Context c,boolean device,boolean wifi,boolean mobile,boolean tether,double limit,org.json.JSONArray wakes){p(c).edit().putBoolean("device",device).putBoolean("wifi",wifi).putBoolean("mobile",mobile).putBoolean("tether",tether).putLong("limit",Math.max(0,(long)(limit*1000000))).putString("wakes",wakes==null?"[]":wakes.toString()).apply();refresh(c);}
 static void refresh(Context c){int[] ids=AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,TravelDataHomeWidget.class));EXEC.execute(()->{for(int id:ids)render(c,id);for(int id:TravelWidgetStack.ids(c))if(TravelWidgetStack.shows(c,id,true))render(c,id);});}
 static void refreshIds(Context c,java.util.List<Integer> ids,Runnable done){EXEC.execute(()->{try{for(int id:ids)render(c,id);}finally{done.run();}});}
 static boolean validId(Context c,int id){AppWidgetProviderInfo info=AppWidgetManager.getInstance(c).getAppWidgetInfo(id);return info!=null&&(new ComponentName(c,TravelDataHomeWidget.class).equals(info.provider)||TravelWidgetStack.isStack(c,id));}
 static void clear(Context c,int id){p(c).edit().remove("range"+id).remove("rangeV2"+id).apply();}
 private static Long bytes(Context c,int type,long start,long end,boolean device,boolean tether){try{
  NetworkStatsManager n=(NetworkStatsManager)c.getSystemService(Context.NETWORK_STATS_SERVICE);
  if(device&&!tether){NetworkStats.Bucket b=n.querySummaryForDevice(type,null,start,end);return b==null?null:b.getRxBytes()+b.getTxBytes();}
  try(NetworkStats s=tether?n.querySummary(type,null,start,end):n.queryDetailsForUid(type,null,start,end,android.os.Process.myUid())){if(s==null)return null;long sum=0;boolean found=false;NetworkStats.Bucket b=new NetworkStats.Bucket();while(s.hasNextBucket()&&s.getNextBucket(b)){if(!tether||b.getUid()==NetworkStats.Bucket.UID_TETHERING){sum+=b.getRxBytes()+b.getTxBytes();found=true;}}return tether&&!found?null:sum;}
 }catch(Exception e){return null;}}
 private static Long periodBytes(Context c,int type,long start,long end,boolean device,boolean tether,int range){if(start<0||end<=start)return null;if(range!=3)return bytes(c,type,start,end,device,tether);Calendar day=Calendar.getInstance();day.setTimeInMillis(start);long sum=0;for(int i=0;i<7;i++){long a=day.getTimeInMillis();day.add(Calendar.DATE,1);long z=Math.min(end,day.getTimeInMillis());if(z<=a)return null;Long n=bytes(c,type,a,z,device,tether);if(n==null)return null;sum+=n;}return sum;}
 private static String fmt(Long x){if(x==null)return "—";return x>=1000000000L?String.format(Locale.UK,"%.2f GB",x/1e9):x>=1000000?String.format(Locale.UK,"%.1f MB",x/1e6):x>=1000?String.format(Locale.UK,"%.1f kB",x/1e3):x+" B";}
 private static PendingIntent action(Context c,int id,String a){Intent i=new Intent(c,TravelDataHomeWidget.class).setAction(a).setData(Uri.parse("ft-data://"+id+"/"+a)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 private static void render(Context c,int id){
  if(!validId(c,id)||!TravelWidgetStack.shows(c,id,true))return;
  SharedPreferences s=p(c);int range=Math.floorMod(s.getInt("rangeV2"+id,0),5);Calendar cal=Calendar.getInstance();cal.set(Calendar.HOUR_OF_DAY,0);cal.set(Calendar.MINUTE,0);cal.set(Calendar.SECOND,0);cal.set(Calendar.MILLISECOND,0);if(range==3)cal.add(Calendar.DATE,-6);if(range==4)cal.set(Calendar.DAY_OF_MONTH,1);
  long from=cal.getTimeInMillis(),to=System.currentTimeMillis();
  if(range==2)from=to-86400000L;
  if(range==1){long wake=0;try{org.json.JSONArray list=new org.json.JSONArray(s.getString("wakes","[]"));for(int i=0;i<list.length();i++){long w=list.optLong(i,0);if(w<=to&&w> wake)wake=w;}}catch(Exception ignored){}from=wake>0&&to-wake<=172800000L?wake:-1;}boolean device=s.getBoolean("device",true),wifi=s.getBoolean("wifi",true),mobile=s.getBoolean("mobile",true),tether=device&&s.getBoolean("tether",false);
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.travel_data_widget);HomeWidgetTheme.root(c,v,R.id.travel_data_root);HomeWidgetTheme.foreground(c,v,R.id.travel_data_range,R.id.travel_data_stack,R.id.travel_data_settings,R.id.travel_data_status);v.setTextColor(R.id.travel_data_wifi,HomeWidgetTheme.readable(HomeWidgetTheme.accent(c),HomeWidgetTheme.bg(c)));v.setTextColor(R.id.travel_data_mobile,HomeWidgetTheme.readable(0xffe6ab37,HomeWidgetTheme.bg(c)));v.setTextColor(R.id.travel_data_hotspot,HomeWidgetTheme.readable(0xff719fdd,HomeWidgetTheme.bg(c)));v.setTextViewText(R.id.travel_data_range,new String[]{"00–24","Wake","24h","7 days","Month"}[range]+" ›");v.setContentDescription(R.id.travel_data_range,"Usage period ending "+new java.text.SimpleDateFormat("d MMM yyyy",Locale.UK).format(new Date(to))+"; tap for next period");v.setOnClickPendingIntent(R.id.travel_data_range,action(c,id,"ft.data.range"));v.setOnClickPendingIntent(R.id.travel_data_refresh,action(c,id,"ft.data.refresh"));v.setOnClickPendingIntent(R.id.travel_data_settings,TravelCurrencyWidget.launch(c));TravelWidgetStack.bind(c,v,id,R.id.travel_data_stack,true);
  Bundle options=AppWidgetManager.getInstance(c).getAppWidgetOptions(id);boolean compact=!TravelWidgetStack.isStack(c,id)&&HomeWidgetTheme.widgetHeight(c,options,100)<106;
  v.setViewVisibility(R.id.travel_data_status,compact?View.GONE:View.VISIBLE);
  int[] labels={R.id.travel_data_wifi_label,R.id.travel_data_mobile_label,R.id.travel_data_hotspot_label};int[] values={R.id.travel_data_wifi,R.id.travel_data_mobile,R.id.travel_data_hotspot};int[] colours={HomeWidgetTheme.accent(c),0xffe6ab37,0xff719fdd};for(int i=0;i<3;i++){int ink=HomeWidgetTheme.readable(colours[i],HomeWidgetTheme.bg(c));v.setTextColor(labels[i],ink);v.setTextColor(values[i],ink);v.setTextViewTextSize(labels[i],android.util.TypedValue.COMPLEX_UNIT_SP,compact?11:14);v.setTextViewTextSize(values[i],android.util.TypedValue.COMPLEX_UNIT_SP,compact?12:14);}
  if(compact)v.setViewPadding(R.id.travel_data_root,HomeWidgetTheme.dp(c,8),HomeWidgetTheme.dp(c,4),HomeWidgetTheme.dp(c,8),HomeWidgetTheme.dp(c,4));
  Long m=from>=0&&(compact||mobile||range==4)?periodBytes(c,ConnectivityManager.TYPE_MOBILE,from,to,device,false,range):null;
  Long w=from>=0&&(compact||wifi)?periodBytes(c,ConnectivityManager.TYPE_WIFI,from,to,device,false,range):null,t=from>=0&&tether?periodBytes(c,ConnectivityManager.TYPE_MOBILE,from,to,true,true,range):null;
  if(compact){
   RemoteViews mini=new RemoteViews(c.getPackageName(),R.layout.travel_data_mini_widget);
   HomeWidgetTheme.root(c,mini,R.id.travel_data_mini_root);
   int[] miniIds={R.id.travel_data_mini_wifi,R.id.travel_data_mini_mobile,R.id.travel_data_mini_hotspot};
   Long[] readings={w,m,t};String[] names={"Wi-Fi","Mobile","Hotspot"};
   String period=new String[]{"Midnight to now","Since wake-up","Last 24 hours","Seven days","This month"}[range];
   for(int i=0;i<3;i++){mini.setTextViewText(miniIds[i],fmt(readings[i]));mini.setTextColor(miniIds[i],HomeWidgetTheme.readable(colours[i],HomeWidgetTheme.bg(c)));mini.setContentDescription(miniIds[i],names[i]+" "+fmt(readings[i])+" · "+period+"; open FriendshipTree");mini.setOnClickPendingIntent(miniIds[i],TravelCurrencyWidget.launch(c));}
   if(validId(c,id)&&TravelWidgetStack.shows(c,id,true))AppWidgetManager.getInstance(c).updateAppWidget(id,mini);
   return;
  }
  int requested=(wifi?1:0)+(mobile?1:0)+(tether?1:0),received=(wifi&&w!=null?1:0)+(mobile&&m!=null?1:0)+(tether&&t!=null?1:0);
  v.setTextColor(R.id.travel_data_refresh,received==0?0xffe05b57:received<requested?0xffe6ab37:0xff36b96f);
  v.setContentDescription(R.id.travel_data_refresh,received==0?"Usage unavailable; tap to refresh":received<requested?"Partial usage readings; tap to refresh":"Usage readings refreshed; tap to refresh");
  v.setViewVisibility(R.id.travel_data_wifi_row,wifi?View.VISIBLE:View.GONE);v.setViewVisibility(R.id.travel_data_mobile_row,mobile?View.VISIBLE:View.GONE);v.setViewVisibility(R.id.travel_data_hotspot_row,tether?View.VISIBLE:View.GONE);
  v.setTextViewText(R.id.travel_data_wifi,fmt(w));v.setTextViewText(R.id.travel_data_mobile,fmt(m));v.setTextViewText(R.id.travel_data_hotspot,fmt(t));
  String status=(device?"Device":"FriendshipTree")+" · "+(TravelNetworkPolicy.enabled(c)?TravelNetworkPolicy.wifi(c)?"Travel · Wi-Fi":"Travel · paused":"All networks");long limit=s.getLong("limit",0);if(device&&range==4&&m!=null&&limit>0)status+=" · "+fmt(Math.max(0L,limit-m))+" left";v.setTextViewText(R.id.travel_data_status,from<0?"Wake time unavailable":status);
  if(validId(c,id)&&TravelWidgetStack.shows(c,id,true))AppWidgetManager.getInstance(c).updateAppWidget(id,v);
 }
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){PendingResult pending=goAsync();EXEC.execute(()->{try{for(int id:ids)render(c,id);}finally{if(pending!=null)pending.finish();}});}
 @Override public void onReceive(Context c,Intent in){super.onReceive(c,in);int id=in.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);if(id<0||!validId(c,id)||!TravelWidgetStack.shows(c,id,true))return;String a=in.getAction();if("ft.data.range".equals(a))p(c).edit().putInt("rangeV2"+id,(p(c).getInt("rangeV2"+id,0)+1)%5).apply();else if(!"ft.data.refresh".equals(a))return;PendingResult pending=goAsync();EXEC.execute(()->{try{render(c,id);}finally{pending.finish();}});}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){PendingResult pending=goAsync();refreshIds(c,java.util.Collections.singletonList(id),()->{if(pending!=null)pending.finish();});}
 @Override public void onDeleted(Context c,int[] ids){for(int id:ids)clear(c,id);}
}
