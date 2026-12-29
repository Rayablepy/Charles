
from functools import lru_cache
import os
import subprocess
import sys
import re
import markdown

from pathlib import Path
import emoji
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))

import sounddevice as sd
from piper_tts import PiperVoice
import numpy as np
from bs4 import BeautifulSoup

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

def md_to_speech(md_text: str) -> str:
    html = markdown.markdown(md_text, extensions=['fenced_code', 'tables'])
    soup = BeautifulSoup(html, "html.parser")

    # Replace multi-line code
    for pre in soup.find_all('pre'):
        pre.decompose()

    # Remove tables
    for table in soup.find_all('table'):
        table.decompose()

    # Remove images
    for img in soup.find_all('img'):
        img.decompose()

    # Strip raw URLs if the link text is just the URL itself
    for a in soup.find_all('a'):
        text = a.get_text().strip()
        if text.startswith(('http://', 'https://', 'www.')):
            a.replace_with(" link ")

    # Add natural pauses
    for tag in soup.find_all(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'blockquote']):
        text = tag.get_text().strip()
        if text and text[-1] not in '.!?':
            tag.append('.')
        tag.append('\n')
        
    #remove emojis
    def strip_emojis(md_text: str) -> str:
        # Remove Unicode emojis
        text = emoji.replace_emoji(md_text, replace='')
        # Remove md shortcodes
        text = re.sub(r':[a-zA-Z0-9_+-]+:', '', text)
        return text
        
    #Extract text
    plain_text = soup.get_text()
    plain_text=strip_emojis(plain_text)
    # Collapse multiple spaces and excessive newlines
    plain_text = re.sub(r'[ \t]+', ' ', plain_text)
    plain_text = re.sub(r'\n\s*\n+', '\n\n', plain_text)

    return plain_text.strip()

def stream_audio(text: str):
    voice=resolve_voice_model()
    stream = None
    try:
        for chunk in voice.synthesize(md_to_speech((text))):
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


