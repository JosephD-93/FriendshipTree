package io.github.josephd93.friendshiptree;
import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.os.Bundle;
import android.text.InputType;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.*;
import java.math.BigDecimal;

public class TravelAmountActivity extends Activity {
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  int id=getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);
  if(id<0||!TravelCurrencyWidget.validId(this,id)){finish();return;}
  boolean[] local={getIntent().getBooleanExtra("local",TravelCurrencyWidget.sourceLocal(this,id))};
  EditText input=new EditText(this);input.setSingleLine(true);input.setImeOptions(EditorInfo.IME_ACTION_DONE);
  RadioGroup choices=new RadioGroup(this);choices.setOrientation(RadioGroup.HORIZONTAL);
  RadioButton a=new RadioButton(this),b=new RadioButton(this);a.setId(101);b.setId(102);a.setText(TravelCurrencyWidget.target(this));b.setText(TravelCurrencyWidget.base(this));choices.addView(a);choices.addView(b);
  Runnable load=()->{int decimals=TravelCurrencyWidget.decimals(local[0]?TravelCurrencyWidget.target(this):TravelCurrencyWidget.base(this));input.setInputType(InputType.TYPE_CLASS_NUMBER|(decimals>0?InputType.TYPE_NUMBER_FLAG_DECIMAL:0));BigDecimal value=TravelCurrencyWidget.amount(this,id,local[0]);input.setText(value==null||value.signum()==0?"":value.setScale(decimals,java.math.RoundingMode.HALF_UP).stripTrailingZeros().toPlainString());input.selectAll();};
  choices.check(local[0]?101:102);load.run();choices.setOnCheckedChangeListener((g,checked)->{local[0]=checked==101;load.run();});
  LinearLayout body=new LinearLayout(this);body.setOrientation(LinearLayout.VERTICAL);int pad=(int)(20*getResources().getDisplayMetrics().density);body.setPadding(pad,0,pad,0);body.addView(choices);input.setHint("Enter amount");body.addView(input);
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Convert currency").setView(body).setNeutralButton("Reset",(d,w)->{TravelCurrencyWidget.clear(this,id);TravelCurrencyWidget.render(this,id);finish();}).setNegativeButton("Cancel",(d,w)->finish()).setPositiveButton("Convert",null).create();
  Runnable save=()->{try{String raw=input.getText().toString().trim();if(!raw.matches("[0-9]{1,12}([.,][0-9]{1,3})?"))throw new IllegalArgumentException();BigDecimal n=new BigDecimal(raw.replace(',','.'));if(!TravelCurrencyWidget.setAmount(this,id,local[0],n))throw new IllegalArgumentException();dialog.dismiss();}catch(Exception e){input.setError("Enter a valid amount for this currency");}};
  dialog.setOnShowListener(d->{dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->save.run());input.requestFocus();if(dialog.getWindow()!=null)dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);});dialog.setOnDismissListener(d->finish());input.setOnEditorActionListener((v,action,event)->{if(action==EditorInfo.IME_ACTION_DONE){save.run();return true;}return false;});dialog.show();
 }
}
