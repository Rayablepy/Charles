
from functools import lru_cache
import os
import subprocess
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))

import sounddevice as sd
from piper_tts import PiperVoice
import numpy as np

from config.settings import PROJECT_ROOT, PYTHON_BIN
@lru_cache(maxsize=1)
def resolve_voice_model():
    VOICE_MODELS_PATH = PROJECT_ROOT / "voice"
    os.makedirs(VOICE_MODELS_PATH,exist_ok=True)

    if not (VOICE_MODELS_PATH / "en_GB-northern_english_male-medium.onnx.json").exists():
        res=subprocess.run([PYTHON_BIN,"-m","piper_tts.download_voices","en_GB-northern_english_male-medium","--data-dir",str(VOICE_MODELS_PATH)])
        if res.returncode == 0:
            print("Success")
        else:
            raise FileNotFoundError("Model file failed download")
    voice = PiperVoice.load(str(VOICE_MODELS_PATH/"en_GB-northern_english_male-medium.onnx"))
    return voice

def stream_audio(text: str):
    voice=resolve_voice_model()
    stream = None
    try:
        for chunk in voice.synthesize(text):
            if stream is None:
                stream = sd.OutputStream(
                    samplerate=chunk.sample_rate,
                    channels=chunk.sample_channels,
                    dtype="int16",
                )
                stream.start()

            audio = np.frombuffer(chunk.audio_int16_bytes, dtype=np.int16)
            stream.write(audio)
    finally:
        if stream is not None:
            stream.stop()
            stream.close()

