using System;
using System.IO;
using System.Net;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Speech.Recognition;
using System.Speech.Synthesis;
using System.Web.Script.Serialization;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;

namespace Optimus {
    sealed partial class Notebook {
        public sealed class Request {
            public string op {get;set;}
            public int id {get;set;}
            internal Action<string> progress;
            public string text {get;set;}
            public string language {get;set;}
            public string host {get;set;}
            public string token {get;set;}
            public bool deep {get;set;}
            public bool web {get;set;}
        }
        public sealed class Reply {
            public string answer {get;set;}
            public Chat message {get;set;}
        }
        public sealed class Chat {public string content {get;set;}}
        private SpeechSynthesizer speaker;
        private SpeechRecognitionEngine microphone;
        private CancellationTokenSource pending;
        private void StopWork() {
            if(pending!=null){pending.Cancel();pending.Dispose();pending=null;}
            if(microphone!=null){
                var old=microphone;microphone=null;
                try{old.RecognizeAsyncCancel();}catch(InvalidOperationException){}
                old.Dispose();
            }
            if(speaker!=null){speaker.SpeakAsyncCancelAll();speaker.Dispose();speaker=null;}
        }
        protected override void OnFormClosed(System.Windows.Forms.FormClosedEventArgs e) {
            ClosePair();StopWork();base.OnFormClosed(e);
        }
        private void Post(object obj) {
            if(IsDisposed || web.CoreWebView2==null)return;
            web.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(obj));
        }
        private void Dictate(Request r){
            var selected=SpeechRecognitionEngine.InstalledRecognizers().FirstOrDefault(x=>x.Culture.Name==r.language);
            if(selected==null){Post(new{id=r.id,error="No installed recognizer for this language. Select another language or use text."});return;}
            var engine=new SpeechRecognitionEngine(selected);
            microphone=engine;
            engine.SetInputToDefaultAudioDevice();
            engine.LoadGrammar(new DictationGrammar());
            engine.RecognizeCompleted+=(s,e)=>{
                if(IsDisposed)return;
                BeginInvoke((Action)(()=>{
                    if(microphone!=engine)return;
                    microphone=null;engine.Dispose();
                    if(e.Error!=null||e.Cancelled||e.Result==null)Post(new{id=r.id,error="Could not transcribe. Check your microphone."});
                    else Post(new{id=r.id,op=r.op,text=e.Result.Text});
                }));
            };
            engine.InitialSilenceTimeout=TimeSpan.FromSeconds(6);
            engine.RecognizeAsync(RecognizeMode.Single);
            Post(new{id=r.id,text="Listening locally. Press Stop to cancel."});
        }
        private void Speak(Request r){
            speaker=new SpeechSynthesizer();
            var selected=speaker.GetInstalledVoices().FirstOrDefault(x=>x.Enabled&&x.VoiceInfo.Culture.Name==r.language);
            if(selected==null){Post(new{id=r.id,error="Install a matching Windows voice or select another language."});return;}
            speaker.SelectVoice(selected.VoiceInfo.Name);
            var active=speaker;
            speaker.SpeakCompleted+=(sender,args)=>{
                if(!IsDisposed && IsHandleCreated)BeginInvoke((Action)(()=>{
                    if(speaker==active)Post(new{id=r.id,op="spoken"});
                }));
            };
            speaker.SpeakAsync(r.text);
        }
        private static string Fetch(string url,string body,string token,CancellationToken ct){
            ct.ThrowIfCancellationRequested();
            var req=(HttpWebRequest)WebRequest.Create(url);
            req.AllowAutoRedirect=false;
            req.Proxy=null;
            req.Credentials=null;
            req.Timeout=body==null?15000:90000;
            req.ReadWriteTimeout=req.Timeout;
            req.UserAgent="OptimusNotebook/0.3 (https://github.com/syedayaan110/OPTIMUS)";
            req.Accept="application/json";
            using(ct.Register(req.Abort)){
                if(body!=null){
                    req.ContentType="application/json";req.Method="POST";
                    if(!String.IsNullOrEmpty(token))req.Headers["Authorization"]="Bearer "+token;
                    var bytes=Encoding.UTF8.GetBytes(body);
                    using(var input=req.GetRequestStream())input.Write(bytes,0,bytes.Length);
                }
                using(var resp=(HttpWebResponse)req.GetResponse())
                using(var source=resp.GetResponseStream())
                using(var buf=new MemoryStream()){
                    if(resp.StatusCode!=HttpStatusCode.OK)throw new InvalidDataException();
                    var bytes=new byte[8192];int n;
                    while((n=source.Read(bytes,0,bytes.Length))!=0){
                        if(buf.Length+n>1048576)throw new InvalidDataException();
                        buf.Write(bytes,0,n);
                    }
                    return Encoding.UTF8.GetString(buf.ToArray());
                }
            }
        }
        private static object Answer(Request r,CancellationToken ct){
            var json=new JavaScriptSerializer();
            if(r.op=="lookup"){
                var body=json.Serialize(new{question=r.text});
                var payload=Fetch("https://optimus-chat.vercel.app/api/research",body,null,ct);
                return new{id=r.id,op=r.op,payload};
            }
            if(r.op=="research"){
                var q=Uri.EscapeDataString(r.text);
                string wiki="{}",cross="{}";
                try{wiki=Fetch("https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&generator=search&gsrsearch="+q+"&gsrlimit=3&prop=extracts%7Cinfo&exintro=1&explaintext=1&exchars=600&inprop=url&origin=*",null,null,ct);}
                catch(WebException){}
                if(r.deep)try{cross=Fetch("https://api.crossref.org/works?query.bibliographic="+q+"&rows=3&select=title,DOI,published",null,null,ct);}
                catch(WebException){}
                return new{id=r.id,op=r.op,deep=r.deep,wiki,cross};
            }
            string response;
            if(r.op=="bundled"){
                if(!Bundled())return new{id=r.id,error="This is the Lite build. Install the full Windows package or choose Ollama."};
                try{
                    var answer=Generate(r.text,r.deep,ct,r.progress);
                    return new{id=r.id,op=r.op,text="Offline Qwen · verify important details\n"+answer};
                }
                catch(Exception){return new{id=r.id,error="No complete reply. Close other large apps and retry with a shorter question. Check the installation and Microsoft Visual C++ x64 runtime if this continues."};}
            }
            if(r.op=="ollama"){
                var request=new{
                    model="qwen2.5:1.5b",stream=false,keep_alive="1m",
                    messages=new[]{new{role="system",content="Answer directly. You have no tool access. State uncertainty and never invent actions, data or sources."},new{role="user",content=r.text}},
                    options=new{temperature=0.2,num_ctx=2048,num_predict=r.deep?700:250}
                };
                response=json.Deserialize<Reply>(Fetch("http://127.0.0.1:11434/api/chat",json.Serialize(request),null,ct)).message.content;
            }else if(r.op=="gateway"&&Regex.IsMatch(r.host,@"\Ahttps://[A-Za-z0-9.-]+(:[0-9]{1,5})?\z") &&
                Regex.IsMatch(r.token,@"\A[A-Za-z0-9_-]{32,128}\z")&&!r.token.StartsWith("sk-")){
                var body=json.Serialize(new{question=r.text,deep=r.deep,research=r.web});
                response=json.Deserialize<Reply>(Fetch(r.host+"/ask",body,r.token,ct)).answer;
            }else throw new InvalidDataException();
            if(String.IsNullOrWhiteSpace(response))throw new InvalidDataException();
            return new{id=r.id,text=(r.op=="ollama"?"Local model":"Server reply")+"\n"+response};
        }
        private async void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs args){
            if(args.Source!=Home)return;
            int id=0;
            try{
                string data=args.TryGetWebMessageAsString();
                if(data.StartsWith("{\"v\":1,\"salt\":",StringComparison.Ordinal)){Export(sender,args);return;}
                if(data.StartsWith("OPT1:",StringComparison.Ordinal)){
                    if(data.Length>150000)return;
                    var blob=Convert.FromBase64String(data.Substring(5));
                    if(blob.Length<48||Encoding.ASCII.GetString(blob,0,4)!="OPT1")return;
                    using(var dialog=new System.Windows.Forms.SaveFileDialog{
                        FileName="OPTIMUS.optimus",DefaultExt="optimus",AddExtension=true,
                        Filter="Encrypted chat (*.optimus)|*.optimus",OverwritePrompt=true
                    }){
                        if(dialog.ShowDialog(this)==System.Windows.Forms.DialogResult.OK&&
                            Path.GetExtension(dialog.FileName).Equals(".optimus",StringComparison.OrdinalIgnoreCase)){
                            File.WriteAllBytes(dialog.FileName,blob);
                        }
                    }
                    return;
                }
                if(HandlePair(data)||data.Length>18000)return;
                var r=new JavaScriptSerializer().Deserialize<Request>(data);
                id=r.id;
                StopWork();
                if(r.op=="stop")return;
                if(r.op=="workspace"){
                    BeginInvoke((Action)(()=>{using(var workspace=new Workspace(this))workspace.ShowDialog(this);}));
                    return;
                }
                if(r.op=="desktopInfo"){
                    Post(new{id,op=r.op,model=ModelName()});
                    return;
                }
                if(r.op=="wake"){Arm(r);return;}
                if(r.op=="dictate"){Dictate(r);return;}
                if(r.op=="speak"&&r.text.Length<=3000){Speak(r);return;}
                if(String.IsNullOrWhiteSpace(r.text)||r.text.Length>(r.op=="bundled"?1200:500))return;
                pending=new CancellationTokenSource();
                var ct=pending.Token;
                if(r.op=="bundled"){
                    r.progress=part=>{
                        if(!ct.IsCancellationRequested && !IsDisposed && IsHandleCreated)
                            BeginInvoke((Action)(()=>{
                                if(!ct.IsCancellationRequested)Post(new{id,op="partial",text=part});
                            }));
                    };
                }
                var result=await Task.Run(()=>Answer(r,ct));
                if(!ct.IsCancellationRequested)Post(result);
            } catch(Exception){
                Post(new{id,error="No result. Check the selected voice, network, private server or local model installation."});
            }
        }
    }
}
