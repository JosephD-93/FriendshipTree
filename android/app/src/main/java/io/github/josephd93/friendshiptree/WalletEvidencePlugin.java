package io.github.josephd93.friendshiptree;

import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.*;

@CapacitorPlugin(name="WalletEvidence")
public class WalletEvidencePlugin extends Plugin {
    private boolean permitted(){
        if(Build.VERSION.SDK_INT>=27){
            NotificationManager nm=getContext().getSystemService(NotificationManager.class);
            return nm!=null&&nm.isNotificationListenerAccessGranted(new ComponentName(getContext(),WalletEvidenceService.class));
        }
        return NotificationManagerCompat.getEnabledListenerPackages(getContext()).contains(getContext().getPackageName());
    }
    @PluginMethod public void settings(PluginCall call){
        try{getActivity().startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));call.resolve();}
        catch(Exception e){call.reject("Notification access settings unavailable");}
    }
    @PluginMethod public void setEnabled(PluginCall call){
        synchronized(WalletEvidenceService.LOCK){
            try{
                boolean enabled=Boolean.TRUE.equals(call.getBoolean("enabled",false));
                JSONObject state=WalletEvidenceService.read(getContext());
                state.put("enabled",enabled);
                WalletEvidenceService.write(getContext(),state);call.resolve();
            }catch(Exception e){call.reject("Could not save Wallet evidence preference");}
        }
    }
    @PluginMethod public void status(PluginCall call){
        synchronized(WalletEvidenceService.LOCK){
            try{
                JSONObject state=WalletEvidenceService.read(getContext());
                JSONArray rows=WalletEvidenceService.prune(state.optJSONArray("records"),System.currentTimeMillis());
                if(state.has("records")&&state.optJSONArray("records").length()!=rows.length()){
                    state.put("records",rows);WalletEvidenceService.write(getContext(),state);
                }
                JSObject result=new JSObject();
                result.put("enabled",state.optBoolean("enabled",false));
                result.put("permission",permitted());
                result.put("connected",WalletEvidenceService.connected);
                result.put("lastSeen",state.optLong("lastSeen",0));
                result.put("skipped",state.optInt("skipped",0));
                result.put("records",rows);call.resolve(result);
            }catch(Exception e){call.reject("Could not read Wallet evidence");}
        }
    }
    @PluginMethod public void clear(PluginCall call){
        synchronized(WalletEvidenceService.LOCK){
            try{
                JSONObject state=WalletEvidenceService.read(getContext());
                WalletEvidenceService.write(getContext(),new JSONObject().put("enabled",state.optBoolean("enabled",false)));
                call.resolve();
            }catch(Exception e){call.reject("Could not clear Wallet evidence");}
        }
    }
    @PluginMethod public void monzoStatus(PluginCall call){
        synchronized(MonzoPaymentEvidence.LOCK){try{
            JSONObject state=MonzoPaymentEvidence.read(getContext());JSONArray rows=MonzoPaymentEvidence.prune(state.optJSONArray("records"),System.currentTimeMillis());
            if(state.optJSONArray("records")!=null&&rows.length()!=state.optJSONArray("records").length()){state.put("records",rows);MonzoPaymentEvidence.write(getContext(),state);}
            JSObject result=new JSObject();result.put("enabled",state.optBoolean("enabled",false));result.put("permission",permitted());result.put("connected",WalletEvidenceService.connected);result.put("records",rows);result.put("lastSeen",state.optLong("lastSeen",0));result.put("skipped",state.optInt("skipped",0));call.resolve(result);
        }catch(Exception e){call.reject("Could not read Monzo payment evidence");}}
    }
    @PluginMethod public void monzoEnabled(PluginCall call){
        synchronized(MonzoPaymentEvidence.LOCK){try{JSONObject state=MonzoPaymentEvidence.read(getContext());state.put("enabled",Boolean.TRUE.equals(call.getBoolean("enabled",false)));MonzoPaymentEvidence.write(getContext(),state);call.resolve();}catch(Exception e){call.reject("Could not change Monzo evidence preference");}}
    }
    @PluginMethod public void monzoClear(PluginCall call){
        synchronized(MonzoPaymentEvidence.LOCK){try{JSONObject old=MonzoPaymentEvidence.read(getContext());MonzoPaymentEvidence.write(getContext(),new JSONObject().put("enabled",old.optBoolean("enabled",false)));call.resolve();}catch(Exception e){call.reject("Could not clear Monzo evidence");}}
    }
    private void diagnosticResult(PluginCall call){
        try{if(!permitted()||!WalletEvidenceService.connected)SocialNotificationDiagnostic.stop(true);
            JSObject r=JSObject.fromJSONObject(SocialNotificationDiagnostic.status());
            r.put("permission",permitted());r.put("connected",WalletEvidenceService.connected);call.resolve(r);
        }catch(Exception e){call.reject("Could not read notification diagnostic");}
    }
    @PluginMethod public void socialDiagnosticStart(PluginCall call){
        String app=call.getString("app",""),test=call.getString("test","");
        if(!ConversationEvidence.supported(app)||!SocialNotificationDiagnostic.validTest(test)){call.reject("Choose a supported app and test");return;}
        if(!permitted()||!WalletEvidenceService.connected){call.reject("Grant notification access and wait for the listener to connect");return;}
        SocialNotificationDiagnostic.start(app,test);diagnosticResult(call);
    }
    @PluginMethod public void socialDiagnosticStatus(PluginCall call){diagnosticResult(call);}
    @PluginMethod public void socialDiagnosticStop(PluginCall call){SocialNotificationDiagnostic.stop(false);diagnosticResult(call);}
    @PluginMethod public void socialDiagnosticClear(PluginCall call){SocialNotificationDiagnostic.clear();diagnosticResult(call);}
    @PluginMethod public void conversationStatus(PluginCall call){
        synchronized(ConversationEvidence.LOCK){
            try{
                JSONObject state=ConversationEvidence.read(getContext());
                JSONArray rows=ConversationEvidence.rows(state,System.currentTimeMillis());
                if(state.optJSONArray("sessions")!=null&&state.optJSONArray("sessions").length()!=rows.length()){
                    state.put("sessions",rows);ConversationEvidence.write(getContext(),state);
                }
                JSObject result=new JSObject();
                result.put("permission",permitted());result.put("connected",WalletEvidenceService.connected);
                result.put("apps",ConversationEvidence.apps(state));result.put("links",ConversationEvidence.links(state));
                result.put("sessions",rows);call.resolve(result);
            }catch(Exception e){call.reject("Could not read conversation evidence");}
        }
    }
    @PluginMethod public void conversationApp(PluginCall call){
        String app=call.getString("app","");
        if(!ConversationEvidence.supported(app)){call.reject("Unsupported messaging app");return;}
        synchronized(ConversationEvidence.LOCK){
            try{
                JSONObject state=ConversationEvidence.read(getContext()),apps=ConversationEvidence.apps(state);
                apps.put(app,Boolean.TRUE.equals(call.getBoolean("enabled",false)));
                state.put("apps",apps);ConversationEvidence.write(getContext(),state);call.resolve();
            }catch(Exception e){call.reject("Could not change messaging preference");}
        }
    }
    @PluginMethod public void conversationLink(PluginCall call){
        String identity=call.getString("identity",""),person=call.getString("person","");
        if(!identity.matches("[a-f0-9]{64}")||person.length()>150){call.reject("Invalid identity");return;}
        synchronized(ConversationEvidence.LOCK){
            try{
                JSONObject state=ConversationEvidence.read(getContext()),links=ConversationEvidence.links(state);
                if(person.isEmpty())links.remove(identity);
                else{
                    String existing=links.optString(identity,"");
                    if(!existing.isEmpty()&&!existing.equals(person)){call.reject("Identity is already linked");return;}
                    boolean seen=false;JSONArray rows=ConversationEvidence.rows(state,System.currentTimeMillis());
                    for(int i=0;i<rows.length();i++)if(identity.equals(rows.getJSONObject(i).optString("identity"))){seen=true;break;}
                    if(!seen){call.reject("Identity not observed");return;}
                    if(!links.has(identity)&&links.length()>=500){call.reject("Identity link limit reached");return;}
                    links.put(identity,person);
                }
                state.put("links",links);ConversationEvidence.write(getContext(),state);call.resolve();
            }catch(Exception e){call.reject("Could not link sender");}
        }
    }
    @PluginMethod public void conversationDismiss(PluginCall call){
        String id=call.getString("id","");
        synchronized(ConversationEvidence.LOCK){
            try{
                JSONObject state=ConversationEvidence.read(getContext());JSONArray rows=ConversationEvidence.rows(state,System.currentTimeMillis());
                for(int i=0;i<rows.length();i++){JSONObject row=rows.getJSONObject(i);if(id.equals(row.optString("id")))row.put("dismissed",true);}
                state.put("sessions",rows);ConversationEvidence.write(getContext(),state);call.resolve();
            }catch(Exception e){call.reject("Could not dismiss evidence");}
        }
    }
    @PluginMethod public void conversationClear(PluginCall call){
        synchronized(ConversationEvidence.LOCK){
            try{
                JSONObject state=ConversationEvidence.read(getContext());
                ConversationEvidence.write(getContext(),new JSONObject().put("apps",ConversationEvidence.apps(state)));
                call.resolve();
            }catch(Exception e){call.reject("Could not clear conversation evidence");}
        }
    }
}
