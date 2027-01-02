"""Build in a fresh checkout with Windows x64, Python 3.12, .NET 4.8 and Inno Setup 6."""
import hashlib
import math
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import zipfile
import zlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
BIN = OUT / "win"
CACHE = OUT / "cache"

def chunk(kind, data):
    return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data))

def icon():
    # Multi-size application mark, matching the mint outline on Android.
    images = []
    for size in (16, 32, 48, 64, 128, 256):
        rows=bytearray()
        for y in range(size):
            rows.append(0)
            for x in range(size):
                a,b=((v+.5)/size-.5 for v in (x,y))
                dist=max(abs(.894*a+.447*b),abs(-.447*a+.894*b))
                color=b"\x70\xed\xc6" if .21<dist<.30 or max(abs(a),abs(b))<.068 else b"\x0c\x11\x18"
                alpha=255 if math.hypot(max(0,abs(a)-.29),max(0,abs(b)-.29))<.19 else 0
                rows.extend(color)
                rows.append(alpha)
        png=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">2I5B",size,size,8,6,0,0,0))
        images.append((size%256,png+chunk(b"IDAT",zlib.compress(rows))+chunk(b"IEND",b"")))
    data=struct.pack("<HHH",0,1,len(images))
    offset=6+16*len(images)
    for size,raw in images:
        data+=struct.pack("<BBBBHHII",size,size,0,0,1,32,len(raw),offset)
        offset+=len(raw)
    (OUT/"optimus.ico").write_bytes(data+b"".join(raw for _,raw in images))

def command(*args):
    subprocess.run([str(a) for a in args],cwd=ROOT,check=True)

def csc():
    return Path(os.environ["WINDIR"])/"Microsoft.NET/Framework64/v4.0.30319/csc.exe"

def build():
    CACHE.mkdir(exist_ok=True,parents=True)
    BIN.mkdir(exist_ok=True)
    icon()
    sdk=CACHE/"webview.zip"
    if not sdk.exists():
        command("curl.exe","-fsSL","--retry","3","--max-time","150",
            "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg","-o",sdk)
    if hashlib.sha256(sdk.read_bytes()).hexdigest()!="ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74":
        raise ValueError("Unexpected WebView2 package")
    with zipfile.ZipFile(sdk) as z:
        for name in ["lib/net462/Microsoft.Web.WebView2.Core.dll","lib/net462/Microsoft.Web.WebView2.WinForms.dll",
                     "runtimes/win-x64/native/WebView2Loader.dll"]:
            (BIN/Path(name).name).write_bytes(z.read(name))
    ref=Path(os.environ["ProgramFiles(x86)"])/"Reference Assemblies/Microsoft/Framework/.NETFramework/v4.8"
    command(csc(),"/nologo","/codepage:65001","/target:winexe","/platform:x64","/optimize+","/win32icon:dist/optimus.ico",
            "/out:dist/win/OPTIMUS.exe","/r:System.Drawing.dll","/r:System.Windows.Forms.dll","/r:System.Web.Extensions.dll",
            "/r:"+str(ref/"System.Speech.dll"),"/r:dist/win/Microsoft.Web.WebView2.Core.dll",
            "/r:dist/win/Microsoft.Web.WebView2.WinForms.dll",*sorted((ROOT/"windows").glob("*.cs")))
    compiler=shutil.which("ISCC.exe") or Path(os.environ["ProgramFiles(x86)"])/"Inno Setup 6/ISCC.exe"
    for edition in ("Mini","4B"):
        print("Preparing",edition,flush=True)
        command(sys.executable,"windows/prepare_model.py",CACHE,edition)
        command(compiler,"/Qp","/DEdition="+edition,"windows/installer.iss")
        exe=OUT/("OPTIMUS-AI-3.3.0-Windows-"+edition+"-x64.exe")
        if not (400_000_000 < exe.stat().st_size < 2**31):
            raise ValueError("Unexpected installer size")
        print(exe.name,exe.stat().st_size,flush=True)

if __name__=="__main__":
    build()
