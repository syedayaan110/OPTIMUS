// Test only. Load the installed production form and exercise its actual WebView2 bridge.
// This executable is built only on the disposable CI runner, after installation.
using System;
using System.Reflection;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

class DesktopProbe {
    static WebView2 web;
    static async Task<string> Js(string script){
        return await web.CoreWebView2.ExecuteScriptAsync(script);
    }
    static async Task Wait(string check,int seconds){
        var timer=Stopwatch.StartNew();
        while(timer.Elapsed.TotalSeconds<seconds){
            if(web.CoreWebView2!=null && await Js("Boolean("+check+")")=="true")return;
            await Task.Delay(250);
        }
        if(web.CoreWebView2!=null)
            Console.WriteLine(await Js("JSON.stringify([document.title,document.querySelector('#chatStatus')?.textContent,document.querySelector('#error')?.textContent])"));
        throw new Exception("Timed out waiting for "+check);
    }
    static async Task Test(string model){
        await Wait("document.querySelector('#conversation')?.hidden===false",45);
        string name=await Js("$('modelName').textContent");
        if(!name.Contains(model))throw new Exception("Unexpected model "+name);
        Console.WriteLine("Native desktop launched, model "+name);
        await Js("$('chatInput').value='latest Python version';$('chatSend').click()");
        await Wait("$('reviewSearch').open && $('topic').textContent==='latest Python version'",5);
        await Js("$('cancelSearch').click()");
        await Wait("!$('reviewSearch').open && !$('turns').children.length",5);
        var timer=Stopwatch.StartNew();
        await Js("$('chatInput').value='What is 2 + 2? Reply with just the digit.';$('chatSend').click()");
        await Wait("!$('chatSend').disabled",260);
        string result=await Js("document.querySelector('.answer')?.textContent.trim()");
        if(result!="\"4\"" && result!="\"4.\"") throw new Exception("Arithmetic test returned "+result);
        Console.WriteLine("Verified local answer 4 in "+timer.ElapsedMilliseconds+" ms");
        await Js("$('chatInput').value='Write a story about the ocean.';$('chatSend').click()");
        await Task.Delay(350);
        await Js("$('chatStop').click()");
        await Wait("Array.from(document.querySelectorAll('.answer')).at(-1).textContent==='Stopped.'",5);
        await Task.Delay(1200);
        if(Process.GetProcessesByName("llama-completion").Length>0)throw new Exception("Inference still running");
        await Js("$('chatInput').value='latest Python version';$('chatSend').click();$('runSearch').click()");
        await Wait("!$('chatSend').disabled && document.querySelector('.source')?.href.startsWith('https://')",50);
        await Js("$('transferChat').click()");
        await Wait("$('moveChat').open && !$('moveSave').disabled",5);
        await Js("$('moveClose').click()");
        Console.WriteLine("Live research returned a link and transfer controls are available.");
        await Js("$('goNotebook').click()");
        await Wait("!$('gate').hidden && !$('turns').children.length",5);
        await Js("$('password').value=$('confirm').value='Disposable test only 2026';$('go').click()");
        await Wait("!$('desk').hidden",30);
        await Js("$('command').value='task Revise Python && expense 45 tea';$('preview').click()");
        await Wait("!$('proposal').hidden",5);
        await Js("$('apply').click()");
        await Wait("session.db.items.length===2 && !Vault.raw().includes('Revise Python') && !busy",12);
        await Js("$('lock').click()");
        await Wait("$('title').textContent==='Welcome back'",10);
        await Js("$('password').value='Disposable test only 2026';$('go').click()");
        await Wait("session && session.db.items.length===2 && !busy",30);
        await Js("$('goChat').click()");
        await Wait("!$('conversation').hidden && !session && !$('turns').children.length",5);
        await Js("sendNative('workspace')");
        Form workspace=null;
        for(int i=0;i<80 && workspace==null;i++){
            await Task.Delay(150);
            foreach(Form f in Application.OpenForms)
                if(f.GetType().Name=="Workspace")workspace=f;
        }
        if(workspace==null)throw new Exception("Workspace did not open");
        web=(WebView2)workspace.Controls[0];
        try{
            await Wait("document.documentElement.dataset.workspace==='3.2'",40);
            await Js("document.getElementById('mode').click();document.getElementById('engine').value='browser';document.getElementById('save').click()");
            await Wait("document.getElementById('modelName').textContent.indexOf('"+model+"')>=0",10);
            await Js("document.getElementById('think').click();document.getElementById('routineBtn').click()");
            await Wait("document.getElementById('think').getAttribute('aria-pressed')==='true' && document.querySelector('dialog[open]')",5);
            await Js("document.querySelector('dialog[open]').close();window.nativeTest='';import('/native.js').then(function(m){return m.generate([{role:'user',content:'What is 2 + 2? Reply with just the digit.'}],'direct',null,new AbortController().signal)}).then(function(x){window.nativeTest=x})");
            await Wait("window.nativeTest && window.nativeTest.trim().startsWith('4')",150);
            Console.WriteLine("PASS installed workspace, Deep think control, routines and bundled inference");
        }finally{workspace.Close();}
        Console.WriteLine("PASS stop, notebook plan, encrypted save, lock, reopen, chat isolation");
    }
    [STAThread]
    static int Main(string[] args){
        if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true")return 3;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        var type=Assembly.LoadFrom("OPTIMUS.exe").GetType("Optimus.Notebook",true);
        var form=(Form)Activator.CreateInstance(type,true);
        web=(WebView2)form.Controls[0];
        int result=1;
        form.Shown+=async (s,e)=>{
            try {await Test(args[0]);result=0;}
            catch(Exception ex){Console.Error.WriteLine(ex);}
            finally{form.Close();}
        };
        Application.Run(form);
        return result;
    }
}
