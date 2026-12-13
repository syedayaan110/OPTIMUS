# Language model and routing

**Default target in the new local service** · [Qwen3-4B Q4_K_M](https://huggingface.co/Qwen/Qwen3-4B-GGUF/tree/bc640142c66e1fdd12af0bd68f40445458f3869b), unmodified GGUF, 2,497,280,256 bytes.

- SHA-256 `7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5`
- Runtime [llama.cpp build 13171](https://github.com/ggml-org/llama.cpp/releases/tag/b13171). The checked Linux x64 archive SHA-256 is `9dfd06783e12d2d03db426fa77497f380acea847b8b3ce1c24b9d6b11b401e9b`. The pinned Windows x64 CPU package digest comes from the release metadata. Windows execution remains untested.
- [Qwen model card](https://huggingface.co/Qwen/Qwen3-4B) and [Apache 2.0 terms](https://www.apache.org/licenses/LICENSE-2.0). The GGUF publisher labels this release Apache 2.0. The downloader retrieves the original file. If redistributing, retain applicable notices and attribution, include the licence, identify modifications and check for NOTICE obligations. Preserve [llama.cpp’s MIT licence](https://github.com/ggml-org/llama.cpp/blob/b13171/LICENSE) and the licences of packaged dependencies. This repository contains no Qwen weights.

## Why it runs separately

The model is a decoder-only Transformer. Grouped-query attention shares key/value heads. Q4_K_M stores a mix of quantised tensors to reduce weight storage. Runtime memory additionally includes caches, compute buffers and the server. Weight file size alone is an unreliable RAM estimate.

The service uses the chat template embedded in the GGUF, a single slot and bounded output. Fast and Standard select non-thinking generation. Thinking enables template reasoning with a budget. The client reads only answer content and ignores separate reasoning fields. The model cannot send, pay, operate a device, change policy or invoke shell commands. Its text is never automatically run.

An explicit local model install is needed for generative answers. Other commands run without weights. The private child server binds a random IPv4 loopback port with a per-launch API key. Access logging and the model’s web interface are disabled. Model state is released on explicit unload, Stop, normal service shutdown and the idle timeout. The older native editions keep their original model for compatibility. The new service never silently loads it as a fallback.

## Reproduce a model check

Run from the branch root after installing the service and downloading the verified bundle. Replace the paths with the two printed by the installer. These sample paths assume Linux.

```sh
ROOT="$HOME/OptimusModels/qwen3-4b"
python -m scripts.probe_local "$ROOT/llama-b13171/llama-server" "$ROOT/Qwen3-4B-Q4_K_M.gguf"
python -m scripts.check_inference "$ROOT/llama-b13171/llama-server" "$ROOT/Qwen3-4B-Q4_K_M.gguf"
```

Use `--repack` for the default runtime comparison. Use `--legacy --repack` on the first script with a separately obtained and pinned 0.4 model file to repeat the comparison. Both use seed 42 and the same five exact-answer prompts. These prompts were chosen for diagnostic value, not as a representative sample of user work.
