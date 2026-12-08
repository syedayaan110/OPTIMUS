import json
import os
from pathlib import Path

def dictate(conn):
    import numpy as np
    import sounddevice as sd
    from faster_whisper import WhisperModel
    model_path = Path(os.environ.get("OPTIMUS_STT_DIR", "models/whisper-small"))
    if not model_path.is_dir():
        raise ValueError("Install the STT model first.")
    frames = []
    conn.send(("status", "Listening for up to 8 seconds. Speak now."))
    with sd.InputStream(samplerate=16000, channels=1, dtype="float32", blocksize=1600) as stream:
        for _ in range(80):
            block, overflow = stream.read(1600)
            if overflow:
                raise ValueError("Microphone buffer overflow.")
            frames.append(block[:, 0].copy())
            if conn.poll() and conn.recv() == "end":
                break
    conn.send(("status", "Transcribing locally."))
    model = WhisperModel(str(model_path.resolve()), device="cpu", compute_type="int8",
                         cpu_threads=2, num_workers=1, local_files_only=True)
    parts, _ = model.transcribe(np.concatenate(frames), beam_size=3, vad_filter=True)
    text = " ".join(p.text.strip() for p in parts).strip()
    return "dictated", text[:2000]

def listen(conn):
    import sounddevice as sd
    from vosk import Model, KaldiRecognizer, SetLogLevel
    path = Path(os.environ.get("OPTIMUS_WAKE_DIR", "models/vosk-model-small-en-us-0.15"))
    if not path.is_dir():
        raise ValueError("Install the wake model first.")
    SetLogLevel(-1)
    rec = KaldiRecognizer(Model(str(path.resolve())), 16000,
                           json.dumps(["hey computer", "stop computer", "[unk]"]))
    with sd.RawInputStream(samplerate=16000, blocksize=1600, channels=1, dtype="int16") as stream:
        conn.send(("status", "Wake microphone active. Say hey computer or stop computer."))
        last = ""
        while True:
            block, overflow = stream.read(1600)
            if overflow:
                rec.Reset()
                continue
            final = rec.AcceptWaveform(bytes(block))
            phrase = json.loads(rec.Result() if final else rec.PartialResult()).get("text" if final else "partial", "")
            if phrase in {"hey computer", "stop computer"} and phrase != last:
                conn.send(("wake" if phrase == "hey computer" else "stop", None))
            last = "" if final else phrase

def speak(message):
    import win32com.client
    import pythoncom
    pythoncom.CoInitialize()
    try:
        # Plain text flag avoids interpreting user/model output as SAPI XML.
        win32com.client.Dispatch("SAPI.SpVoice").Speak(message[:1200], 16)
    finally:
        pythoncom.CoUninitialize()
    return "text", "Finished reading aloud."
