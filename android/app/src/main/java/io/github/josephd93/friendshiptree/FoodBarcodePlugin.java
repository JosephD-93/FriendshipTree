package io.github.josephd93.friendshiptree;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

@CapacitorPlugin(name = "FoodBarcode")
public class FoodBarcodePlugin extends Plugin {
    private boolean scanning = false;

    @PluginMethod
    public void scan(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (scanning) { call.reject("A barcode scan is already open"); return; }
            scanning = true;
            try {
                GmsBarcodeScannerOptions options = new GmsBarcodeScannerOptions.Builder()
                    .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8,
                        Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E, Barcode.FORMAT_ITF)
                    .enableAutoZoom().build();
                GmsBarcodeScanning.getClient(getActivity(), options).startScan()
                    .addOnSuccessListener(barcode -> {
                        scanning = false;
                        String value = barcode.getRawValue();
                        if (value == null || !value.matches("[0-9]{8,14}")) {
                            call.reject("Unsupported food barcode"); return;
                        }
                        JSObject result = new JSObject();
                        result.put("code", value);
                        call.resolve(result);
                    })
                    .addOnCanceledListener(() -> {
                        scanning = false;
                        JSObject result = new JSObject();
                        result.put("cancelled", true);
                        call.resolve(result);
                    })
                    .addOnFailureListener(error -> {
                        scanning = false;
                        call.reject("Scanner unavailable. Check Google Play services or enter the digits manually.");
                    });
            } catch (Exception error) {
                scanning = false;
                call.reject("Scanner unavailable. Enter the digits manually.");
            }
        });
    }
}
