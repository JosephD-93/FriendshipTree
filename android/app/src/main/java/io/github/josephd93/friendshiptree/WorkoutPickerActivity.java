package io.github.josephd93.friendshiptree;

import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.view.ViewGroup;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;
import androidx.appcompat.app.AlertDialog;
import org.json.*;
import java.util.Locale;

/** Small explicit, unlocked activity launched directly from a workout notification or widget. */
public final class WorkoutPickerActivity extends AppCompatActivity {
 private JSONObject snapshot;
 private int routineIndex=-1;
 private String originalName="";
 private EditText name,kg,reps,min,max;
 private Spinner load;
 private TextView listTitle,weightLabel,error;
 private LinearLayout body;
 private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 @Override protected void onCreate(Bundle state){
  super.onCreate(state);
  try{
   snapshot=ExerciseControls.state(this);
   if(!ExerciseControls.active(snapshot)||!ExerciseControls.gym(snapshot)||!snapshot.optString("token").equals(getIntent().getStringExtra("token"))){finish();return;}
   ScrollView scroll=new ScrollView(this);body=new LinearLayout(this);body.setOrientation(LinearLayout.VERTICAL);body.setPadding(dp(18),dp(12),dp(18),dp(12));scroll.addView(body);setContentView(scroll);
   getWindow().setLayout(Math.min(getResources().getDisplayMetrics().widthPixels-dp(24),dp(420)),ViewGroup.LayoutParams.WRAP_CONTENT);
   TextView title=label("Gym workout");title.setTextSize(20);
   listTitle=label("Current exercise list");
   button("Choose routine",this::chooseRoutine);button("Choose exercise",this::chooseExercise);button("New exercise",()->fill(null));
   name=field("Exercise name",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_CAP_WORDS);
   label("Load");load=new Spinner(this);load.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,new String[]{"External weight","Bodyweight","Assistance"}));body.addView(load);
   weightLabel=label("Weight (kg)");kg=input(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_DECIMAL);
   reps=field("Actual repetitions",InputType.TYPE_CLASS_NUMBER);
   label("Target rep range (optional)");
   LinearLayout range=new LinearLayout(this);range.setOrientation(LinearLayout.HORIZONTAL);body.addView(range);
   min=new EditText(this);min.setHint("Min");min.setInputType(InputType.TYPE_CLASS_NUMBER);range.addView(min,new LinearLayout.LayoutParams(0,-2,1));
   max=new EditText(this);max.setHint("Max");max.setInputType(InputType.TYPE_CLASS_NUMBER);range.addView(max,new LinearLayout.LayoutParams(0,-2,1));
   LinearLayout presets=new LinearLayout(this);presets.setOrientation(LinearLayout.HORIZONTAL);body.addView(presets);
   for(int[] pair:new int[][]{{4,6},{6,8},{8,12},{12,15}}){Button b=new Button(this);b.setText(pair[0]+"–"+pair[1]);b.setTextSize(12);b.setAllCaps(false);presets.addView(b,new LinearLayout.LayoutParams(0,-2,1));b.setOnClickListener(v->{min.setText(""+pair[0]);max.setText(""+pair[1]);});}
   error=label("");error.setVisibility(View.GONE);
   button("Apply controls",this::save);button("Cancel",this::finish);button("Finish workout",()->new AlertDialog.Builder(this).setMessage("Finish workout controls? Saved sets are kept.").setNegativeButton("Cancel",null).setPositiveButton("Finish",(d,w)->{try{JSONObject current=ExerciseControls.state(this);if(!snapshot.optString("token").equals(current.optString("token")))throw new Exception("Workout changed");ExerciseControls.finish(this);finish();}catch(Exception e){fail(e);}}).show());
   load.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){public void onNothingSelected(android.widget.AdapterView<?> p){}public void onItemSelected(android.widget.AdapterView<?> p,View v,int pos,long id){kg.setVisibility(pos==1?View.GONE:View.VISIBLE);weightLabel.setVisibility(pos==1?View.GONE:View.VISIBLE);weightLabel.setText(pos==2?"Assistance (kg)":"Weight (kg)");}});
   if(ExerciseControls.configured(snapshot))fill(ExerciseControls.row(snapshot));else fill(null);
  }catch(Exception e){Toast.makeText(this,"Workout controls unavailable",Toast.LENGTH_SHORT).show();finish();}
 }
 private TextView label(String text){TextView t=new TextView(this);t.setText(text);body.addView(t);return t;}
 private EditText input(int type){EditText e=new EditText(this);e.setSingleLine(true);e.setInputType(type);body.addView(e,new LinearLayout.LayoutParams(-1,-2));return e;}
 private EditText field(String text,int type){label(text);return input(type);}
 private void button(String text,Runnable run){Button b=new Button(this);b.setText(text);b.setAllCaps(false);body.addView(b,new LinearLayout.LayoutParams(-1,-2));b.setOnClickListener(v->run.run());}
 private void fill(JSONObject r){originalName=r==null?"":r.optString("name");name.setText(originalName);String kind=r==null?"external":r.optString("loadType");load.setSelection("bodyweight".equals(kind)?1:"assisted".equals(kind)?2:0);kg.setText(r==null||r.isNull("kg")?"":r.optString("kg"));reps.setText(r==null?"":r.optString("reps"));min.setText(r==null?"":r.optString("repMin",""));max.setText(r==null?"":r.optString("repMax",""));error.setVisibility(View.GONE);}
 private JSONArray currentList()throws JSONException{return routineIndex<0?snapshot.getJSONArray("templates"):snapshot.getJSONArray("routineOptions").getJSONObject(routineIndex).getJSONArray("templates");}
 private void chooseRoutine(){try{JSONArray opts=snapshot.optJSONArray("routineOptions");int n=opts==null?0:opts.length();String[] titles=new String[n+1];titles[0]="Current / recent exercises";for(int i=0;i<n;i++)titles[i+1]=opts.getJSONObject(i).getString("name");new AlertDialog.Builder(this).setTitle("Workout routine").setItems(titles,(d,k)->{try{routineIndex=k-1;listTitle.setText(titles[k]);JSONArray rows=currentList();if(rows.length()>0)fill(rows.getJSONObject(0));else fill(null);}catch(Exception e){fail(e);}}).show();}catch(Exception e){fail(e);}}
 private void chooseExercise(){try{JSONArray rows=currentList();String[] names=new String[rows.length()+1];for(int i=0;i<rows.length();i++)names[i]=rows.getJSONObject(i).getString("name");names[rows.length()]="+ New exercise";new AlertDialog.Builder(this).setTitle("Exercise").setItems(names,(d,k)->{try{fill(k==rows.length()?null:rows.getJSONObject(k));}catch(Exception e){fail(e);}}).show();}catch(Exception e){fail(e);}}
 private String value(EditText e){return e.getText().toString().trim();}
 private void save(){try{JSONObject row=new JSONObject();String n=value(name);if(n.isEmpty()||n.length()>100)throw new Exception("Enter an exercise name (1–100 characters)");row.put("name",n);int kind=load.getSelectedItemPosition();row.put("loadType",new String[]{"external","bodyweight","assisted"}[kind]);if(kind==1)row.put("kg",JSONObject.NULL);else{double weight=Double.parseDouble(value(kg));if(!Double.isFinite(weight)||weight<0||weight>1000)throw new Exception("Enter a weight from 0 to 1000 kg");row.put("kg",weight);}int count=Integer.parseInt(value(reps));if(count<1||count>500)throw new Exception("Enter actual repetitions from 1 to 500");row.put("reps",count);if(!value(min).isEmpty()||!value(max).isEmpty()){row.put("repMin",Integer.parseInt(value(min)));row.put("repMax",Integer.parseInt(value(max)));}ExerciseControls.validateRange(row);ExerciseControls.selectGym(this,snapshot.optString("token"),snapshot.optLong("revision"),routineIndex,originalName,row);finish();}catch(NumberFormatException e){fail(new Exception("Enter valid weight, actual reps and both target bounds (or leave both blank)."));}catch(Exception e){fail(e);}}
 private void fail(Exception e){error.setText(e.getMessage()==null?"Unable to update workout":e.getMessage());error.setVisibility(View.VISIBLE);}
}
