using System;
using System.Threading;

namespace Optimus {
    sealed partial class Notebook {
        public static void Main(){
            if(!Bundled())throw new Exception("Model files missing");
            string[] prompts={
                "What is the capital of India? Reply with just the city.",
                "Name the programming language that uses def and indentation for functions.",
                "Give me a short study plan for learning loops. Limit it to three steps."
            };
            foreach(var q in prompts){
                var text=Generate(q,false,CancellationToken.None);
                if(String.IsNullOrWhiteSpace(text))throw new Exception("No generated reply");
                Console.WriteLine(text.Substring(0,Math.Min(180,text.Length)));
            }
            using(var cancel=new CancellationTokenSource()){
                cancel.Cancel();
                try{Generate("This should never run",false,cancel.Token);throw new Exception("Not cancelled");}
                catch(OperationCanceledException){Console.WriteLine("Cancellation check passed.");}
            }
        }
    }
}
