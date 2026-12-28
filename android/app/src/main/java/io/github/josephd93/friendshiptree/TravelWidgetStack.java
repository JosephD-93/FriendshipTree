package io.github.josephd93.friendshiptree;
import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

// A separate launcher widget that reuses the real currency and usage pages.
public class TravelWidgetStack extends AppWidgetProvider {
 private static SharedPreferences prefs(Context c){return c.getSharedPreferences("ft_travel_stack",0);}
 static boolean isStack(Context c,int id){AppWidgetProviderInfo info=AppWidgetManager.getInstance(c).getAppWidgetInfo(id);return info!=null&&new ComponentName(c,TravelWidgetStack.class).equals(info.provider);}
 static boolean dataPage(Context c,int id){return prefs(c).getBoolean("data"+id,false);}
 static boolean shows(Context c,int id,boolean data){return !isStack(c,id)||dataPage(c,id)==data;}
 static int[] ids(Context c){return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,TravelWidgetStack.class));}
 static void bind(Context c,RemoteViews views,int id,int button,boolean data){
  boolean stack=isStack(c,id);views.setViewVisibility(button,stack?View.VISIBLE:View.GONE);if(!stack)return;
  Intent i=new Intent(c,TravelWidgetStack.class).setAction("ft.travel.stack.next").setData(Uri.parse("ft-stack://"+id)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
  views.setOnClickPendingIntent(button,PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
  views.setTextViewText(button,data?"2/2":"1/2");views.setTextViewTextSize(button,android.util.TypedValue.COMPLEX_UNIT_SP,11);views.setContentDescription(button,data?"Show currency calculator":"Show data usage");
 }
 private void renderPages(Context c,int[] ids){java.util.ArrayList<Integer> dataIds=new java.util.ArrayList<>();for(int id:ids){if(dataPage(c,id))dataIds.add(id);else TravelCurrencyWidget.render(c,id);}if(!dataIds.isEmpty()){PendingResult pending=goAsync();TravelDataHomeWidget.refreshIds(c,dataIds,()->{if(pending!=null)pending.finish();});}}
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){renderPages(c,ids);}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){renderPages(c,new int[]{id});}
 @Override public void onReceive(Context c,Intent in){super.onReceive(c,in);if(!"ft.travel.stack.next".equals(in.getAction()))return;int id=in.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);if(id<0||!isStack(c,id))return;prefs(c).edit().putBoolean("data"+id,!dataPage(c,id)).apply();renderPages(c,new int[]{id});}
 @Override public void onDeleted(Context c,int[] ids){for(int id:ids){prefs(c).edit().remove("data"+id).apply();TravelCurrencyWidget.clear(c,id);TravelDataHomeWidget.clear(c,id);}}
}
