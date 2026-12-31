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
 static boolean configured(JSONObject s){return active(s)&&s.optInt("index",-1)>=0&&s.optJSONArray("templates")!=null&&s.optInt("index")<s.optJSONArray("templates").length();}
 static JSONArray sessionKeys(JSONObject s)throws JSONException{return s.has("sessionKeys")?s.getJSONArray("sessionKeys"):row(s).getJSONArray("sessionKeys");}
 static long sessionStart(JSONObject s)throws JSONException{return s.has("sessionStart")?s.getLong("sessionStart"):row(s).getLong("startMs");}
 static boolean promotionAllowed(Context c){if(android.os.Build.VERSION.SDK_INT<36)return false;try{return Boolean.TRUE.equals(NotificationManager.class.getMethod("canPostPromotedNotifications").invoke(c.getSystemService(NotificationManager.class)));}catch(Exception e){return false;}}
 static Notification posted(Context c){for(android.service.notification.StatusBarNotification n:c.getSystemService(NotificationManager.class).getActiveNotifications())if(n.getId()==NOTIFICATION_ID)return n.getNotification();return null;}
 static boolean promoted(Context c){Notification n=posted(c);if(n==null)return false;try{return (n.flags&Notification.class.getField("FLAG_PROMOTED_ONGOING").getInt(null))!=0;}catch(Exception e){return false;}}
 static boolean gym(JSONObject s){return "strength".equals(s.optString("type"));}
 static void channel(Context c){NotificationManager m=c.getSystemService(NotificationManager.class);NotificationChannel ch=new NotificationChannel(CHANNEL,"Active workout controls",NotificationManager.IMPORTANCE_LOW);ch.setDescription("Optional quick gym and climbing logging");ch.setShowBadge(false);ch.setLockscreenVisibility(Notification.VISIBILITY_SECRET);m.createNotificationChannel(ch);}
 static boolean canNotify(Context c){channel(c);NotificationManager m=c.getSystemService(NotificationManager.class);return m.areNotificationsEnabled()&&m.getNotificationChannel(CHANNEL).getImportance()!=NotificationManager.IMPORTANCE_NONE;}
 static synchronized void start(Context c,JSONObject cfg)throws Exception{
  applyConfiguration(c,cfg,false);
 }
 static synchronized void configure(Context c,JSONObject cfg)throws Exception{applyConfiguration(c,cfg,true);}
 static void applyConfiguration(Context c,JSONObject cfg,boolean edit)throws Exception{
  JSONObject prior=state(c);if(edit?!active(prior):active(prior))throw new Exception(edit?"Start workout first":"Finish the current workout controls first");
  JSONArray templates=cfg.getJSONArray("templates");String type=cfg.getString("type");boolean deferred=cfg.optBoolean("deferSelection");
  if(!Arrays.asList("strength","climb").contains(type)||(!deferred&&templates.length()<1)||templates.length()>12||cfg.toString().length()>250000||edit&&deferred&&!"strength".equals(type))throw new Exception("Invalid workout configuration");
  long now=System.currentTimeMillis(),start=deferred?cfg.getLong("startMs"):templates.getJSONObject(0).getLong("startMs");
  JSONArray keys=deferred?cfg.getJSONArray("sessionKeys"):templates.getJSONObject(0).getJSONArray("sessionKeys");
  if(keys.length()<1||keys.length()>4)throw new Exception("Invalid session identity");
  for(int i=0;i<keys.length();i++)if(keys.getString(i).isEmpty()||keys.getString(i).length()>500)throw new Exception("Invalid session identity");
  if(edit){if(!type.equals(prior.optString("type"))||sessionStart(prior)!=start||!sessionKeys(prior).toString().equals(keys.toString()))throw new Exception("Different workout session");}
  else if(start>now||start<now-12*3600000L)throw new Exception("Choose a current workout");
  for(int i=0;i<templates.length();i++){JSONObject r=templates.getJSONObject(i);if(!type.equals(r.getString("type"))||r.getLong("startMs")!=start||!r.getJSONArray("sessionKeys").toString().equals(keys.toString()))throw new Exception("Different workout sessions");
   if("strength".equals(type)){String load=r.getString("loadType");double kg=r.isNull("kg")?0:r.getDouble("kg");int reps=r.getInt("reps");if(r.getString("name").trim().isEmpty()||!Arrays.asList("external","assisted","bodyweight").contains(load)||kg<0||kg>1000||reps<1||reps>500)throw new Exception("Invalid set");validateRange(r);}
   else if(cfg.getJSONArray("grades").length()<1||cfg.getJSONArray("grades").length()>50||!Arrays.asList("V","Font","French").contains(r.getString("system")))throw new Exception("Invalid climbing grade");
  }
  double step=cfg.optDouble("step",2.5);if(!Double.isFinite(step)||step<=0||step>50)throw new Exception("Invalid weight increment");
  int rest=cfg.optInt("restSeconds",0);if(rest<0||rest>600)throw new Exception("Invalid rest duration");
  JSONObject s=edit?prior:new JSONObject();
  if(!edit){s.put("token",UUID.randomUUID().toString());s.put("revision",0);s.put("expiresAt",now+6*3600000L);s.put("startedAt",now);s.put("count",0);s.put("sends",0);s.put("last","");s.put("notification",canNotify(c));}
  else{s.put("revision",s.optLong("revision")+1);}
  s.put("type",type);s.put("sessionStart",start);s.put("sessionKeys",keys);s.put("sessionDay",deferred?cfg.optString("sessionDay",localDay(start)):templates.getJSONObject(0).getString("day"));if(cfg.has("routineOptions")){JSONArray options=cfg.getJSONArray("routineOptions");if(options.length()>12)throw new Exception("Too many routines");s.put("routineOptions",options);}s.put("templates",templates);s.put("grades",cfg.optJSONArray("grades"));s.put("step",step);s.put("restSeconds",rest);int selection=cfg.optInt("selectionIndex",0);if(!deferred&&(selection<0||selection>=templates.length()))throw new Exception("Invalid selection");s.put("index",deferred?-1:selection);commit(c,s,queue(c));render(c);
 }
 static String localDay(long start){return Instant.ofEpochMilli(start).atZone(java.time.ZoneId.systemDefault()).toLocalDate().toString();}
 static void validateRange(JSONObject r)throws Exception{if(!r.has("repMin")&&!r.has("repMax"))return;int lo=r.getInt("repMin"),hi=r.getInt("repMax");if(r.getDouble("repMin")!=lo||r.getDouble("repMax")!=hi||lo<1||hi>500||lo>hi)throw new Exception("Invalid target rep range");}
 static String repLabel(JSONObject r){return r.optInt("reps")+" reps"+(r.has("repMin")?" · "+r.optInt("repMin")+"–"+r.optInt("repMax")+" target":"");}
 static String techniqueKey(String name){return name.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+"," ");}
 static void applyTechnique(JSONObject row,JSONObject setup)throws JSONException{
  for(String field:new String[]{"variant","emphasis"}){
   JSONObject value=setup.optJSONObject(field);
   if(value==null)row.remove(field);else row.put(field,new JSONObject(value.toString()));
  }
 }
 static void patchTechniqueTemplates(JSONArray templates,String key,JSONObject setup)throws JSONException{
  if(templates==null)return;
  for(int i=0;i<templates.length();i++){JSONObject row=templates.getJSONObject(i);if(key.equals(techniqueKey(row.optString("name"))))applyTechnique(row,setup);}
 }
 // Only patch technique metadata. Keep the current exercise, weight, reps,
 // rest clock, session timer and queue unchanged. Invalidate stale actions.
 static synchronized void updateTechnique(Context c,JSONArray expectedKeys,long expectedStart,String name,JSONObject setup)throws Exception{
  JSONObject s=state(c);if(!active(s)||!gym(s))throw new Exception("Live gym controls are no longer active");
  if(sessionStart(s)!=expectedStart||!sessionKeys(s).toString().equals(expectedKeys.toString()))throw new Exception("Different workout session");
  String key=techniqueKey(name);if(key.isEmpty()||key.length()>100||setup.toString().length()>5000)throw new Exception("Invalid technique");
  Iterator<String> fields=setup.keys();while(fields.hasNext()){String field=fields.next();if(!Arrays.asList("variant","emphasis").contains(field)||setup.optJSONObject(field)==null)throw new Exception("Invalid technique field");}
  JSONObject overrides=s.optJSONObject("techniqueOverrides");if(overrides==null)overrides=new JSONObject();
  if(!overrides.has(key)&&overrides.length()>=100)throw new Exception("Too many technique overrides");
  overrides.put(key,new JSONObject(setup.toString()));s.put("techniqueOverrides",overrides);
  patchTechniqueTemplates(s.optJSONArray("templates"),key,setup);
  JSONArray routines=s.optJSONArray("routineOptions");if(routines!=null)for(int i=0;i<routines.length();i++)patchTechniqueTemplates(routines.getJSONObject(i).optJSONArray("templates"),key,setup);
  s.put("revision",s.optLong("revision")+1);commit(c,s,queue(c));render(c);
 }
 static synchronized void selectGym(Context c,String token,long revision,int routineIndex,String originalName,JSONObject edit)throws Exception{
  JSONObject s=state(c);if(!active(s)||!gym(s)||!token.equals(s.optString("token"))||revision!=s.optLong("revision"))throw new Exception("Workout changed. Close and reopen controls.");
  validateRange(edit);String name=edit.getString("name").trim();if(name.isEmpty()||name.length()>100)throw new Exception("Enter an exercise name");
  JSONArray templates=s.getJSONArray("templates");double step=s.optDouble("step",2.5);int rest=s.optInt("restSeconds",90);
  if(routineIndex>=0){JSONObject routine=s.getJSONArray("routineOptions").getJSONObject(routineIndex);templates=routine.getJSONArray("templates");step=routine.getDouble("step");rest=routine.getInt("restSeconds");}
  JSONObject row=new JSONObject(edit.toString());row.put("id","template");row.put("type","strength");row.put("sessionKeys",sessionKeys(s));row.put("startMs",sessionStart(s));row.put("day",s.optString("sessionDay",localDay(sessionStart(s))));row.put("createdAt",Instant.now().toString());row.put("notes","");
  // The native picker edits weight/reps, not technique. Copy the selected
  // named template's metadata, never that of an unrelated renamed exercise.
  for(int i=0;i<templates.length();i++){JSONObject old=templates.getJSONObject(i);if(techniqueKey(name).equals(techniqueKey(old.optString("name")))){applyTechnique(row,old);break;}}
  JSONObject overrides=s.optJSONObject("techniqueOverrides");if(overrides!=null&&overrides.optJSONObject(techniqueKey(name))!=null)applyTechnique(row,overrides.getJSONObject(techniqueKey(name)));
  JSONArray next=new JSONArray();int selection=-1;
  for(int i=0;i<templates.length();i++){JSONObject old=templates.getJSONObject(i);String oldName=old.optString("name");if(oldName.equalsIgnoreCase(name)||(!originalName.isEmpty()&&oldName.equalsIgnoreCase(originalName))){if(selection<0){selection=next.length();next.put(row);}}else next.put(old);}
  if(selection<0){if(next.length()>=12)throw new Exception("This list has 12 exercises. Select an existing exercise or use the app to change the list.");selection=next.length();next.put(row);}
  JSONObject cfg=new JSONObject();cfg.put("type","strength");cfg.put("templates",next);cfg.put("step",step);cfg.put("restSeconds",rest);cfg.put("grades",new JSONArray());cfg.put("selectionIndex",selection);applyConfiguration(c,cfg,true);
 }
 static PendingIntent picker(Context c,JSONObject s){Intent i=new Intent(c,WorkoutPickerActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK).setData(Uri.parse("ft-exercise://picker/"+s.optString("token"))).putExtra("token",s.optString("token"));return PendingIntent.getActivity(c,59173,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static synchronized JSONArray claimQueue(Context c)throws Exception{JSONObject s=state(c);JSONArray q=queue(c);if(s.has("undoId")){s.remove("undoId");commit(c,s,q);try{render(c);}catch(Exception e){android.util.Log.w("FTExercise","Refresh after queue claim",e);}}return q;}
 static synchronized void acknowledge(Context c,JSONArray ids)throws Exception{HashSet<String> done=new HashSet<>();for(int i=0;i<ids.length();i++)done.add(ids.getString(i));JSONArray next=new JSONArray(),old=queue(c);for(int i=0;i<old.length();i++){JSONObject r=old.getJSONObject(i);if(!done.contains(r.getString("id")))next.put(r);}commit(c,state(c),next);}
 static synchronized void finish(Context c)throws Exception{commit(c,new JSONObject(),queue(c));render(c);}
 static synchronized void show(Context c)throws Exception{JSONObject s=state(c);if(!active(s))throw new Exception("No active workout controls");if(!canNotify(c))throw new Exception("Enable workout notifications in Android settings");s.put("notification",true);commit(c,s,queue(c));render(c);}
 static synchronized void presentation(Context c,boolean full)throws Exception{JSONObject s=state(c);if(!active(s))throw new Exception("No active workout");s.put("fullControls",full);s.put("revision",s.optLong("revision")+1);commit(c,s,queue(c));render(c);}
 static final String RESUME_WORKOUT_TOKEN="ft.resumeWorkoutToken";
 static PendingIntent resumeWorkout(Context c,JSONObject s){Intent i=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP).setData(Uri.parse("ft-exercise://resume/"+s.optString("token"))).putExtra(RESUME_WORKOUT_TOKEN,s.optString("token"));return PendingIntent.getActivity(c,59174,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static PendingIntent open(Context c){Intent i=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);return PendingIntent.getActivity(c,59172,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static PendingIntent action(Context c,JSONObject s,String name){Intent i=new Intent(c,ExerciseControls.class).setAction(ACTION).setData(Uri.parse("ft-exercise://action/"+s.optString("token")+"/"+s.optLong("revision")+"/"+name)).putExtra("token",s.optString("token")).putExtra("revision",s.optLong("revision")).putExtra("control",name);return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static String weight(JSONObject r){return "bodyweight".equals(r.optString("loadType"))?"Bodyweight":String.format(Locale.UK,"%s kg",java.math.BigDecimal.valueOf(r.optDouble("kg",0)).stripTrailingZeros().toPlainString())+("assisted".equals(r.optString("loadType"))?" assist":"");}
 static RemoteViews view(Context c,JSONObject s,boolean widget)throws JSONException{
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.exercise_controls);
  if(widget){for(int id:new int[]{R.id.ex_title,R.id.ex_status,R.id.ex_value_a,R.id.ex_value_b,R.id.ex_prev,R.id.ex_next,R.id.ex_a_minus,R.id.ex_a_plus,R.id.ex_b_minus,R.id.ex_b_plus,R.id.ex_save,R.id.ex_other,R.id.ex_finish,R.id.ex_undo,R.id.ex_rest_target,R.id.ex_rest_clock,R.id.ex_rest_skip})v.setTextColor(id,0xffe1ece6);v.setInt(R.id.ex_root,"setBackgroundColor",0xff23312d);}
  v.setOnClickPendingIntent(R.id.ex_title,active(s)&&gym(s)?(widget?picker(c,s):resumeWorkout(c,s)):open(c));
  if(!active(s)){v.setTextViewText(R.id.ex_title,"Exercise controls");v.setTextViewText(R.id.ex_status,"Start in FriendshipTree");for(int id:new int[]{R.id.ex_navigation,R.id.ex_adjust_a,R.id.ex_adjust_b,R.id.ex_actions,R.id.ex_rest})v.setViewVisibility(id,View.GONE);return v;}
  if(!configured(s)){v.setTextViewText(R.id.ex_title,gym(s)?"Gym workout active":"Climbing workout active");v.setTextViewText(R.id.ex_status,gym(s)?"Select exercise or routine":"Choose exercise in FriendshipTree");for(int id:new int[]{R.id.ex_navigation,R.id.ex_adjust_a,R.id.ex_adjust_b,R.id.ex_rest})v.setViewVisibility(id,View.GONE);v.setViewVisibility(R.id.ex_actions,View.VISIBLE);v.setViewVisibility(R.id.ex_other,View.GONE);v.setViewVisibility(R.id.ex_undo,View.GONE);boolean recent=s.optJSONArray("templates")!=null&&s.getJSONArray("templates").length()>0;v.setTextViewText(R.id.ex_save,gym(s)?"Choose exercise":recent?"Use recent setup":"Choose grade");v.setOnClickPendingIntent(R.id.ex_save,gym(s)?(widget?picker(c,s):resumeWorkout(c,s)):recent?action(c,s,"next"):open(c));v.setOnClickPendingIntent(R.id.ex_finish,action(c,s,"finish"));return v;}
  JSONObject r=row(s);boolean gym=gym(s),body="bodyweight".equals(r.optString("loadType"));
  v.setTextViewText(R.id.ex_title,gym?r.getString("name"):"Climbing · "+r.getString("system"));v.setTextViewText(R.id.ex_status,s.optInt("count")+(gym?" sets logged":" attempts · "+s.optInt("sends")+" sends")+(s.optString("last").isEmpty()?"":" · "+s.optString("last")));
  v.setViewVisibility(R.id.ex_navigation,gym&&s.getJSONArray("templates").length()>1?View.VISIBLE:View.GONE);v.setViewVisibility(R.id.ex_adjust_a,View.VISIBLE);v.setViewVisibility(R.id.ex_adjust_b,gym?View.VISIBLE:View.GONE);v.setViewVisibility(R.id.ex_actions,View.VISIBLE);v.setViewVisibility(R.id.ex_other,gym?View.GONE:View.VISIBLE);
  v.setTextViewText(R.id.ex_value_a,gym?weight(r):r.optString("grade").isEmpty()?"Ungraded":r.optString("grade"));v.setTextViewText(R.id.ex_value_b,repLabel(r));if(gym){PendingIntent editor=widget?picker(c,s):resumeWorkout(c,s);v.setOnClickPendingIntent(R.id.ex_value_b,editor);v.setOnClickPendingIntent(R.id.ex_value_a,editor);}
  v.setViewVisibility(R.id.ex_a_minus,gym&&body?View.INVISIBLE:View.VISIBLE);v.setViewVisibility(R.id.ex_a_plus,gym&&body?View.INVISIBLE:View.VISIBLE);
  v.setTextViewText(R.id.ex_save,gym?"Complete set":"Send");v.setTextViewText(R.id.ex_other,"Attempt");v.setTextViewText(R.id.ex_finish,"Finish");v.setViewVisibility(R.id.ex_undo,s.has("undoId")?View.VISIBLE:View.GONE);long restStart=s.optLong("restStart");boolean resting=gym&&restStart>0;v.setViewVisibility(R.id.ex_rest,resting?View.VISIBLE:View.GONE);if(resting){long elapsed=Math.max(0,System.currentTimeMillis()-restStart);v.setChronometer(R.id.ex_rest_clock,android.os.SystemClock.elapsedRealtime()-elapsed,null,true);v.setTextViewText(R.id.ex_rest_target,"Rest / "+s.optInt("restSeconds")+"s");}
  int[] ids={R.id.ex_prev,R.id.ex_next,R.id.ex_a_minus,R.id.ex_a_plus,R.id.ex_b_minus,R.id.ex_b_plus,R.id.ex_save,R.id.ex_other,R.id.ex_finish,R.id.ex_undo,R.id.ex_rest_skip};String[] names={"prev","next","a-","a+","b-","b+","save","attempt","finish","undo","skip-rest"};for(int i=0;i<ids.length;i++)v.setOnClickPendingIntent(ids[i],action(c,s,names[i]));return v;
 }
 static synchronized void render(Context c)throws Exception{
  JSONObject s=state(c);NotificationManager m=c.getSystemService(NotificationManager.class);channel(c);
  if(active(s)&&s.optBoolean("notification")&&canNotify(c)){
   boolean ready=configured(s),gym=gym(s),live=promotionAllowed(c)&&!s.optBoolean("fullControls");
   JSONObject r=ready?row(s):null;String title=!ready?(gym?"Gym workout active":"Climbing workout active"):gym?r.getString("name"):"Climbing";
   String detail=!ready?"Choose your exercise":gym?weight(r)+" · "+repLabel(r)+" · "+s.optInt("count")+" sets":r.optString("grade","")+" · "+s.optInt("count")+" attempts";
   Notification.Builder b=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.ic_exercise_controls).setContentTitle(title).setContentText(detail).setContentIntent(gym?resumeWorkout(c,s):open(c)).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).setVisibility(Notification.VISIBILITY_SECRET).setDeleteIntent(action(c,s,"hide")).setTimeoutAfter(Math.max(1,s.optLong("expiresAt")-System.currentTimeMillis()));
   if(live){
    // The documented extras key avoids requiring the 36.1 SDK at compile time.
    android.os.Bundle extras=new android.os.Bundle();extras.putBoolean("android.requestPromotedOngoing",true);b.addExtras(extras);
    long rest=s.optLong("restStart");b.setWhen(rest>0?rest:s.optLong("startedAt",sessionStart(s))).setShowWhen(true).setUsesChronometer(true);
    b.setStyle(new Notification.BigTextStyle().bigText(detail+(rest>0?" · Rest target "+s.optInt("restSeconds")+"s":"")));
    if(!ready){if(s.getJSONArray("templates").length()>0)b.addAction(new Notification.Action.Builder(null,"Use recent",action(c,s,"next")).build());b.addAction(new Notification.Action.Builder(null,gym?"Exercise / routine":"Choose exercise",gym?resumeWorkout(c,s):open(c)).build());b.addAction(new Notification.Action.Builder(null,"Finish",action(c,s,"finish")).build());}
    else{b.addAction(new Notification.Action.Builder(null,gym?"Log set":"Send",action(c,s,"save")).build());if(!gym)b.addAction(new Notification.Action.Builder(null,"Attempt",action(c,s,"attempt")).build());else if(s.has("undoId"))b.addAction(new Notification.Action.Builder(null,"Undo",action(c,s,"undo")).build());else if(rest>0)b.addAction(new Notification.Action.Builder(null,"Skip rest",action(c,s,"skip-rest")).build());else if(s.getJSONArray("templates").length()>1)b.addAction(new Notification.Action.Builder(null,"Next",action(c,s,"next")).build());b.addAction(new Notification.Action.Builder(null,gym?"Adjust / exercise":"Open controls",gym?resumeWorkout(c,s):open(c)).build());}
   }else b.setStyle(new Notification.DecoratedCustomViewStyle()).setCustomBigContentView(view(c,s,false));
   m.notify(NOTIFICATION_ID,b.build());
  }else m.cancel(NOTIFICATION_ID);
  AppWidgetManager manager=AppWidgetManager.getInstance(c);for(int id:manager.getAppWidgetIds(new ComponentName(c,ExerciseControls.class)))manager.updateAppWidget(id,view(c,s,true));
 }
 static synchronized void control(Context c,Intent i)throws Exception{
  JSONObject s=state(c);if(!active(s)){render(c);return;}if(!s.optString("token").equals(i.getStringExtra("token"))||s.optLong("revision")!=i.getLongExtra("revision",-1))return;
  String cmd=i.getStringExtra("control");if(cmd==null)return;
  if("finish".equals(cmd)){finish(c);return;}
  if("hide".equals(cmd)){s.put("notification",false);s.put("revision",s.optLong("revision")+1);commit(c,s,queue(c));render(c);return;}
  if(!configured(s)){if("next".equals(cmd)&&s.getJSONArray("templates").length()>0){s.put("index",0);s.put("revision",s.optLong("revision")+1);commit(c,s,queue(c));render(c);}return;}
  JSONObject r=row(s);JSONArray q=queue(c);boolean gym=gym(s);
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
