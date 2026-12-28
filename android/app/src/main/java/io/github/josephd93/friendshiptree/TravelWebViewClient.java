package io.github.josephd93.friendshiptree;
import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.util.Collections;

final class TravelWebViewClient extends BridgeWebViewClient {
 private final Context context;
 TravelWebViewClient(Bridge bridge,Context c){super(bridge);context=c.getApplicationContext();}
 @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
  Uri url=request.getUrl();String host=url.getHost(),scheme=url.getScheme();
  // Preserve Capacitor local files and the app shell; its native HTTP tunnel is not a local asset.
  boolean web="http".equalsIgnoreCase(scheme)||"https".equalsIgnoreCase(scheme);
  boolean local="localhost".equalsIgnoreCase(host);
  if(local&&url.getPath()!=null&&url.getPath().startsWith("/_capacitor_http_interceptor_")){
   try{Uri dest=Uri.parse(url.getQueryParameter("u"));host=dest.getHost();}catch(Exception e){host=null;}local=false;
  }
  if(web&&!local&&!TravelNetworkPolicy.foreground(context,host))
   return new WebResourceResponse("text/plain","UTF-8",503,"Wi-Fi only",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream("Network paused until Wi-Fi".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
  return super.shouldInterceptRequest(view,request);
 }
}
