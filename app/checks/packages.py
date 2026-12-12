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
assert "name='in.ayaan.optimus'" in manifest and "name='in.ayaan.optimus.Main'" in manifest
assert "sdkVersion:'28'" in manifest and "targetSdkVersion:'35'" in manifest
assert 'uses-permission' not in manifest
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
    check_pe(extracted/'OPTIMUS.exe')
    assert (extracted/'Remove.exe').exists()
print("Signature, alignment, manifest, PE architecture and Android native classes and Windows assets passed.")
for file in (apk,setup):
    print(hashlib.sha256(file.read_bytes()).hexdigest(),file.name)
