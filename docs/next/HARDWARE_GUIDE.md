# Hardware guide

| Device | First configuration | What to record |
|---|---|---|
| i3-1115G4, 8 GB, Intel UHD | CPU only, 4096 context, one slot, close heavy programs. Keep voice and vision models unloaded during generation. | Free RAM, first response, sustained token rate, paging and fan behaviour. Try 2048 if context memory is tight. |
| Linux test host | x86-64, four inference threads, 4096 context. | See the performance report. This is a shared environment. |
| Proposed RTX laptop | Start on CPU. Only use a matching, verified CUDA build after checking the driver, GPU identity, free VRAM and temperature. | Record actual offload, free VRAM, observed power and load. An advertised wattage alone does not predict throughput. |
| Redmi Note 10S | Public notebook or an isolated native test copy with fictional data. | Confirm a cold start, unlock, manual Stop and sleep behaviour before any daily use. No 4B phone release. |

The default download is a CPU build. `--cuda` requests GPU layers only with sufficient NVIDIA free memory and a separately prepared CUDA runtime. The software queries the first NVIDIA GPU using the system utility where present. The reported power limit may be unavailable and does not measure actual laptop TGP. Missing metrics are unknown. No CUDA, WSL, thermal or physical laptop benchmark was obtained.

An idle service should leave the model unloaded. Use Fast first. If memory is too low, free resources or stick with notebook commands. If output is cut off, shorten the question or ask for fewer items. The largest supported local context here is 8192 tokens. It requires additional available memory. The theoretical model context is not enabled by default.
