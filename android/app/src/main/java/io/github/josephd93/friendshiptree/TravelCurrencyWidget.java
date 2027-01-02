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
 static int decimals(String c){try{return Math.max(0,Math.min(3,Currency.getInstance(c).getDefaultFractionDigits()));}catch(Exception e){return 2;}}
 private static String symbol(String c){try{return Currency.getInstance(c).getSymbol(Locale.UK);}catch(Exception e){return c;}}
 private static BigDecimal number(String s){try{return new BigDecimal(s);}catch(Exception e){return BigDecimal.ZERO;}}
 private static BigDecimal rate(Context c){return number(p(c).getString("rate","0"));}
 static String base(Context c){return p(c).getString("base","GBP");}
 static String target(Context c){String z=TimeZone.getDefault().getID();String fallback=z.equals("Asia/Ho_Chi_Minh")||z.equals("Asia/Saigon")?"VND":z.equals("Asia/Bangkok")?"THB":"EUR";return p(c).getString("target",fallback);}
 private static long updated(Context c){return p(c).getLong("updated",0);}
 static void sync(Context c,String base,String target,String rate,long updated,String date,String homeInk,String localInk){
  synchronized(LOCK){SharedPreferences s=p(c);base=code(base,"GBP");target=code(target,"EUR");
  boolean changed=!base.equals(base(c))||!target.equals(target(c));
  SharedPreferences.Editor ed=s.edit().putString("base",base).putString("target",target).putString("homeInk",homeInk).putString("localInk",localInk);
  if(!base.equals(base(c)))ed.putString("thirdRate","0").putLong("thirdUpdated",0);
  if(changed||updated>0&&updated>=updated(c))ed.putString("rate",rate).putLong("updated",updated).putString("date",date);
  ed.apply();}
  refresh(c);
 }
 static String third(Context c){String v=p(c).getString("third","");return v.equals(base(c))||v.equals(target(c))?"":v;}
 static BigDecimal thirdRate(Context c){return number(p(c).getString("thirdRate","0"));}
 static void syncThird(Context c,String third,String value,long updated,String ink){
  synchronized(LOCK){SharedPreferences s=p(c);String next=code(third,"");boolean changed=!next.equals(s.getString("third",""))||!base(c).equals(s.getString("thirdBase",""));
   SharedPreferences.Editor ed=s.edit().putString("third",next).putString("thirdBase",base(c)).putString("thirdInk",ink);
   if(changed||updated>0&&updated>=s.getLong("thirdUpdated",0))ed.putString("thirdRate",value).putLong("thirdUpdated",updated);
   ed.apply();
  }refresh(c);
 }
 private static BigDecimal thirdAmount(Context c,BigDecimal home){BigDecimal r=thirdRate(c);return home==null||r.signum()<=0?null:home.multiply(r);}
 private static int thirdInk(Context c){try{return Color.parseColor(p(c).getString("thirdInk","#A4B5C1"));}catch(Exception e){return Color.WHITE;}}
 static JSONObject snapshot(Context c){synchronized(LOCK){JSONObject o=new JSONObject();try{o.put("base",base(c));o.put("quote",target(c));o.put("rate",rate(c).doubleValue());o.put("updated",updated(c));o.put("date",p(c).getString("date",""));}catch(Exception ignored){}return o;}}
 static BigDecimal amount(Context c,int id,boolean local){
  SharedPreferences s=p(c);boolean sourceLocal=s.getBoolean("local"+id,true);BigDecimal a=number(s.getString("amount"+id,"0"));
  BigDecimal r=base(c).equals(target(c))?BigDecimal.ONE:rate(c);
  if(local==sourceLocal)return a;if(r.signum()<=0)return null;
  return local?a.multiply(r):a.divide(r,12,RoundingMode.HALF_UP);
 }
 static boolean validId(Context c,int id){AppWidgetProviderInfo info=AppWidgetManager.getInstance(c).getAppWidgetInfo(id);return info!=null&&(new ComponentName(c,TravelCurrencyWidget.class).equals(info.provider)||TravelWidgetStack.isStack(c,id));}
 static boolean sourceLocal(Context c,int id){return p(c).getBoolean("local"+id,true);}
 static boolean setAmount(Context c,int id,boolean local,BigDecimal amount){
  if(!validId(c,id)||amount==null||amount.signum()<0||amount.compareTo(new BigDecimal("999999999999.999"))>0)return false;
  int d=decimals(local?target(c):base(c));if(amount.stripTrailingZeros().scale()>d)return false;
  p(c).edit().putBoolean("local"+id,local).putString("amount"+id,amount.toPlainString()).apply();render(c,id);return true;
 }
 static void clear(Context c,int id){p(c).edit().remove("amount"+id).remove("local"+id).remove("minus"+id).apply();}
 private static PendingIntent keyboard(Context c,int id){return keyboard(c,id,null);}
 private static PendingIntent keyboard(Context c,int id,Boolean local){
  Intent i=new Intent(c,TravelAmountActivity.class).setData(Uri.parse("ft-amount://"+id+"/"+(local==null?"default":local?"local":"home"))).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
  if(local!=null)i.putExtra("local",local.booleanValue());
  return PendingIntent.getActivity(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 private static int ink(Context c,boolean local){try{return Color.parseColor(p(c).getString(local?"localInk":"homeInk",local?"#719FDD":"#43BFA5"));}catch(Exception e){return Color.WHITE;}}
 private static PendingIntent action(Context c,int id,String action,boolean local,int place){
  Intent i=new Intent(c,TravelCurrencyWidget.class).setAction("ft.fx."+action).setData(Uri.parse("ft-fx://"+id+"/"+action+"/"+local+"/"+place)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id).putExtra("local",local).putExtra("place",place);
  return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 static PendingIntent launch(Context c){return PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 private static void sep(Context c,RemoteViews v,int row,String value,int color){RemoteViews x=new RemoteViews(c.getPackageName(),R.layout.travel_widget_separator);x.setTextViewText(R.id.travel_separator,value);x.setTextColor(R.id.travel_separator,color);v.addView(row,x);}
 // Shared column geometry keeps units/tens/hundreds aligned; missing minor units are blank, never zero dials.
 private static int wholePlaces(String code,BigDecimal amount){
  int minimum=Arrays.asList("VND","IDR","KHR","LAK","IRR","UZS").contains(code)?7:Arrays.asList("JPY","KRW","HUF","CLP","COP").contains(code)?5:4;
  return Math.min(12,Math.max(minimum,amount==null?1:amount.max(BigDecimal.ZERO).setScale(decimals(code),RoundingMode.HALF_UP).toBigInteger().toString().length()));
 }
 private static void bank(Context c,RemoteViews v,int id,boolean local,int whole,int fractional){
  String code=local?target(c):base(c);int d=decimals(code),row=local?R.id.travel_fx_local:R.id.travel_fx_home,color=HomeWidgetTheme.readable(HomeWidgetTheme.wallpaper(c)?(local?HomeWidgetTheme.accent(c):HomeWidgetTheme.text(c)):ink(c,local),HomeWidgetTheme.tile(c));
  BigDecimal value=amount(c,id,local);BigDecimal n=value==null?BigDecimal.ZERO:value.max(BigDecimal.ZERO).setScale(d,RoundingMode.HALF_UP);
  int ownWhole=wholePlaces(code,value);String digits=n.movePointRight(d).toBigInteger().toString();
  v.removeAllViews(row);
  RemoteViews currency=new RemoteViews(c.getPackageName(),R.layout.travel_widget_symbol);currency.setTextViewText(R.id.travel_symbol,symbol(code));currency.setTextColor(R.id.travel_symbol,color);v.addView(row,currency);
  for(int i=whole-1;i>=-fractional;i--){
   if(i==-1)sep(c,v,row,d>0?".":"",0xff8495a3);
   else if(i>=0&&i!=whole-1&&(i+1)%3==0)sep(c,v,row,i+1<ownWhole?",":"",0xff8495a3);
   boolean visible=i<ownWhole&&i>=-d;
   RemoteViews x=new RemoteViews(c.getPackageName(),R.layout.travel_widget_digit);
   HomeWidgetTheme.tint(x,R.id.travel_digit,HomeWidgetTheme.tile(c));
   if(!visible)x.setViewVisibility(R.id.travel_digit,android.view.View.INVISIBLE);
   else{int pos=i+d;char cell=pos<digits.length()?digits.charAt(digits.length()-1-pos):'0';
    x.setTextViewText(R.id.travel_digit,value==null?"–":String.valueOf(cell));x.setTextColor(R.id.travel_digit,i<0||(i>0&&n.compareTo(BigDecimal.TEN.pow(i))<0)?HomeWidgetTheme.readable(HomeWidgetTheme.muted(c),HomeWidgetTheme.tile(c)):color);
    x.setOnClickPendingIntent(R.id.travel_digit,action(c,id,"digit",local,i));}
   v.addView(row,x);
  }
 }
 // The mini layout is a local-only reference/conversion; resize restores all controls.
 private static boolean compact(Context c,int id){
  Bundle options=AppWidgetManager.getInstance(c).getAppWidgetOptions(id);
  return !TravelWidgetStack.isStack(c,id)&&(HomeWidgetTheme.widgetWidth(c,options,300)<260||HomeWidgetTheme.widgetHeight(c,options,150)<112);
 }
 private static String miniText(String code,BigDecimal value){
  if(value==null)return symbol(code)+" —";
  java.text.NumberFormat format=java.text.NumberFormat.getNumberInstance(Locale.UK);
  format.setGroupingUsed(true);format.setMinimumFractionDigits(0);format.setMaximumFractionDigits(decimals(code));format.setRoundingMode(RoundingMode.HALF_UP);
  return symbol(code)+" "+format.format(value);
 }
 private static void renderMini(Context c,int id){
  boolean three=!third(c).isEmpty();
  RemoteViews v=new RemoteViews(c.getPackageName(),three?R.layout.travel_currency_three_mini_widget:R.layout.travel_currency_mini_widget);
  HomeWidgetTheme.root(c,v,R.id.travel_fx_mini_root);
  boolean reference=!p(c).contains("amount"+id);
  BigDecimal r=base(c).equals(target(c))?BigDecimal.ONE:rate(c);
  BigDecimal local=reference?(r.signum()>0?r:null):amount(c,id,true);
  BigDecimal home=reference?BigDecimal.ONE:amount(c,id,false);
  int[] ids={R.id.travel_fx_mini_local,R.id.travel_fx_mini_home};
  String[] codes={target(c),base(c)};
  BigDecimal[] values={local,home};
  for(int i=0;i<2;i++){
   boolean isLocal=i==0;
   v.setTextViewText(ids[i],miniText(codes[i],values[i]));
   v.setTextColor(ids[i],HomeWidgetTheme.readable(HomeWidgetTheme.wallpaper(c)?(isLocal?HomeWidgetTheme.accent(c):HomeWidgetTheme.text(c)):ink(c,isLocal),HomeWidgetTheme.bg(c)));
   v.setContentDescription(ids[i],codes[i]+" "+(values[i]==null?"rate unavailable":miniText(codes[i],values[i]))+"; "+(reference?"reference conversion; ":"")+"tap to enter amount");
   v.setOnClickPendingIntent(ids[i],keyboard(c,id,isLocal));
  }
  if(three){BigDecimal value=thirdAmount(c,home);v.setTextViewText(R.id.travel_fx_mini_third,miniText(third(c),value));v.setTextColor(R.id.travel_fx_mini_third,HomeWidgetTheme.readable(HomeWidgetTheme.wallpaper(c)?HomeWidgetTheme.text(c):thirdInk(c),HomeWidgetTheme.bg(c)));v.setContentDescription(R.id.travel_fx_mini_third,third(c)+" converted amount");}
  AppWidgetManager.getInstance(c).updateAppWidget(id,v);
 }
 static void render(Context c,int id){
  if(!validId(c,id)||!TravelWidgetStack.shows(c,id,false))return;
  if(compact(c,id)){renderMini(c,id);return;}
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.travel_currency_widget);
  HomeWidgetTheme.root(c,v,R.id.travel_fx_root);HomeWidgetTheme.foreground(c,v,R.id.travel_fx_pair,R.id.travel_fx_stack,R.id.travel_fx_reset,R.id.travel_fx_keyboard,R.id.travel_fx_settings,R.id.travel_fx_status);
  v.setTextViewText(R.id.travel_fx_pair,target(c)+" ↔ "+base(c)+(third(c).isEmpty()?"":" ↔ "+third(c)));long age=System.currentTimeMillis()-(third(c).isEmpty()?updated(c):Math.min(updated(c),p(c).getLong("thirdUpdated",0)));
  v.setTextColor(R.id.travel_fx_refresh,updated(c)==0||age>=604800000L?0xffe05b57:age>=86400000L?0xffe6ab37:0xff36b96f);
  boolean subtract=p(c).getBoolean("minus"+id,false);
  v.setTextViewText(R.id.travel_fx_direction,subtract?"−":"+");v.setTextColor(R.id.travel_fx_direction,subtract?HomeWidgetTheme.readable(0xffe6ab37,HomeWidgetTheme.bg(c)):HomeWidgetTheme.accent(c));v.setContentDescription(R.id.travel_fx_direction,subtract?"Subtract on digit tap; switch to add":"Add on digit tap; switch to subtract");
  v.setViewVisibility(R.id.travel_fx_status,third(c).isEmpty()?android.view.View.GONE:android.view.View.VISIBLE);if(!third(c).isEmpty()){v.setTextViewText(R.id.travel_fx_status,third(c)+" · "+miniText(third(c),thirdAmount(c,amount(c,id,false))));v.setTextColor(R.id.travel_fx_status,HomeWidgetTheme.readable(HomeWidgetTheme.wallpaper(c)?HomeWidgetTheme.text(c):thirdInk(c),HomeWidgetTheme.bg(c)));}
  v.setOnClickPendingIntent(R.id.travel_fx_refresh,action(c,id,"refresh",true,0));v.setOnClickPendingIntent(R.id.travel_fx_direction,action(c,id,"direction",true,0));v.setOnClickPendingIntent(R.id.travel_fx_settings,launch(c));v.setOnClickPendingIntent(R.id.travel_fx_pair,null);v.setOnClickPendingIntent(R.id.travel_fx_reset,action(c,id,"reset",true,0));v.setOnClickPendingIntent(R.id.travel_fx_keyboard,keyboard(c,id));TravelWidgetStack.bind(c,v,id,R.id.travel_fx_stack,false);
  int whole=Math.max(wholePlaces(target(c),amount(c,id,true)),wholePlaces(base(c),amount(c,id,false)));int fractional=Math.max(decimals(target(c)),decimals(base(c)));
  bank(c,v,id,true,whole,fractional);bank(c,v,id,false,whole,fractional);AppWidgetManager.getInstance(c).updateAppWidget(id,v);
 }
 static void refresh(Context c){for(int id:AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,TravelCurrencyWidget.class)))render(c,id);for(int id:TravelWidgetStack.ids(c))if(TravelWidgetStack.shows(c,id,false))render(c,id);}
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){for(int id:ids)render(c,id);}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){render(c,id);}
 @Override public void onDeleted(Context c,int[] ids){for(int id:ids)clear(c,id);}
 @Override public void onReceive(Context c,Intent in){super.onReceive(c,in);String a=in.getAction();int id=in.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);if(id<0||a==null||!validId(c,id)||!TravelWidgetStack.shows(c,id,false))return;
  if(a.equals("ft.fx.reset")){clear(c,id);render(c,id);}
  else if(a.equals("ft.fx.direction")){p(c).edit().putBoolean("minus"+id,!p(c).getBoolean("minus"+id,false)).apply();render(c,id);}
  else if(a.equals("ft.fx.digit")){boolean local=in.getBooleanExtra("local",true);int place=in.getIntExtra("place",0),d=decimals(local?target(c):base(c));if(place< -d||place>11)return;
   BigDecimal n=amount(c,id,local);if(n==null)n=BigDecimal.ZERO;BigDecimal step=BigDecimal.ONE.scaleByPowerOfTen(place);if(p(c).getBoolean("minus"+id,false))step=step.negate();n=n.setScale(d,RoundingMode.HALF_UP).add(step).max(BigDecimal.ZERO).min(new BigDecimal("999999999999.999"));p(c).edit().putBoolean("local"+id,local).putString("amount"+id,n.toPlainString()).apply();render(c,id);}
  else if(a.equals("ft.fx.refresh")){if(!TravelNetworkPolicy.automatic(c)){android.widget.Toast.makeText(c,"Travel mode: refresh in app to approve mobile data",android.widget.Toast.LENGTH_LONG).show();return;}PendingResult pending=goAsync();EXEC.execute(()->{try{download(c);if(!third(c).isEmpty())downloadThird(c);}catch(Exception e){new android.os.Handler(android.os.Looper.getMainLooper()).post(()->android.widget.Toast.makeText(c,"Rate unavailable; cached rate retained",android.widget.Toast.LENGTH_SHORT).show());}finally{refresh(c);pending.finish();}});}
 }
 private static void downloadThird(Context c)throws Exception{
  String b=base(c),t=third(c);if(t.isEmpty()||b.equals(t))return;TravelNetworkPolicy.requireAutomatic(c);
  HttpURLConnection conn=(HttpURLConnection)new URL("https://api.frankfurter.dev/v2/rate/"+b.toLowerCase(Locale.ROOT)+"/"+t.toLowerCase(Locale.ROOT)).openConnection();
  try{conn.setConnectTimeout(4000);conn.setReadTimeout(4000);conn.setInstanceFollowRedirects(false);if(conn.getResponseCode()!=200)throw new IOException();ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=conn.getInputStream()){byte[] buf=new byte[1024];int n;while((n=in.read(buf))!=-1){TravelNetworkPolicy.requireAutomatic(c);out.write(buf,0,n);if(out.size()>8192)throw new IOException();}}
   JSONObject r=new JSONObject(out.toString("UTF-8"));BigDecimal value=number(r.optString("rate"));if(!b.equals(r.optString("base"))||!t.equals(r.optString("quote"))||value.signum()<=0||!r.optString("date").matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))throw new IOException();
   synchronized(LOCK){if(b.equals(base(c))&&t.equals(third(c)))p(c).edit().putString("thirdRate",value.toPlainString()).putLong("thirdUpdated",System.currentTimeMillis()).apply();}
  }finally{conn.disconnect();}
 }
 private static void download(Context c)throws Exception{
  String b=base(c),t=target(c);if(b.equals(t))return;TravelNetworkPolicy.requireAutomatic(c);
  HttpURLConnection conn=(HttpURLConnection)new URL("https://api.frankfurter.dev/v2/rate/"+b.toLowerCase(Locale.ROOT)+"/"+t.toLowerCase(Locale.ROOT)).openConnection();try{conn.setConnectTimeout(4000);conn.setReadTimeout(4000);conn.setInstanceFollowRedirects(false);if(conn.getResponseCode()!=200)throw new IOException();ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=conn.getInputStream()){byte[] buf=new byte[1024];int n;while((n=in.read(buf))!=-1){TravelNetworkPolicy.requireAutomatic(c);out.write(buf,0,n);if(out.size()>8192)throw new IOException();}}JSONObject r=new JSONObject(out.toString("UTF-8"));BigDecimal value=number(r.optString("rate"));String date=r.optString("date");if(!b.equals(r.optString("base"))||!t.equals(r.optString("quote"))||value.signum()<=0||!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))throw new IOException();
  synchronized(LOCK){if(b.equals(base(c))&&t.equals(target(c)))p(c).edit().putString("rate",value.toPlainString()).putLong("updated",System.currentTimeMillis()).putString("date",date).apply();}
  }finally{conn.disconnect();}
 }
}
