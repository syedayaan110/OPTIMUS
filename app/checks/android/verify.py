"""Verify the actual packaged bytes, independent of runtime download availability."""
import hashlib
import os
from pathlib import Path
import subprocess
import zipfile

root = Path(__file__).resolve().parents[2]
apk = root / "dist/OPTIMUS.apk"
bt = Path(os.environ["BUILD_TOOLS"])
assert 1_886_997_792 < apk.stat().st_size < 2**31
subprocess.run([bt / "apksigner", "verify", "--verbose", "--print-certs", apk],check=True)
subprocess.run([bt / "zipalign", "-c", "4", apk],check=True)
info = subprocess.check_output([bt / "aapt","dump","badging",apk],text=True)
for item in ("name='in.ayaan.optimus.full321'", "versionName='3.2.1-preview1'",
             "name='in.ayaan.optimus.Main'", "sdkVersion:'28'", "targetSdkVersion:'35'"):
    assert item in info,item
permissions={line.split("android.permission.")[1].split("'")[0] for line in info.splitlines() if line.startswith("uses-permission")}
assert permissions=={"INTERNET","FOREGROUND_SERVICE","FOREGROUND_SERVICE_MICROPHONE","RECORD_AUDIO","POST_NOTIFICATIONS"}
with zipfile.ZipFile(apk) as z:
    assert len(z.namelist())==len(set(z.namelist()))
    assert not any(n.lower().endswith((".p12",".jks",".keystore",".env",".key",".sqlite3",".pem")) for n in z.namelist())
    for f in (root/"workspace").iterdir():
        if f.is_file():assert z.read("assets/workspace/"+f.name)==f.read_bytes()
    assert z.read("assets/weights.js")==(root/"web/weights.js").read_bytes()
    assert z.getinfo("assets/wake/am/final.mdl").file_size==15962575
    assert z.getinfo("assets/qwen.gguf").file_size==1886997792
    for name in ["MASSIVE-LICENSE","MASSIVE-NOTICE.md","MASSIVE-CITATION.md","Apache-2.0.txt","llama.cpp.txt"]:
        assert len(z.read("assets/notices/"+name))>100
    with z.open("assets/qwen.gguf") as data:
        assert hashlib.file_digest(data,"sha256").hexdigest()=="0f16e5ebc31514dbdb0e0c736ed6d28c2b086de689afb0f1ab1f7a2ad2eff43e"
    dex=z.read("classes.dex")
    for name in ("Main","Workspace","Chat","Engine","WakeService","Peer","Assistant","Notebook"):
        assert ("Lin/ayaan/optimus/"+name+";").encode() in dex
    assert b"ModelProbe;" not in dex
    for abi,elf in [("arm64-v8a",183),("x86_64",62)]:
        for lib in ["liboptimus.so","libvosk.so"]:
            raw=z.read("lib/"+abi+"/"+lib)
            assert raw[:5]==b"\x7fELF\x02" and int.from_bytes(raw[18:20],"little")==elf
            if lib=="liboptimus.so":
                for entry in ("generate","cancel","openEar","hear","closeEar"):
                    assert ("Java_in_ayaan_optimus_Engine_"+entry).encode() in raw
    for name in z.namelist():
        if name.startswith("assets/wake/"):z.read(name)
print("APK signature, permissions, classes, two 64-bit CPU targets, model hash, wake files and notices passed.")
