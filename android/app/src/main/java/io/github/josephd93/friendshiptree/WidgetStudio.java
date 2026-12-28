package io.github.josephd93.friendshiptree;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import org.json.*;
import java.util.*;

final class WidgetStudio {
 static final String PREFIX="studio:";
 static final int[] ICONS={R.drawable.ql_studio_drink,R.drawable.ql_studio_urine,R.drawable.ql_studio_meal,R.drawable.ql_studio_snack,R.drawable.ql_studio_alcohol,R.drawable.ql_studio_caffeine,R.drawable.ql_studio_thirst,R.drawable.ql_studio_mood,R.drawable.ql_studio_energy,R.drawable.ql_studio_fatigue,R.drawable.ql_studio_soreness,R.drawable.ql_studio_stress,R.drawable.ql_studio_bowel,R.drawable.ql_studio_weight,R.drawable.ql_studio_medication,R.drawable.ql_studio_symptom,R.drawable.ql_studio_activity,R.drawable.ql_studio_note,R.drawable.ql_headache,R.drawable.ql_migraine};
 static int clamp(int n,int min,int max){return Math.max(min,Math.min(max,n));}
 static JSONObject config(Context c,int id){try{return new JSONObject(QuickLogWidget.prefs(c).getString(PREFIX+id,"{}"));}catch(Exception e){return new JSONObject();}}
 static boolean active(Context c,int id){return QuickLogWidget.prefs(c).contains(PREFIX+id);}
 static boolean owns(Context c,int id){for(int x:AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,QuickLogWidget.class)))if(x==id)return true;return false;}
 static JSONArray list(Context c)throws JSONException{
  JSONArray list=new JSONArray();AppWidgetManager m=AppWidgetManager.getInstance(c);
  for(int id:m.getAppWidgetIds(new ComponentName(c,QuickLogWidget.class))){Bundle b=m.getAppWidgetOptions(id);JSONObject obj=config(c,id);
   obj.put("id",id).put("keys",new JSONArray(QuickLogWidget.selected(c,id))).put("width",b.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,180)).put("height",b.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,140)).put("custom",active(c,id));list.put(obj);}
  return list;
 }
 static void save(Context c,int id,JSONObject input)throws Exception{
  if(!owns(c,id))throw new Exception("Widget no longer exists");
  JSONArray a=input.optJSONArray("keys");if(a==null||a.length()==0||a.length()>QuickLogWidget.KEYS.length)throw new Exception("Choose at least one action");
  ArrayList<String> keys=new ArrayList<>();for(int i=0;i<a.length();i++){String k=a.getString(i);if(QuickLogWidget.index(k)<0||keys.contains(k))throw new Exception("Unknown or duplicate action");keys.add(k);}
  String shape=input.optString("shape","system");if(!Arrays.asList("system","circle","rounded","square","none").contains(shape))throw new Exception("Invalid shape");
  JSONObject safe=new JSONObject().put("columns",clamp(input.optInt("columns",3),1,5)).put("rows",clamp(input.optInt("rows",2),1,5)).put("gap",clamp(input.optInt("gap",4),0,10)).put("size",clamp(input.optInt("size",70),35,90)).put("shape",shape);
  if(!QuickLogWidget.prefs(c).edit().putString(PREFIX+id,safe.toString()).putString("categories:"+id,android.text.TextUtils.join(",",keys)).putInt("page:"+id,0).commit())throw new Exception("Storage unavailable");
  QuickLogWidget.render(c,AppWidgetManager.getInstance(c),id);
 }
 static int dp(Context c,int n){return Math.round(n*c.getResources().getDisplayMetrics().density);}
 static Bitmap tile(Context c,int index,int ink,int edge,int gap,int size,String shape){
  // A square image stays circular/square even in a rectangular launcher cell.
  int pixels=clamp(dp(c,edge),24,192);Bitmap bitmap=Bitmap.createBitmap(pixels,pixels,Bitmap.Config.ARGB_8888);Canvas canvas=new Canvas(bitmap);
  float pad=Math.min(pixels*.22f,dp(c,gap)/2f),r=pixels/2f;Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
  paint.setColor(HomeWidgetTheme.tile(c));
  if("circle".equals(shape))canvas.drawCircle(r,r,r-pad,paint);
  else if(!"none".equals(shape)){float radius="square".equals(shape)?0:"rounded".equals(shape)?pixels*.18f:pixels*.28f;canvas.drawRoundRect(pad,pad,pixels-pad,pixels-pad,radius,radius,paint);}
  Drawable icon=c.getDrawable(ICONS[index]).mutate();if(index<18)icon.setTint(ink);
  int side=Math.max(8,Math.round((pixels-2*pad)*size/100f)),left=(pixels-side)/2;icon.setBounds(left,left,left+side,left+side);icon.draw(canvas);return bitmap;
 }
 static void render(Context c,AppWidgetManager m,int id){
  JSONObject cfg=config(c,id);ArrayList<String> keys=QuickLogWidget.selected(c,id);Bundle b=m.getAppWidgetOptions(id);
  int width=Math.max(48,b.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,180)-6),height=Math.max(32,b.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,140)-34);
  // Respect launcher constraints instead of rendering unusably tiny touch targets.
  int cols=Math.min(clamp(cfg.optInt("columns",3),1,5),Math.max(1,width/44)),rows=Math.min(clamp(cfg.optInt("rows",2),1,5),Math.max(1,height/44));
  int count=cols*rows,pages=Math.max(1,(keys.size()+count-1)/count),page=Math.floorMod(QuickLogWidget.prefs(c).getInt("page:"+id,0),pages);
  int edge=Math.min(width/cols,height/rows),ink=HomeWidgetTheme.readable(HomeWidgetTheme.wallpaper(c)?HomeWidgetTheme.accent(c):QuickLogWidget.prefs(c).getInt("ink",HomeWidgetTheme.text(c)),HomeWidgetTheme.tile(c));
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.quick_log_studio_widget);HomeWidgetTheme.root(c,v,R.id.ql_root);
  for(int view:new int[]{R.id.ql_title,R.id.ql_more,R.id.ql_settings})v.setTextColor(view,ink);
  v.setTextViewText(R.id.ql_more,pages>1?(page+1)+"/"+pages+" ›":"");v.setViewVisibility(R.id.ql_more,pages>1?View.VISIBLE:View.GONE);
  v.setOnClickPendingIntent(R.id.ql_settings,QuickLogWidget.launch(c,id,"settings"));v.setOnClickPendingIntent(R.id.ql_title,QuickLogWidget.launch(c,id,"settings"));
  Intent cycle=new Intent(c,QuickLogWidget.class).setAction("ft.quicklog.NEXT").setData(Uri.parse("ft-quicklog://next/"+id)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
  v.setOnClickPendingIntent(R.id.ql_more,PendingIntent.getBroadcast(c,0,cycle,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
  v.removeAllViews(R.id.ql_studio_grid);
  for(int row=0;row<rows;row++){RemoteViews line=new RemoteViews(c.getPackageName(),R.layout.quick_log_studio_row);
   for(int col=0;col<cols;col++){RemoteViews cell=new RemoteViews(c.getPackageName(),R.layout.quick_log_studio_cell);int n=page*count+row*cols+col;
    if(n<keys.size()){String key=keys.get(n);int i=QuickLogWidget.index(key);cell.setImageViewBitmap(R.id.ql_studio_cell,tile(c,i,ink,edge,cfg.optInt("gap",4),cfg.optInt("size",70),cfg.optString("shape","system")));cell.setContentDescription(R.id.ql_studio_cell,"Log "+QuickLogWidget.LABELS[i]);cell.setOnClickPendingIntent(R.id.ql_studio_cell,QuickLogWidget.launch(c,id,key));}
    else cell.setViewVisibility(R.id.ql_studio_cell,View.INVISIBLE);
    line.addView(R.id.ql_studio_row,cell);}
   v.addView(R.id.ql_studio_grid,line);}
  m.updateAppWidget(id,v);
 }
 static void feedback(Context c,View view,String kind){
  String mode=QuickLogWidget.prefs(c).getString("gesture-haptics","normal");if("off".equals(mode)||view==null)return;
  int tick=android.view.HapticFeedbackConstants.CLOCK_TICK,pulse=android.view.HapticFeedbackConstants.LONG_PRESS;
  view.performHapticFeedback("strong".equals(mode)?pulse:"soft".equals(mode)?tick:"tick".equals(kind)?tick:pulse);
 }
}
