package io.github.josephd93.friendshiptree;

import android.app.Activity;
import android.content.Intent;
import android.content.IntentSender;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import java.util.Collections;

@CapacitorPlugin(name = "GoogleDriveAuthorization")
public class GoogleDriveAuthorizationPlugin extends Plugin {
    public static final int REQUEST_AUTHORIZE_DRIVE = 49217;
    private static final String DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
    private PluginCall pendingCall;

    public static String backupDeviceName(android.content.Context context) {
        String name = null;
        try { name = android.provider.Settings.Global.getString(context.getContentResolver(), "device_name"); } catch (Exception ignored) {}
        if (name == null || name.trim().isEmpty()) name = android.os.Build.MODEL;
        if ("SM-X820".equals(name) || "SM-X826B".equals(name)) name = "Galaxy Tab S10+";
        if (name == null || name.trim().isEmpty()) return "Unknown device";
        name = name.trim();
        while (name.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 80) {
            name = name.substring(0, name.offsetByCodePoints(name.length(), -1));
        }
        return name;
    }

    @PluginMethod
    public void getBackupDeviceName(PluginCall call) {
        JSObject result = new JSObject();
        result.put("name", backupDeviceName(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void authorize(PluginCall call) {
        authorizeScopes(call, Collections.singletonList(new Scope(call.getString("scope", DRIVE_FILE_SCOPE))));
    }

    @PluginMethod
    public void authorizeHealth(PluginCall call) {
        authorizeScopes(call, java.util.Arrays.asList(
            new Scope("https://www.googleapis.com/auth/googlehealth.sleep.readonly"),
            new Scope("https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly")
        ));
    }

    @PluginMethod
    public void authorizeSwim(PluginCall call) {
        authorizeScopes(call, Collections.singletonList(new Scope("https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly")));
    }

    @PluginMethod
    public void clearHealthToken(PluginCall call) {
        String token = call.getString("token");
        if (token == null || token.isEmpty()) { call.reject("Missing token"); return; }
        Identity.getAuthorizationClient(getActivity())
            .clearToken(ClearTokenRequest.builder().setToken(token).build())
            .addOnSuccessListener(unused -> call.resolve())
            .addOnFailureListener(error -> reject(call, "Could not renew Google Health token", error));
    }

    private void authorizeScopes(PluginCall call, java.util.List<Scope> scopes) {
        boolean health=false;for(Scope scope:scopes)if(scope.getScopeUri().contains("googlehealth."))health=true;
        boolean interactive=Boolean.TRUE.equals(call.getBoolean("interactive",true));
        if(!(interactive?TravelNetworkPolicy.foreground(getContext(),health?"health.googleapis.com":"www.googleapis.com"):TravelNetworkPolicy.automatic(getContext()))){call.reject("Google network access paused until Wi-Fi","WIFI_ONLY");return;}
        if (pendingCall != null) {
            call.reject("A Google authorization request is already open", "AUTH_IN_PROGRESS");
            return;
        }
        AuthorizationRequest request = AuthorizationRequest.builder().setRequestedScopes(scopes).setOptOutIncludingGrantedScopes(true).build();
        pendingCall = call;
        Identity.getAuthorizationClient(getActivity())
            .authorize(request)
            .addOnSuccessListener(result -> {
                if (result.hasResolution()) {
                    if (Boolean.FALSE.equals(call.getBoolean("interactive", true))) {
                        pendingCall = null;
                        call.reject("Google needs your permission again", "AUTH_REQUIRED");
                        return;
                    }
                    try {
                        getActivity().startIntentSenderForResult(
                            result.getPendingIntent().getIntentSender(),
                            REQUEST_AUTHORIZE_DRIVE,
                            null,
                            0,
                            0,
                            0
                        );
                    } catch (IntentSender.SendIntentException error) {
                        pendingCall = null;
                        reject(call, "Could not open the Google permission screen", error);
                    }
                } else {
                    pendingCall = null;
                    resolve(call, result);
                }
            })
            .addOnFailureListener(error -> { pendingCall = null; reject(call, "Google authorization failed", error); });
    }

    public void handleAuthorizationResult(int resultCode, Intent data) {
        PluginCall call = pendingCall;
        pendingCall = null;
        if (call == null) return;
        if (data == null) {
            call.reject(
                "Google permission screen returned no diagnostic result (activity result "
                    + resultCode + ")",
                "AUTH_CANCELLED"
            );
            return;
        }
        try {
            AuthorizationResult result = Identity.getAuthorizationClient(getActivity())
                .getAuthorizationResultFromIntent(data);
            resolve(call, result);
        } catch (ApiException error) {
            reject(
                call,
                "Google permission failed after account selection (activity result "
                    + resultCode + ")",
                error
            );
        }
    }

    private void resolve(PluginCall call, AuthorizationResult result) {
        String token = result.getAccessToken();
        if (token == null || token.isEmpty()) {
            call.reject("Google permission succeeded without an access token", "TOKEN_MISSING");
            return;
        }
        JSObject response = new JSObject();
        response.put("accessToken", token);
        call.resolve(response);
    }

    private void reject(PluginCall call, String message, Exception error) {
        String code = error instanceof ApiException
            ? String.valueOf(((ApiException) error).getStatusCode())
            : error.getClass().getSimpleName();
        call.reject(message + ": [" + code + "] " + error.getMessage(), code, error);
    }
}
