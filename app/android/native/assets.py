"""Prepare pinned inputs for a 64-bit Android build. Run before compile.sh."""
import hashlib, pathlib, tarfile, urllib.request, zipfile, os
cache=pathlib.Path(os.environ["MOBILE_CACHE"])
cache.mkdir(parents=True,exist_ok=True)
def get(name,url,sha):
    p=cache/name
    if not p.exists():urllib.request.urlretrieve(url,p)
    with p.open("rb") as f:
        if hashlib.file_digest(f,"sha256").hexdigest()!=sha:raise ValueError("Digest mismatch: "+name)
    return p

llama=get("llama.tgz","https://codeload.github.com/ggml-org/llama.cpp/tar.gz/refs/tags/b13171",
          "87436fb8d5c089eb4949cb6cc5374108dfb30617b9f57cf4f886295cc4133499")
if not (cache/"llama.cpp-b13171/CMakeLists.txt").exists():
    with tarfile.open(llama) as f:f.extractall(cache,filter="data")
voice=get("voice.zip","https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip",
          "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498")
with zipfile.ZipFile(voice) as f:f.extractall(cache)
speech=get("speech.aar","https://repo.maven.apache.org/maven2/com/alphacephei/vosk-android/0.3.75/vosk-android-0.3.75.aar",
           "ab2f8b91ac8051561aa325546b35fed9a68b36b8121bac5c6fb927525c4adfad")
with zipfile.ZipFile(speech) as f:
    for abi in ["arm64-v8a","x86_64"]:f.extract("jni/"+abi+"/libvosk.so",cache)
get("qwen.gguf","https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf",
    "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db")
get("Qwen-LICENSE","https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/resolve/main/LICENSE",
    "832dd9e00a68dd83b3c3fb9f5588dad7dcf337a0db50f7d9483f310cd292e92e")
