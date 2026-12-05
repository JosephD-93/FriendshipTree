package io.github.josephd93.friendshiptree;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Comparator;

public class TaskWidgetProvider extends AppWidgetProvider {
    private static final String CYCLE="ft.task.CYCLE",PAGE="ft.task.PAGE",DONE="ft.task.DONE";
    private static final String[] IDS={"inbox","now","plan","sort","whenever","shopping"};
    private static final String[] LABELS={"Tasks","Now","Plan","Sort","Whenever","Shopping"};
    private static final String[] ICONS={"▤","↓","→","⑂","○","🛒"};
    private static final String[] COLORS={"#B8C8C4","#FF7777","#75A9FF","#FACC15","#C1C5CA","#5EE1AD"};
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("FriendshipTreeTaskWidgets",Context.MODE_PRIVATE);}
    static int section(Context c,int id){return Math.max(0,Math.min(5,prefs(c).getInt("section"+id,0)));}
    static void showInbox(Context c,int id){if(id>=0)prefs(c).edit().putInt("section"+id,0).putInt("page"+id,0).apply();}
    static void refresh(Context c){AppWidgetManager m=AppWidgetManager.getInstance(c);for(int id:m.getAppWidgetIds(new ComponentName(c,TaskWidgetProvider.class)))render(c,m,id);}
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){for(int id:ids)render(c,m,id);}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){render(c,m,id);}
    @Override public void onDeleted(Context c,int[] ids){for(int id:ids)prefs(c).edit().remove("section"+id).remove("page"+id).apply();}
    @Override public void onReceive(Context c,Intent in){
        super.onReceive(c,in);
        int id=in.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);
        if(id<0)return;
        String action=in.getAction();
        if(CYCLE.equals(action)){prefs(c).edit().putInt("section"+id,(section(c,id)+1)%IDS.length).putInt("page"+id,0).apply();}
        else if(PAGE.equals(action)){prefs(c).edit().putInt("page"+id,prefs(c).getInt("page"+id,0)+1).apply();}
        else if(DONE.equals(action)){try{TaskWidgetStore.complete(c,in.getStringExtra("taskId"));}catch(Exception e){android.util.Log.e("FTTasks","Widget completion failed",e);}}
        else return;
        refresh(c);
    }
    private static PendingIntent action(Context c,int id,String action,String task){
        Intent in=new Intent(c,TaskWidgetProvider.class).setAction(action).setData(Uri.parse("ft-task://widget/"+id+"/"+action+"/"+Uri.encode(task==null?"":task)))
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id).putExtra("taskId",task);
        return PendingIntent.getBroadcast(c,0,in,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private static void render(Context c,AppWidgetManager m,int id){
        int s=section(c,id),color=Color.parseColor(COLORS[s]);
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.task_widget);
        v.setTextViewText(R.id.task_widget_title,ICONS[s]+"  "+LABELS[s]+"  ▾");
        v.setTextColor(R.id.task_widget_title,color);
        v.setOnClickPendingIntent(R.id.task_widget_title,action(c,id,CYCLE,null));
        Intent add=new Intent(c,TaskQuickAddActivity.class).setData(Uri.parse("ft-task://add/"+id)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
        v.setOnClickPendingIntent(R.id.task_widget_add,PendingIntent.getActivity(c,0,add,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
        ArrayList<JSONObject> tasks=new ArrayList<>();
        boolean failed=false;
        try{JSONArray all=TaskWidgetStore.read(c);String day=TaskWidgetStore.today();
            for(int i=0;i<all.length();i++){JSONObject t=all.getJSONObject(i);if(!t.optBoolean("done")&&!t.optBoolean("scrapped")&&!TaskWidgetStore.isLocationActivity(t)&&IDS[s].equals(TaskWidgetStore.effective(t,day)))tasks.add(t);}
        }catch(Exception e){failed=true;}
        Comparator<JSONObject> order=Comparator.comparing(t->t.optString("createdAt"));
        tasks.sort(s==0||s==5?order.reversed():order);
        Bundle options=m.getAppWidgetOptions(id);
        int height=options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,180);
        int capacity=Math.max(1,Math.min(16,(height-86)/36));
        int pages=Math.max(1,(tasks.size()+capacity-1)/capacity);
        int page=Math.floorMod(prefs(c).getInt("page"+id,0),pages);
        v.removeAllViews(R.id.task_widget_rows);
        for(int i=page*capacity;i<Math.min(tasks.size(),(page+1)*capacity);i++){
            JSONObject t=tasks.get(i);RemoteViews row=new RemoteViews(c.getPackageName(),R.layout.task_widget_row);
            row.setTextViewText(R.id.task_widget_text,t.optString("text"));
            row.setTextColor(R.id.task_widget_check,color);
            row.setContentDescription(R.id.task_widget_check,"Complete "+t.optString("text"));
            row.setOnClickPendingIntent(R.id.task_widget_check,action(c,id,DONE,t.optString("id")));
            v.addView(R.id.task_widget_rows,row);
        }
        v.setTextViewText(R.id.task_widget_empty,failed?"Unable to read tasks":"No tasks");
        v.setViewVisibility(R.id.task_widget_empty,tasks.isEmpty()?View.VISIBLE:View.GONE);
        v.setViewVisibility(R.id.task_widget_more,pages>1?View.VISIBLE:View.GONE);
        v.setTextViewText(R.id.task_widget_more,(page+1)+" / "+pages+"   Next ›");
        v.setOnClickPendingIntent(R.id.task_widget_more,action(c,id,PAGE,null));
        m.updateAppWidget(id,v);
    }
}
