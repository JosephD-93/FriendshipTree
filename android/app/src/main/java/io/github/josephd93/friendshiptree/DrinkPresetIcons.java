package io.github.josephd93.friendshiptree;
import android.graphics.*;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.content.Context;
import androidx.core.graphics.PathParser;
import org.json.JSONObject;

// Same mug, glass and container silhouettes and size symbols as the web picker.
final class DrinkPresetIcons {
 static final String[] KEYS={"coffee","tea","juice","fizzy","water"};
 static final String[] NAMES={"Coffee","Tea","Juice","Soft drink","Water"};
 static final int[][] VOLUMES={{150,250,350},{150,250,350},{150,250,350},{150,330,500},{250,500,750}};
 static final String[] COLOURS={"#997454","#779966","#E5A04D","#819FAE","#78A7C8"};
 static final String[] ROLES={"social","routine","accent","health","work"};
 static int color(JSONObject palette,String key,String fallback){try{return Color.parseColor(palette.optString(key,fallback));}catch(Exception e){return Color.parseColor(fallback);}}
 static JSONObject json(String text){try{return new JSONObject(text);}catch(Exception e){return new JSONObject();}}
 static JSONObject preset(Context c,int k,int s){
  JSONObject data=json(QuickLogWidget.prefs(c).getString("drink-presets","{}"));
  JSONObject row=data.optJSONArray(KEYS[k])==null?null:data.optJSONArray(KEYS[k]).optJSONObject(s);
  JSONObject out=new JSONObject();
  try{double ml=row==null?VOLUMES[k][s]:row.optDouble("ml",VOLUMES[k][s]);out.put("ml",Double.isFinite(ml)&&ml>=1&&ml<=10000?ml:VOLUMES[k][s]);
   if(row!=null){String[] fields={"kcal","mg","sugar"};int[] max={10000,2000,1000};for(int i=0;i<fields.length;i++){double v=row.optDouble(fields[i],-1);if(Double.isFinite(v)&&v>=0&&v<=max[i])out.put(fields[i],v);}
   String note=row.optString("note","");if(!note.isEmpty())out.put("note",note.substring(0,Math.min(2000,note.length())));}
  }catch(Exception ignored){}return out;
 }
 static void path(Canvas c,Paint p,String d,int color,int alpha,boolean stroke,float width){
  Path shape=PathParser.createPathFromPathData(d);if(shape==null)return;
  p.setColor(color);p.setAlpha(alpha);p.setStyle(stroke?Paint.Style.STROKE:Paint.Style.FILL);p.setStrokeWidth(width);p.setStrokeJoin(Paint.Join.ROUND);p.setStrokeCap(Paint.Cap.ROUND);c.drawPath(shape,p);
 }
 static void contour(Canvas c,Paint p,String d,int color,int alpha){path(c,p,d,color,alpha,false,0);path(c,p,d,color,255,true,2);}
 static Drawable icon(Context context,int key,int size,int dp){
  JSONObject pal=json(QuickLogWidget.prefs(context).getString("drink-palette","{}"));String mode=pal.optString("habitIconMode","original");
  int color=mode.equals("monochrome")?color(pal,"text","#CBD5E1"):mode.equals("theme")?color(pal,ROLES[key],COLOURS[key]):Color.parseColor(COLOURS[key]);
  int light=color(pal,"surface","#F3EEE8"),green=mode.equals("original")?Color.parseColor("#779966"):color;
  int w=Math.round(dp*context.getResources().getDisplayMetrics().density),h=Math.round(w*56f/64f);
  Bitmap b=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);Canvas c=new Canvas(b);c.scale(w/64f,h/56f);Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);int n=size+1;
  if(key<2){
   path(c,p,"M49 13H54Q63 13 60 23Q58 30 49 30",color,255,true,2.3f);
   contour(c,p,"M9 9H50V33Q50 45 38 45H21Q9 45 9 33Z",color,33);
   for(int j=0;j<n;j++){c.save();c.translate(29+(j-(n-1)/2f)*12,(n==3&&j==1?28:35)-7);c.rotate(30);
    if(key==0){p.setStyle(Paint.Style.FILL);p.setColor(color);c.drawOval(-5.3f,-8.8f,5.3f,8.8f,p);path(c,p,"M0 -7Q-3.5 -3 0 0T0 7",light,255,true,1.3f);}
    else {path(c,p,"M0 9Q-12 -1 0 -11Q12 0 0 9Z",color,255,false,0);path(c,p,"M0 7V-8",light,255,true,1.1f);}c.restore();}
  }else if(key==3){
   path(c,p,"M38 30L43 9L53 4",color,255,true,3);
   if(n<3){int top=n==1?21:11;p.setColor(color);p.setAlpha(115);p.setStyle(Paint.Style.FILL);c.drawRoundRect(20,top,44,46,4,4,p);p.setAlpha(255);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2);c.drawRoundRect(20,top,44,46,4,4,p);path(c,p,"M21 "+(top+4)+"H43M21 41H43",color,255,true,1.4f);}
   else{contour(c,p,"M27 9H37V17Q45 22 45 29V41Q45 46 40 46H24Q19 46 19 41V29Q19 22 27 17Z",color,115);p.setColor(color);p.setStyle(Paint.Style.FILL);c.drawRoundRect(26,4,38,10,1.5f,1.5f,p);path(c,p,"M20 29H44M20 38H44",color,255,true,1.3f);}
  }else{
   if(key==2)path(c,p,"M42 36L47 8L56 4",color,255,true,3);
   contour(c,p,"M9 12H54L49 46H14Z",color,33);
   for(int j=0;j<n;j++){c.save();c.translate(32+(j-(n-1)/2f)*12,n==3&&j==1?28:35);
    if(key==2){p.setColor(color);p.setStyle(Paint.Style.FILL);c.drawCircle(0,0,7.2f,p);path(c,p,"M0 -7Q0 -13 7 -10Q6 -7 0 -7",green,255,false,0);p.setColor(light);p.setStyle(Paint.Style.FILL);c.drawCircle(-2.5f,-2,1,p);}
    else path(c,p,"M0 -10C-2 -5 -7 0 -6 4C-5 12 5 12 6 4C7 0 2 -5 0 -10Z",color,255,false,0);c.restore();}
  }
  BitmapDrawable d=new BitmapDrawable(context.getResources(),b);d.setBounds(0,0,w,h);return d;
 }
}
