package in.ayaan.optimus;
import android.app.Instrumentation;
import android.os.Bundle;
import android.os.SystemClock;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Run on a disposable emulator with the test-signed package. Reads only the model asset. */
public class ModelProbe extends Instrumentation {
    private void step(String s){
        Bundle b=new Bundle();b.putString("step",s);sendStatus(1,b);
    }
    @Override public void onCreate(Bundle args){super.onCreate(args);start();}
    @Override public void onStart(){
        Bundle result=new Bundle();
        long start=SystemClock.elapsedRealtime();
        try{
            step("Opening test model");
            byte[] model=LocalAssets.model(getTargetContext());
            step("Model ready in "+(SystemClock.elapsedRealtime()-start)+" ms");
            byte[] q="2+2=".getBytes(UTF_8);
            byte[] reply=Engine.generate(model,q,2,1,b->step("First output after "+(SystemClock.elapsedRealtime()-start)+" ms"));
            result.putString("probe",reply==null?"No output":new String(reply,UTF_8));
        }catch(Throwable e){result.putString("failure",e.getClass().getName());}
        result.putLong("elapsed_ms",SystemClock.elapsedRealtime()-start);
        finish(0,result);
    }
}
