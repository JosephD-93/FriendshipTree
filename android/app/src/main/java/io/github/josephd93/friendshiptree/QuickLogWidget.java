package io.github.josephd93.friendshiptree;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.util.*;
import java.text.SimpleDateFormat;

public class QuickLogWidget extends AppWidgetProvider {
 static final String[] KEYS={"drink","urine","meal","snack","alcohol","caffeine","thirst","mood","energy","fatigue","soreness","stress","bowel","weight","medication","symptom","activity","note","headache","migraine"};
 static final String[] LABELS={"Drink","Urine","Meal","Snack","Alcohol","Caffeine","Thirst","Mood","Energy","Fatigue","Soreness","Stress","Bowel","Weight","Medication","Symptom","Activity","Note","Headache","Migraine"};
 static final String[] SYMBOLS={"♧","◇","≡","≋","◡","☕","◌","☺","ϟ","◒","∿","≈","▤","↕","+","!","→","✎","⚡","⚡"};
 static boolean protectedKind(String k){return "headache".equals(k)||"migraine".equals(k)||"medication".equals(k)||"symptom".equals(k);}
 static final String DEFAULT="drink,urine,meal,mood,energy,thirst";
 static SharedPreferences prefs(Context c){return c.getSharedPreferences("FriendshipTreeQuickLog",Context.MODE_PRIVATE);}
 static int index(String key){return Arrays.asList(KEYS).indexOf(key);}
 static ArrayList<String> selected(Context c,int id){
  ArrayList<String> out=new ArrayList<>();for(String k:prefs(c).getString("categories:"+id,DEFAULT).split(","))if(index(k)>=0&&!out.contains(k))out.add(k);
  return out;
 }
 static synchronized JSONArray pending(Context c)throws JSONException{return new JSONArray(prefs(c).getString("queue","[]"));}
 static synchronized void append(Context c,JSONObject row)throws Exception{
  JSONArray a=pending(c);a.put(row);if(!prefs(c).edit().putString("queue",a.toString()).commit())throw new Exception("Storage unavailable");
 }
 static synchronized void acknowledge(Context c,JSONArray ids)throws Exception{
  HashSet<String> done=new HashSet<>();for(int i=0;i<ids.length();i++)done.add(ids.getString(i));
  JSONArray old=pending(c),next=new JSONArray();for(int i=0;i<old.length();i++){JSONObject r=old.getJSONObject(i);if(!done.contains(r.getString("id")))next.put(r);}
  if(!prefs(c).edit().putString("queue",next.toString()).commit())throw new Exception("Storage unavailable");
 }
 static PendingIntent launch(Context c,int id,String category){
  Intent in=new Intent(c,EntryActivity.class).setData(Uri.parse("ft-quicklog://entry/"+id+"/"+category)).putExtra("category",category).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
  return PendingIntent.getActivity(c,0,in,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 static void render(Context c,AppWidgetManager m,int id){
  if(WidgetStudio.active(c,id)){WidgetStudio.render(c,m,id);return;}
  ArrayList<String> keys=selected(c,id);
  Bundle size=m.getAppWidgetOptions(id);int count=size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,140)<110?3:6;
  int pages=Math.max(1,(keys.size()+count-1)/count),page=Math.floorMod(prefs(c).getInt("page:"+id,0),pages);
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.quick_log_widget);
  int[] slots={R.id.ql_0,R.id.ql_1,R.id.ql_2,R.id.ql_3,R.id.ql_4,R.id.ql_5};
  int ink=HomeWidgetTheme.readable(HomeWidgetTheme.wallpaper(c)?HomeWidgetTheme.accent(c):prefs(c).getInt("ink",HomeWidgetTheme.text(c)),HomeWidgetTheme.tile(c));
  HomeWidgetTheme.root(c,v,R.id.ql_root);for(int slot:slots)HomeWidgetTheme.tint(v,slot,HomeWidgetTheme.tile(c));
  v.setTextColor(R.id.ql_title,ink);v.setTextColor(R.id.ql_more,ink);v.setTextColor(R.id.ql_settings,ink);
  v.setTextViewText(R.id.ql_more,pages>1?(page+1)+"/"+pages+" ›":"");v.setViewVisibility(R.id.ql_more,pages>1?View.VISIBLE:View.GONE);
  v.setOnClickPendingIntent(R.id.ql_settings,launch(c,id,"settings"));v.setOnClickPendingIntent(R.id.ql_title,launch(c,id,"settings"));
  Intent cycle=new Intent(c,QuickLogWidget.class).setAction("ft.quicklog.NEXT").setData(Uri.parse("ft-quicklog://next/"+id)).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
  v.setOnClickPendingIntent(R.id.ql_more,PendingIntent.getBroadcast(c,0,cycle,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
  v.setViewVisibility(R.id.ql_row2,count==6&&keys.size()>page*count+3?View.VISIBLE:View.GONE);
  for(int i=0;i<slots.length;i++){int n=page*count+i;boolean show=i<count&&n<keys.size();v.setViewVisibility(slots[i],show?View.VISIBLE:View.INVISIBLE);if(show){String k=keys.get(n);int j=index(k);int icon="headache".equals(k)?R.drawable.ql_headache:"migraine".equals(k)?R.drawable.ql_migraine:0;v.setTextViewCompoundDrawables(slots[i],0,icon,0,0);v.setTextViewText(slots[i],icon!=0?LABELS[j]:SYMBOLS[j]+"\n"+LABELS[j]);v.setTextColor(slots[i],ink);v.setContentDescription(slots[i],"Log "+LABELS[j]);v.setOnClickPendingIntent(slots[i],launch(c,id,k));}}
  m.updateAppWidget(id,v);
 }
 static void refresh(Context c){AppWidgetManager m=AppWidgetManager.getInstance(c);for(int id:m.getAppWidgetIds(new ComponentName(c,QuickLogWidget.class)))render(c,m,id);}
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){for(int id:ids)render(c,m,id);}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle b){render(c,m,id);}
 @Override public void onDeleted(Context c,int[] ids){for(int id:ids)prefs(c).edit().remove("categories:"+id).remove("page:"+id).remove(WidgetStudio.PREFIX+id).apply();}
 @Override public void onReceive(Context c,Intent in){super.onReceive(c,in);if("ft.quicklog.NEXT".equals(in.getAction())){int id=in.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);if(id>=0){prefs(c).edit().putInt("page:"+id,prefs(c).getInt("page:"+id,0)+1).apply();render(c,AppWidgetManager.getInstance(c),id);}}}
 public static class EntryActivity extends Activity {
  private int widgetId;private Calendar when=Calendar.getInstance();
  private LinearLayout fields;private EditText description,quantity,abv;private Spinner types;private int choice=0;private Button saveTime;
  int dp(int n){return (int)(n*getResources().getDisplayMetrics().density+.5f);}
  @Override public void onCreate(Bundle state){super.onCreate(state);widgetId=getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);String key=getIntent().getStringExtra("category");String day=getIntent().getStringExtra("day");if(day!=null){try{SimpleDateFormat date=new SimpleDateFormat("yyyy-MM-dd",Locale.US);date.setLenient(false);Calendar chosen=Calendar.getInstance();chosen.setTime(date.parse(day));when.set(chosen.get(Calendar.YEAR),chosen.get(Calendar.MONTH),chosen.get(Calendar.DAY_OF_MONTH));}catch(Exception ignored){}}if("settings".equals(key)){configure();return;}if(index(key)<0){finish();return;}if(protectedKind(key)){QuickLogPlugin.requestProtected(key,day);startActivity(new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP));finish();return;}if("drink".equals(key)){drinkPicker();return;}entry(key);}
  private String lastDrinkId=null;
  String displayAmount(double v){return v==(long)v?Long.toString((long)v):Double.toString(v);}
  JSONObject recordDrink(int key,int size,JSONObject details,Calendar time)throws Exception{
   if(time.getTimeInMillis()>System.currentTimeMillis()+1000)throw new Exception("Choose a time that has already happened");
   double ml=details.optDouble("ml",-1);if(!Double.isFinite(ml)||ml<1||ml>10000)throw new Exception("Enter a valid volume");
   JSONObject row=new JSONObject().put("id",UUID.randomUUID().toString()).put("kind","drink")
    .put("type",DrinkPresetIcons.NAMES[key]).put("drinkKey",DrinkPresetIcons.KEYS[key]).put("drinkSize",size)
    .put("day",new SimpleDateFormat("yyyy-MM-dd",Locale.US).format(time.getTime())).put("time",new SimpleDateFormat("HH:mm",Locale.US).format(time.getTime())).put("timestamp",time.getTimeInMillis()).put("ml",ml);
   for(String field:new String[]{"kcal","mg","sugar","note"})if(details.has(field))row.put(field,details.get(field));
   append(this,row);return row;
  }
  static synchronized boolean undoPending(Context context,String id)throws Exception{
   JSONArray old=pending(context),next=new JSONArray();boolean found=false;
   for(int i=0;i<old.length();i++){JSONObject row=old.getJSONObject(i);if(id.equals(row.optString("id")))found=true;else next.put(row);}
   if(found&&!prefs(context).edit().putString("queue",next.toString()).commit())throw new Exception("Storage unavailable");
   return found;
  }
  void drinkPicker(){
   LinearLayout body=new LinearLayout(this);body.setOrientation(LinearLayout.VERTICAL);body.setPadding(dp(12),dp(4),dp(12),dp(8));
   TextView help=new TextView(this);help.setText("Tap to log · hold to adjust");body.addView(help);
   LinearLayout header=new LinearLayout(this);header.addView(new TextView(this),new LinearLayout.LayoutParams(dp(65),dp(30)));
   for(String s:new String[]{"Small","Medium","Large"}){TextView t=new TextView(this);t.setText(s);t.setTextSize(11);t.setGravity(Gravity.CENTER);header.addView(t,new LinearLayout.LayoutParams(0,dp(30),1));}body.addView(header);
   TextView status=new TextView(this);Button undo=new Button(this);undo.setText("Undo");undo.setAllCaps(false);undo.setVisibility(View.GONE);
   for(int k=0;k<DrinkPresetIcons.KEYS.length;k++){
    LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);TextView name=new TextView(this);name.setText(k==3?"Fizzy":DrinkPresetIcons.NAMES[k]);name.setTextSize(12);row.addView(name,new LinearLayout.LayoutParams(dp(65),-2));
    for(int s=0;s<3;s++){final int key=k,size=s;JSONObject details=DrinkPresetIcons.preset(this,key,size);
     Button b=new Button(this);b.setAllCaps(false);b.setTextSize(10);b.setPadding(0,dp(3),0,dp(3));b.setMinWidth(0);b.setMinimumWidth(0);b.setText(displayAmount(details.optDouble("ml"))+" ml");b.setContentDescription(DrinkPresetIcons.NAMES[key]+" "+new String[]{"small","medium","large"}[size]+", "+b.getText());b.setCompoundDrawables(null,DrinkPresetIcons.icon(this,key,size,42),null,null);b.setGravity(Gravity.CENTER);
     LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(65),1);lp.setMargins(dp(1),0,dp(1),0);row.addView(b,lp);
     b.setOnClickListener(v->{try{Calendar tap=(Calendar)when.clone();Calendar now=Calendar.getInstance();tap.set(Calendar.HOUR_OF_DAY,now.get(Calendar.HOUR_OF_DAY));tap.set(Calendar.MINUTE,now.get(Calendar.MINUTE));tap.set(Calendar.SECOND,now.get(Calendar.SECOND));tap.set(Calendar.MILLISECOND,now.get(Calendar.MILLISECOND));JSONObject log=recordDrink(key,size,DrinkPresetIcons.preset(this,key,size),tap);lastDrinkId=log.getString("id");WidgetStudio.feedback(this,v,"activate");status.setText(log.getString("type")+" logged · "+displayAmount(log.getDouble("ml"))+" ml");undo.setVisibility(View.VISIBLE);}catch(Exception e){status.setText(e.getMessage());}});
     b.setOnLongClickListener(v->{editDrink(key,size,status,undo);return true;});
    }body.addView(row);
   }
   body.addView(status);body.addView(undo);undo.setOnClickListener(v->{try{if(lastDrinkId!=null){boolean removed=undoPending(this,lastDrinkId);status.setText(removed?"Entry removed":"Already imported; remove this entry in Quick Log.");lastDrinkId=null;if(removed)WidgetStudio.feedback(this,v,"tick");undo.setVisibility(View.GONE);}}catch(Exception e){status.setText(e.getMessage());}});
   Button custom=new Button(this);custom.setAllCaps(false);custom.setText("Custom amount");body.addView(custom);custom.setOnClickListener(v->editDrink(4,1,status,undo));
   ScrollView scroll=new ScrollView(this);scroll.addView(body);
   AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Add drink").setView(scroll).setPositiveButton("Done",(a,b)->finish()).create();
   Button other=new Button(this);other.setAllCaps(false);other.setText("Other drink (e.g. plant milk)");body.addView(other);other.setOnClickListener(v->{dialog.setOnDismissListener(null);dialog.dismiss();entry("drink");});
   dialog.setOnDismissListener(a->finish());dialog.show();
  }
  void editDrink(int initialKey,int initialSize,TextView status,Button undo){
   LinearLayout panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(dp(16),dp(6),dp(16),dp(10));
   Spinner drink=new Spinner(this);drink.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,DrinkPresetIcons.NAMES));drink.setSelection(initialKey);panel.addView(drink);
   Spinner sizes=new Spinner(this);sizes.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,new String[]{"Small","Medium","Large"}));sizes.setSelection(initialSize);panel.addView(sizes);
   String[] labels={"Volume (ml)","Calories (kcal, optional)","Caffeine (mg, optional)","Sugar (g, optional)","Milk, sugar or notes"};String[] keys={"ml","kcal","mg","sugar","note"};EditText[] edits=new EditText[5];
   for(int i=0;i<edits.length;i++){TextView label=new TextView(this);label.setText(labels[i]);panel.addView(label);EditText input=new EditText(this);input.setSingleLine(true);if(i<4)input.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_DECIMAL);panel.addView(input);edits[i]=input;}
   Runnable populate=()->{int k=drink.getSelectedItemPosition(),s=sizes.getSelectedItemPosition();if(k<0||s<0)return;JSONObject preset=DrinkPresetIcons.preset(this,k,s);for(int i=0;i<keys.length;i++)edits[i].setText(preset.has(keys[i])?preset.optString(keys[i]):"");};
   AdapterView.OnItemSelectedListener changed=new AdapterView.OnItemSelectedListener(){public void onItemSelected(AdapterView<?> p,View v,int pos,long id){populate.run();}public void onNothingSelected(AdapterView<?> p){}};
   drink.setOnItemSelectedListener(changed);sizes.setOnItemSelectedListener(changed);populate.run();
   Calendar date=(Calendar)when.clone();Button time=new Button(this);time.setAllCaps(false);time.setText(new SimpleDateFormat("dd MMM · HH:mm",Locale.UK).format(date.getTime()));panel.addView(time);
   time.setOnClickListener(v->new DatePickerDialog(this,(p,y,m,d)->{date.set(y,m,d);new TimePickerDialog(this,(q,h,min)->{date.set(Calendar.HOUR_OF_DAY,h);date.set(Calendar.MINUTE,min);date.set(Calendar.SECOND,0);time.setText(new SimpleDateFormat("dd MMM · HH:mm",Locale.UK).format(date.getTime()));},date.get(Calendar.HOUR_OF_DAY),date.get(Calendar.MINUTE),true).show();},date.get(Calendar.YEAR),date.get(Calendar.MONTH),date.get(Calendar.DAY_OF_MONTH)).show());
   ScrollView scroll=new ScrollView(this);scroll.addView(panel);AlertDialog d=new AlertDialog.Builder(this).setTitle("Customise drink").setView(scroll).setNegativeButton("Cancel",null).setPositiveButton("Log",null).create();
   d.setOnShowListener(a->d.getButton(-1).setOnClickListener(v->{try{JSONObject details=new JSONObject();double[] max={10000,10000,2000,1000};for(int i=0;i<4;i++){double val=number(edits[i],max[i],i!=0);if(val>=0)details.put(keys[i],val);}String note=edits[4].getText().toString().trim();if(!note.isEmpty())details.put("note",note.substring(0,Math.min(2000,note.length())));JSONObject log=recordDrink(drink.getSelectedItemPosition(),sizes.getSelectedItemPosition(),details,date);lastDrinkId=log.getString("id");status.setText(log.getString("type")+" logged · "+displayAmount(log.getDouble("ml"))+" ml");undo.setVisibility(View.VISIBLE);d.dismiss();}catch(Exception e){Toast.makeText(this,e.getMessage(),Toast.LENGTH_LONG).show();}}));d.show();
  }
  void configure(){boolean[] checked=new boolean[KEYS.length];ArrayList<String> current=selected(this,widgetId);for(int i=0;i<KEYS.length;i++)checked[i]=current.contains(KEYS[i]);
   AlertDialog d=new AlertDialog.Builder(this).setTitle("Quick Log · choose categories").setMultiChoiceItems(LABELS,checked,(a,i,b)->checked[i]=b).setNegativeButton("Cancel",(a,b)->finish()).setPositiveButton("Save",null).create();
   d.setOnDismissListener(a->finish());d.setOnShowListener(a->d.getButton(-1).setOnClickListener(v->{ArrayList<String> keys=new ArrayList<>();for(int i=0;i<KEYS.length;i++)if(checked[i])keys.add(KEYS[i]);if(keys.isEmpty()){Toast.makeText(this,"Choose at least one category",Toast.LENGTH_SHORT).show();return;}prefs(this).edit().putString("categories:"+widgetId,android.text.TextUtils.join(",",keys)).putInt("page:"+widgetId,0).apply();refresh(this);d.dismiss();}));d.show();
  }
  void label(String s){TextView t=new TextView(this);t.setText(s);t.setPadding(0,dp(6),0,dp(3));fields.addView(t);}
  EditText edit(String hint,boolean numeric){EditText t=new EditText(this);t.setHint(hint);t.setSingleLine(true);if(numeric)t.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_DECIMAL);fields.addView(t);return t;}
  void spinner(String[] values){types=new Spinner(this);ArrayAdapter<String> a=new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,values);types.setAdapter(a);fields.addView(types);}
  void choices(String[] labels,int[] colours){RadioGroup group=new RadioGroup(this);group.setOrientation(LinearLayout.VERTICAL);for(int i=0;i<labels.length;i++){RadioButton b=new RadioButton(this);b.setId(View.generateViewId());b.setText(labels[i]);if(colours!=null){b.setBackgroundColor(colours[i]);b.setTextColor(Color.BLACK);}final int value=i+1;b.setOnClickListener(v->choice=value);group.addView(b);}fields.addView(group);}
  void presets(String[] values){LinearLayout row=new LinearLayout(this);for(String value:values){Button b=new Button(this);b.setText(value);b.setAllCaps(false);b.setTextSize(12);row.addView(b,new LinearLayout.LayoutParams(0,dp(44),1));b.setOnClickListener(v->quantity.setText(value));}fields.addView(row);}
  String whenLabel(){return new SimpleDateFormat("dd MMM · HH:mm",Locale.UK).format(when.getTime());}
  void entry(String k){
   fields=new LinearLayout(this);fields.setOrientation(LinearLayout.VERTICAL);fields.setPadding(dp(18),dp(4),dp(18),dp(10));
   if(k.equals("drink")||k.equals("caffeine")||k.equals("alcohol")){
    label("Type");spinner(k.equals("alcohol")?new String[]{"Beer","Wine","Cider","Spirits","Cocktail","Other"}:k.equals("caffeine")?new String[]{"Coffee","Tea","Energy drink","Other"}:new String[]{"Water","Tea","Coffee","Plant milk","Milk","Juice","Soft drink","Other"});
    label("Volume (ml)");quantity=edit("ml",true);quantity.setText(prefs(this).getString("last-volume:"+k,"250"));presets(new String[]{"150","250","330","500"});
    if(k.equals("alcohol")){label("Alcohol by volume (%)");abv=edit("ABV",true);}
    if(k.equals("caffeine")){label("Caffeine (mg, optional)");abv=edit("mg",true);}
   }else if(k.equals("urine")){label("Choose closest colour · illustrative scale");choices(new String[]{"1 · Very pale","2","3","4","5","6","7","8 · Dark"},new int[]{0xfffbf9dc,0xfff4efb2,0xffeee190,0xffe6ce55,0xffd6b038,0xffbd9029,0xff9e7024,0xff80501b});}
   else if(k.equals("bowel")){label("Bristol stool type");choices(new String[]{"1 · Separate hard lumps","2 · Lumpy sausage","3 · Cracked sausage","4 · Smooth and soft","5 · Soft blobs","6 · Mushy","7 · Watery"},null);}
   else if(Arrays.asList("mood","energy","fatigue","soreness","stress","thirst").contains(k)){label(k.equals("mood")?"How pleasant do you feel?":"Intensity");choices(k.equals("mood")?new String[]{"1 · Very unpleasant","2 · Unpleasant","3 · Neutral","4 · Pleasant","5 · Very pleasant"}:new String[]{"1 · Very low","2 · Low","3 · Moderate","4 · High","5 · Very high"},null);}
   else if(k.equals("weight")){label("Body weight (kg)");quantity=edit("kg",true);}
   else {label(k.equals("medication")?"Name and dose (as taken)":k.equals("activity")?"Activity performed":k.equals("symptom")?"What did you notice?":"Description");description=edit("Enter details",false);}
   if(description==null){label("Notes (optional)");description=edit("Optional notes",false);}
   saveTime=new Button(this);saveTime.setAllCaps(false);saveTime.setText(whenLabel());fields.addView(saveTime);saveTime.setOnClickListener(v->new DatePickerDialog(this,(p,y,m,d)->{when.set(y,m,d);new TimePickerDialog(this,(q,h,min)->{when.set(Calendar.HOUR_OF_DAY,h);when.set(Calendar.MINUTE,min);when.set(Calendar.SECOND,0);saveTime.setText(whenLabel());},when.get(Calendar.HOUR_OF_DAY),when.get(Calendar.MINUTE),true).show();},when.get(Calendar.YEAR),when.get(Calendar.MONTH),when.get(Calendar.DAY_OF_MONTH)).show());
   ScrollView scroll=new ScrollView(this);scroll.addView(fields);AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Log "+LABELS[index(k)]).setView(scroll).setNegativeButton("Cancel",(d,w)->finish()).setPositiveButton("Save",null).create();
   dialog.setOnDismissListener(d->finish());dialog.setOnShowListener(d->dialog.getButton(-1).setOnClickListener(v->{try{save(k);WidgetStudio.feedback(this,v,"activate");Toast.makeText(this,"Logged",Toast.LENGTH_SHORT).show();dialog.dismiss();}catch(Exception e){Toast.makeText(this,e.getMessage(),Toast.LENGTH_LONG).show();}}));dialog.show();
  }
  double number(EditText t,double max,boolean optional)throws Exception{String s=t.getText().toString().trim();if(optional&&s.isEmpty())return -1;double n;try{n=Double.parseDouble(s.replace(',','.'));}catch(Exception e){throw new Exception("Enter a valid number");}if(!Double.isFinite(n)||n<0||n>max||(!optional&&n==0))throw new Exception("Enter a valid quantity");return n;}
  void save(String k)throws Exception{
   if(when.getTimeInMillis()>System.currentTimeMillis()+1000)throw new Exception("Choose a time that has already happened");
   String note=description.getText().toString().trim();JSONObject r=new JSONObject().put("id",UUID.randomUUID().toString()).put("kind",k).put("day",new SimpleDateFormat("yyyy-MM-dd",Locale.US).format(when.getTime())).put("time",new SimpleDateFormat("HH:mm",Locale.US).format(when.getTime())).put("timestamp",when.getTimeInMillis()).put("note",note.length()>2000?note.substring(0,2000):note);
   if(types!=null)r.put("type",types.getSelectedItem().toString());
   if(quantity!=null)r.put(k.equals("weight")?"kg":"ml",number(quantity,k.equals("weight")?500:10000,false));
   if(abv!=null){double n=number(abv,k.equals("alcohol")?100:2000,k.equals("caffeine"));if(n>=0)r.put(k.equals("alcohol")?"abv":"mg",n);}
   if(Arrays.asList("urine","bowel","mood","energy","fatigue","soreness","stress","thirst").contains(k)){if(choice==0)throw new Exception("Choose a value");r.put("rating",choice);}
   if(types==null&&quantity==null&&choice==0&&note.isEmpty())throw new Exception("Enter details");
   append(this,r);if(r.has("ml"))prefs(this).edit().putString("last-volume:"+k,quantity.getText().toString()).apply();
  }
 }
}
