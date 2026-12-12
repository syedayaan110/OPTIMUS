package in.ayaan.optimus;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.text.InputType;
import android.util.AtomicFile;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

public final class Main extends Activity {
    private static final int BG=0xff0c1118, CARD=0xff182334, MUTED=0xffafc0d6, GREEN=0xff70edc6;
    private static final int READ=71, WRITE=72;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Handler clock=new Handler(Looper.getMainLooper());
    private final Runnable timeout=()->lock();
    private int epoch=0;
    private boolean busy,visible;
    private AtomicFile file;
    private Notebook book;
    private JSONObject previous;
    private String restore,query="";
    private ScrollView scroll;
    private LinearLayout body;
    private AlertDialog dialog;
    private int limit=25;

    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        file=new AtomicFile(new File(getNoBackupFilesDir(),"notebook-v1"));
        scroll=new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(BG);
        scroll.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        setContentView(scroll);
        gate();
    }
    @Override protected void onStart(){super.onStart();visible=true;}
    @Override protected void onStop(){visible=false;lock();super.onStop();}
    @Override protected void onDestroy(){clock.removeCallbacks(timeout);worker.shutdown();super.onDestroy();}
    @Override public void onUserInteraction(){super.onUserInteraction();refreshTimeout();}
    private void refreshTimeout(){
        clock.removeCallbacks(timeout);
        if(book!=null)clock.postDelayed(timeout,300000);
    }
    private void lock(){
        epoch++;book=null;previous=null;restore=null;query="";limit=25;
        if(dialog!=null){dialog.dismiss();dialog=null;}
        clock.removeCallbacks(timeout);
        gate();
    }
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private GradientDrawable box(int color){
        GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(13));return d;
    }
    private LinearLayout layout(boolean horizontal){
        LinearLayout row=new LinearLayout(this);
        row.setOrientation(horizontal?LinearLayout.HORIZONTAL:LinearLayout.VERTICAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        return row;
    }
    private void page(){
        scroll.removeAllViews();
        body=layout(false);
        body.setGravity(Gravity.TOP);
        body.setPadding(dp(18),dp(18),dp(18),dp(32));
        scroll.addView(body);
        LinearLayout bar=row(body);
        TextView logo=label(bar,"◈  OPTIMUS",17,GREEN);
        logo.setLetterSpacing(.09f);
        logo.setTypeface(Typeface.DEFAULT_BOLD);
        logo.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));
        if(book!=null) button(bar,"Lock",this::lock,false);
        else label(bar,"On device",13,MUTED);
        scroll.scrollTo(0,0);
    }
    private LinearLayout row(LinearLayout parent){
        LinearLayout row=layout(true);parent.addView(row,new LinearLayout.LayoutParams(-1,-2));return row;
    }
    private TextView label(LinearLayout parent,String text,int size,int color){
        TextView v=new TextView(this);v.setText(text);v.setTextSize(size);v.setTextColor(color);
        v.setPadding(0,dp(6),0,dp(6));v.setLineSpacing(dp(3),1);v.setSaveEnabled(false);
        parent.addView(v);return v;
    }
    private void heading(String text){
        TextView h=label(body,text,29,Color.WHITE);h.setTypeface(Typeface.DEFAULT_BOLD);h.setPadding(0,dp(18),0,dp(8));
    }
    private Button button(LinearLayout parent,String text,Runnable action,boolean primary){
        Button b=new Button(this);b.setText(text);b.setTextSize(14);b.setAllCaps(false);
        b.setTextColor(primary?BG:GREEN);b.setBackground(box(primary?GREEN:CARD));
        b.setMinWidth(0);b.setMinimumWidth(0);b.setMinHeight(dp(46));b.setPadding(dp(9),dp(7),dp(9),dp(7));
        LinearLayout.LayoutParams lp=parent.getOrientation()==LinearLayout.HORIZONTAL?
            new LinearLayout.LayoutParams(0,-2,1):new LinearLayout.LayoutParams(-1,-2);
        lp.setMargins(dp(2),dp(5),dp(2),dp(5));parent.addView(b,lp);
        b.setOnClickListener(v->{if(!busy)action.run();});
        return b;
    }
    private EditText field(String hint,boolean secret){
        EditText v=new EditText(this);v.setHint(hint);v.setTextSize(16);v.setTextColor(Color.WHITE);
        v.setHintTextColor(MUTED);v.setPadding(dp(14),dp(12),dp(14),dp(12));v.setBackground(box(CARD));
        v.setInputType(InputType.TYPE_CLASS_TEXT|(secret?InputType.TYPE_TEXT_VARIATION_PASSWORD:InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS|InputType.TYPE_TEXT_FLAG_MULTI_LINE));
        v.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        v.setSaveEnabled(false);v.setSingleLine(secret);
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);
        p.setMargins(0,dp(6),0,dp(6));body.addView(v,p);
        return v;
    }
    private void notice(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    private void gate(){
        page();
        boolean fresh=!file.getBaseFile().exists() && !new File(file.getBaseFile()+".bak").exists();
        boolean create=fresh&&restore==null;
        heading(create?"Your private notebook":fresh?"Restore notebook":"Welcome back");
        label(body,create?"Save tasks, notes and study cards on this device. Pick a unique passphrase of at least 12 characters. There is no recovery service.":"Enter the original passphrase to unlock your notebook.",15,MUTED);
        label(body,"Passphrase",13,GREEN);
        EditText pass=field("At least 12 characters",true);
        EditText repeat=create?field("Repeat passphrase",true):null;
        TextView status=label(body,"",14,MUTED);
        button(body,create?"Create notebook":fresh?"Restore":"Unlock",()->{
            String password=pass.getText().toString();
            if(password.length()<12||password.length()>256){status.setText("Use 12–256 characters.");return;}
            if(repeat!=null&&!password.equals(repeat.getText().toString())){status.setText("Passphrases do not match.");return;}
            pass.setText("");if(repeat!=null)repeat.setText("");
            busy=true;
            status.setText("Opening your notebook…");
            final int version=epoch;
            final String backup=restore;
            worker.execute(()->{
                try {
                    String raw=fresh?backup:new String(file.readFully(),UTF_8);
                    Notebook opened=new Notebook(password,raw);
                    if(fresh)write(opened.seal(opened.db));
                    runOnUiThread(()->{
                        busy=false;
                        if(!visible||version!=epoch){gate();return;}
                        book=opened;restore=null;refreshTimeout();home("");
                    });
                } catch(Exception ex){
                    runOnUiThread(()->{busy=false;status.setText("Could not open. Check the passphrase, backup and free space.");});
                }
            });
        },true);
        if(create)button(body,"Restore encrypted backup",()->pick(false),false);
        else if(fresh)button(body,"Cancel restore",this::lock,false);
        label(body,"Private by default  ·  Offline  ·  ₹0 API fees",13,MUTED);
    }
    private void write(String data)throws Exception{
        FileOutputStream stream=file.startWrite();
        try{stream.write(data.getBytes(UTF_8));file.finishWrite(stream);}
        catch(Exception ex){file.failWrite(stream);throw ex;}
    }
    private void commit(JSONObject next,String report,boolean undo,Runnable after){
        if(busy||book==null)return;
        final Notebook target=book;
        busy=true;
        worker.execute(()->{
            try {
                write(target.seal(next));
                runOnUiThread(()->{
                    busy=false;
                    if(book!=target)return;
                    previous=undo?target.db:null;
                    target.db=next;
                    if(after!=null)after.run();else home(report);
                });
            }catch(Exception ex){runOnUiThread(()->{busy=false;notice("Could not save. Check storage or export a backup.");});}
        });
    }
    private void navigation(){
        page();
        LinearLayout tabs=row(body);
        button(tabs,"Today",()->home(""),false);
        button(tabs,"Notebook",()->{query="";limit=25;library();},false);
        button(tabs,"Activity",this::activity,false);
    }
    private void home(String report){
        navigation();
        label(body,Notebook.today()+"  ·  IST",13,GREEN);
        heading("What’s next?");
        try{label(body,Notebook.summary(book.db,"brief"),16,MUTED);}catch(Exception ex){notice("Cannot read notebook.");}
        EditText input=field("task Revise Python && expense 45 tea",false);
        input.setMinLines(2);
        button(body,"Review",()->preview(input.getText().toString()),true);
        LinearLayout quick=row(body);
        button(quick,"Brief",()->input.setText("brief"),false);
        button(quick,"Week",()->input.setText("prepare my week"),false);
        button(quick,"Cards",()->input.setText("review"),false);
        if(!report.isEmpty())label(body,report.trim(),16,GREEN);
        if(previous!=null)button(body,"Undo last change",()->{
            try{
                JSONObject prior=new JSONObject(previous.toString());
                prior.put("audit",new JSONArray(book.db.getJSONArray("audit").toString()));
                Notebook.audit(prior,"undo");
                commit(prior,"Last change undone.",false,null);
            }catch(Exception ex){notice("Cannot undo.");}
        },false);
        label(body,"Join up to eight steps with &&. Try remember, find, task, note, habit, expense, draft, or card question | answer. Enter plain text to get a category suggestion.",14,MUTED);
        label(body,"Keep credentials and one-time codes out of the notebook. Drafts stay here.",14,MUTED);
    }
    private void preview(String command){
        try{
            List<Notebook.Step> steps=book.plan(command);
            LinearLayout panel=layout(false);panel.setPadding(dp(18),dp(8),dp(18),dp(10));
            ScrollView visibleSteps=new ScrollView(this);visibleSteps.addView(panel);
            boolean trainable=false;
            for(Notebook.Step step:steps){
                if(Notebook.category(step.type))trainable=true;
                if(step.proposed!=null){
                    Spinner select=new Spinner(this);
                    ArrayAdapter<String> choices=new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,Notebook.categories);
                    select.setAdapter(choices);select.setSelection(Arrays.asList(Notebook.categories).indexOf(step.type));
                    select.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener(){
                        public void onNothingSelected(AdapterView<?> a){}
                        public void onItemSelected(AdapterView<?> a,View v,int i,long id){step.type=Notebook.categories[i];}
                    });
                    panel.addView(select);
                }else label(panel,step.type,15,GREEN);
                if(!step.text.isEmpty())label(panel,step.describe(),16,Color.WHITE);
            }
            CheckBox learn=new CheckBox(this);
            learn.setText("Train local suggestions on these labels");
            if(trainable)panel.addView(learn);
            dialog=new AlertDialog.Builder(this).setTitle("Review steps").setView(visibleSteps)
                .setNegativeButton("Cancel",null).setPositiveButton("Run plan",(d,w)->{
                    if(book==null||busy)return;
                    try{
                        StringBuilder result=new StringBuilder();
                        JSONObject next=book.run(steps,learn.isChecked(),result);
                        commit(next,result.toString(),true,null);
                    }catch(Exception ex){notice("Plan failed. No changes saved.");}
                }).show();
        }catch(IllegalArgumentException ex){notice(ex.getMessage());}
        catch(Exception ex){notice("Cannot review these steps.");}
    }
    private void library(){
        navigation();heading("Notebook");
        EditText search=field("Search saved text",false);search.setText(query);
        button(body,"Search",()->{query=search.getText().toString();limit=25;library();},true);
        try{
            List<JSONObject> entries=Notebook.search(book.db,query);
            label(body,entries.size()+" entries",14,MUTED);
            for(JSONObject e:entries.subList(0,Math.min(limit,entries.size())))entry(e);
            if(entries.size()>limit)button(body,"Show more",()->{limit+=25;library();},false);
        }catch(Exception ex){notice("Cannot read notebook.");}
    }
    private void change(JSONObject e,String op){
        if(book==null||busy)return;
        try {
            boolean undo=!op.equals("Forget");
            if(!undo)query="";
            commit(book.edit(e.getString("id"),op),"",undo,this::library);
        } catch(Exception ex){notice("No change saved.");}
    }
    private void entry(JSONObject e){
        String k=e.optString("type");
        String when=k.equals("card")?(e.optLong("due")<=System.currentTimeMillis()?" · Due now":" · Due "+Notebook.day(e.optLong("due"))):"";
        label(body,k+"  ·  "+Notebook.day(e.optLong("at"))+when,13,GREEN);
        label(body,Notebook.line(e),17,Color.WHITE);
        LinearLayout actions=row(body);
        if(k.equals("task")||k.equals("habit")){
            String op=k.equals("task")?(e.optBoolean("done")?"Reopen":"Done"):(Notebook.today().equals(e.optString("last"))?"Checked today":"Check in");
            button(actions,op,()->change(e,op),false);
        }
        if(k.equals("card"))button(actions,"Reveal",()->{
            dialog=new AlertDialog.Builder(this).setMessage(e.optString("answer"))
                .setPositiveButton("Got it",(d,w)->change(e,"Got it"))
                .setNegativeButton("Again",(d,w)->change(e,"Again")).show();
        },false);
        button(actions,"Forget",()->{
            dialog=new AlertDialog.Builder(this).setMessage("Remove this entry and its training example? You cannot undo this.")
                .setNegativeButton("Keep",null).setPositiveButton("Remove",(d,w)->change(e,"Forget")).show();
        },false);
    }
    private void activity(){
        navigation();heading("Activity");
        JSONArray training=book.db.optJSONArray("training");
        label(body,book.db.optJSONArray("items").length()+" entries · "+training.length()+" examples\n"+
            file.getBaseFile().length()/1000+" / 3,000 kB · ₹0 API spend",15,MUTED);
        int[] total=new int[2],correct=new int[2];
        long today=(System.currentTimeMillis()+19800000)/86400000;
        for(int i=0;i<training.length();i++){
            JSONObject record=training.optJSONObject(i);
            if(record.isNull("proposed"))continue;
            long age=today-(record.optLong("at")+19800000)/86400000;
            if(age<0||age>=14)continue;
            int n=(int)age/7;
            total[n]++;
            if(record.optString("type").equals(record.optString("proposed")))correct[n]++;
        }
        label(body,"Category suggestions",18,GREEN);
        for(int n=0;n<2;n++)label(body,(n==0?"Last 7 days · ":"Previous 7 days · ")+
            (total[n]==0?"No reviewed suggestions":correct[n]+" / "+total[n]+" accepted"),14,MUTED);
        button(body,"Save encrypted backup",()->pick(true),true);
        label(body,"Restore on a fresh installation with the original passphrase. The file picker locks this session.",14,MUTED);
        label(body,"Recent actions",18,GREEN);
        JSONArray logs=book.db.optJSONArray("audit");
        for(int i=0;i<Math.min(50,logs.length());i++){
            JSONObject a=logs.optJSONObject(i);
            label(body,Notebook.day(a.optLong("at"))+" · "+a.optString("event"),14,MUTED);
        }
    }
    private void pick(boolean save){
        Intent i=new Intent(save?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType(save?"application/json":"*/*");
        if(save)i.putExtra(Intent.EXTRA_TITLE,"optimus-backup.json");
        try{startActivityForResult(i,save?WRITE:READ);}
        catch(ActivityNotFoundException ex){notice("No file picker available.");}
    }
    @Override protected void onActivityResult(int request,int result,Intent reply){
        super.onActivityResult(request,result,reply);
        if(result!=RESULT_OK||reply==null)return;
        Uri uri=reply.getData();
        if(uri==null||!"content".equals(uri.getScheme()))return;
        busy=true;
        worker.execute(()->{
            try {
                if(request==WRITE){
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){out.write(file.readFully());}
                    runOnUiThread(()->{busy=false;notice("Encrypted backup saved.");});
                } else {
                    ByteArrayOutputStream data=new ByteArrayOutputStream();
                    try(InputStream in=getContentResolver().openInputStream(uri)){
                        byte[] buf=new byte[8192];int n;
                        while((n=in.read(buf))!=-1){
                            if(data.size()+n>Notebook.MAX)throw new IOException();
                            data.write(buf,0,n);
                        }
                    }
                    runOnUiThread(()->{busy=false;restore=new String(data.toByteArray(),UTF_8);gate();});
                }
            }catch(Exception ex){runOnUiThread(()->{busy=false;notice("File transfer failed.");});}
        });
    }
}
