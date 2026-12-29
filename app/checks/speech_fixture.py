"""Synthetic wake regression using FFmpeg flite and the Vosk CPU host API.
Run with a local copy of vosk-model-small-en-us-0.15. No audio is retained.
"""
from pathlib import Path
import json,sys,subprocess
from vosk import Model, KaldiRecognizer, SetLogLevel
SetLogLevel(-1)
model=Model(str(Path(sys.argv[1])))
counts=dict(wake=0, stop=0, false_wake=0, false_stop=0)
for voice in ['slt','awb','kal','rms','kal16']:
    for i,words in enumerate(['hey optimus','stop listening','hey computer','how much did I spend today',
                              'open my homework','stop writing','hello there','read this page','tell me about octopus','my phone is ringing']):
        audio=subprocess.check_output(['ffmpeg','-v','error','-f','lavfi','-i',
                 f'flite=text={words}:voice={voice}','-ar','16000','-ac','1','-f','s16le','-'])
        rec=KaldiRecognizer(model,16000,json.dumps(['hey optimus','stop listening','[unk]']))
        rec.SetWords(True)
        data=audio+bytes(96000)
        heard=[]
        for start in range(0,len(data),3200):
            if rec.AcceptWaveform(data[start:start+3200]):
                obj=json.loads(rec.Result())
                if len(sys.argv)>2:
                    with open(sys.argv[2],'a',encoding='utf-8') as out:
                        print(json.dumps(dict(trial=voice+'-'+str(i),case=i,result=obj)),file=out)
                heard.append(obj.get('text',''))
        if i==0:counts['wake']+=int('hey optimus' in heard)
        if i==1:counts['stop']+=int('stop listening' in heard)
        if i>1:
            counts['false_wake']+=int('hey optimus' in heard)
            counts['false_stop']+=int('stop listening' in heard)
        if (i<2 and words not in heard) or (i>1 and any(w in heard for w in ['hey optimus','stop listening'])):
            print(voice,words,heard)
print('5 wake, 5 stop, 40 unrelated synthetic clips',counts)
