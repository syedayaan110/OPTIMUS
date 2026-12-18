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
        private static string ModelName(){
            if(!Bundled())return "Model unavailable";
            long size=new FileInfo(Path.Combine(ModelDir,"qwen.gguf")).Length;
            if(size==1886997792L)return "Qwen3 4B";
            if(size==491400032L)return "Qwen2.5 0.5B";
            return "Check installation";
        }
        static string Clean(string text){
            var answer=Regex.Replace(text.Trim(),@"^>\s*|\s*\[end of text\]\s*$","").Trim();
            answer=Regex.Replace(answer,@"(?is)<think>.*?(?:</think>|$)","").Trim();
            return answer;
        }
        static async Task<string> ReadAnswer(StreamReader reader,Action<string> update){
            var all=new StringBuilder();
            var chunk=new char[512];
            var timer=Stopwatch.StartNew();
            int n;
            while((n=await reader.ReadAsync(chunk,0,chunk.Length).ConfigureAwait(false))>0){
                if(all.Length+n>32768)throw new IOException();
                all.Append(chunk,0,n);
                if(update!=null && timer.ElapsedMilliseconds>=100){
                    var partial=Clean(all.ToString());
                    if(partial.Length>0)update(partial);
                    timer.Restart();
                }
            }
            return Clean(all.ToString());
        }
        private static string Generate(string query,bool deep,CancellationToken cancel,Action<string> update=null){
            // No prompt, token or notebook in process arguments or temporary files.
            // If explicitly requested, constrain the output alphabet, never the answer.
            var numeric=Regex.IsMatch(query,@"(?i)\b(?:just|only)(?: the| a)? (?:digit|number|integer)s?[.!? ]*$")
                && Regex.IsMatch(query,@"\d\s*[-+*/×÷]\s*\d");
            var options=new ProcessStartInfo{
                FileName=Path.Combine(ModelDir,"llama-completion.exe"),
                WorkingDirectory=ModelDir,
                Arguments="-m qwen.gguf -c 2048 -n "+(deep?"320":"128")+
                  " -t 2 -tb 2 --no-warmup --offline --simple-io --no-display-prompt -st -cnv --no-escape --color off "+
                  (ModelName()=="Qwen3 4B"?"--jinja --chat-template-file chat.jinja ":"")+
                  (numeric?"--grammar \"root ::= [-]? [0-9]+ ([.] [0-9]+)?\" ":"")+
                  "--seed 2026 --temp 0.2 --repeat-penalty 1.1 -sys \"You are OPTIMUS. Answer directly and briefly in the language requested. Admit uncertainty. You cannot browse, change files or perform actions.\"",
                UseShellExecute=false,CreateNoWindow=true,
                RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,
                StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8
            };
            using(var process=new Process{StartInfo=options}){
                cancel.ThrowIfCancellationRequested();
                process.Start();
                using(cancel.Register(()=>{try{if(!process.HasExited)process.Kill();}catch(InvalidOperationException){}})){
                    var output=ReadAnswer(process.StandardOutput,update);
                    var errors=process.StandardError.BaseStream.CopyToAsync(Stream.Null);
                    byte[] text=Encoding.UTF8.GetBytes(Regex.Replace(query.Replace("<|","< |").Replace("|>","| >"),@"[\r\n\0]+"," ")+"\n");
                    process.StandardInput.BaseStream.Write(text,0,text.Length);
                    process.StandardInput.Close();
                    if(!process.WaitForExit(240000)){
                        process.Kill();throw new TimeoutException();
                    }
                    cancel.ThrowIfCancellationRequested();
                    Task.WaitAll(output,errors);
                    if(process.ExitCode!=0)throw new IOException();
                    string reply=output.Result;
                    if(reply.Length==0)throw new IOException();
                    return reply;
                }
            }
        }
    }
}
