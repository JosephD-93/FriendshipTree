package io.github.josephd93.friendshiptree;

import android.content.Context;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Android collection widget: the launcher handles vertical scrolling and requests visible rows. */
public class TaskWidgetRowsService extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent){
        return new Rows(getApplicationContext(),intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1));
    }
    private static final class Rows implements RemoteViewsFactory {
        private static final int[] CARD={R.drawable.task_widget_card_inbox,R.drawable.task_widget_card_now,R.drawable.task_widget_card_plan,R.drawable.task_widget_card_sort,R.drawable.task_widget_card_inbox,R.drawable.task_widget_card_shopping};
        private final Context context;
        private final int widgetId;
        private volatile List<JSONObject> rows=new ArrayList<>();
        private volatile boolean failed=false;
        Rows(Context context,int widgetId){this.context=context;this.widgetId=widgetId;}
        @Override public void onCreate(){}
        @Override public void onDataSetChanged(){
            int section=TaskWidgetProvider.section(context,widgetId);
            ArrayList<JSONObject> next=new ArrayList<>();
            boolean error=false;
            try{
                JSONArray all=TaskWidgetStore.read(context);String day=TaskWidgetStore.today();
                for(int i=0;i<all.length();i++){
                    JSONObject task=all.getJSONObject(i);
                    if(!task.optBoolean("done")&&!task.optBoolean("scrapped")&&!TaskWidgetStore.isLocationActivity(task)
                        &&TaskWidgetProvider.IDS[section].equals(TaskWidgetStore.effective(task,day)))next.add(task);
                }
                Comparator<JSONObject> order=Comparator.comparing(t->t.optString("createdAt"));
                next.sort(section==0||section==5?order.reversed():order);
            }catch(Exception e){error=true;next.clear();android.util.Log.e("FTTasks","Widget list read failed",e);}
            rows=next;failed=error;
        }
        @Override public void onDestroy(){rows=new ArrayList<>();}
        @Override public int getCount(){return failed?1:rows.size();}
        @Override public RemoteViews getViewAt(int position){
            RemoteViews row=new RemoteViews(context.getPackageName(),R.layout.task_widget_row);
            HomeWidgetTheme.foreground(context,row,R.id.task_widget_text);
            if(failed){row.setTextViewText(R.id.task_widget_text,"Unable to read tasks");row.setViewVisibility(R.id.task_widget_check,View.INVISIBLE);return row;}
            List<JSONObject> snapshot=rows;
            if(position<0||position>=snapshot.size())return null;
            JSONObject task=snapshot.get(position);
            int section=Math.max(0,java.util.Arrays.asList(TaskWidgetProvider.IDS).indexOf(TaskWidgetStore.effective(task,TaskWidgetStore.today())));
            row.setInt(R.id.task_widget_row_card,"setBackgroundResource",R.drawable.travel_widget_digit_bg);
            HomeWidgetTheme.tint(row,R.id.task_widget_row_card,HomeWidgetTheme.tile(context));
            row.setTextViewText(R.id.task_widget_text,task.optString("text"));
            row.setTextColor(R.id.task_widget_check,section==0?HomeWidgetTheme.readable(HomeWidgetTheme.accent(context),HomeWidgetTheme.tile(context)):HomeWidgetTheme.readable(Color.parseColor(TaskWidgetProvider.COLORS[section]),HomeWidgetTheme.tile(context)));
            row.setContentDescription(R.id.task_widget_check,"Complete "+task.optString("text"));
            row.setOnClickFillInIntent(R.id.task_widget_check,new Intent().putExtra("taskId",task.optString("id")));
            return row;
        }
        @Override public RemoteViews getLoadingView(){return null;}
        @Override public int getViewTypeCount(){return 1;}
        @Override public long getItemId(int position){
            List<JSONObject> snapshot=rows;
            if(position<0||position>=snapshot.size())return Long.MIN_VALUE;
            String id=snapshot.get(position).optString("id");long hash=1125899906842597L;
            for(int i=0;i<id.length();i++)hash=31*hash+id.charAt(i);
            return hash;
        }
        @Override public boolean hasStableIds(){return true;}
    }
}
