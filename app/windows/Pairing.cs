using System;
using System.Linq;
using System.Net;
using System.Speech.Recognition;
using System.Web.Script.Serialization;

namespace Optimus {
    sealed partial class Notebook {
        private PeerHost peer;
        private int linkId;
        void ClosePair() {
            if(peer!=null){peer.Dispose();peer=null;}
        }
        bool HandlePair(string frame) {
            if(!frame.StartsWith("{\"op\":\"peer",StringComparison.Ordinal))return false;
            if(frame.Length>3101000)return true;
            var json=new JavaScriptSerializer{MaxJsonLength=3200000};
            var r=json.Deserialize<Request>(frame);
            if(r.op=="peerReply"){
                if(peer!=null&&linkId==r.id)peer.Answer(r.token,r.text);
                return true;
            }
            ClosePair();
            linkId=r.id;
            if(r.op=="peerStop")return true;
            try {
                var list=PeerHost.Addresses();
                if(r.op=="peerList"){
                    Post(new{op="peerList",id=r.id,addresses=list.Select(x=>x.ToString()).ToArray()});
                    return true;
                }
                if(r.op!="peerStart")return true;
                var address=list.First(x=>x.ToString()==r.host);
                peer=new PeerHost(address,(nonce,packet)=>{
                    BeginInvoke((Action)(()=>{
                        if(peer==null||linkId!=r.id||IsDisposed)return;
                        web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{op="peerData",id=r.id,nonce,packet}));
                    }));
                });
                Post(new{op="peerReady",id=r.id});
            }catch(Exception){
                ClosePair();Post(new{op="peerError",id=r.id});
            }
            return true;
        }
        private void Arm(Request r) {
            var selected=SpeechRecognitionEngine.InstalledRecognizers().FirstOrDefault(x=>x.Culture.Name==r.language);
            if(selected==null||selected.Culture.TwoLetterISOLanguageName!="en"){
                Post(new{id=r.id,error="Select an installed English speech language for the wake phrase."});return;
            }
            var engine=new SpeechRecognitionEngine(selected);
            microphone=engine;
            var command=new GrammarBuilder{Culture=selected.Culture};
            command.Append(new Choices("Hey Optimus","Stop listening"));
            engine.LoadGrammar(new Grammar(command));
            engine.SetInputToDefaultAudioDevice();
            engine.SpeechRecognized+=(s,e)=>{
                if(IsDisposed||e.Result.Confidence<0.78)return;
                BeginInvoke((Action)(()=>{
                    if(engine!=microphone)return;
                    StopWork();
                    if(e.Result.Text.Equals("Hey Optimus",StringComparison.OrdinalIgnoreCase)){
                        try{r.op="dictate";Dictate(r);}
                        catch(Exception){StopWork();Post(new{id=r.id,error="Check installed speech languages and microphone access."});}
                    }else Post(new{id=r.id,text="Listening stopped."});
                }));
            };
            engine.RecognizeAsync(RecognizeMode.Multiple);
            Post(new{id=r.id,text="Microphone active · say Hey Optimus, pause, then dictate. Say Stop listening or press Stop to cancel. Locking stops the microphone."});
        }
    }
}
