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
    @Override public void onCreate(Bundle args){super.onCreate(args);start();}
    @Override public void onStart(){
        Bundle out=new Bundle();
        try{
            if(!android.os.Build.FINGERPRINT.contains("generic")&&!android.os.Build.MODEL.contains("sdk")&&!android.os.Build.PRODUCT.contains("sdk"))
                throw new AssertionError("Use a disposable emulator only");
            Intent intent=new Intent(Intent.ACTION_MAIN).setClassName(
                "in.ayaan.optimus.full06","in.ayaan.optimus.Main").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity=startActivitySync(intent);
            waitForIdleSync();
            await("How can I help[?]",10000);
            await("Research",5000);
            java.lang.reflect.Method route=activity.getClassLoader().loadClass("in.ayaan.optimus.Chat").getDeclaredMethod("online",String.class);
            route.setAccessible(true);
            if(!(Boolean)route.invoke(null,"latest Python release")||(Boolean)route.invoke(null,"what is Python?")||(Boolean)route.invoke(null,"offline current news"))
                throw new AssertionError("Research routing");
            step("Launcher and research route verified");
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
            out.putString("result","ANDROID_FULL_PASS");
            finish(Activity.RESULT_OK,out);
        }catch(Throwable e){
            out.putString("failure",e instanceof AssertionError ? e.getMessage():e.getClass().getName());
            finish(Activity.RESULT_CANCELED,out);
        }
    }
}
