"""Download a pinned news summarization model and run optional local summaries."""
from pathlib import Path
import hashlib
import json
import logging
import os
import re
import subprocess

import requests

ROOT = Path(__file__).resolve().parent
MODEL = Path(os.getenv('WORLD_PULSE_MODEL_DIR', str(ROOT / 'models' / 'distilbart')))
REVISION = '6b476295a3cf27d5b20e8c8b847a54ab8e5d0df9'
BASE = f'https://huggingface.co/Xenova/distilbart-cnn-6-6/resolve/{REVISION}'
FILES = {
    'config.json': (1852, 'git:68236fb52ff2874cd01d06f2711eb02b5368dd46'),
    'generation_config.json': (363, 'git:4a73cf2cea5119537435d476b9a8111bb35aff7e'),
    'tokenizer.json': (2108614, 'git:0a8c0b45732f8d10dabe30503fd189466523ae68'),
    'tokenizer_config.json': (1335, 'git:400dc19956ae7c46e593f65dbf320fb494a963f3'),
    'special_tokens_map.json': (957, 'git:06a55849fa69a91e7179d909e373179ff7467d8c'),
    'onnx/encoder_model_quantized.onnx': (128819737, 'sha256:14d9b2d8fb1b6ebf7133046eaba3ea0dc0539be0523caa14c3e9b22131518a02'),
    'onnx/decoder_model_merged_quantized.onnx': (155102167, 'sha256:7a584dce621f77e39008055b6ef4ae9d3698241758e568edf3e5b0ad5fd6ccb2'),
}
LOG = logging.getLogger('worldpulse')


def valid_file(path, size, checksum):
    if not path.is_file() or path.stat().st_size != size:
        return False
    kind, expected = checksum.split(':', 1)
    digest = hashlib.sha256() if kind == 'sha256' else hashlib.sha1(f'blob {size}\0'.encode())
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest() == expected


def download_model():
    for name, (size, checksum) in FILES.items():
        path = MODEL / name
        if valid_file(path, size, checksum):
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        partial = path.with_suffix(path.suffix + '.part')
        with requests.get(f'{BASE}/{name}?download=true', stream=True, timeout=(20, 120)) as response:
            response.raise_for_status()
            with partial.open('wb') as stream:
                for block in response.iter_content(1024 * 1024):
                    if block:
                        stream.write(block)
        if not valid_file(partial, size, checksum):
            partial.unlink(missing_ok=True)
            raise ValueError(f'Model file did not match the pinned version: {name}')
        partial.replace(path)
    print('Local ONNX model ready')


def model_available():
    return all((MODEL / name).is_file() for name in FILES)


def select_source_sentences(source, generated):
    """Use the model to rank original sentences, keeping published wording grounded."""
    sentences = re.split(r'(?<=[.!?])\s+(?=[A-Z][a-z])', source.strip())
    words = lambda text: set(re.findall(r'[^\W_]{3,}', text.casefold()))
    target = words(generated)
    ranked = sorted(range(len(sentences)),
                    key=lambda i: len(words(sentences[i]) & target), reverse=True)
    chosen, length = [], 0
    for i in ranked:
        if length + len(sentences[i]) + bool(chosen) <= 480:
            chosen.append(i)
            length += len(sentences[i]) + (len(chosen) > 1)
        if len(chosen) == 2:
            break
    return ' '.join(sentences[i] for i in sorted(chosen)) or source


def summarize_stories(stories):
    if not model_available():
        return 0
    script = ROOT / 'ai' / 'summarize.mjs'
    payload = [{'headline': s['headline'], 'description': s['summary']} for s in stories]
    try:
        result = subprocess.run(['node', str(script), str(MODEL.resolve())], input=json.dumps(payload),
                                text=True, encoding='utf-8', capture_output=True, timeout=900, check=True)
    except (OSError, subprocess.SubprocessError) as exc:
        raise RuntimeError('Local model process failed') from exc
    summaries = json.loads(result.stdout)
    if not isinstance(summaries, list) or len(summaries) != len(stories):
        raise ValueError('Unexpected local summary count')
    edited = 0
    for story, summary in zip(stories, summaries):
        if isinstance(summary, str) and len(summary.strip()) >= 20:
            story['summary'] = select_source_sentences(story['summary'], summary)
            edited += 1
    return edited


if __name__ == '__main__':
    download_model()
