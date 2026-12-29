package in.ayaan.optimus;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.Future;
import org.json.JSONObject;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Separate app-only UI. Only the four fixed JSON endpoints may reach the network. */
public final class Workspace extends Activity {
    private static final String ROOT="https://optimus-chat.vercel.app/";
    private static final String HOME=ROOT+"index.html";
    private static final int OPEN=301, SAVE=302;
    private WebView view;
    private ValueCallback<Uri[]> chooser;
    private byte[] export;
    private Future<?> task;
    private long job;
    private boolean closed;
    private void notice(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    private WebResourceResponse denied(){
        return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),
            new ByteArrayInputStream(new byte[0]));
    }
    private WebResourceResponse resource(WebResourceRequest r) {
        String url=r.getUrl().toString();
        if(!url.startsWith(ROOT))return denied();
        String name=url.substring(ROOT.length());
        if(!r.isForMainFrame() && (("POST".equals(r.getMethod()) && name.matches("api/(shared|chat|research|vision)")) ||
            ("GET".equals(r.getMethod()) && name.equals("api/shared"))))return null;
        if(!"GET".equals(r.getMethod()) || r.isForMainFrame()!=url.equals(HOME) ||
           !name.matches("index[.]html|[a-z-]+[.](js|css|svg|woff2)"))return denied();
        String type=name.endsWith(".html")?"text/html":name.endsWith(".js")?"application/javascript":
            name.endsWith(".css")?"text/css":name.endsWith(".svg")?"image/svg+xml":"font/woff2";
        try{
            return new WebResourceResponse(type,name.endsWith(".woff2")?null:"UTF-8",200,"OK",
                Collections.singletonMap("Cache-Control","no-store"),getAssets().open("workspace/"+name));
        }catch(IOException ex){return denied();}
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        LinearLayout panel=new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setFitsSystemWindows(true);
        panel.setBackgroundColor(Color.rgb(8,12,18));
        Button close=new Button(this);
        close.setText("‹   Quick chat              OPTIMUS  3.2");
        close.setTextColor(Color.rgb(104,224,255));close.setAllCaps(false);
        close.setBackgroundColor(Color.rgb(12,20,32));close.setOnClickListener(v->finish());
        panel.addView(close,new LinearLayout.LayoutParams(-1,-2));
        setContentView(panel);
        try{view=new WebView(this);}catch(RuntimeException e){
            notice("Update Android System WebView to use the workspace.");finish();return;
        }
        panel.addView(view,new LinearLayout.LayoutParams(-1,0,1));
        view.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        view.setBackgroundColor(Color.rgb(8,12,18));
        WebSettings settings=view.getSettings();
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        CookieManager.getInstance().setAcceptThirdPartyCookies(view,false);
        view.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){return resource(r);}
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                Uri u=r.getUrl();
                if(r.hasGesture() && r.isForMainFrame() && "https".equals(u.getScheme()) &&
                    u.getUserInfo()==null && u.getHost()!=null && u.getPort()==-1){
                    new AlertDialog.Builder(Workspace.this).setTitle("Open in your browser?").setMessage(u.toString())
                        .setNegativeButton("Cancel",null).setPositiveButton("Open",(d,i)->{
                            try{startActivity(new Intent(Intent.ACTION_VIEW,u).addCategory(Intent.CATEGORY_BROWSABLE));}
                            catch(RuntimeException e){notice("No browser available.");}
                        }).show();
                }
                return true;
            }
            @Override public void onPageFinished(WebView w,String url){
                if(HOME.equals(url))w.postDelayed(()->{
                    if(!closed)w.evaluateJavascript("document.documentElement.dataset.workspace==='3.2'",s->{
                        if(!"true".equals(s))notice("Workspace could not start. Update Android System WebView and reopen it.");
                    });
                },3000);
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> reply,FileChooserParams params){
                if(chooser!=null||!HOME.equals(w.getUrl()))return false;
                chooser=reply;
                try{
                    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                    startActivityForResult(i,OPEN);
                }catch(RuntimeException e){chooser=null;return false;}
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
        });
        view.addJavascriptInterface(new Host(),"OptimusHost");
        view.loadUrl(HOME);
    }
    // No navigation, notebook access, prompt-controlled paths, or arbitrary Android intents.
    private final class Host {
        @JavascriptInterface public void send(String data){
            if(data==null || data.length()>2100000)return;
            runOnUiThread(()->{
                if(closed || !HOME.equals(view.getUrl()))return;
                try{
                    JSONObject r=new JSONObject(data);
                    String op=r.getString("op");
                    if(op.equals("save")){save(r);return;}
                    if(op.equals("stop")){stop();return;}
                    if(!op.equals("generate")||data.length()>6000)return;
                    int id=r.getInt("id");
                    String q=r.getString("text");
                    if(q.isEmpty() || q.getBytes(UTF_8).length>1550)return;
                    runModel(id,q,r.optBoolean("deep"));
                }catch(Exception e){notice("Could not complete this request.");}
            });
        }
    }
    private void stop(){
        if(job!=0){try{Engine.cancel(job);}catch(LinkageError ignored){}job=0;}
        if(task!=null){task.cancel(true);task=null;}
    }
    private void deliver(long key,int id,String value,boolean partial,boolean error){
        runOnUiThread(()->{
            if(closed||job!=key||!HOME.equals(view.getUrl()))return;
            if(!partial){job=0;task=null;}
            try{
                JSONObject result=new JSONObject().put("id",id).put("partial",partial).put(error?"error":"text",value);
                view.evaluateJavascript("window.optimusReply("+result.toString().replace("\u2028","\\u2028").replace("\u2029","\\u2029")+")",null);
            }catch(Exception e){notice("Unable to display the answer.");}
        });
    }
    private void runModel(int id,String q,boolean deep){
        stop();
        final long key=Main.sequence.incrementAndGet();
        job=key;
        task=Main.inference.submit(()->{
            try{
                ActivityManager.MemoryInfo memory=new ActivityManager.MemoryInfo();
                getSystemService(ActivityManager.class).getMemoryInfo(memory);
                if(memory.lowMemory)throw new IOException();
                byte[] file=LocalAssets.model(getApplicationContext(),n->{
                    if(n%10==0)deliver(key,id,"Checking model · "+n+"%",true,false);
                });
                if(Thread.currentThread().isInterrupted())return;
                byte[] data=Engine.generate(file,Chat.prompt(q,"").getBytes(UTF_8),deep?192:160,key,
                    raw->deliver(key,id,new String(raw,UTF_8),true,false));
                if(data==null || data.length==0)throw new IOException();
                deliver(key,id,new String(data,UTF_8),false,false);
            }catch(Exception|LinkageError e){
                deliver(key,id,e instanceof EOFException?"Free 2.1 GB for model extraction and retry.":
                    "Shorten the prompt, close other apps and retry on this screen.",false,true);
            }
        });
    }
    private void save(JSONObject r)throws Exception{
        String name=r.getString("name");
        if(export!=null || !Arrays.asList("OPTIMUS.optimus","optimus-chat.json","OPTIMUS-report.txt").contains(name))return;
        export=android.util.Base64.decode(r.getString("text"),android.util.Base64.NO_WRAP);
        try{
            Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,name);
            startActivityForResult(i,SAVE);
        }catch(RuntimeException e){export=null;throw e;}
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        Uri uri=result==RESULT_OK && data!=null?data.getData():null;
        if(uri!=null && !"content".equals(uri.getScheme()))uri=null;
        if(code==OPEN && chooser!=null){
            chooser.onReceiveValue(uri==null?null:new Uri[]{uri});chooser=null;
        }else if(code==SAVE && export!=null){
            byte[] bytes=export;export=null;
            if(uri==null)return;
            final Uri destination=uri;
            new Thread(()->{
                try(OutputStream out=getContentResolver().openOutputStream(destination,"wt")){
                    if(out==null)throw new IOException();
                    out.write(bytes);
                }catch(Exception e){runOnUiThread(()->notice("Could not save this copy."));}
            }).start();
        }
    }
    @Override protected void onPause(){if(view!=null)view.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(view!=null)view.onResume();}
    @Override protected void onDestroy(){
        closed=true;stop();
        if(chooser!=null)chooser.onReceiveValue(null);
        if(view!=null){
            view.removeJavascriptInterface("OptimusHost");
            ((ViewGroup)view.getParent()).removeView(view);
            view.destroy();
        }
        super.onDestroy();
    }
}
