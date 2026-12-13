using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace Optimus {
    sealed partial class Notebook {
        private static readonly string ModelDir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"model");
        private static bool Bundled(){
            return File.Exists(Path.Combine(ModelDir,"qwen.gguf")) && File.Exists(Path.Combine(ModelDir,"llama-completion.exe"));
        }
        private static string Generate(string query,bool deep,CancellationToken cancel){
            // No prompt, token or notebook in process arguments or temporary files.
            var options=new ProcessStartInfo{
                FileName=Path.Combine(ModelDir,"llama-completion.exe"),
                WorkingDirectory=ModelDir,
                Arguments="-m qwen.gguf -c 2048 -n "+(deep?"320":"128")+
                  " -t 2 --no-warmup --offline --simple-io --no-display-prompt -st -cnv --no-escape --temp 0.2 -sys \"You are OPTIMUS. Answer directly, briefly and accurately. Admit uncertainty. You cannot browse, change files or perform actions.\"",
                UseShellExecute=false,CreateNoWindow=true,
                RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,
                StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8
            };
            using(var process=new Process{StartInfo=options}){
                cancel.ThrowIfCancellationRequested();
                process.Start();
                using(cancel.Register(()=>{try{if(!process.HasExited)process.Kill();}catch(InvalidOperationException){}})){
                    var output=process.StandardOutput.ReadToEndAsync();
                    var errors=process.StandardError.BaseStream.CopyToAsync(Stream.Null);
                    byte[] text=Encoding.UTF8.GetBytes(Regex.Replace(query,@"[\r\n\0]+"," ")+"\n");
                    process.StandardInput.BaseStream.Write(text,0,text.Length);
                    process.StandardInput.Close();
                    if(!process.WaitForExit(120000)){
                        process.Kill();throw new TimeoutException();
                    }
                    cancel.ThrowIfCancellationRequested();
                    Task.WaitAll(output,errors);
                    if(process.ExitCode!=0)throw new IOException();
                    string reply=Regex.Replace(output.Result.Trim(),@"^>\s*|\s*\[end of text\]\s*$","").Trim();
                    if(reply.Length==0)throw new IOException();
                    return reply;
                }
            }
        }
    }
}
