package io.github.josephd93.friendshiptree;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.graphics.pdf.PdfRenderer;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.tasks.Tasks;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.moduleinstall.ModuleInstall;
import com.google.android.gms.common.moduleinstall.ModuleInstallClient;
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest;
import com.google.android.gms.common.moduleinstall.ModuleInstallResponse;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

// Downloadable Latin recognition model. Never send documents or recognised text to a service.
@CapacitorPlugin(name="BloodDocumentScan")
public class BloodDocumentScanPlugin extends Plugin {
    private static final int MAX_BYTES=12*1024*1024, MAX_EDGE=2400, MAX_PAGES=8, MAX_TEXT=200000;
    private final ExecutorService executor=Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy=new AtomicBoolean(false);
    private void verifyPlayServices(){
        if(GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(getContext())!=ConnectionResult.SUCCESS)
            throw new IllegalStateException("Google Play Services unavailable or needs updating.");
    }
    private boolean modelReady(ModuleInstallClient client,TextRecognizer recognizer)throws Exception{
        return Tasks.await(client.areModulesAvailable(recognizer),15,TimeUnit.SECONDS).areModulesAvailable();
    }
    // This operation accepts no documents or personal data. A request completing does not
    // necessarily mean the module is installed; always check actual availability.
    @PluginMethod public void prepare(PluginCall call){
        if(!busy.compareAndSet(false,true)){call.reject("Another scanner operation is running","OCR_BUSY");return;}
        boolean request=Boolean.TRUE.equals(call.getBoolean("download",false));
        executor.execute(()->{
            TextRecognizer recognizer=null;
            try{
                verifyPlayServices();
                recognizer=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
                ModuleInstallClient client=ModuleInstall.getClient(getContext());
                boolean ready=modelReady(client,recognizer);
                if(!ready&&request){
                    ModuleInstallResponse response=Tasks.await(client.installModules(
                        ModuleInstallRequest.newBuilder().addApi(recognizer).build()),30,TimeUnit.SECONDS);
                    // Recheck even for session zero. Play services owns the asynchronous download.
                    ready=modelReady(client,recognizer);
                }
                JSObject result=new JSObject();result.put("ready",ready);result.put("downloadRequested",!ready&&request);call.resolve(result);
            }catch(Exception e){call.reject("Scanner setup unavailable. Check Google Play Services and internet access, then retry. Text import remains available.","OCR_SETUP");}
            finally{if(recognizer!=null)recognizer.close();busy.set(false);}
        });
    }
    @PluginMethod public void scan(PluginCall call){
        String encoded=call.getString("base64"),kind=call.getString("kind","");
        if(encoded==null || encoded.length()>4L*((MAX_BYTES+2)/3) || !("pdf".equals(kind)||"image".equals(kind))){
            call.reject("Choose a supported PDF or image up to 12 MB");return;
        }
        if(!busy.compareAndSet(false,true)){call.reject("Another scan is running");return;}
        executor.execute(()->{
            TextRecognizer recognizer=null;
            try{
                recognizer=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
                try{
                    verifyPlayServices();
                    if(!modelReady(ModuleInstall.getClient(getContext()),recognizer)){
                        call.reject("Scanner model is not ready. Download or check the scanner in the importer first.","OCR_NOT_READY");return;
                    }
                }catch(Exception e){call.reject("Cannot check scanner readiness. Update Google Play Services or retry setup.","OCR_SETUP");return;}
                byte[] bytes=Base64.decode(encoded,Base64.DEFAULT);
                if(bytes.length==0||bytes.length>MAX_BYTES)throw new IllegalArgumentException("Invalid file size");
                String text;int count=1;
                if("pdf".equals(kind)){
                    if(bytes.length<5||bytes[0]!='%'||bytes[1]!='P'||bytes[2]!='D'||bytes[3]!='F'||bytes[4]!='-')throw new IllegalArgumentException("Invalid PDF file");
                    // PdfRenderer requires a seekable descriptor. Unlink the temporary file immediately
                    // after opening it; the descriptor remains valid until the renderer closes.
                    File temp=File.createTempFile("blood-scan-", ".pdf",getContext().getCacheDir());
                    ParcelFileDescriptor fd=null;
                    try{
                        try(FileOutputStream out=new FileOutputStream(temp)){out.write(bytes);}
                        fd=ParcelFileDescriptor.open(temp,ParcelFileDescriptor.MODE_READ_ONLY);
                        if(!temp.delete())throw new IllegalStateException("Could not secure temporary document");
                        try(PdfRenderer renderer=new PdfRenderer(fd)){
                            fd=null;count=renderer.getPageCount();
                            if(count<1||count>MAX_PAGES)throw new IllegalArgumentException("Use a PDF with 1–8 pages, one blood draw at a time");
                            StringBuilder sb=new StringBuilder();
                            for(int i=0;i<count;i++){
                                try(PdfRenderer.Page page=renderer.openPage(i)){
                                    double scale=Math.min(4.0,MAX_EDGE/(double)Math.max(page.getWidth(),page.getHeight()));
                                    Bitmap b=Bitmap.createBitmap(Math.max(1,(int)Math.round(page.getWidth()*scale)),Math.max(1,(int)Math.round(page.getHeight()*scale)),Bitmap.Config.ARGB_8888);
                                    try{b.eraseColor(Color.WHITE);page.render(b,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);sb.append("Page ").append(i+1).append("\n").append(recognize(recognizer,b)).append("\n");}
                                    finally{b.recycle();}
                                }
                                if(sb.length()>MAX_TEXT)throw new IllegalArgumentException("Report text too long");
                            }
                            text=sb.toString();
                        }
                    }finally{if(fd!=null)fd.close();if(temp.exists())temp.delete();}
                }else{
                    Bitmap b=decodeImage(bytes);
                    if(b==null)throw new IllegalArgumentException("Unsupported or damaged image");
                    try{text=recognize(recognizer,b);}finally{b.recycle();}
                }
                if(text.trim().isEmpty()||text.length()>MAX_TEXT)throw new IllegalArgumentException("No readable text or report too long");
                JSObject result=new JSObject();result.put("text",text);result.put("pages",count);call.resolve(result);
            }catch(IllegalArgumentException e){call.reject("Document format, size or readable text is unsupported. Check the report or paste results manually.","OCR_DOCUMENT");}
            catch(Exception e){call.reject("On-device recognition failed. Check image clarity or try scanner setup again. Text import remains available.","OCR_RECOGNITION");}
            finally{if(recognizer!=null)recognizer.close();busy.set(false);}
        });
    }
    private static Bitmap decodeImage(byte[] bytes)throws Exception{
        if(Build.VERSION.SDK_INT>=28){
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(bytes)),(decoder,info,source)->{
                int w=info.getSize().getWidth(),h=info.getSize().getHeight();
                double scale=Math.min(1.0,MAX_EDGE/(double)Math.max(w,h));
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                decoder.setTargetSize(Math.max(1,(int)Math.round(w*scale)),Math.max(1,(int)Math.round(h*scale)));
            });
        }
        BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,bounds);
        if(bounds.outWidth<1||bounds.outHeight<1)return null;
        BitmapFactory.Options options=new BitmapFactory.Options();options.inSampleSize=1;
        while(Math.max(bounds.outWidth,bounds.outHeight)/options.inSampleSize>MAX_EDGE)options.inSampleSize*=2;
        return BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
    }
    private static String recognize(TextRecognizer recognizer,Bitmap b)throws Exception{
        return Tasks.await(recognizer.process(InputImage.fromBitmap(b,0)),30,TimeUnit.SECONDS).getText();
    }
}
