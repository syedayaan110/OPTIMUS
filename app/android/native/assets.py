"""Prepare pinned inputs for a 64-bit Android build. Run before compile.sh."""
import hashlib, pathlib, tarfile, subprocess, zipfile, os
cache=pathlib.Path(os.environ["MOBILE_CACHE"])
cache.mkdir(parents=True,exist_ok=True)
def get(name,url,sha):
    p=cache/name
    if not p.exists():
        part=p.with_suffix(".part")
        subprocess.run(["curl","-fLsS","--max-time","800","--retry","3",url,"-o",str(part)],check=True)
        with part.open("rb") as f:
            if hashlib.file_digest(f,"sha256").hexdigest()!=sha:raise ValueError("Digest mismatch: "+name)
        part.replace(p)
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
get("qwen3.gguf","https://huggingface.co/unsloth/Qwen3-4B-GGUF/resolve/22c9fc8a8c7700b76a1789366280a6a5a1ad1120/Qwen3-4B-Q3_K_S.gguf",
    "0f16e5ebc31514dbdb0e0c736ed6d28c2b086de689afb0f1ab1f7a2ad2eff43e")
get("Qwen-LICENSE","https://huggingface.co/Qwen/Qwen3-4B/resolve/1cfa9a7208912126459214e8b04321603b3df60c/LICENSE",
    "832dd9e00a68dd83b3c3fb9f5588dad7dcf337a0db50f7d9483f310cd292e92e")
