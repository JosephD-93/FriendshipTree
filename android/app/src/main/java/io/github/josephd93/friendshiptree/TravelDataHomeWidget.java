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
 static void sync(Context c,boolean device,boolean wifi,boolean mobile,boolean tether,double limit){p(c).edit().putBoolean("device",device).putBoolean("wifi",wifi).putBoolean("mobile",mobile).putBoolean("tether",tether).putLong("limit",Math.max(0,(long)(limit*1000000))).apply();refresh(c);}
 static void refresh(Context c){int[] ids=AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,TravelDataHomeWidget.class));EXEC.execute(()->{for(int id:ids)render(c,id);for(int id:TravelWidgetStack.ids(c))if(TravelWidgetStack.shows(c,id,true))render(c,id);});}
 static void refreshIds(Context c,java.util.List<Integer> ids,Runnable done){EXEC.execute(()->{try{for(int id:ids)render(c,id);}finally{done.run();}});}
 static boolean validId(Context c,int id){AppWidgetProviderInfo info=AppWidgetManager.getInstance(c).getAppWidgetInfo(id);return info!=null&&(new ComponentName(c,TravelDataHomeWidget.class).equals(info.provider)||TravelWidgetStack.isStack(c,id));}
 static void clear(Context c,int id){p(c).edit().remove("range"+id).apply();}
 private static Long bytes(Context c,int type,long start,long end,boolean device,boolean tether){try{
  NetworkStatsManager n=(NetworkStatsManager)c.getSystemService(Context.NETWORK_STATS_SERVICE);
  if(device&&!tether){NetworkStats.Bucket b=n.querySummaryForDevice(type,null,start,end);return b==null?null:b.getRxBytes()+b.getTxBytes();}
  try(NetworkStats s=tether?n.querySummary(type,null,start,end):n.queryDetailsForUid(type,null,start,end,android.os.Process.myUid())){if(s==null)return null;long sum=0;boolean found=false;NetworkStats.Bucket b=new NetworkStats.Bucket();while(s.hasNextBucket()&&s.getNextBucket(b)){if(!tether||b.getUid()==NetworkStats.Bucket.UID_TETHERING){sum+=b.getRxBytes()+b.getTxBytes();found=true;}}return tether&&!found?null:sum;}
 }catch(Exception e){return null;}}
 private static String fmt(Long x){if(x==null)return "—";return x>=1000000000L?String.format(Locale.UK,"%.2f GB",x/1e9):x>=1000000?String.format(Locale.UK,"%.1f MB",x/1e6):x>=1000?String.format(Locale.UK,"%.1f kB",x/1e3):x+" B";}
 private static PendingIntent action(Context c,int id,String a){Intent i=new Intent(c,TravelDataHomeWidget.class).setAction(a).setData(Uri.parse("ft-data://"+id+"/"+a)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 private static void render(Context c,int id){
  if(!validId(c,id)||!TravelWidgetStack.shows(c,id,true))return;
  SharedPreferences s=p(c);int range=s.getInt("range"+id,0);Calendar cal=Calendar.getInstance();cal.set(Calendar.HOUR_OF_DAY,0);cal.set(Calendar.MINUTE,0);cal.set(Calendar.SECOND,0);cal.set(Calendar.MILLISECOND,0);if(range==1)cal.add(Calendar.DATE,-6);if(range==2)cal.set(Calendar.DAY_OF_MONTH,1);
  long from=cal.getTimeInMillis(),to=System.currentTimeMillis();boolean device=s.getBoolean("device",false),wifi=s.getBoolean("wifi",true),mobile=s.getBoolean("mobile",true),tether=device&&s.getBoolean("tether",false);
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.travel_data_widget);v.setTextViewText(R.id.travel_data_range,"Data · "+new String[]{"Today","7 days","Month"}[range]);v.setOnClickPendingIntent(R.id.travel_data_range,action(c,id,"ft.data.range"));v.setOnClickPendingIntent(R.id.travel_data_refresh,action(c,id,"ft.data.refresh"));v.setOnClickPendingIntent(R.id.travel_data_settings,TravelCurrencyWidget.launch(c));TravelWidgetStack.bind(c,v,id,R.id.travel_data_stack,true);
  Bundle options=AppWidgetManager.getInstance(c).getAppWidgetOptions(id);boolean compact=!TravelWidgetStack.isStack(c,id)&&options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,100)<106;
  v.setViewVisibility(R.id.travel_data_status,compact?View.GONE:View.VISIBLE);
  for(int line:new int[]{R.id.travel_data_wifi,R.id.travel_data_mobile,R.id.travel_data_hotspot})v.setTextViewTextSize(line,android.util.TypedValue.COMPLEX_UNIT_SP,compact?(tether?11:12):17);
  Long m=mobile||range==2?bytes(c,ConnectivityManager.TYPE_MOBILE,from,to,device,false):null;
  Long w=wifi?bytes(c,ConnectivityManager.TYPE_WIFI,from,to,device,false):null,t=tether?bytes(c,ConnectivityManager.TYPE_MOBILE,from,to,true,true):null;
  int requested=(wifi?1:0)+(mobile?1:0)+(tether?1:0),received=(wifi&&w!=null?1:0)+(mobile&&m!=null?1:0)+(tether&&t!=null?1:0);
  v.setTextColor(R.id.travel_data_refresh,received==0?0xffe05b57:received<requested?0xffe6ab37:0xff36b96f);
  v.setContentDescription(R.id.travel_data_refresh,received==0?"Usage unavailable; tap to refresh":received<requested?"Partial usage readings; tap to refresh":"Usage readings refreshed; tap to refresh");
  v.setViewVisibility(R.id.travel_data_wifi,wifi?View.VISIBLE:View.GONE);v.setViewVisibility(R.id.travel_data_mobile,mobile?View.VISIBLE:View.GONE);v.setViewVisibility(R.id.travel_data_hotspot,tether?View.VISIBLE:View.GONE);
  v.setTextViewText(R.id.travel_data_wifi,"Wi-Fi  "+fmt(w));v.setTextViewText(R.id.travel_data_mobile,"Mobile  "+fmt(m));v.setTextViewText(R.id.travel_data_hotspot,"Hotspot  "+fmt(t));
  String status=(device?"Device":"FriendshipTree")+" · "+(TravelNetworkPolicy.enabled(c)?TravelNetworkPolicy.wifi(c)?"Travel · Wi-Fi":"Travel · paused":"All networks");long limit=s.getLong("limit",0);if(device&&range==2&&m!=null&&limit>0)status+=" · "+fmt(Math.max(0L,limit-m))+" left";v.setTextViewText(R.id.travel_data_status,status);
  if(validId(c,id)&&TravelWidgetStack.shows(c,id,true))AppWidgetManager.getInstance(c).updateAppWidget(id,v);
 }
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){PendingResult pending=goAsync();EXEC.execute(()->{try{for(int id:ids)render(c,id);}finally{if(pending!=null)pending.finish();}});}
 @Override public void onReceive(Context c,Intent in){super.onReceive(c,in);int id=in.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);if(id<0||!validId(c,id)||!TravelWidgetStack.shows(c,id,true))return;String a=in.getAction();if("ft.data.range".equals(a))p(c).edit().putInt("range"+id,(p(c).getInt("range"+id,0)+1)%3).apply();else if(!"ft.data.refresh".equals(a))return;PendingResult pending=goAsync();EXEC.execute(()->{try{render(c,id);}finally{pending.finish();}});}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){PendingResult pending=goAsync();refreshIds(c,java.util.Collections.singletonList(id),()->{if(pending!=null)pending.finish();});}
 @Override public void onDeleted(Context c,int[] ids){for(int id:ids)clear(c,id);}
}
