package io.github.josephd93.friendshiptree;
import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.math.*;
import java.util.*;
import java.net.*;
import java.io.*;
import java.util.concurrent.*;
import org.json.JSONObject;

public class TravelCurrencyWidget extends AppWidgetProvider {
 private static final ExecutorService EXEC=Executors.newSingleThreadExecutor();
 private static final Object LOCK=new Object();
 private static SharedPreferences p(Context c){return c.getSharedPreferences("ft_native_currency_widget",0);}
 private static String code(String s,String fallback){return s!=null&&s.matches("[A-Z]{3}")?s:fallback;}
 private static int decimals(String c){try{return Math.max(0,Math.min(3,Currency.getInstance(c).getDefaultFractionDigits()));}catch(Exception e){return 2;}}
 private static String symbol(String c){try{return Currency.getInstance(c).getSymbol(Locale.UK);}catch(Exception e){return c;}}
 private static BigDecimal number(String s){try{return new BigDecimal(s);}catch(Exception e){return BigDecimal.ZERO;}}
 private static BigDecimal rate(Context c){return number(p(c).getString("rate","0"));}
 private static String base(Context c){return p(c).getString("base","GBP");}
 private static String target(Context c){String z=TimeZone.getDefault().getID();String fallback=z.equals("Asia/Ho_Chi_Minh")||z.equals("Asia/Saigon")?"VND":z.equals("Asia/Bangkok")?"THB":"EUR";return p(c).getString("target",fallback);}
 private static long updated(Context c){return p(c).getLong("updated",0);}
 static void sync(Context c,String base,String target,String rate,long updated,String date,String homeInk,String localInk){
  synchronized(LOCK){SharedPreferences s=p(c);base=code(base,"GBP");target=code(target,"EUR");
  boolean changed=!base.equals(base(c))||!target.equals(target(c));
  SharedPreferences.Editor ed=s.edit().putString("base",base).putString("target",target).putString("homeInk",homeInk).putString("localInk",localInk);
  if(changed||updated>=updated(c))ed.putString("rate",rate).putLong("updated",updated).putString("date",date);
  ed.apply();}
  refresh(c);
 }
 private static BigDecimal amount(Context c,int id,boolean local){
  SharedPreferences s=p(c);boolean sourceLocal=s.getBoolean("local"+id,true);BigDecimal a=number(s.getString("amount"+id,"0"));
  BigDecimal r=base(c).equals(target(c))?BigDecimal.ONE:rate(c);
  if(local==sourceLocal)return a;if(r.signum()<=0)return null;
  return local?a.multiply(r):a.divide(r,12,RoundingMode.HALF_UP);
 }
 private static int ink(Context c,boolean local){try{return Color.parseColor(p(c).getString(local?"localInk":"homeInk",local?"#719FDD":"#43BFA5"));}catch(Exception e){return Color.WHITE;}}
 private static PendingIntent action(Context c,int id,String action,boolean local,int place){
  Intent i=new Intent(c,TravelCurrencyWidget.class).setAction("ft.fx."+action).setData(Uri.parse("ft-fx://"+id+"/"+action+"/"+local+"/"+place)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id).putExtra("local",local).putExtra("place",place);
  return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 static PendingIntent launch(Context c){return PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 private static void sep(Context c,RemoteViews v,int row,String value,int color){RemoteViews x=new RemoteViews(c.getPackageName(),R.layout.travel_widget_separator);x.setTextViewText(R.id.travel_separator,value);x.setTextColor(R.id.travel_separator,color);v.addView(row,x);}
 private static void bank(Context c,RemoteViews v,int id,boolean local){
  String code=local?target(c):base(c);int d=decimals(code),row=local?R.id.travel_fx_local:R.id.travel_fx_home,color=ink(c,local);
  BigDecimal value=amount(c,id,local);BigDecimal n=value==null?BigDecimal.ZERO:value.max(BigDecimal.ZERO).setScale(d,RoundingMode.HALF_UP);
  int whole="VND IDR KHR LAK IRR UZS".contains(code)?9:"JPY KRW HUF CLP COP".contains(code)?7:4;
  whole=Math.min(12,Math.max(whole,n.toBigInteger().toString().length()));String digits=n.movePointRight(d).toBigInteger().toString();
  v.removeAllViews(row);sep(c,v,row,symbol(code),color);
  for(int i=whole-1;i>=-d;i--){if(i==-1)sep(c,v,row,".",0xff8495a3);int pos=i+d;char digit=pos<digits.length()?digits.charAt(digits.length()-1-pos):'0';RemoteViews x=new RemoteViews(c.getPackageName(),R.layout.travel_widget_digit);
   x.setTextViewText(R.id.travel_digit,value==null?"–":String.valueOf(digit));x.setTextColor(R.id.travel_digit,i<0||(i>0&&n.compareTo(BigDecimal.TEN.pow(i))<0)?0xff8495a3:color);
   x.setOnClickPendingIntent(R.id.travel_digit,action(c,id,"digit",local,i));v.addView(row,x);}
 }
 private static void render(Context c,int id){
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.travel_currency_widget);
  v.setTextViewText(R.id.travel_fx_pair,target(c)+" ↔ "+base(c));long age=System.currentTimeMillis()-updated(c);
  v.setTextColor(R.id.travel_fx_refresh,updated(c)==0||age>=604800000L?0xffe05b57:age>=86400000L?0xffe6ab37:0xff36b96f);
  v.setTextViewText(R.id.travel_fx_direction,p(c).getBoolean("minus"+id,false)?"−":"+");
  v.setTextViewText(R.id.travel_fx_status,base(c).equals(target(c))?"Same currency":rate(c).signum()>0?"Tap digits · "+p(c).getString("date","Cached rate"):"Tap light to download rate");
  v.setOnClickPendingIntent(R.id.travel_fx_refresh,action(c,id,"refresh",true,0));v.setOnClickPendingIntent(R.id.travel_fx_direction,action(c,id,"direction",true,0));v.setOnClickPendingIntent(R.id.travel_fx_settings,launch(c));v.setOnClickPendingIntent(R.id.travel_fx_pair,launch(c));
  bank(c,v,id,true);bank(c,v,id,false);AppWidgetManager.getInstance(c).updateAppWidget(id,v);
 }
 static void refresh(Context c){for(int id:AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,TravelCurrencyWidget.class)))render(c,id);}
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){for(int id:ids)render(c,id);}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){render(c,id);}
 @Override public void onDeleted(Context c,int[] ids){for(int id:ids)p(c).edit().remove("amount"+id).remove("local"+id).remove("minus"+id).apply();}
 @Override public void onReceive(Context c,Intent in){super.onReceive(c,in);String a=in.getAction();int id=in.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);if(id<0||a==null)return;
  if(a.equals("ft.fx.direction")){p(c).edit().putBoolean("minus"+id,!p(c).getBoolean("minus"+id,false)).apply();render(c,id);}
  else if(a.equals("ft.fx.digit")){boolean local=in.getBooleanExtra("local",true);int place=in.getIntExtra("place",0),d=decimals(local?target(c):base(c));if(place< -d||place>11)return;
   BigDecimal n=amount(c,id,local);if(n==null)n=BigDecimal.ZERO;BigDecimal step=BigDecimal.ONE.scaleByPowerOfTen(place);if(p(c).getBoolean("minus"+id,false))step=step.negate();n=n.setScale(d,RoundingMode.HALF_UP).add(step).max(BigDecimal.ZERO).min(new BigDecimal("999999999999.999"));p(c).edit().putBoolean("local"+id,local).putString("amount"+id,n.toPlainString()).apply();render(c,id);}
  else if(a.equals("ft.fx.refresh")){if(!TravelNetworkPolicy.automatic(c)){android.widget.Toast.makeText(c,"Travel mode: refresh in app to approve mobile data",android.widget.Toast.LENGTH_LONG).show();return;}PendingResult pending=goAsync();EXEC.execute(()->{try{download(c);}catch(Exception e){new android.os.Handler(android.os.Looper.getMainLooper()).post(()->android.widget.Toast.makeText(c,"Rate unavailable; cached rate retained",android.widget.Toast.LENGTH_SHORT).show());}finally{refresh(c);pending.finish();}});}
 }
 private static void download(Context c)throws Exception{
  String b=base(c),t=target(c);if(b.equals(t))return;TravelNetworkPolicy.requireAutomatic(c);
  HttpURLConnection conn=(HttpURLConnection)new URL("https://api.frankfurter.dev/v2/rate/"+b.toLowerCase(Locale.ROOT)+"/"+t.toLowerCase(Locale.ROOT)).openConnection();try{conn.setConnectTimeout(4000);conn.setReadTimeout(4000);conn.setInstanceFollowRedirects(false);if(conn.getResponseCode()!=200)throw new IOException();ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=conn.getInputStream()){byte[] buf=new byte[1024];int n;while((n=in.read(buf))!=-1){TravelNetworkPolicy.requireAutomatic(c);out.write(buf,0,n);if(out.size()>8192)throw new IOException();}}JSONObject r=new JSONObject(out.toString("UTF-8"));BigDecimal value=number(r.optString("rate"));String date=r.optString("date");if(!b.equals(r.optString("base"))||!t.equals(r.optString("quote"))||value.signum()<=0||!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))throw new IOException();
  synchronized(LOCK){if(b.equals(base(c))&&t.equals(target(c)))p(c).edit().putString("rate",value.toPlainString()).putLong("updated",System.currentTimeMillis()).putString("date",date).apply();}
  }finally{conn.disconnect();}
 }
}
