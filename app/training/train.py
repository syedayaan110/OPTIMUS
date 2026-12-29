"""Train the small, read-only suggestion router. No notebooks or API keys."""
import base64
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import sys
import tarfile
import unicodedata
import urllib.request

import numpy as np
from scipy.sparse import csr_matrix
from sklearn.linear_model import SGDClassifier
from sklearn.metrics import accuracy_score, f1_score, classification_report

ROOT = Path(__file__).resolve().parents[1]
URL = "https://amazon-massive-nlu-dataset.s3.amazonaws.com/amazon-massive-dataset-1.1.tar.gz"
SHA = "4cba5faa11c71437928e17cb1b9b3d8b8e727e7ea363a3a9a8045e19c0491577"
LOCALES = ["en-US", "hi-IN", "ur-PK"]
LABELS = ["other","time","agenda","task","draft","research","weather"]
GROUPS = {
    "time": ["datetime_query"],
    "agenda": ["lists_query","calendar_query"],
    "task": ["lists_createoradd","calendar_set","alarm_set"],
    "draft": ["email_sendemail"],
    "research": ["qa_definition","qa_factoid","news_query","cooking_recipe","qa_maths"],
    "weather": ["weather_query"],
}
DIM = 32768

def normalize(text):
    text = unicodedata.normalize('NFKC',text).lower()
    return " ".join("".join(c if unicodedata.category(c)[0] in 'LNM' else ' ' for c in text).split())

def features(text):
    keys=set()
    for w in text.split():
        keys.add('='+w)
        word='^'+w+'$'
        keys.update(word[i:i+3] for i in range(len(word)-2))
    def hash_key(k):
        val=0
        for c in k:
            val=(val*31+ord(c)) & (DIM-1)
        return val
    return sorted({hash_key(k) for k in keys})

def matrix(rows):
    indices=[]
    ptr=[0]
    for _,text,_ in rows:
        indices.extend(features(text))
        ptr.append(len(indices))
    data=np.repeat(1/np.sqrt(np.maximum(1,np.diff(ptr))),np.diff(ptr))
    return csr_matrix((data,indices,ptr),shape=(len(rows),DIM)), np.array([r[2] for r in rows])

def load(path):
    if not path.exists():
        urllib.request.urlretrieve(URL,path)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=SHA:
        raise ValueError("MASSIVE 1.1 checksum mismatch")
    target={name:LABELS.index(k) for k,group in GROUPS.items() for name in group}
    parts={k:[] for k in ('train','dev','test')}
    with tarfile.open(path) as archive:
        for loc in LOCALES:
            for line in archive.extractfile('1.1/data/'+loc+'.jsonl'):
                row=json.loads(line)
                text=normalize(row["utt"])
                if text: parts[row['partition']].append((loc,text,target.get(row['intent'],0)))
    # Preserve official partitions. No exact train/dev/test text repeats.
    seen=set()
    for k in ('test','dev','train'):
        clean=[]
        for rec in parts[k]:
            if rec[1] in seen:continue
            clean.append(rec)
            seen.add(rec[1])
        parts[k]=clean
    return parts

def main():
    parts=load(Path(sys.argv[1] if len(sys.argv)>1 else 'massive.tgz'))
    X,y=matrix(parts['train'])
    w=np.bincount(y)
    weights={i:float((len(y)/len(w)/n)**0.5) for i,n in enumerate(w)}
    clf=SGDClassifier(loss='log_loss',alpha=0.000006,random_state=47,max_iter=80,
                      tol=0.00005,class_weight=weights,average=True)
    clf.fit(X,y)
    params=np.column_stack((clf.coef_,clf.intercept_))
    scale=np.max(np.abs(params))/127
    q=np.rint(params/scale).astype('int8')
    report={'dataset':URL,'sha256':SHA,'partitions':{k:len(rows) for k,rows in parts.items()},
            'training_counts':dict(zip(LABELS,w.tolist())),'weight_bytes':int(q.size)}
    for k in ('dev','test'):
        X,y=matrix(parts[k])
        scores=X @ q[:,:-1].T+q[:,-1]
        pred=np.argmax(scores,axis=1)
        report[k]={
            'majority_baseline':round(float(np.mean(y==0)),5),
            'accuracy':round(accuracy_score(y,pred),5),
            'macro_f1':round(f1_score(y,pred,average='macro'),5),
            'by_language':{},'classes':classification_report(y,pred,target_names=LABELS,output_dict=True)}
        for locale in LOCALES:
            mask=np.array([r[0]==locale for r in parts[k]])
            report[k]['by_language'][locale]={'accuracy':round(accuracy_score(y[mask],pred[mask]),5),'n':int(mask.sum())}
        print(k,{a:b for a,b in report[k].items() if a!='classes'})
    if report['dev']['macro_f1']<.70 or report['test']['accuracy']<.75:
        raise RuntimeError('Candidate failed the quality floor')
    data=base64.b64encode(q.tobytes()).decode()
    (ROOT/'web'/'weights.js').write_text('const MASSIVE_WEIGHTS="'+data+'";\n')
    (ROOT/'training'/'results.json').write_text(json.dumps(report,indent=2)+'\n')
    print(report['partitions'],q.size)

if __name__=='__main__':
    main()
