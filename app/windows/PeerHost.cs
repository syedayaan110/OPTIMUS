using System;
using System.Linq;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Net.NetworkInformation;
using System.Text;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;

namespace Optimus {
    // This transport handles opaque frames. Only the unlocked web client has the pairing key.
    internal sealed class PeerHost : IDisposable {
        public const int Port = 38764;
        readonly TcpListener socket;
        readonly Action<string,string> forward;
        volatile bool stopped;
        readonly object gate = new object();
        string current;
        TaskCompletionSource<string> response;
        TcpClient active;
        public static bool Private(IPAddress ip) {
            if(ip.AddressFamily!=AddressFamily.InterNetwork)return false;
            var a=ip.GetAddressBytes();
            return a[0]==10 || (a[0]==172 && a[1]>=16 && a[1]<=31) || (a[0]==192 && a[1]==168);
        }
        public static IPAddress[] Addresses() {
            return NetworkInterface.GetAllNetworkInterfaces()
                .Where(i=>i.OperationalStatus==OperationalStatus.Up)
                .SelectMany(i=>i.GetIPProperties().UnicastAddresses)
                .Select(i=>i.Address).Where(Private).Distinct().ToArray();
        }
        public PeerHost(IPAddress ip,Action<string,string> handler) {
            if(!Private(ip) && !ip.Equals(IPAddress.Loopback))throw new ArgumentException();
            socket=new TcpListener(ip,Port);
            forward=handler;
            socket.Start(2);
            Task.Run((Action)Run);
        }
        public void Answer(string challenge,string output) {
            lock(gate)if(current==challenge && response!=null)response.TrySetResult(output);
        }
        static void Read(NetworkStream s,byte[] b) {
            int pos=0;
            var limit=System.Diagnostics.Stopwatch.StartNew();
            while(pos<b.Length) {
                if(limit.ElapsedMilliseconds>5000)throw new IOException();
                int n=s.Read(b,pos,b.Length-pos);
                if(n<=0)throw new IOException();
                pos+=n;
            }
        }
        void Run() {
            while(!stopped) {
                try {
                    using(var client=socket.AcceptTcpClient()) {
                        var ip=((IPEndPoint)client.Client.RemoteEndPoint).Address;
                        if(!Private(ip)&&!IPAddress.IsLoopback(ip))continue;
                        var t=new TaskCompletionSource<string>();
                        var random=new byte[16];
                        using(var rng=RandomNumberGenerator.Create())rng.GetBytes(random);
                        string id=BitConverter.ToString(random).Replace("-","").ToLowerInvariant();
                        lock(gate){if(stopped)return;active=client;response=t;current=id;}
                        client.ReceiveTimeout=5000;client.SendTimeout=5000;
                        using(var s=client.GetStream()) {
                            s.Write(random,0,16);
                            var header=new byte[4];Read(s,header);
                            int n=IPAddress.NetworkToHostOrder(BitConverter.ToInt32(header,0));
                            if(n<28||n>2250028)continue;
                            var data=new byte[n];Read(s,data);
                            forward(id,Convert.ToBase64String(data));
                            if(!t.Task.Wait(12000)||String.IsNullOrEmpty(t.Task.Result))continue;
                            var answer=Convert.FromBase64String(t.Task.Result);
                            if(answer.Length>2250028)continue;
                            s.Write(BitConverter.GetBytes(IPAddress.HostToNetworkOrder(answer.Length)),0,4);
                            s.Write(answer,0,answer.Length);
                        }
                    }
                }catch(Exception){if(!stopped)Thread.Sleep(200);}
                finally{lock(gate){current=null;response=null;active=null;}}
            }
        }
        public void Dispose() {
            lock(gate) {
                stopped=true;
                socket.Stop();
                if(response!=null)response.TrySetResult("");
                if(active!=null)active.Close();
            }
        }
    }
}
