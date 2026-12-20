package io.github.josephd93.friendshiptree;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import org.json.*;
import java.time.Instant;
import java.util.*;

public final class ExerciseControls extends AppWidgetProvider {
 static final String CHANNEL="ft-exercise-controls",ACTION="ft.exercise.CONTROL";
 static final int NOTIFICATION_ID=59171, MAX_PENDING=1000;
 static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("ft_exercise_controls",Context.MODE_PRIVATE);}
 static synchronized JSONObject state(Context c)throws JSONException{return new JSONObject(prefs(c).getString("state","{}"));}
 static synchronized JSONArray queue(Context c)throws JSONException{return new JSONArray(prefs(c).getString("queue","[]"));}
 static boolean active(JSONObject s){return s.has("token")&&s.optLong("expiresAt")>System.currentTimeMillis();}
 static void commit(Context c,JSONObject s,JSONArray q)throws Exception{if(!prefs(c).edit().putString("state",s.toString()).putString("queue",q.toString()).commit())throw new Exception("Workout storage unavailable");}
 static JSONObject row(JSONObject s)throws JSONException{return s.getJSONArray("templates").getJSONObject(s.getInt("index"));}
 static boolean gym(JSONObject s){return "strength".equals(s.optString("type"));}
 static void channel(Context c){NotificationManager m=c.getSystemService(NotificationManager.class);NotificationChannel ch=new NotificationChannel(CHANNEL,"Active workout controls",NotificationManager.IMPORTANCE_LOW);ch.setDescription("Optional quick gym and climbing logging");ch.setShowBadge(false);ch.setLockscreenVisibility(Notification.VISIBILITY_SECRET);m.createNotificationChannel(ch);}
 static boolean canNotify(Context c){channel(c);NotificationManager m=c.getSystemService(NotificationManager.class);return m.areNotificationsEnabled()&&m.getNotificationChannel(CHANNEL).getImportance()!=NotificationManager.IMPORTANCE_NONE;}
 static synchronized void start(Context c,JSONObject cfg)throws Exception{
  JSONObject prior=state(c);if(active(prior))throw new Exception("Finish the current workout controls first");
  JSONArray templates=cfg.getJSONArray("templates");String type=cfg.getString("type");if(!Arrays.asList("strength","climb").contains(type)||templates.length()<1||templates.length()>12||cfg.toString().length()>50000)throw new Exception("Invalid workout configuration");
  long now=System.currentTimeMillis(),start=templates.getJSONObject(0).getLong("startMs");if(start>now||start<now-12*3600000L)throw new Exception("Choose a current workout");
  for(int i=0;i<templates.length();i++){JSONObject r=templates.getJSONObject(i);if(!type.equals(r.getString("type"))||r.getLong("startMs")!=start||!r.getJSONArray("sessionKeys").toString().equals(templates.getJSONObject(0).getJSONArray("sessionKeys").toString()))throw new Exception("Different workout sessions");
   if("strength".equals(type)){String load=r.getString("loadType");double kg=r.isNull("kg")?0:r.getDouble("kg");int reps=r.getInt("reps");if(r.getString("name").trim().isEmpty()||!Arrays.asList("external","assisted","bodyweight").contains(load)||kg<0||kg>1000||reps<1||reps>500)throw new Exception("Invalid set");}
   else if(cfg.getJSONArray("grades").length()<1||cfg.getJSONArray("grades").length()>50||!Arrays.asList("V","Font","French").contains(r.getString("system")))throw new Exception("Invalid climbing grade");
  }
  double step=cfg.optDouble("step",2.5);if(!Double.isFinite(step)||step<=0||step>50)throw new Exception("Invalid weight increment");
  JSONObject s=new JSONObject();s.put("token",UUID.randomUUID().toString());s.put("revision",0);s.put("expiresAt",now+6*3600000L);s.put("type",type);s.put("templates",templates);s.put("grades",cfg.optJSONArray("grades"));s.put("step",step);int rest=cfg.optInt("restSeconds",0);if(rest<0||rest>600)throw new Exception("Invalid rest duration");s.put("restSeconds",rest);s.put("index",0);s.put("count",0);s.put("sends",0);s.put("last","");s.put("notification",canNotify(c));commit(c,s,queue(c));render(c);
 }
 static synchronized JSONArray claimQueue(Context c)throws Exception{JSONObject s=state(c);JSONArray q=queue(c);if(s.has("undoId")){s.remove("undoId");commit(c,s,q);try{render(c);}catch(Exception e){android.util.Log.w("FTExercise","Refresh after queue claim",e);}}return q;}
 static synchronized void acknowledge(Context c,JSONArray ids)throws Exception{HashSet<String> done=new HashSet<>();for(int i=0;i<ids.length();i++)done.add(ids.getString(i));JSONArray next=new JSONArray(),old=queue(c);for(int i=0;i<old.length();i++){JSONObject r=old.getJSONObject(i);if(!done.contains(r.getString("id")))next.put(r);}commit(c,state(c),next);}
 static synchronized void finish(Context c)throws Exception{commit(c,new JSONObject(),queue(c));render(c);}
 static synchronized void show(Context c)throws Exception{JSONObject s=state(c);if(!active(s))throw new Exception("No active workout controls");if(!canNotify(c))throw new Exception("Enable workout notifications in Android settings");s.put("notification",true);commit(c,s,queue(c));render(c);}
 static PendingIntent open(Context c){Intent i=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);return PendingIntent.getActivity(c,59172,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static PendingIntent action(Context c,JSONObject s,String name){Intent i=new Intent(c,ExerciseControls.class).setAction(ACTION).setData(Uri.parse("ft-exercise://action/"+s.optString("token")+"/"+s.optLong("revision")+"/"+name)).putExtra("token",s.optString("token")).putExtra("revision",s.optLong("revision")).putExtra("control",name);return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static String weight(JSONObject r){return "bodyweight".equals(r.optString("loadType"))?"Bodyweight":String.format(Locale.UK,"%s kg",java.math.BigDecimal.valueOf(r.optDouble("kg",0)).stripTrailingZeros().toPlainString())+("assisted".equals(r.optString("loadType"))?" assist":"");}
 static RemoteViews view(Context c,JSONObject s,boolean widget)throws JSONException{
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.exercise_controls);
  if(widget){for(int id:new int[]{R.id.ex_title,R.id.ex_status,R.id.ex_value_a,R.id.ex_value_b,R.id.ex_prev,R.id.ex_next,R.id.ex_a_minus,R.id.ex_a_plus,R.id.ex_b_minus,R.id.ex_b_plus,R.id.ex_save,R.id.ex_other,R.id.ex_finish,R.id.ex_undo,R.id.ex_rest_target,R.id.ex_rest_clock,R.id.ex_rest_skip})v.setTextColor(id,0xffe1ece6);v.setInt(R.id.ex_root,"setBackgroundColor",0xff23312d);}
  v.setOnClickPendingIntent(R.id.ex_title,open(c));
  if(!active(s)){v.setTextViewText(R.id.ex_title,"Exercise controls");v.setTextViewText(R.id.ex_status,"Start in FriendshipTree");for(int id:new int[]{R.id.ex_navigation,R.id.ex_adjust_a,R.id.ex_adjust_b,R.id.ex_actions,R.id.ex_rest})v.setViewVisibility(id,View.GONE);return v;}
  JSONObject r=row(s);boolean gym=gym(s),body="bodyweight".equals(r.optString("loadType"));
  v.setTextViewText(R.id.ex_title,gym?r.getString("name"):"Climbing · "+r.getString("system"));v.setTextViewText(R.id.ex_status,s.optInt("count")+(gym?" sets logged":" attempts · "+s.optInt("sends")+" sends")+(s.optString("last").isEmpty()?"":" · "+s.optString("last")));
  v.setViewVisibility(R.id.ex_navigation,gym&&s.getJSONArray("templates").length()>1?View.VISIBLE:View.GONE);v.setViewVisibility(R.id.ex_adjust_a,View.VISIBLE);v.setViewVisibility(R.id.ex_adjust_b,gym?View.VISIBLE:View.GONE);v.setViewVisibility(R.id.ex_actions,View.VISIBLE);v.setViewVisibility(R.id.ex_other,gym?View.GONE:View.VISIBLE);
  v.setTextViewText(R.id.ex_value_a,gym?weight(r):r.optString("grade").isEmpty()?"Ungraded":r.optString("grade"));v.setTextViewText(R.id.ex_value_b,r.optInt("reps")+" reps");
  v.setViewVisibility(R.id.ex_a_minus,gym&&body?View.INVISIBLE:View.VISIBLE);v.setViewVisibility(R.id.ex_a_plus,gym&&body?View.INVISIBLE:View.VISIBLE);
  v.setTextViewText(R.id.ex_save,gym?"Complete set":"Send");v.setTextViewText(R.id.ex_other,"Attempt");v.setTextViewText(R.id.ex_finish,"Finish");v.setViewVisibility(R.id.ex_undo,s.has("undoId")?View.VISIBLE:View.GONE);long restStart=s.optLong("restStart");boolean resting=gym&&restStart>0;v.setViewVisibility(R.id.ex_rest,resting?View.VISIBLE:View.GONE);if(resting){long elapsed=Math.max(0,System.currentTimeMillis()-restStart);v.setChronometer(R.id.ex_rest_clock,android.os.SystemClock.elapsedRealtime()-elapsed,null,true);v.setTextViewText(R.id.ex_rest_target,"Rest / "+s.optInt("restSeconds")+"s");}
  int[] ids={R.id.ex_prev,R.id.ex_next,R.id.ex_a_minus,R.id.ex_a_plus,R.id.ex_b_minus,R.id.ex_b_plus,R.id.ex_save,R.id.ex_other,R.id.ex_finish,R.id.ex_undo,R.id.ex_rest_skip};String[] names={"prev","next","a-","a+","b-","b+","save","attempt","finish","undo","skip-rest"};for(int i=0;i<ids.length;i++)v.setOnClickPendingIntent(ids[i],action(c,s,names[i]));return v;
 }
 static synchronized void render(Context c)throws Exception{
  JSONObject s=state(c);NotificationManager m=c.getSystemService(NotificationManager.class);channel(c);
  if(active(s)&&s.optBoolean("notification")&&canNotify(c)){JSONObject r=row(s);String title=gym(s)?r.getString("name"):"Climbing";String detail=gym(s)?weight(r)+" · "+r.optInt("reps")+" reps":r.optString("grade","")+" · "+s.optInt("count")+" attempts";
   Notification n=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.ic_exercise_controls).setContentTitle(title).setContentText(detail).setContentIntent(open(c)).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).setVisibility(Notification.VISIBILITY_SECRET).setStyle(new Notification.DecoratedCustomViewStyle()).setCustomBigContentView(view(c,s,false)).setDeleteIntent(action(c,s,"hide")).setTimeoutAfter(Math.max(1,s.optLong("expiresAt")-System.currentTimeMillis())).build();m.notify(NOTIFICATION_ID,n);
  }else m.cancel(NOTIFICATION_ID);
  AppWidgetManager manager=AppWidgetManager.getInstance(c);for(int id:manager.getAppWidgetIds(new ComponentName(c,ExerciseControls.class)))manager.updateAppWidget(id,view(c,s,true));
 }
 static synchronized void control(Context c,Intent i)throws Exception{
  JSONObject s=state(c);if(!active(s)){render(c);return;}if(!s.optString("token").equals(i.getStringExtra("token"))||s.optLong("revision")!=i.getLongExtra("revision",-1))return;
  String cmd=i.getStringExtra("control");if(cmd==null)return;JSONObject r=row(s);JSONArray q=queue(c);boolean gym=gym(s);
  switch(cmd){
   case "finish":finish(c);return;
   case "hide":s.put("notification",false);break;
   case "skip-rest":s.remove("restStart");break;
   case "undo":{String id=s.optString("undoId","");if(id.isEmpty())return;JSONArray next=new JSONArray();JSONObject removed=null;for(int j=0;j<q.length();j++){JSONObject item=q.getJSONObject(j);if(id.equals(item.optString("id")))removed=item;else next.put(item);}if(removed==null)return;q=next;s.remove("undoId");s.remove("restStart");s.put("count",Math.max(0,s.optInt("count")-1));if(!gym&&"sent".equals(removed.optString("outcome")))s.put("sends",Math.max(0,s.optInt("sends")-1));s.put("last","Undone");break;}
   case "prev":case "next":if(!gym)return;s.put("index",Math.floorMod(s.getInt("index")+("next".equals(cmd)?1:-1),s.getJSONArray("templates").length()));break;
   case "a-":case "a+":{int direction="a+".equals(cmd)?1:-1;if(gym){if("bodyweight".equals(r.optString("loadType")))return;r.put("kg",Math.round(Math.max(0,Math.min(1000,r.getDouble("kg")+direction*s.getDouble("step")))*1000)/1000.0);}else{JSONArray grades=s.getJSONArray("grades");int j=-1;for(int x=0;x<grades.length();x++)if(grades.getString(x).equals(r.optString("grade")))j=x;j=Math.max(0,Math.min(grades.length()-1,j+direction));r.put("grade",grades.getString(j));}break;}
   case "b-":case "b+":if(!gym)return;r.put("reps",Math.max(1,Math.min(500,r.getInt("reps")+("b+".equals(cmd)?1:-1))));break;
   case "save":case "attempt":{if(gym&&"attempt".equals(cmd))return;if(q.length()>=MAX_PENDING){s.put("last","Open app to save queue");break;}JSONObject saved=new JSONObject(r.toString());saved.put("id",UUID.randomUUID().toString());saved.put("createdAt",Instant.now().toString());if(!gym){saved.put("outcome","save".equals(cmd)?"sent":"attempted");if("save".equals(cmd))s.put("sends",s.optInt("sends")+1);}q.put(saved);s.put("undoId",saved.getString("id"));if(gym&&s.optInt("restSeconds")>0)s.put("restStart",System.currentTimeMillis());s.put("count",s.optInt("count")+1);s.put("last",gym?"Saved "+r.optInt("reps")+" reps":"Recorded");break;}
   default:return;
  }
  s.put("revision",s.optLong("revision")+1);commit(c,s,q);render(c);
 }
 @Override public void onReceive(Context c,Intent i){if(ACTION.equals(i.getAction())){try{control(c,i);}catch(Exception e){android.util.Log.w("FTExercise","Workout action failed",e);}return;}super.onReceive(c,i);}
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){try{render(c);}catch(Exception e){android.util.Log.w("FTExercise","Widget update failed",e);}}
}
