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

def wake_decision(result, classic=False):
    """Final Vosk words only. Keep the Android and desktop wake checks aligned."""
    wake, stop = ("hey computer", "stop computer") if classic else ("hey optimus", "stop listening")
    text = result.get("text", "")
    if text == stop:
        return "stop"
    stopping = text.endswith(" " + stop)
    words = result.get("result", [])
    if not stopping and (text != wake or len(words) != 2):
        return ""
    if len(words) < 2:
        return ""
    a,b=words[-2:]
    if [a.get("word"),b.get("word")]!=(stop if stopping else wake).split():
        return ""
    if any(not 0.9 <= w.get("conf",0) <= 1 for w in (a,b)):
        return ""
    if b.get("start",float("inf"))-a.get("end",-1)>.30:
        return ""
    return "stop" if stopping else "wake"


def listen(conn):
    import sounddevice as sd
    from vosk import Model, KaldiRecognizer, SetLogLevel
    path = Path(os.environ.get("OPTIMUS_WAKE_DIR", "models/vosk-model-small-en-us-0.15"))
    if not path.is_dir():
        raise ValueError("Install the wake model first.")
    SetLogLevel(-1)
    classic = os.getenv("OPTIMUS_CLASSIC_WAKE") == "1"
    wake, stop = ("hey computer", "stop computer") if classic else ("hey optimus", "stop listening")
    rec = KaldiRecognizer(Model(str(path.resolve())), 16000, json.dumps([wake, stop, "[unk]"]))
    rec.SetWords(True)
    with sd.RawInputStream(samplerate=16000, blocksize=1600, channels=1, dtype="int16") as stream:
        conn.send(("status", f"Wake microphone active. Say {wake} or {stop}."))
        last_stop = False
        while True:
            block, overflow = stream.read(1600)
            if overflow:
                rec.Reset()
                last_stop = False
                continue
            final = rec.AcceptWaveform(bytes(block))
            if final:
                decision = wake_decision(json.loads(rec.Result()),classic)
                if decision and (decision != "stop" or not last_stop):
                    conn.send((decision,None))
                last_stop = False
            elif not last_stop and json.loads(rec.PartialResult()).get("partial","")==stop:
                conn.send(("stop",None))
                last_stop = True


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
