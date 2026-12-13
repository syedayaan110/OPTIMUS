# Local inference measurements · 13 December 2026

Linux x86-64 virtual environment reporting AMD EPYC 7763, 9,967 MiB RAM. Four inference threads, CPU, single slot, 4,096-token window, llama.cpp b13171. Results are from this environment only. Synthetic prompts in [scripts/probe_local.py](../../scripts/probe_local.py) request short numeric answers. A match requires equality after trimming whitespace.

| Fast mode configuration | Exact on five prompts | First prompt to first answer token | Median first token on next four | Largest sampled model RSS |
|---|---:|---:|---:|---:|
| 0.4 Qwen2.5 0.5B | 3/5 | 3.954 s | 0.971 s | 594 MiB |
| Qwen3 4B with weight repacking | 5/5 | 23.175 s | 4.549 s | 4,746 MiB |
| Qwen3 4B with repacking disabled | 5/5 | 14.153 s | 4.444 s | 3,077 MiB |

The small model missed the Hindi and Urdu numeric probes. It was faster on this sample. Qwen3 met all five exact checks but the median warm generative response exceeded the three-second goal. For supported commands the deterministic executor remains available without a model.

I selected `--no-repack` after observing 1,669 MiB less maximum sampled RSS (35.2% lower) across the five prompts. The resident set was sampled on answer chunks. This is not the operating system high-water mark. The first prompt includes digest verification and startup. The tests ran sequentially on shared hardware with different OS page-cache states. One run cannot isolate the effect of configuration on startup time.

With default repacking the extra Standard check returned 3 for a Python length question. Thinking returned 153 for 17 × 9 after 69.685 s to first visible answer. Hidden reasoning was not logged. For simple commands, spending that much time does not buy a better answer.

Memory and startup on an 8 GB laptop, GPU throughput, cold native phone startup and energy costs remain open. No general accuracy, task success, commercial readiness or weekly learning claim follows from five prompts.

The low-memory run took 134.276 s to return the first visible answer in Thinking mode and 3.392 s in the additional Standard check. Both were correct. The slower reasoning result is a reason to keep a selectable mode and a stop control. The new model API also records any timing fields supplied by llama.cpp without recording prompts or completions.
