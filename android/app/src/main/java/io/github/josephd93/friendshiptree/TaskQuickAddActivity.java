package io.github.josephd93.friendshiptree;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.appwidget.AppWidgetManager;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Toast;
import java.util.Calendar;
import java.util.Locale;

public class TaskQuickAddActivity extends Activity {
 private final String[] values={"","","",""};
 private Button dateButton(String label,int index){
  Button b=new Button(this);b.setText(label+" (optional)");b.setTag(label+" (optional)");
  b.setOnClickListener(v->{Calendar now=Calendar.getInstance();new DatePickerDialog(this,(picker,y,m,d)->{values[index]=String.format(Locale.US,"%04d-%02d-%02d",y,m+1,d);b.setText(label+": "+values[index]);},now.get(Calendar.YEAR),now.get(Calendar.MONTH),now.get(Calendar.DAY_OF_MONTH)).show();});
  b.setOnLongClickListener(v->{values[index]="";b.setText(label+" (optional)");return true;});return b;
 }
 private Button timeButton(){
  Button b=new Button(this);b.setText("Time (optional)");b.setTag("Time (optional)");b.setOnClickListener(v->{Calendar now=Calendar.getInstance();new TimePickerDialog(this,(picker,h,m)->{values[3]=String.format(Locale.US,"%02d:%02d",h,m);b.setText("Time: "+values[3]);},now.get(Calendar.HOUR_OF_DAY),now.get(Calendar.MINUTE),true).show();});b.setOnLongClickListener(v->{values[3]="";b.setText("Time (optional)");return true;});return b;
 }
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  int id=getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);
  int section=TaskWidgetProvider.section(this,id);
  String[] ids={"inbox","now","plan","sort","whenever","shopping"},labels={"Tasks","Now","Later","Today","Someday","Shopping"};
  String category=ids[section];boolean scheduled=section>=1&&section<=3;
  EditText input=new EditText(this);input.setSingleLine(true);input.setHint(section==5?"Shopping item":"Task to remember");input.setImeOptions(EditorInfo.IME_ACTION_DONE);
  LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);int pad=(int)(20*getResources().getDisplayMetrics().density);layout.setPadding(pad,0,pad,0);layout.addView(input);
  LinearLayout details=new LinearLayout(this);details.setOrientation(LinearLayout.VERTICAL);details.setVisibility(View.GONE);
  EditText notes=new EditText(this);notes.setHint("Notes (optional)");
  if(scheduled){Button expand=new Button(this);expand.setText("Add details (optional)");layout.addView(expand);expand.setOnClickListener(v->{details.setVisibility(details.getVisibility()==View.VISIBLE?View.GONE:View.VISIBLE);});if(section==2){details.addView(dateButton("Preferred date",1));details.addView(dateButton("Deadline",2));}else details.addView(dateButton("Task date",0));details.addView(timeButton());details.addView(notes);layout.addView(details);}
  ScrollView scroll=new ScrollView(this);scroll.addView(layout);
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Add to "+labels[section]).setView(scroll).setNegativeButton("Cancel",(d,w)->finish()).setNeutralButton("More ↓",null).setPositiveButton("Add",null).create();
  java.util.function.Consumer<Boolean> save=keepOpen->{String text=input.getText().toString().trim();if(text.isEmpty()){input.setError("Enter a task");return;}
   if(!values[1].isEmpty()&&!values[2].isEmpty()&&values[1].compareTo(values[2])>0){Toast.makeText(this,"Deadline must not be before preferred date",Toast.LENGTH_LONG).show();return;}
   try{TaskWidgetStore.add(this,text,category,values[0],values[1],values[2],values[3],notes.getText().toString().trim());TaskWidgetProvider.refresh(this);if(keepOpen){java.util.Arrays.fill(values,"");input.setText("");notes.setText("");for(int i=0;i<details.getChildCount();i++){View child=details.getChildAt(i);if(child instanceof Button&&child.getTag() instanceof String)((Button)child).setText((String)child.getTag());}details.setVisibility(View.GONE);input.requestFocus();((android.view.inputmethod.InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).showSoftInput(input,android.view.inputmethod.InputMethodManager.SHOW_IMPLICIT);}else{dialog.dismiss();finish();}}
   catch(Exception e){Toast.makeText(this,"Could not save task",Toast.LENGTH_LONG).show();}
  };
  dialog.setOnDismissListener(d->finish());dialog.setOnShowListener(d->{dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->save.accept(false));dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setContentDescription("Save and add another item");dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v->save.accept(true));input.requestFocus();if(dialog.getWindow()!=null)dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);});
  input.setOnEditorActionListener((v,action,event)->{if(action==EditorInfo.IME_ACTION_DONE){save.accept(false);return true;}return false;});dialog.show();
 }
}
