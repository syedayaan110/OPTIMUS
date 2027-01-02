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
import android.speech.*;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.content.pm.PackageManager;
import android.Manifest;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

public final class Main extends Activity {
    private static final int BG=0xff070b13, CARD=0xff131e2d, MUTED=0xffadbed6, ACCENT=0xff69e9ff;
    private static final int READ=71, WRITE=72;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Handler clock=new Handler(Looper.getMainLooper());
    private final Runnable timeout=()->lock();
    private int epoch=0;
    private boolean busy,visible;
    private AtomicFile file;
    private volatile Notebook book;
    private JSONObject previous;
    private String restore,query="";
    private ScrollView scroll;
    private LinearLayout body;
    private AlertDialog dialog;
    private int limit=25;
    private Assistant assistant;
    private SpeechRecognizer recognizer;
    private TextToSpeech voice;
    private boolean voiceReady=false, deep=true, research=true;
    private String language="en-IN";
    private Future<?> network;
    private final ExecutorService requester=Executors.newSingleThreadExecutor();
    private int requestId;
    private EditText activeInput;
    static final java.util.concurrent.atomic.AtomicLong sequence=new java.util.concurrent.atomic.AtomicLong();
    static final ExecutorService inference=Executors.newSingleThreadExecutor();
    private static java.lang.ref.WeakReference<Main> front=new java.lang.ref.WeakReference<>(null);
    private static boolean pendingWake;
    private long currentJob;
    private String prior="",olderTurn="";
    static void woke(){
        Main m=front.get();
        if(m==null||!m.visible||m.book==null||!m.hasWindowFocus()||m.busy||m.dialog!=null&&m.dialog.isShowing()){
            pendingWake=true;return;
        }
        m.showWake();
    }
    private void showWake(){
        pendingWake=false;
        WakeService.manager(this).cancel(WakeService.HIT);
        if(wakeInput!=null&&wakeInput.isAttachedToWindow()&&wakeInput.length()==0){
            listen(wakeInput);
        }else notice("Wake phrase heard. Open Ask to dictate when ready.");
    }
    private EditText wakeInput;
    private void endWake(){
        stopService(new Intent(this,WakeService.class));
        WakeService.manager(this).cancel(WakeService.HIT);
        pendingWake=false;
    }
    private void enableWake(){
        if(WakeService.running){endWake();notice("Listening stopped.");return;}
        dialog=new AlertDialog.Builder(this).setTitle("Listen for Hey Optimus?")
            .setMessage("Uses your microphone on this device for up to 30 minutes, including with the screen off. No audio files are saved. Say stop listening or tap Stop in the notification. After waking, dictate in an empty Ask box or unlock the phone. No automatic actions.")
            .setNegativeButton("Cancel",null).setPositiveButton("Start",(d,n)->{
                ArrayList<String> permissions=new ArrayList<>();
                permissions.add(Manifest.permission.RECORD_AUDIO);
                if(Build.VERSION.SDK_INT>=33)permissions.add(Manifest.permission.POST_NOTIFICATIONS);
                permissions.removeIf(p->checkSelfPermission(p)==PackageManager.PERMISSION_GRANTED);
                if(!permissions.isEmpty()){
                    requestPermissions(permissions.toArray(new String[0]),106);
                    notice("After granting access, tap Hands-free again.");return;
                }
                if(!WakeService.available(this)){notice("Enable notifications so Stop is always visible.");return;}
                silence();
                try{startForegroundService(new Intent(this,WakeService.class));}
                catch(RuntimeException ex){notice("Listening unavailable. Check service permissions.");}
            }).show();
    }
    private TextView generating;
    private String lastReply="",lastQuestion="";
    private byte[] pendingTransfer;
    private static final int CHAT_OPEN=74,CHAT_SAVE=75,WORKSPACE=76;
    private void quickChat(){openChat(null);}
    private void openChat(String[] imported){
        page();
        heading("How can I help?");
        TextView chip=label(body,"QWEN3  4B    /    QUICK CHAT",12,ACCENT);
        chip.setLetterSpacing(.10f);
        button(body,"Open workspace",()->{
            if(currentJob!=0){notice("Stop the current reply first.");return;}
            dialog=new AlertDialog.Builder(this).setTitle("Open OPTIMUS 3.3.0?")
                .setMessage("Quick chat clears. Workspace saves history on this device outside your notebook. It checks for Shared AI online. Check the model before sending. Choose On device for local answers.")
                .setNegativeButton("Cancel",null).setPositiveButton("Open",(d,w)->{
                    endWake();silence();startActivityForResult(new Intent(this,Workspace.class),WORKSPACE);
                }).show();
        },true);
        label(body,"Daily plans  ·  Files  ·  Deep think  ·  Shared AI",13,MUTED);
        label(body,"Quick chat runs locally. Research asks first.",15,MUTED);
        LinearLayout line=row(body);
        button(line,"Private notebook",this::gate,false);
        button(line,"New chat",this::quickChat,false);
        LinearLayout turns=layout(false);
        body.addView(turns,new LinearLayout.LayoutParams(-1,-2));
        if(imported!=null){
            lastQuestion=imported[0];lastReply=imported[1];
            prior=Chat.turn(lastQuestion,lastReply);
            label(turns,"IMPORTED · last exchange",11,ACCENT);
            label(turns,lastQuestion,15,MUTED);
            label(turns,lastReply,16,Color.WHITE).setTextIsSelectable(true);
        }
        EditText input=field("Ask in English, Hinglish or Urdu",false);
        input.setMinLines(2);input.setMaxLines(6);
        input.setContentDescription("Message OPTIMUS");
        LinearLayout controls=row(body);
        button(controls,"Send",()->submitChat(input,turns,false),true);
        button(controls,"Research",()->submitChat(input,turns,true),false);
        button(controls,"Stop",()->{silence();endWake();notice("Stopped.");},false);
        quickAudio(input);
        button(body,"Transfer chat",this::transfer,false);
    }
    private void submitChat(EditText input,LinearLayout turns,boolean force){
        if(currentJob!=0){notice("Wait for the answer or tap Stop.");return;}
        String q=input.getText().toString().trim();
        try{Assistant.check(q);}catch(IllegalArgumentException e){notice(e.getMessage());return;}
        if(!force&&!Chat.online(q)){postChat(input,turns,false);return;}
        dialog=new AlertDialog.Builder(this).setTitle("Check public sources?")
            .setMessage("Send only this question to OPTIMUS and public search services. Keep personal details out.\\n\\n"+q)
            .setNegativeButton("Cancel",null)
            .setNeutralButton("Stay offline",(d,w)->postChat(input,turns,false))
            .setPositiveButton("Search",(d,w)->postChat(input,turns,true)).show();
    }
    private void postChat(EditText input,LinearLayout turns,boolean lookup){
            if(currentJob!=0){notice("Wait for the answer or tap Stop.");return;}
            String question=input.getText().toString().trim();
            try{Assistant.check(question);}catch(IllegalArgumentException e){notice(e.getMessage());return;}
            LinearLayout card=layout(false);
            card.setPadding(dp(14),dp(6),dp(14),dp(8));card.setBackground(box(CARD));
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);
            lp.setMargins(0,dp(8),0,dp(6));turns.addView(card,lp);reveal(card);
            if(turns.getChildCount()>6)turns.removeViewAt(0);
            label(card,"YOU",11,MUTED);
            label(card,question,16,Color.WHITE);
            label(card,"OPTIMUS",11,ACCENT);
            TextView result=label(card,"",16,Color.WHITE);
            result.setTextIsSelectable(true);
            if(lookup)lookup(question,result);else generate(input,result);
            input.setText("");input.clearFocus();
            android.view.inputmethod.InputMethodManager keyboard=getSystemService(android.view.inputmethod.InputMethodManager.class);
            if(keyboard!=null)keyboard.hideSoftInputFromWindow(input.getWindowToken(),0);
            result.post(()->scroll.fullScroll(View.FOCUS_DOWN));
    }
    private void lookup(String question,TextView result){
        silence();
        int version=requestId;
        generating=result;lastReply="";
        result.setText("Reading public sources…");
        network=requester.submit(()->{
            try{
                JSONObject response=Assistant.request("https://optimus-chat.vercel.app/api/research",
                    new JSONObject().put("question",question).toString(),null);
                String answer=response.getString("reply");
                JSONArray sources=response.getJSONArray("sources");
                android.text.SpannableStringBuilder text=new android.text.SpannableStringBuilder(answer);
                for(int i=0;i<Math.min(sources.length(),6);i++){
                    JSONObject item=sources.getJSONObject(i);
                    java.net.URI url=new java.net.URI(item.getString("url"));
                    if(!"https".equals(url.getScheme())||url.getHost()==null||url.getUserInfo()!=null||url.getPort()!=-1)continue;
                    text.append("\n\n");
                    int pos=text.length();
                    text.append("["+(i+1)+"] "+item.getString("title")+" · "+url.getHost());
                    text.setSpan(new android.text.style.URLSpan(url.toASCIIString()),pos,text.length(),android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                }
                runOnUiThread(()->{
                    if(requestId!=version)return;
                    generating=null;lastQuestion=question;lastReply=answer;
                    result.setText(text);result.setLinkTextColor(ACCENT);
                    result.setMovementMethod(android.text.method.LinkMovementMethod.getInstance());
                });
            }catch(Exception e){runOnUiThread(()->{
                if(requestId!=version)return;
                generating=null;result.setText("I could not verify this online. Check your connection or try a shorter public topic.");
            });}
        });
    }
    private void quickAudio(EditText input){
        LinearLayout audio=row(body);
        button(audio,"Dictate",()->listen(input),false);
        Button lang=button(audio,language,()->{},false);
        lang.setOnClickListener(v->{
            language=language.equals("en-IN")?"hi-IN":language.equals("hi-IN")?"ur-PK":"en-IN";
            lang.setText(language);
        });
        button(audio,"Read aloud",()->speak(lastReply),false);
        label(body,"No API key or account. First reply unpacks 1.89 GB. Keep this screen open. Only the last two exchanges inform the next reply. Check important answers.",13,MUTED);
        label(body,"3.3.0  ·  ANDROID PREVIEW",11,ACCENT);
    }
    private void generate(EditText input,TextView result){
        String question=input.getText().toString().trim();
        try{Assistant.check(question);}catch(IllegalArgumentException e){notice(e.getMessage());return;}
        silence();
        ActivityManager.MemoryInfo memory=new ActivityManager.MemoryInfo();
        getSystemService(ActivityManager.class).getMemoryInfo(memory);
        if(memory.lowMemory){
            result.setText("Android reports low memory. Close other apps and retry. The notebook works without loading the model.");
            return;
        }
        int version=requestId;
        long job=sequence.incrementAndGet();
        currentJob=job;generating=result;lastReply="";
        String prompt=Chat.prompt(question,olderTurn+prior);
        int limit=deep?160:80;
        result.setText("Preparing the offline model… Tap Stop to cancel.");
        network=inference.submit(()->{
            try{
                byte[] model=LocalAssets.model(getApplicationContext(),percent->{
                    if(percent%5==0)runOnUiThread(()->{
                        if(requestId==version)result.setText("Checking model · "+percent+"%");
                    });
                });
                if(Thread.currentThread().isInterrupted())return;
                runOnUiThread(()->{if(requestId==version)result.setText("Generating on this phone…");});
                byte[] data=Engine.generate(model,prompt.getBytes(UTF_8),limit,job,partial->{
                    String text=new String(partial,UTF_8);
                    runOnUiThread(()->{if(requestId==version)result.setText(text);});
                });
                if(data==null||data.length==0)throw new IOException();
                String answer=new String(data,UTF_8).trim();
                if(answer.isEmpty())throw new IOException();
                runOnUiThread(()->{
                    if(requestId!=version)return;
                    currentJob=0;generating=null;
                    olderTurn=prior;prior=Chat.turn(question,answer);
                    lastQuestion=question;lastReply=answer;
                    result.setText(answer);
                    result.announceForAccessibility("Answer ready.");
                });
            }catch(Exception|LinkageError e){
                runOnUiThread(()->{if(requestId==version){
                    currentJob=0;generating=null;
                    result.setText(e instanceof EOFException?"Free at least 2.1 GB after installation, then resend.":
                        "No complete answer. Check available memory, keep this screen open and try a shorter question.");
                }});
            }
        });
    }
    private void silence(){
        if(generating!=null){generating.setText("Stopped.");generating=null;}
        if(currentJob!=0){try{Engine.cancel(currentJob);}catch(LinkageError ignored){}currentJob=0;}
        requestId++;
        if(network!=null)network.cancel(true);
        if(recognizer!=null){recognizer.cancel();recognizer.destroy();recognizer=null;}
        if(voice!=null)voice.stop();
        activeInput=null;
    }
    private void speak(String text){
        if(text.trim().isEmpty()){notice("Ask a question first.");return;}
        if(!voiceReady){notice("Install an offline device voice first.");return;}
        Locale requested=Locale.forLanguageTag(language);
        Set<Voice> voices=voice.getVoices();
        Voice chosen=null;
        if(voices!=null)for(Voice v:voices){
            if(!v.isNetworkConnectionRequired() && v.getLocale().getLanguage().equals(requested.getLanguage())){
                chosen=v;
                if(requested.equals(v.getLocale()))break;
            }
        }
        if(chosen==null||voice.setVoice(chosen)!=TextToSpeech.SUCCESS){notice("No matching offline voice. Choose another language.");return;}
        if(voice.speak(text.substring(0,Math.min(3000,text.length())),TextToSpeech.QUEUE_FLUSH,null,"reply")!=TextToSpeech.SUCCESS)
            notice("Speech unavailable. Check installed language packs.");
    }
    private void listen(EditText input){
        if(WakeService.running)endWake();
        if(Build.VERSION.SDK_INT<31 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(this)){
            notice("On-device dictation needs Android 12+ and an installed recognizer. Use text here.");return;
        }
        if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},101);
            notice("Tap Dictate again after granting access.");return;
        }
        silence();activeInput=input;
        try{
            recognizer=SpeechRecognizer.createOnDeviceSpeechRecognizer(this);
            recognizer.setRecognitionListener(new RecognitionListener(){
                public void onReadyForSpeech(Bundle b){notice("Listening on this device…");}
                public void onBeginningOfSpeech(){}
                public void onRmsChanged(float v){}
                public void onBufferReceived(byte[] b){}
                public void onEndOfSpeech(){}
                public void onError(int n){if(activeInput==input)notice("Could not transcribe. Check the offline language pack.");}
                public void onResults(Bundle b){
                    ArrayList<String> lines=b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if(activeInput==input && visible && lines!=null&&!lines.isEmpty())input.setText(lines.get(0));
                }
                public void onPartialResults(Bundle b){}
                public void onEvent(int t,Bundle b){}
            });
            Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,language);
            intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
            recognizer.startListening(intent);
        }catch(RuntimeException ex){notice("On-device dictation unavailable.");}
    }
    private void ask(){
        navigation();heading("Ask OPTIMUS");
        label(body,"Local answers use saved entries. Research sends only a reviewed question.",14,MUTED);
        EditText input=field("What should I do today?",false);
        LinearLayout speech=row(body);
        button(speech,"Dictate",()->listen(input),false);
        Button lang=button(speech,language,()->{},false);
        lang.setOnClickListener(v->{
            language=language.equals("en-IN")?"hi-IN":language.equals("hi-IN")?"ur-PK":"en-IN";
            lang.setText(language);
        });
        wakeInput=input;
        button(speech,"Stop",()->{silence();endWake();notice("Stopped.");},false);
        CheckBox thorough=new CheckBox(this);thorough.setText("Deep review");thorough.setChecked(deep);
        thorough.setOnCheckedChangeListener((b,c)->deep=c);body.addView(thorough);
        CheckBox online=new CheckBox(this);online.setText("Use web sources for research");online.setChecked(research);
        online.setOnCheckedChangeListener((b,c)->research=c);body.addView(online);
        LinearLayout choices=row(body);
        TextView result=new TextView(this);result.setTextColor(Color.WHITE);result.setTextSize(16);
        result.setPadding(dp(6),dp(12),dp(6),dp(16));result.setSaveEnabled(false);result.setTextIsSelectable(true);
        button(choices,"Ask locally",()->{
            silence();String q=input.getText().toString().trim();
            try{result.setText(assistant.answer(book.db,q,deep));}
            catch(IllegalArgumentException e){result.setText(e.getMessage());}
            catch(Exception e){result.setText("No local answer available.");}
        },true);
        button(choices,"Research",()->reviewRequest(input,result,false),false);
        LinearLayout local=row(body);
        button(local,"Offline chat",()->generate(input,result),true);
        button(local,"Hands-free",this::enableWake,false);
        LinearLayout audio=row(body);
        button(audio,"Read aloud",()->speak(result.getText().toString()),false);
        button(audio,"AI server",()->reviewRequest(input,result,true),false);
        body.addView(result);
        label(body,"Offline chat uses Qwen3-4B and two short exchanges. Ask locally searches your entries. Public research collects source excerpts and paper links.",13,MUTED);
    }
    private void reviewRequest(EditText input,TextView result,boolean server){
        final String q=input.getText().toString().trim();
        try{Assistant.check(q);}catch(IllegalArgumentException ex){notice(ex.getMessage());return;}
        if(!server&&!research){notice("Enable web sources to run public research.");return;}
        LinearLayout panel=layout(false);panel.setPadding(dp(18),dp(8),dp(18),dp(8));
        label(panel,q,16,Color.WHITE);
        EditText host=new EditText(this),access=new EditText(this);
        if(server){
            label(panel,"Your own server may send this to OpenAI and incur charges. Use its client token only. Do not enter an AI provider key.",14,MUTED);
            host.setHint("https://your-server");access.setHint("Gateway token");
            host.setSaveEnabled(false);access.setSaveEnabled(false);
            access.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
            access.setTransformationMethod(android.text.method.PasswordTransformationMethod.getInstance());
            access.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
            panel.addView(host);panel.addView(access);
        }else label(panel,deep?"Send this topic to Wikipedia and Crossref?":"Send this topic to Wikipedia?",14,MUTED);
        dialog=new AlertDialog.Builder(this).setTitle("Review online request").setView(panel)
            .setNegativeButton("Cancel",null).setPositiveButton("Send",(d,w)->{
                if(book==null)return;
                silence();final int version=requestId;
                final String url=host.getText().toString().trim(),token=access.getText().toString().trim();
                final boolean extended=deep,web=research;
                access.setText("");result.setText("Checking sources…");
                network=requester.submit(()->{
                    String answer;
                    try{answer=server?Assistant.server(url,token,q,extended,web):Assistant.research(q,extended);}
                    catch(Exception e){answer="No verified response. Check the server, gateway token or connection.";}
                    final String text=answer;
                    runOnUiThread(()->{if(version==requestId&&book!=null)result.setText(text);});
                });
            }).show();
    }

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
        voice=new TextToSpeech(this,status->voiceReady=status==TextToSpeech.SUCCESS);
        quickChat();
    }
    @Override protected void onStart(){super.onStart();visible=true;front=new java.lang.ref.WeakReference<>(this);}
    @Override protected void onStop(){visible=false;front.clear();lock();super.onStop();}
    @Override protected void onDestroy(){clock.removeCallbacks(timeout);disconnect();syncWorker.shutdownNow();worker.shutdown();requester.shutdownNow();if(voice!=null)voice.shutdown();super.onDestroy();}
    @Override public void onUserInteraction(){super.onUserInteraction();refreshTimeout();}
    private void refreshTimeout(){
        clock.removeCallbacks(timeout);
        if(book!=null)clock.postDelayed(timeout,300000);
    }
    private void lock(){
        disconnect();statusLine=null;silence();assistant=null;epoch++;book=null;previous=null;restore=null;query="";limit=25;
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
        silence();wakeInput=null;olderTurn=prior="";lastReply=lastQuestion="";scroll.removeAllViews();
        body=layout(false);
        body.setGravity(Gravity.TOP);
        body.setPadding(dp(18),dp(18),dp(18),dp(32));
        scroll.addView(body);
        LinearLayout bar=row(body);
        TextView logo=label(bar,"◈  OPTIMUS",17,ACCENT);
        logo.setLetterSpacing(.09f);
        logo.setTypeface(Typeface.DEFAULT_BOLD);
        logo.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));
        if(book!=null) button(bar,"Lock",()->{endWake();lock();},false);
        else label(bar,"OFFLINE",12,ACCENT);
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
    private void reveal(View v){
        if(!android.animation.ValueAnimator.areAnimatorsEnabled())return;
        v.setAlpha(0.4f);
        v.setTranslationY(dp(7));
        v.animate().alpha(1f).translationY(0f).setDuration(210).start();
    }
    private void heading(String text){
        TextView h=label(body,text,29,Color.WHITE);h.setTypeface(Typeface.DEFAULT_BOLD);h.setPadding(0,dp(18),0,dp(8));reveal(h);
    }
    private Button button(LinearLayout parent,String text,Runnable action,boolean primary){
        Button b=new Button(this);b.setText(text);b.setTextSize(14);b.setAllCaps(false);
        b.setTextColor(primary?BG:ACCENT);
        GradientDrawable face=box(primary?ACCENT:CARD);
        if(primary)face.setColors(new int[]{0xff94f4ff,0xff55cfff});
        else face.setStroke(dp(1),0xff24354a);
        int ripple=primary?0x35002346:0x3369e9ff;
        b.setBackground(new android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(ripple),face,null));
        b.setMinWidth(0);b.setMinimumWidth(0);b.setMinHeight(dp(48));b.setPadding(dp(9),dp(7),dp(9),dp(7));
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
        v.setSaveEnabled(false);
        if(secret){
            v.setSingleLine(true);
            v.setTransformationMethod(android.text.method.PasswordTransformationMethod.getInstance());
            v.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        }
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
        button(body,"Back to offline chat",()->{restore=null;quickChat();},false);
        label(body,"Passphrase",13,ACCENT);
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
                    Assistant reader=new Assistant(getAssets().open("weights.js"));
                    if(fresh)write(opened.seal(opened.db));
                    runOnUiThread(()->{
                        busy=false;
                        if(!visible||version!=epoch){gate();return;}
                        book=opened;assistant=reader;restore=null;refreshTimeout();if(pendingWake){
                            pendingWake=false;
                            WakeService.manager(this).cancel(WakeService.HIT);
                            ask();notice("Tap Dictate when ready.");
                        }else home("");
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
                Peer.stamp(target.db,next);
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
    private final ExecutorService syncWorker=Executors.newSingleThreadExecutor();
    private volatile Peer peer;
    private TextView statusLine;
    private final Runnable poll=this::exchange;
    private void syncLabel(String message){
        if(statusLine!=null)statusLine.setText(message);
    }
    private void disconnect(){
        clock.removeCallbacks(poll);
        if(peer!=null){peer.close();peer=null;}
        syncLabel("Disconnected");
    }
    private void exchange(){
        final Peer active=peer;
        final Notebook owner=book;
        if(active==null||owner==null||!visible)return;
        if(busy){clock.postDelayed(poll,2000);return;}
        final JSONObject snapshot=owner.db;
        final Runnable abort=()->{if(peer==active)active.interruptTransfer();};
        clock.postDelayed(abort,20000);
        syncWorker.execute(()->{
            JSONObject reply=null;
            try{reply=active.exchange(snapshot);}catch(Exception ignored){}
            final JSONObject remote=reply;
            runOnUiThread(()->{
                clock.removeCallbacks(abort);
                if(active!=peer||owner!=book||!visible)return;
                clock.postDelayed(poll,12000);
                if(remote==null){syncLabel("Sync paused · check Wi-Fi, address and pairing key. Retrying.");return;}
                if(busy||dialog!=null&&dialog.isShowing())return;
                try{
                    JSONObject next=Peer.merge(owner.db,remote);
                    if(next==owner.db){syncLabel("Connected · last exchange "+android.text.format.DateFormat.format("HH:mm:ss",new Date()));return;}
                    busy=true;
                    worker.execute(()->{
                        try{
                            String encrypted=owner.seal(next);
                            if(peer==active&&owner==book){
                                write(encrypted);
                                runOnUiThread(()->{
                                    busy=false;
                                    if(owner!=book)return;
                                    owner.db=next;previous=null;
                                    if(peer==active)syncLabel("Changes received · reopen the tab to refresh.");
                                    notice("Notebook updated. Reopen your tab to see changes.");
                                });
                            }else runOnUiThread(()->busy=false);
                        }catch(Exception ex){runOnUiThread(()->{busy=false;syncLabel("Sync could not save. Check notebook size and storage.");});}
                    });
                }catch(Exception ex){disconnect();notice("Invalid sync data. No changes saved.");}
            });
        });
    }
    private void syncPage(){
        navigation();heading("Live sync");
        label(body,"On Windows open Activity → Start pairing. Use the same trusted private Wi-Fi. This shares all notebook entries, changes and deletions. Personal learning examples and logs stay local. Back up both notebooks first.",15,MUTED);
        label(body,"Keep both notebooks unlocked. Locking either side ends its pairing. Reopen this tab to check status.",14,MUTED);
        if(peer==null){
            EditText ip=field("Laptop address · 192.168.x.x",false);
            ip.setSingleLine(true);
            EditText secret=field("Session key from Windows",true);
            button(body,"Pair and merge notebooks",()->{
                try{
                    peer=new Peer(ip.getText().toString().trim(),secret.getText().toString().trim());
                    secret.setText("");syncPage();exchange();
                }catch(Exception ex){notice("Use a private IPv4 address and the 32-character key.");}
            },true);
        }else button(body,"Disconnect",()->{disconnect();syncPage();},false);
        statusLine=label(body,peer==null?"Disconnected":"Connecting · waiting for the next exchange…",14,ACCENT);
    }
    private void navigation(){
        page();
        LinearLayout tabs=row(body);
        button(tabs,"Ask",this::ask,false);
        button(tabs,"Today",()->home(""),false);
        button(tabs,"Notes",()->{query="";limit=25;library();},false);
        button(tabs,"Stats",this::activity,false);
    }
    private void home(String report){
        navigation();
        label(body,Notebook.today()+"  ·  IST",13,ACCENT);
        heading("What’s next?");
        try{label(body,Notebook.summary(book.db,"brief"),16,MUTED);}catch(Exception ex){notice("Cannot read notebook.");}
        EditText input=field("task Revise Python && expense 45 tea",false);
        input.setMinLines(2);
        LinearLayout commands=row(body);
        button(commands,"Dictate",()->listen(input),false);
        button(commands,"Review",()->preview(input.getText().toString()),true);
        LinearLayout quick=row(body);
        button(quick,"Brief",()->input.setText("brief"),false);
        button(quick,"Week",()->input.setText("prepare my week"),false);
        button(quick,"Cards",()->input.setText("review"),false);
        if(!report.isEmpty())label(body,report.trim(),16,ACCENT);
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
                }else label(panel,step.type,15,ACCENT);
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
        label(body,k+"  ·  "+Notebook.day(e.optLong("at"))+when,13,ACCENT);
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
            dialog=new AlertDialog.Builder(this).setMessage("Forget this entry and its example? Paired devices will also remove it when connected. You cannot undo this.")
                .setNegativeButton("Keep",null).setPositiveButton("Remove",(d,w)->change(e,"Forget")).show();
        },false);
    }
    private void activity(){
        navigation();heading("Activity");
        button(body,peer==null?"Live sync":"Live sync · active",this::syncPage,false);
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
        label(body,"Category suggestions",18,ACCENT);
        for(int n=0;n<2;n++)label(body,(n==0?"Last 7 days · ":"Previous 7 days · ")+
            (total[n]==0?"No reviewed suggestions":correct[n]+" / "+total[n]+" accepted"),14,MUTED);
        button(body,"Save encrypted backup",()->pick(true),true);
        label(body,"Restore on a fresh installation with the original passphrase. The file picker locks this session.",14,MUTED);
        label(body,"Intent model · derived from Amazon MASSIVE 1.1 (CC BY 4.0), including SLURP. Reclassified and quantised locally. github.com/alexa/massive · creativecommons.org/licenses/by/4.0/",13,MUTED);
        label(body,"Offline chat · Qwen3-4B Q3_K_S and llama.cpp. Wake phrase · Vosk small en-US. Licences in APK assets/notices.",13,MUTED);
        label(body,"Recent actions",18,ACCENT);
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
    private void pickTransfer(boolean save){
        Intent i=new Intent(save?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType(save?"application/octet-stream":"*/*");
        if(save)i.putExtra(Intent.EXTRA_TITLE,"OPTIMUS.optimus");
        try{startActivityForResult(i,save?CHAT_SAVE:CHAT_OPEN);}
        catch(ActivityNotFoundException e){pendingTransfer=null;notice("File picker unavailable.");}
    }
    private void transfer(){
        if(currentJob!=0||generating!=null){notice("Wait for the answer or tap Stop.");return;}
        dialog=new AlertDialog.Builder(this).setTitle("Transfer chat")
            .setMessage("Export or resume the last exchange only. Open only a file you created. Choosing a file clears this temporary screen. Your notebook stays separate.")
            .setNegativeButton("Cancel",null).setNeutralButton("Import",(d,w)->pickTransfer(false))
            .setPositiveButton("Export",(d,w)->{
                if(lastQuestion.isEmpty()||lastReply.isEmpty()){notice("Ask a question first.");return;}
                transferSecret(null);
            }).show();
    }
    private void transferSecret(byte[] data){
        EditText pass=new EditText(this);
        pass.setHint("Transfer passphrase · 12+ characters");
        pass.setSaveEnabled(false);
        pass.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        pass.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        dialog=new AlertDialog.Builder(this).setTitle(data==null?"Encrypt last exchange":"Resume last exchange")
            .setView(pass).setNegativeButton("Cancel",null).setPositiveButton("Continue",(d,w)->{
                String password=pass.getText().toString();pass.setText("");
                if(password.length()<12||password.length()>180){notice("Use 12–180 characters.");return;}
                int version=epoch;
                String question=lastQuestion,answer=lastReply;
                busy=true;
                worker.execute(()->{
                    try{
                        byte[] encrypted=data==null?Transfer.pack(question,answer,password):null;
                        String[] exchange=data==null?null:Transfer.unpack(data,password);
                        runOnUiThread(()->{
                            busy=false;
                            if(epoch!=version||!visible)return;
                            if(exchange!=null)openChat(exchange);
                            else{pendingTransfer=encrypted;pickTransfer(true);}
                        });
                    }catch(Exception ex){runOnUiThread(()->{busy=false;notice("Check the passphrase and chat file.");});}
                });
            }).show();
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }
    @Override protected void onActivityResult(int request,int result,Intent reply){
        super.onActivityResult(request,result,reply);
        if(request==WORKSPACE){quickChat();return;}
        byte[] output=pendingTransfer;
        pendingTransfer=null;
        if(result!=RESULT_OK||reply==null)return;
        Uri uri=reply.getData();
        if(uri==null||!"content".equals(uri.getScheme()))return;
        busy=true;
        worker.execute(()->{
            try {
                if(request==CHAT_SAVE){
                    if(output==null)throw new IOException();
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){out.write(output);}
                    runOnUiThread(()->{busy=false;notice("Encrypted exchange saved.");});
                }else if(request==CHAT_OPEN){
                    byte[] data=Assistant.read(getContentResolver().openInputStream(uri),Transfer.LIMIT);
                    runOnUiThread(()->{busy=false;if(!isFinishing()&&!isDestroyed())transferSecret(data);});
                }else if(request==WRITE){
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
