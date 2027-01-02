"""Windows public preview qualification. Only run in a throwaway CI machine."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"dist"
APP=Path(os.environ["LOCALAPPDATA"])/"Programs/OptimusWindows05"
CSC=Path(os.environ["WINDIR"])/"Microsoft.NET/Framework64/v4.0.30319/csc.exe"

def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream,"sha256").hexdigest()

def run(*args,cwd=ROOT,timeout=150):
    subprocess.run([str(a) for a in args],check=True,cwd=cwd,timeout=timeout)

def verify(edition,model,expected):
    setup=OUT/("OPTIMUS-AI-3.3.0-Windows-"+edition+"-x64.exe")
    if APP.exists():
        raise RuntimeError("Expected a clean test installation")
    os.environ["WEBVIEW2_USER_DATA_FOLDER"]=str(Path(os.environ["RUNNER_TEMP"])/("TestProfile"+edition))
    run(setup,"/VERYSILENT","/SUPPRESSMSGBOXES","/NORESTART",timeout=280)
    assert digest(APP/"model/qwen.gguf")==expected
    for folder,target in [(ROOT/"workspace",APP/"workspace"),(ROOT/"web",APP/"web"),(OUT/"win",APP)]:
        for original in folder.iterdir():
            if original.is_file():assert digest(original)==digest(target/original.name)
    for name in ("llama-LICENSE","LICENSE-LLVM-OpenMP","Qwen-LICENSE","chat.jinja","NOTICE.txt"):
        assert (APP/"model"/name).is_file()
    assert (APP/"notices/MASSIVE-LICENSE").is_file()
    assert (Path(os.environ["APPDATA"])/"Microsoft/Windows/Start Menu/Programs/OPTIMUS AI.lnk").is_file()
    print("Checked installed bytes and shortcut",edition,flush=True)
    process=subprocess.Popen([APP/"OPTIMUS.exe"],cwd=APP)
    try:
        time.sleep(6)
        if process.poll() is not None:raise RuntimeError("Launcher exited early")
        run("powershell.exe","-NoProfile","-Command","$p=Get-Process -Id "+str(process.pid)+"; if ($p.MainWindowTitle -ne 'OPTIMUS AI') {throw 'Missing main window'}; $p.CloseMainWindow()")
        process.wait(timeout=25)
    finally:
        if process.poll() is None:process.kill()
    run(CSC,"/nologo","/platform:x64","/target:exe","/out:DesktopProbe.exe",
        "/r:System.Windows.Forms.dll","/r:System.Drawing.dll","/r:Microsoft.Web.WebView2.Core.dll",
        "/r:Microsoft.Web.WebView2.WinForms.dll",ROOT/"checks/DesktopProbe.cs",cwd=APP)
    run(APP/"DesktopProbe.exe",model,cwd=APP,timeout=400)
    (APP/"DesktopProbe.exe").unlink()
    run(APP/"unins000.exe","/VERYSILENT","/SUPPRESSMSGBOXES","/NORESTART")
    for i in range(45):
        if not APP.exists():break
        time.sleep(1)
    if APP.exists():raise RuntimeError("Uninstall left files "+str([p.name for p in APP.iterdir()]))
    print("Verified removal",edition,flush=True)
    return digest(setup)+"  "+setup.name

if __name__=="__main__":
    if os.environ.get("GITHUB_ACTIONS")!="true":sys.exit("Disposable runner only")
    hashes=[verify("Mini","0.5B","74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db"),
            verify("4B","4B","0f16e5ebc31514dbdb0e0c736ed6d28c2b086de689afb0f1ab1f7a2ad2eff43e")]
    (OUT/"SHA256SUMS.txt").write_bytes(("\n".join(hashes)+"\n").encode())
    print("\n".join(hashes))
