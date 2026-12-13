from pathlib import Path
import sys,os,zipfile
root=Path(os.environ["MOBILE_CACHE"])
with zipfile.ZipFile(sys.argv[1],"a") as z:
    z.write(root/"qwen3.gguf","assets/qwen.gguf",zipfile.ZIP_STORED)
    z.write(root/"Qwen-LICENSE","assets/notices/Apache-2.0.txt")
    z.write(root/"llama.cpp-b13171/LICENSE","assets/notices/llama.cpp.txt")
    z.writestr("assets/notices/README.txt",
        "Qwen3-4B (Qwen team), Q3_K_S GGUF quantization by Unsloth, Vosk API 0.3.75 and vosk-model-small-en-us-0.15 (Alpha Cephei) are licensed under Apache-2.0. See https://alphacephei.com/vosk/models and https://huggingface.co/unsloth/Qwen3-4B-GGUF . llama.cpp b13171 is distributed under MIT.\n")
    voice=root/"vosk-model-small-en-us-0.15"
    if not (voice/"am/final.mdl").exists():raise ValueError("Missing Vosk model")
    for p in sorted(voice.rglob("*")):
        if p.is_file():z.write(p,"assets/wake/"+p.relative_to(voice).as_posix(),zipfile.ZIP_DEFLATED)
    for abi in ["arm64-v8a","x86_64"]:
        for lib in ["liboptimus.so","libvosk.so"]:
            z.write(root/"jni"/abi/lib,"lib/"+abi+"/"+lib,zipfile.ZIP_DEFLATED)

    for f in ("MASSIVE-CITATION.md","MASSIVE-LICENSE","MASSIVE-NOTICE.md"):
        z.write(Path("training")/f,"assets/notices/"+f)
