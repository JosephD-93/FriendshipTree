package io.github.josephd93.friendshiptree;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.UUID;
import java.util.LinkedHashMap;
import java.util.HashSet;

final class TaskWidgetStore {
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("FriendshipTreeTasks",Context.MODE_PRIVATE); }
    static synchronized JSONArray read(Context c) throws Exception { return new JSONArray(prefs(c).getString("tasks","[]")); }
    private static void write(Context c, JSONArray tasks, boolean migrated) throws Exception {
        if(!prefs(c).edit().putString("tasks",tasks.toString()).putBoolean("migrated",migrated).commit()) throw new Exception("Task storage write failed");
    }
    static synchronized JSONArray exchange(Context c, JSONArray seed, JSONArray upserts, JSONArray removals) throws Exception {
        boolean migrated=prefs(c).getBoolean("migrated",false);
        LinkedHashMap<String,JSONObject> items=new LinkedHashMap<>();
        JSONArray existing=read(c);
        for(int i=0;i<existing.length();i++){JSONObject t=existing.getJSONObject(i);items.put(t.getString("id"),t);}
        if(seed!=null){
            for(int i=0;i<seed.length();i++){JSONObject t=seed.getJSONObject(i);if(!items.containsKey(t.getString("id")))items.put(t.getString("id"),t);}
            migrated=true;
        }
        if(removals!=null)for(int i=0;i<removals.length();i++)items.remove(removals.getString(i));
        if(upserts!=null)for(int i=0;i<upserts.length();i++){JSONObject t=upserts.getJSONObject(i);items.put(t.getString("id"),t);}
        JSONArray out=new JSONArray();for(JSONObject t:items.values())out.put(t);
        write(c,out,migrated);return out;
    }
    static boolean isLocationActivity(JSONObject t){
        if(t.optBoolean("locationDetected"))return true;
        JSONArray evidence=t.optJSONArray("activityEvidence");
        if(evidence!=null)for(int i=0;i<evidence.length();i++){JSONObject e=evidence.optJSONObject(i);if(e!=null&&"visit".equals(e.optString("source")))return true;}
        return false;
    }
    static String today(){return new SimpleDateFormat("yyyy-MM-dd",Locale.UK).format(new Date());}
    static String effective(JSONObject t,String day){
        String category=t.optString("category","inbox"),deadline=t.optString("deadline","");
        return "plan".equals(category)&&!t.optBoolean("done")&&!deadline.isEmpty()&&!"null".equals(deadline)&&deadline.compareTo(day)<=0?"now":category;
    }
    static synchronized void add(Context c,String text,String category,String assignedDay,String preferred,String deadline,String time,String notes) throws Exception {
        text=text.trim();if(text.isEmpty())return;
        SimpleDateFormat iso=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",Locale.US);iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        JSONObject task=new JSONObject().put("id",UUID.randomUUID().toString()).put("text",text)
            .put("category",category).put("createdAt",iso.format(new Date()))
            .put("createdDay",today()).put("assignedDay",assignedDay.isEmpty()?today():assignedDay).put("done",false).put("awards",new JSONObject());
        if(!preferred.isEmpty())task.put("preferred",preferred);
        if(!deadline.isEmpty())task.put("deadline",deadline);
        if(!time.isEmpty())task.put("time",time);
        if(!notes.isEmpty())task.put("notes",notes);
        if("plan".equals(category)&&!preferred.isEmpty()&&!deadline.isEmpty())task.getJSONObject("awards").put("schedule",3);
        JSONArray tasks=read(c);tasks.put(task);write(c,tasks,prefs(c).getBoolean("migrated",false));
    }
    static synchronized void complete(Context c,String id) throws Exception {
        JSONArray tasks=read(c);String day=today();
        for(int i=0;i<tasks.length();i++){
            JSONObject t=tasks.getJSONObject(i);
            if(!id.equals(t.optString("id"))||t.optBoolean("done")||t.optBoolean("scrapped")||isLocationActivity(t))continue;
            String cat=t.optString("category");JSONObject awards=t.optJSONObject("awards");if(awards==null)awards=new JSONObject();
            int points="now".equals(cat)?20:"plan".equals(cat)?15:"sort".equals(cat)?10:"whenever".equals(cat)?5:0;
            awards.put("completion",points);
            awards.put("earlyPlan","plan".equals(cat)&&!t.isNull("preferred")&&day.compareTo(t.optString("preferred",""))<0?5:0);
            awards.put("earlyDeadline","plan".equals(cat)&&!t.isNull("deadline")&&day.compareTo(t.optString("deadline",""))<0?5:0);
            t.put("done",true).put("completedDay",day).put("awards",awards);
            write(c,tasks,prefs(c).getBoolean("migrated",false));return;
        }
    }
}
