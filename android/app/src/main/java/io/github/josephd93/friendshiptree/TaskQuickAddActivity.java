package io.github.josephd93.friendshiptree;

import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.os.Bundle;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Toast;

public class TaskQuickAddActivity extends Activity {
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        int id=getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);
        boolean shopping=TaskWidgetProvider.section(this,id)==5;
        EditText input=new EditText(this);input.setSingleLine(true);input.setHint(shopping?"Shopping item":"Task to remember");input.setImeOptions(EditorInfo.IME_ACTION_DONE);
        LinearLayout layout=new LinearLayout(this);int pad=(int)(20*getResources().getDisplayMetrics().density);layout.setPadding(pad,0,pad,0);layout.addView(input,new LinearLayout.LayoutParams(-1,-2));
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle(shopping?"Add shopping item":"Add to Inbox").setView(layout)
            .setNegativeButton("Cancel",(d,w)->finish()).setPositiveButton("Add",null).create();
        Runnable save=()->{String text=input.getText().toString().trim();if(text.isEmpty()){input.setError("Enter a task");return;}
            try{TaskWidgetStore.add(this,text,shopping);if(!shopping)TaskWidgetProvider.showInbox(this,id);TaskWidgetProvider.refresh(this);dialog.dismiss();finish();}
            catch(Exception e){Toast.makeText(this,"Could not save task",Toast.LENGTH_LONG).show();}
        };
        dialog.setOnDismissListener(d->finish());
        dialog.setOnShowListener(d->{dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->save.run());input.requestFocus();if(dialog.getWindow()!=null)dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);});
        input.setOnEditorActionListener((v,action,event)->{if(action==EditorInfo.IME_ACTION_DONE){save.run();return true;}return false;});
        dialog.show();
    }
}
