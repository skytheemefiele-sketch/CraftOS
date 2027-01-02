#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python -m pip install --upgrade pip
python -m pip install --no-deps "kittenml==0.9.9"
# English G2P uses a small BART fallback; install CPU-only PyTorch without CUDA.
python -m pip install "torch>=2.6,<3" --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements.txt
python -m spacy download en_core_web_sm
printf '\nKittenTTS local bridge installed. Start it with: python server.py\n'
