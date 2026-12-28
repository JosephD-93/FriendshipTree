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
import android.os.Build;
import android.widget.RemoteViews;

public class TaskWidgetProvider extends AppWidgetProvider {
    private static final String CYCLE="ft.task.CYCLE",DONE="ft.task.DONE";
    static final String[] IDS={"inbox","now","plan","sort","whenever","shopping"};
    private static final String[] LABELS={"Tasks","Now","Later","Today","Someday","Shopping"};
    private static final String[] ICONS={"▤","↓","→","⑂","○","🛒"};
    static final String[] COLORS={"#94a3b8","#ef4444","#3b82f6","#eab308","#9ca3af","#10b981"};
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("FriendshipTreeTaskWidgets",Context.MODE_PRIVATE);}
    static int section(Context c,int id){return Math.max(0,Math.min(5,prefs(c).getInt("section"+id,0)));}
    static void showInbox(Context c,int id){if(id>=0)prefs(c).edit().putInt("section"+id,0).remove("page"+id).apply();}
    static void refresh(Context c){AppWidgetManager m=AppWidgetManager.getInstance(c);for(int id:m.getAppWidgetIds(new ComponentName(c,TaskWidgetProvider.class)))render(c,m,id);}
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){for(int id:ids)render(c,m,id);}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){render(c,m,id);}
    @Override public void onDeleted(Context c,int[] ids){for(int id:ids)prefs(c).edit().remove("section"+id).remove("page"+id).apply();}
    @Override public void onReceive(Context c,Intent in){
        super.onReceive(c,in);
        int id=in.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);
        if(id<0)return;
        String action=in.getAction();
        if(CYCLE.equals(action)){prefs(c).edit().putInt("section"+id,(section(c,id)+1)%IDS.length).remove("page"+id).apply();AppWidgetManager m=AppWidgetManager.getInstance(c);RemoteViews header=new RemoteViews(c.getPackageName(),R.layout.task_widget);bindHeader(c,header,id);m.partiallyUpdateAppWidget(id,header);m.notifyAppWidgetViewDataChanged(id,R.id.task_widget_rows);return;}
        else if(DONE.equals(action)){try{TaskWidgetStore.complete(c,in.getStringExtra("taskId"));}catch(Exception e){android.util.Log.e("FTTasks","Widget completion failed",e);}}
        else return;
        refresh(c);
    }
    private static PendingIntent action(Context c,int id,String action,String task){
        Intent in=new Intent(c,TaskWidgetProvider.class).setAction(action).setData(Uri.parse("ft-task://widget/"+id+"/"+action+"/"+Uri.encode(task==null?"":task)))
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id).putExtra("taskId",task);
        return PendingIntent.getBroadcast(c,0,in,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    // Collection rows supply their stable task ID as a fill-in intent. Only this
    // explicit, app-owned receiver template is mutable; header actions stay immutable.
    private static PendingIntent rowAction(Context c,int id){
        Intent in=new Intent(c,TaskWidgetProvider.class).setAction(DONE)
            .setData(Uri.parse("ft-task://widget/"+id+"/complete"))
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
        int flags=PendingIntent.FLAG_UPDATE_CURRENT;
        if(Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
        return PendingIntent.getBroadcast(c,0,in,flags);
    }
    private static void bindHeader(Context c,RemoteViews v,int id){
        int s=section(c,id),color=Color.parseColor(COLORS[s]);
        v.setTextViewText(R.id.task_widget_title,ICONS[s]+"  "+LABELS[s]+"  ▾");
        HomeWidgetTheme.root(c,v,R.id.task_widget_root);
        v.setInt(R.id.task_widget_header,"setBackgroundColor",HomeWidgetTheme.bg(c));
        v.setInt(R.id.task_widget_body,"setBackgroundColor",HomeWidgetTheme.bg(c));
        HomeWidgetTheme.foreground(c,v,R.id.task_widget_add,R.id.task_widget_empty);
        v.setTextColor(R.id.task_widget_title,s==0?HomeWidgetTheme.accent(c):HomeWidgetTheme.readable(color,HomeWidgetTheme.bg(c)));
        PendingIntent cycle=action(c,id,CYCLE,null);
        v.setOnClickPendingIntent(R.id.task_widget_header,cycle);
        v.setOnClickPendingIntent(R.id.task_widget_title,cycle);
        Intent add=new Intent(c,TaskQuickAddActivity.class).setData(Uri.parse("ft-task://add/"+id)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
        v.setOnClickPendingIntent(R.id.task_widget_add,PendingIntent.getActivity(c,0,add,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
    }
    private static void render(Context c,AppWidgetManager m,int id){
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.task_widget);
        bindHeader(c,v,id);
        Intent adapter=new Intent(c,TaskWidgetRowsService.class)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id)
            .setData(Uri.parse("ft-task://rows/"+id));
        v.setRemoteAdapter(R.id.task_widget_rows,adapter);
        v.setEmptyView(R.id.task_widget_rows,R.id.task_widget_empty);
        v.setPendingIntentTemplate(R.id.task_widget_rows,rowAction(c,id));
        m.updateAppWidget(id,v);
        // Explicitly refresh the cached launcher header as well as its collection rows.
        RemoteViews header=new RemoteViews(c.getPackageName(),R.layout.task_widget);bindHeader(c,header,id);m.partiallyUpdateAppWidget(id,header);
        m.notifyAppWidgetViewDataChanged(id,R.id.task_widget_rows);
    }
}
