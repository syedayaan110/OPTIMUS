"""Compare both installable payloads with tested source and verify Android policy."""
import os
from pathlib import Path
import hashlib
import subprocess
import zipfile
import tempfile
ROOT=Path(__file__).resolve().parents[1]
tools=Path(os.environ["BUILD_TOOLS"])
apk=ROOT/"dist/OPTIMUS.apk"
setup=ROOT/"dist/OPTIMUS-Setup-x64.exe"
def run(*args):
    return subprocess.check_output(args,text=True)
def check_pe(path):
    data=path.read_bytes()
    header=int.from_bytes(data[60:64],"little")
    assert data[:2]==b"MZ" and data[header:header+6]==b"PE\x00\x00\x64\x86",path
run(tools/"apksigner","verify","--verbose",apk)
run(tools/"zipalign","-c","4",apk)
manifest=run(tools/"aapt","dump","badging",apk)
assert "name='in.ayaan.optimus.full321'" in manifest and "name='in.ayaan.optimus.Main'" in manifest
assert "sdkVersion:'28'" in manifest and "targetSdkVersion:'35'" in manifest
assert {x for x in manifest.splitlines() if x.startswith('uses-permission')} == {
    "uses-permission: name='android.permission.INTERNET'",
    "uses-permission: name='android.permission.RECORD_AUDIO'",
    "uses-permission: name='android.permission.FOREGROUND_SERVICE'",
    "uses-permission: name='android.permission.FOREGROUND_SERVICE_MICROPHONE'",
    "uses-permission: name='android.permission.POST_NOTIFICATIONS'"}
assert "versionName='3.2.1-preview1'" in manifest
check_pe(setup)
with tempfile.TemporaryDirectory() as out, zipfile.ZipFile(apk) as z:
    run(os.getenv("SEVEN_ZIP","7z"),'x',str(setup),'-o'+out)
    extracted=Path(out)
    assert z.testzip() is None and z.read('classes.dex').startswith(b'dex\n')
    dex=z.read("classes.dex")
    assert b"Lin/ayaan/optimus/Notebook;" in dex and b"Landroid/webkit/WebView;" not in dex
    for source in (ROOT/'web').iterdir():
        assert source.read_bytes()==(extracted/'web'/source.name).read_bytes(),source
    assert (extracted/'WebView2-license.txt').read_bytes()==(ROOT/'windows/WebView2-license.txt').read_bytes()
    for binary in (ROOT/'dist/win').iterdir():
        assert binary.read_bytes()==(extracted/binary.name).read_bytes(),binary
    assert z.read('assets/weights.js')==(ROOT/'web/weights.js').read_bytes()
    assert b"Lin/ayaan/optimus/Assistant;" in dex
    for abi in ["arm64-v8a","x86_64"]:
        for name in ["liboptimus.so","libvosk.so"]:
            binary=z.read(f"lib/{abi}/{name}")
            assert binary[:5]==b"\x7fELF\x02"
            assert int.from_bytes(binary[18:20],"little")=={"x86_64":62,"arm64-v8a":183}[abi]
            if name=="liboptimus.so":
                for method in ["generate","cancel","openEar","closeEar","hear"]:
                    assert ("Java_in_ayaan_optimus_Engine_"+method).encode() in binary
    assert b"Lin/ayaan/optimus/WakeService;" in dex and b"Lin/ayaan/optimus/Peer;" in dex
    assert z.getinfo("assets/wake/am/final.mdl").file_size==15962575
    with z.open("assets/qwen.gguf") as model:
        assert hashlib.file_digest(model,"sha256").hexdigest()=="0f16e5ebc31514dbdb0e0c736ed6d28c2b086de689afb0f1ab1f7a2ad2eff43e"
    check_pe(extracted/'OPTIMUS.exe')
    assert (extracted/'Remove.exe').exists()
print("Signature, alignment, manifest, PE architecture and Android native classes and Windows assets passed.")
for file in (apk,setup):
    with file.open("rb") as stream:
        print(hashlib.file_digest(stream,"sha256").hexdigest(),file.name)
full=ROOT/'dist'/'OPTIMUS-Offline-x64.exe'
if full.exists():
    check_pe(full)
    def digest(f):
        with f.open('rb') as inp:
            return hashlib.file_digest(inp,'sha256').hexdigest()
    with tempfile.TemporaryDirectory() as target:
        run(os.getenv('SEVEN_ZIP','7z'),'x',str(full),'-o'+target)
        unpacked=Path(target)
        for folder,relative in [('web','web'),('dist/model','model'),('dist/win','')]:
            for original in (ROOT/folder).iterdir():
                assert digest(original)==digest(unpacked/relative/original.name),original
        assert digest(unpacked/'model/qwen.gguf')=='74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db'
        check_pe(unpacked/'model/llama-completion.exe')
    print('Full installer and CPU model verified against build input.')
    print(digest(full),full.name)
