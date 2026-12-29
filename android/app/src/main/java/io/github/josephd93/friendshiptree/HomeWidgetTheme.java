package io.github.josephd93.friendshiptree;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.widget.RemoteViews;

// Shared palette for the task, currency, data and travel stack widgets.
final class HomeWidgetTheme {
 static SharedPreferences prefs(Context c){return c.getSharedPreferences("ft_home_widget_theme",0);}
 static boolean wallpaper(Context c){return Build.VERSION.SDK_INT>=31&&"wallpaper".equals(prefs(c).getString("mode","app"));}
 static boolean night(Context c){return (c.getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;}
 static int app(Context c,String key,int fallback){try{return Color.parseColor(prefs(c).getString(key,""));}catch(Exception e){return fallback;}}
 static int bg(Context c){return wallpaper(c)?c.getColor(night(c)?android.R.color.system_neutral1_900:android.R.color.system_neutral1_50):app(c,"bg",0xff142330);}
 static int tile(Context c){return wallpaper(c)?c.getColor(night(c)?android.R.color.system_neutral2_800:android.R.color.system_neutral2_100):app(c,"tile",0xff223746);}
 static int text(Context c){return wallpaper(c)?c.getColor(night(c)?android.R.color.system_neutral1_100:android.R.color.system_neutral1_900):app(c,"text",0xffe8f1f5);}
 static int accent(Context c){return wallpaper(c)?c.getColor(night(c)?android.R.color.system_accent1_200:android.R.color.system_accent1_700):app(c,"accent",0xff43bfa5);}
 // The launcher reports minimum height in landscape and maximum height in portrait.
 static int widgetWidth(Context c,android.os.Bundle options,int fallback){boolean landscape=c.getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;int key=landscape?options.getInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH,0):options.getInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,0);return key>0?key:fallback;}
 static int widgetHeight(Context c,android.os.Bundle options,int fallback){boolean landscape=c.getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;int min=options.getInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,fallback),max=options.getInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,min);return landscape?min:max;}
 static int dp(Context c,int n){return Math.round(n*c.getResources().getDisplayMetrics().density);}
 static int muted(Context c){return blend(text(c),bg(c),0.30);}
 static int blend(int a,int b,double t){return Color.rgb((int)(Color.red(a)*(1-t)+Color.red(b)*t),(int)(Color.green(a)*(1-t)+Color.green(b)*t),(int)(Color.blue(a)*(1-t)+Color.blue(b)*t));}
 static double lum(int c){double[] v={Color.red(c)/255.0,Color.green(c)/255.0,Color.blue(c)/255.0};for(int i=0;i<3;i++)v[i]=v[i]<=.04045?v[i]/12.92:Math.pow((v[i]+.055)/1.055,2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];}
 static int readable(int ink,int base){double a=lum(ink),b=lum(base);if((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5)return ink;return b>.179?Color.BLACK:Color.WHITE;}
 static void tint(RemoteViews v,int id,int color){if(Build.VERSION.SDK_INT>=31)v.setColorStateList(id,"setBackgroundTintList",ColorStateList.valueOf(color));}
 static void root(Context c,RemoteViews v,int id){v.setInt(id,"setBackgroundColor",bg(c));tint(v,id,bg(c));}
 static void foreground(Context c,RemoteViews v,int... ids){for(int id:ids)v.setTextColor(id,text(c));}
 static void save(Context c,String mode,String bg,String tile,String text,String accent,boolean force){
  SharedPreferences p=prefs(c);String m="wallpaper".equals(mode)?"wallpaper":"app";
  if(!force&&p.getInt("renderer",0)==3&&m.equals(p.getString("mode",""))&&bg.equals(p.getString("bg",""))&&tile.equals(p.getString("tile",""))&&text.equals(p.getString("text",""))&&accent.equals(p.getString("accent","")))return;
  p.edit().putInt("renderer",3).putString("mode",m).putString("bg",bg).putString("tile",tile).putString("text",text).putString("accent",accent).apply();
  try{TaskWidgetProvider.refresh(c);}catch(Exception e){android.util.Log.e("FTWidgetTheme","Tasks refresh",e);}try{TravelCurrencyWidget.refresh(c);}catch(Exception e){android.util.Log.e("FTWidgetTheme","Currency refresh",e);}try{TravelDataHomeWidget.refresh(c);}catch(Exception e){android.util.Log.e("FTWidgetTheme","Data refresh",e);}try{QuickLogWidget.refresh(c);}catch(Exception e){android.util.Log.e("FTWidgetTheme","Quick log refresh",e);}
  android.appwidget.AppWidgetManager manager=android.appwidget.AppWidgetManager.getInstance(c);for(int id:manager.getAppWidgetIds(new android.content.ComponentName(c,HealthWidgetProvider.class)))HealthWidgetProvider.render(c,manager,id);
 }
}
