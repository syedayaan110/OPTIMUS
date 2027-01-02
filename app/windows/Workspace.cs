using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Drawing;
using System.Windows.Forms;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Optimus {
    sealed partial class Notebook {
        // A separate WebView, profile and message handler. No notebook access.
        sealed class Workspace : Form {
            const string Root = "https://optimus-chat.vercel.app/";
            readonly string home = Root + (ModelName()=="Qwen2.5 0.5B"?"mini.html":"index.html");
            readonly string files = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"workspace");
            readonly WebView2 panel = new WebView2 { Dock = DockStyle.Fill };
            CancellationTokenSource work;
            public sealed class Command {
                public string op {get;set;}
                public string text {get;set;}
                public string name {get;set;}
                public int id {get;set;}
                public bool deep {get;set;}
            }
            internal Workspace(Notebook owner) {
                Text="OPTIMUS 3.3 · Workspace";
                Icon=owner.Icon;
                Size=owner.Size;
                MinimumSize=new Size(410,510);
                StartPosition=FormStartPosition.CenterParent;
                BackColor=Color.FromArgb(8,12,18);
                Controls.Add(panel);
                Shown+=Open;
                FormClosing+=(s,e)=>Stop();
            }
            async void Open(object sender, EventArgs args) {
                try {
                    string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                        "Ayaan","OptimusWindows05","Workspace32");
                    var env=await CoreWebView2Environment.CreateAsync(null,profile,
                        new CoreWebView2EnvironmentOptions("--disable-background-networking --disable-sync"));
                    if(IsDisposed)return;
                    await panel.EnsureCoreWebView2Async(env);
                    var core=panel.CoreWebView2;
                    core.Settings.AreDevToolsEnabled=false;
                    core.Settings.AreDefaultContextMenusEnabled=false;
                    core.Settings.AreHostObjectsAllowed=false;
                    core.Settings.IsPasswordAutosaveEnabled=false;
                    core.Settings.IsGeneralAutofillEnabled=false;
                    core.Settings.AreBrowserAcceleratorKeysEnabled=false;
                    core.NavigationStarting+=(s,e)=>{e.Cancel=e.Uri!=home;};
                    core.PermissionRequested+=(s,e)=>{e.State=CoreWebView2PermissionState.Deny;};
                    core.DownloadStarting+=(s,e)=>{e.Cancel=true;};
                    core.NewWindowRequested+=(s,e)=>{
                        e.Handled=true;
                        Uri uri;
                        if(!e.IsUserInitiated || !Uri.TryCreate(e.Uri,UriKind.Absolute,out uri) ||
                           uri.Scheme!="https" || !uri.IsDefaultPort || uri.UserInfo!="" ||
                           uri.HostNameType!=UriHostNameType.Dns)return;
                        if(MessageBox.Show(this,"Open this source in your browser?\n"+uri.AbsoluteUri,
                            "OPTIMUS",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
                        try{System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true});}
                        catch{MessageBox.Show(this,"Could not open your browser.");}
                    };
                    core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
                    core.WebResourceRequested+=(s,e)=>{
                        var request=e.Request;
                        string path=request.Uri.StartsWith(Root,StringComparison.Ordinal)?request.Uri.Substring(Root.Length):"";
                        bool document=e.ResourceContext==CoreWebView2WebResourceContext.Document;
                        if(!document && ((request.Method=="POST" && Regex.IsMatch(path,@"\Aapi/(shared|vision|chat|research)\z")) ||
                           (request.Method=="GET" && path=="api/shared")))return;
                        if(request.Method=="GET" && ((document && request.Uri==home) ||
                            (!document && Regex.IsMatch(path,@"\A[a-z-]+[.](js|css|svg|woff2)\z")))){
                            string filename=document?"index.html":path;
                            string mime=document?"text/html; charset=utf-8":filename.EndsWith(".js")?"application/javascript; charset=utf-8":
                                filename.EndsWith(".css")?"text/css":filename.EndsWith(".svg")?"image/svg+xml":"font/woff2";
                            try {
                                var data=new MemoryStream(File.ReadAllBytes(Path.Combine(files,filename)),false);
                                e.Response=env.CreateWebResourceResponse(data,200,"OK","Content-Type: "+mime+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
                                return;
                            } catch(IOException) {}
                        }
                        e.Response=env.CreateWebResourceResponse(null,403,"Blocked","Content-Type: text/plain");
                    };
                    core.WebMessageReceived+=Message;
                    core.Navigate(home);
                } catch(Exception) {
                    if(!IsDisposed){MessageBox.Show(this,"Check your WebView2 runtime and reinstall the app if workspace files are missing.");Close();}
                }
            }
            void Stop(){
                if(work!=null){work.Cancel();work.Dispose();work=null;}
            }
            void Reply(object value){
                if(!IsDisposed && panel.CoreWebView2!=null && panel.CoreWebView2.Source==home)
                    panel.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(value));
            }
            void Save(Command r) {
                if(r.name!="OPTIMUS.optimus" && r.name!="optimus-chat.json" && r.name!="OPTIMUS-report.txt")return;
                var data=Convert.FromBase64String(r.text);
                string ext=Path.GetExtension(r.name);
                using(var dialog=new SaveFileDialog{FileName=r.name,Filter="OPTIMUS copy|*"+ext,
                    AddExtension=true,DefaultExt=ext.Substring(1),OverwritePrompt=true}){
                    if(dialog.ShowDialog(this)==DialogResult.OK && Path.GetExtension(dialog.FileName).Equals(ext,StringComparison.OrdinalIgnoreCase))
                        File.WriteAllBytes(dialog.FileName,data);
                }
            }
            async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs args){
                if(args.Source!=home)return;
                int id=0;
                try{
                    string raw=args.TryGetWebMessageAsString();
                    if(raw.Length>2050000)return;
                    var r=new JavaScriptSerializer().Deserialize<Command>(raw);
                    if(r.op=="save"){Save(r);return;}
                    if(r.op=="stop"){Stop();return;}
                    if(r.op!="generate" || String.IsNullOrWhiteSpace(r.text) || Encoding.UTF8.GetByteCount(r.text)>1550)return;
                    id=r.id;
                    Stop();
                    work=new CancellationTokenSource();
                    var token=work.Token;
                    string answer=await Task.Run(()=>Generate(r.text,r.deep,token,part=>{
                        if(!token.IsCancellationRequested && !IsDisposed && IsHandleCreated)
                            BeginInvoke((Action)(()=>{if(!token.IsCancellationRequested)Reply(new{id,partial=true,text=part});}));
                    }));
                    if(!token.IsCancellationRequested)Reply(new{id,text=answer});
                }catch(Exception){
                    if(id!=0)Reply(new{id,error="No complete reply. Shorten the question and check available memory."});
                    else if(!IsDisposed)MessageBox.Show(this,"Could not save this copy.");
                }
            }
        }
    }
}
