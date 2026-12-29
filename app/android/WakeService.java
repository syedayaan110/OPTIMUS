package in.ayaan.optimus;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;
import android.widget.Toast;
import org.json.JSONObject;
import java.util.concurrent.*;

/** A user-started, visible session. Audio stays in RAM. No network or notebook access. */
public final class WakeService extends Service {
    static final String CHANNEL="wake-v1";
    static final int ID=202, HIT=203;
    static volatile boolean running;
    private static final ExecutorService listener=Executors.newSingleThreadExecutor();
    private final Handler timer=new Handler(Looper.getMainLooper());
    private volatile boolean ended;
    private final Runnable expire=()->shutdown("Listening session expired.");
    @Override public IBinder onBind(Intent i){return null;}
    static NotificationManager manager(Context c){ return c.getSystemService(NotificationManager.class); }
    static boolean available(Context c){
        NotificationManager n=manager(c);
        n.createNotificationChannel(new NotificationChannel(CHANNEL,"Hands-free microphone",NotificationManager.IMPORTANCE_DEFAULT));
        return n.areNotificationsEnabled() && n.getNotificationChannel(CHANNEL).getImportance()!=NotificationManager.IMPORTANCE_NONE;
    }
    private Notification message(String text,boolean sticky){
        int flags=PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,Main.class)
            .setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),flags);
        PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,WakeService.class).setAction("STOP"),flags);
        Notification.Builder n=new Notification.Builder(this,CHANNEL)
            .setContentTitle("OPTIMUS").setContentText(text).setContentIntent(open)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setOngoing(sticky)
            .setOnlyAlertOnce(true).setAutoCancel(!sticky);
        if(sticky)n.addAction(new Notification.Action.Builder(null,"Stop",stop).build());
        return n.build();
    }
    @Override public int onStartCommand(Intent intent,int flags,int id){
        if(intent==null||"STOP".equals(intent.getAction())||!available(this)){
            shutdown(null);return START_NOT_STICKY;
        }
        if(!running&&!ended){
            running=true;
            try {
                startForeground(ID,message("Listening locally for Hey Optimus · 30 min",true));
                timer.postDelayed(expire,30*60*1000L);
                listener.execute(this::monitor);
            }catch(RuntimeException ex){shutdown("Microphone service unavailable.");}
        }
        return START_NOT_STICKY;
    }
    private void monitor(){
        AudioRecord recorder=null;long ear=0;
        String status=null;boolean wake=false;
        try{
            ear=Engine.openEar(LocalAssets.voice(this));
            if(ear==0||ended)throw new IllegalStateException();
            int channel=AudioFormat.CHANNEL_IN_MONO,pcm=AudioFormat.ENCODING_PCM_16BIT;
            int min=AudioRecord.getMinBufferSize(16000,channel,pcm);
            if(min<0)throw new IllegalStateException();
            recorder=new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,16000,channel,pcm,Math.max(min,12800));
            recorder.startRecording();
            if(recorder.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IllegalStateException();
            short[] audio=new short[1600];int loops=0;
            while(!ended){
                int n=recorder.read(audio,0,audio.length);
                if(n<=0||(++loops%50==0 && !available(this)))throw new IllegalStateException();
                String json=Engine.hear(ear,audio,n);
                if(json==null)continue;
                String text=WakeDecision.from(new JSONObject(json));
                if("stop".equals(text)){status="Listening stopped.";break;}
                if("wake".equals(text)){wake=true;break;}
            }
        }catch(Exception|LinkageError ex){status="Listener unavailable. Check microphone access and storage.";}
        finally {
            if(recorder!=null)recorder.release();
            if(ear!=0)Engine.closeEar(ear);
            final boolean hit=wake;final String result=status;
            timer.post(()->{
                if(ended)return;
                shutdown(result);
                if(hit){
                    manager(this).notify(HIT,message("Wake phrase heard. Tap to unlock and ask.",false));
                    Main.woke();
                }
            });
        }
    }
    private void shutdown(String status){
        ended=true;running=false;timer.removeCallbacks(expire);
        if(status!=null)Toast.makeText(this,status,Toast.LENGTH_SHORT).show();
        stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();
    }
    @Override public void onDestroy(){
        ended=true;running=false;timer.removeCallbacks(expire);
        stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
    @Override public void onTaskRemoved(Intent i){shutdown(null);}
}
