package in.ayaan.optimus;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.UUID;

/** Tests the real launcher in a fresh disposable emulator. Never run on a personal vault. */
public class ModelProbe extends Instrumentation {
    private Activity activity;
    private final ArrayList<TextView> screen=new ArrayList<>();
    private void visit(View v){
        if(v instanceof TextView)screen.add((TextView)v);
        if(v instanceof ViewGroup){
            ViewGroup group=(ViewGroup)v;
            for(int i=0;i<group.getChildCount();i++)visit(group.getChildAt(i));
        }
    }
    private void scan(){
        screen.clear();
        visit(activity.getWindow().getDecorView());
    }
    private TextView named(String value){
        for(TextView view:screen)if(view.getText().toString().equals(value))return view;
        throw new AssertionError("Missing control "+value);
    }
    private void click(String value){
        runOnMainSync(()->{scan();named(value).performClick();});
    }
    private void fill(String value){
        runOnMainSync(()->{
            scan();int count=0;
            for(TextView view:screen)if(view instanceof EditText){view.setText(value);count++;}
            if(count==0)throw new AssertionError("Missing field");
        });
    }
    private void await(String match,long ms){
        long deadline=SystemClock.elapsedRealtime()+ms;
        while(SystemClock.elapsedRealtime()<deadline){
            boolean[] ok={false};
            runOnMainSync(()->{
                scan();
                for(TextView view:screen){
                    String t=view.getText().toString().trim();
                    if(!(view instanceof EditText)&&t.matches(match))ok[0]=true;
                }
            });
            if(ok[0])return;
            SystemClock.sleep(300);
        }
        if(match.equals("4[.]?")){
            runOnMainSync(()->{
                for(TextView view:screen){
                    if(!(view instanceof EditText))step(view.getText().toString());
                }
            });
        }
        throw new AssertionError("No expected result for "+match);
    }
    private void step(String value){
        Bundle data=new Bundle();
        data.putString("stage",value);
        sendStatus(1,data);
    }
    private android.webkit.WebView web;
    private void locate(View node){
        if(node instanceof android.webkit.WebView){web=(android.webkit.WebView)node;return;}
        if(node instanceof ViewGroup){
            ViewGroup g=(ViewGroup)node;
            for(int i=0;i<g.getChildCount();i++)locate(g.getChildAt(i));
        }
    }
    private void checkWorkspace()throws Exception{
        Activity room=startActivitySync(new Intent().setClassName("in.ayaan.optimus.full321","in.ayaan.optimus.Workspace").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        waitForIdleSync();
        runOnMainSync(()->locate(room.getWindow().getDecorView()));
        if(web==null)throw new AssertionError("No workspace view");
        java.util.concurrent.atomic.AtomicBoolean ok=new java.util.concurrent.atomic.AtomicBoolean();
        String js="document.documentElement.dataset.workspace==='3.2' && typeof window.OptimusHost.send==='function' && document.getElementById('modelName').textContent.includes('4B')";
        for(int i=0;i<100 && !ok.get();i++){
            runOnMainSync(()->web.evaluateJavascript(js,value->ok.set("true".equals(value))));
            SystemClock.sleep(300);
        }
        if(!ok.get())throw new AssertionError("Bundled workspace did not initialize offline");
        runOnMainSync(()->room.finish());
        step("PASS offline 3.2 workspace and Android bridge");
    }
    private boolean online=false;
    @Override public void onCreate(Bundle args){
        super.onCreate(args);
        online=args!=null&&"yes".equals(args.getString("online"));
        start();
    }
    @Override public void onStart(){
        Bundle out=new Bundle();
        try{
            if(!android.os.Build.FINGERPRINT.contains("generic")&&!android.os.Build.MODEL.contains("sdk")&&!android.os.Build.PRODUCT.contains("sdk"))
                throw new AssertionError("Use a disposable emulator only");
            Intent intent=new Intent(Intent.ACTION_MAIN).setClassName(
                "in.ayaan.optimus.full321","in.ayaan.optimus.Main").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity=startActivitySync(intent);
            waitForIdleSync();
            await("How can I help[?]",10000);
            if(online){
                // A public release must also be able to reach the shared service.
                java.lang.reflect.Method request=activity.getClassLoader().loadClass("in.ayaan.optimus.Assistant")
                    .getDeclaredMethod("request",String.class,String.class,String.class);
                request.setAccessible(true);
                org.json.JSONObject reply=(org.json.JSONObject)request.invoke(null,"https://optimus-chat.vercel.app/api/research",
                    "{\"question\":\"latest Python version\"}",null);
                if(!reply.getString("reply").contains("[1]")||reply.getJSONArray("sources").length()<1)
                    throw new AssertionError("No live Python release evidence");
                step("Live research endpoint returned cited evidence");
                out.putString("result","ANDROID_RESEARCH_PASS");
                finish(Activity.RESULT_OK,out);
                return;
            }
            await("Research",5000);
            java.lang.reflect.Method route=activity.getClassLoader().loadClass("in.ayaan.optimus.Chat").getDeclaredMethod("online",String.class);
            route.setAccessible(true);
            if(!(Boolean)route.invoke(null,"latest Python release")||(Boolean)route.invoke(null,"what is Python?")||(Boolean)route.invoke(null,"offline current news"))
                throw new AssertionError("Research routing");
            step("Launcher and research route verified");
            await("Transfer chat",5000);
            Class<?> transfer=activity.getClassLoader().loadClass("in.ayaan.optimus.Transfer");
            java.lang.reflect.Method unpack=transfer.getDeclaredMethod("unpack",byte[].class,String.class);
            unpack.setAccessible(true);
            // Public fixture created by the browser implementation. No real messages or credentials.
            byte[] exported=android.util.Base64.decode("T1BUMeGV7db6MB6I4WvYoKLUA/L3F6yWxpW7TPttXJDLOUq9QOJWMsY4PE42qIpgk9ymBUykJiMRb7KozC/2vDRrUXvNii6KXZKvkN/tESpPv/5PnILl5EWOp5KMNmLGvrxvlp3qI19eGck9c6cp+67ZrmHW8BhMeM2dVgQN6VO6GNwVak/jH2oL1g==",0);
            String[] pair=(String[])unpack.invoke(null,exported,"Public fixture only");
            if(!"Transfer verified.".equals(pair[1]))throw new AssertionError("Cross-platform chat transfer");
            java.lang.reflect.Method pack=transfer.getDeclaredMethod("pack",String.class,String.class,String.class);
            pack.setAccessible(true);
            byte[] copy=(byte[])pack.invoke(null,pair[0],pair[1],"Public fixture only");
            if(!"Question?".equals(((String[])unpack.invoke(null,copy,"Public fixture only"))[0]))
                throw new AssertionError("Android transfer");
            step("Imported OPT1 web fixture and checked Android round trip");
            fill("What is 2 + 2? Reply with just the digit.");
            long start=SystemClock.elapsedRealtime();
            click("Send");
            await("4[.]?",300000);
            out.putLong("firstAnswerMs",SystemClock.elapsedRealtime()-start);
            SystemClock.sleep(2000);
            await("4[.]?",3000);
            step("Qwen3 generated the expected answer");
            click("New chat");
            fill("Write a list of ten cities.");
            click("Send");
            click("Stop");
            await("Stopped[.]",5000);
            click("Private notebook");
            await("Your private notebook",7000);
            String pass=UUID.randomUUID().toString();
            fill(pass);
            click("Create notebook");
            await("Review",60000);
            click("Lock");
            await("Welcome back",5000);
            fill(pass);
            click("Unlock");
            await("Review",60000);
            click("Ask");
            await("Ask OPTIMUS",5000);
            click("Today");
            await("Review",5000);
            checkWorkspace();
            out.putString("result","ANDROID_FULL_PASS");
            finish(Activity.RESULT_OK,out);
        }catch(Throwable e){
            if(e.getCause()!=null)e=e.getCause();
            out.putString("failure",e instanceof AssertionError ? e.getMessage():e.getClass().getName());
            finish(Activity.RESULT_CANCELED,out);
        }
    }
}
