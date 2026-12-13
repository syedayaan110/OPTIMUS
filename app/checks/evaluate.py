"""Run deployed Java and JS model inference on identical public test sentences."""
from pathlib import Path
import sys, os, subprocess, tempfile
from collections import Counter
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'training'))
import train
data=train.load(Path(sys.argv[1]))['test']
sentences=''.join(t+'\n' for _,t,_ in data)
expected=[train.LABELS[k] for _,_,k in data]
os.chdir(root)
def check(cmd):
    result=subprocess.run(cmd,input=sentences,encoding='utf-8',capture_output=True,check=True)
    classes=result.stdout.splitlines()
    assert len(classes)==len(expected)
    correct=sum(a==b for a,b in zip(classes,expected))
    print(cmd[0],correct,'/',len(classes),round(100*correct/len(classes),3),'%')
    assert correct/len(classes)>=0.85
    return classes

web=check(['node','checks/score.cjs'])
with tempfile.TemporaryDirectory() as work:
    jar=os.environ['JSON_JAR']
    compiler=['java','-jar',os.environ['ECJ'],'-proc:none','-nowarn','-1.8'] if 'ECJ' in os.environ else ['javac','-encoding','UTF-8']
    subprocess.run(compiler+['-cp',jar,'-d',work,'android/Notebook.java','android/Assistant.java','checks/Score.java'],check=True)
    native=check(['java','-cp',work+os.pathsep+jar,'in.ayaan.optimus.Score'])
delta=sum(a!=b for a,b in zip(web,native))
print('Different deployed predictions:',delta)
assert delta==0
