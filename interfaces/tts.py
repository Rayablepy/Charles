
import os
import subprocess

import sounddevice as sd
from piper_tts import PiperVoice
import numpy as np

from config.settings import PROJECT_ROOT

VOICE_MODELS_PATH = PROJECT_ROOT / "voice"
os.makedirs(VOICE_MODELS_PATH,exist_ok=True)

subprocess.Popen(["python","-m","piper_tts.download_voices","en_GB-northern_english_male-medium","--data-dir",str(VOICE_MODELS_PATH)])
voice = PiperVoice.load(str(VOICE_MODELS_PATH/"en_GB-northern_english_male-medium"))

stream = None
try:
    for chunk in voice.synthesize("First sentence. Second sentence."):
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
