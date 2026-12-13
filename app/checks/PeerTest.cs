using System;
using System.Net;
using System.Diagnostics;
using System.Threading;
namespace Optimus {
    static class PeerTest {
        static int Main(){
            var p=new ProcessStartInfo("node","checks/peer.cjs"){
                UseShellExecute=false,RedirectStandardInput=true,RedirectStandardOutput=true};
            using(var web=Process.Start(p))
            using(var done=new ManualResetEvent(false)){
                PeerHost server=null;
                int count=0;
                using(server=new PeerHost(IPAddress.Loopback,(nonce,data)=>{
                    web.StandardInput.WriteLine(nonce+" "+data);
                    string answer=web.StandardOutput.ReadLine();
                    server.Answer(nonce,answer);
                    if(++count==7)done.Set();
                })){
                    Console.WriteLine("Ready");
                    if(!done.WaitOne(45000))return 2;
                    Thread.Sleep(300);
                }
                web.StandardInput.Close();
                web.WaitForExit();
                return web.ExitCode;
            }
        }
    }
}
