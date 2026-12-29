"""Fetch only pinned model and runtime artifacts. Verify all bytes before unpacking."""
from pathlib import Path
import hashlib, sys, shutil, urllib.request, zipfile

dest=Path(__file__).resolve().parents[1]/"dist"/"model"
dest.mkdir(parents=True,exist_ok=True)
cache=Path(sys.argv[1]) if len(sys.argv)>1 else dest.parent/"cache"
cache.mkdir(exist_ok=True)

def fetch(name,url,digest):
    f=cache/name
    if not f.exists():
        urllib.request.urlretrieve(url,f)
    with f.open('rb') as stream:
        if hashlib.file_digest(stream,'sha256').hexdigest()!=digest:
            raise RuntimeError("Digest mismatch: "+name)
    return f

model=fetch('qwen.gguf','https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf',
    '74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db')
runner=fetch('win.zip','https://github.com/ggml-org/llama.cpp/releases/download/b13171/llama-b13171-bin-win-cpu-x64.zip',
    '5d91f747a77f5418ba825ec7f6b7a51c31fdbada720a51ad6ba3c3982525fbef')
llama=fetch('llama-LICENSE','https://raw.githubusercontent.com/ggml-org/llama.cpp/b13171/LICENSE',
    '94f29bbed6a22c35b992c5c6ebf0e7c92f13b836b90f36f461c9cf2f0f1d010d')
license=fetch('Qwen-LICENSE','https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/resolve/main/LICENSE',
    '832dd9e00a68dd83b3c3fb9f5588dad7dcf337a0db50f7d9483f310cd292e92e')
for f in (model,llama,license):
    shutil.copyfile(f,dest/f.name)
with zipfile.ZipFile(runner) as z:
    for name in z.namelist():
        if name.startswith("ggml-cpu-") or name in {
            "llama-completion.exe","llama-completion-impl.dll","llama-common.dll","llama.dll",
            "ggml.dll","ggml-base.dll","libomp.dll","LICENSE-LLVM-OpenMP","mtmd.dll"
        }:
            if Path(name).name!=name:raise ValueError(name)
            (dest/name).write_bytes(z.read(name))
(dest/'NOTICE.txt').write_text(
    'Qwen2.5-0.5B-Instruct Q4_K_M, Qwen Team, unmodified, Apache License 2.0.\n'
    'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF\n'
    'llama.cpp b13171 CPU runtime, ggml authors. See llama-LICENSE and LICENSE-LLVM-OpenMP.\n'
    'https://github.com/ggml-org/llama.cpp/releases/tag/b13171\n',encoding='utf-8')
with (dest.parent/'remove-model.nsh').open('w') as stream:
    for f in sorted(dest.iterdir()):
        if not f.name.replace('.','').replace('-','').isalnum():raise ValueError(f)
        print('Delete "$INSTDIR\\model\\'+f.name+'"',file=stream)
