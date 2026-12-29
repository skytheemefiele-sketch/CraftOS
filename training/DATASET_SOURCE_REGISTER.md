# CraftOS dataset source register

**Status:** research candidates, not blanket dataset approvals. Re-check the exact release, asset-level terms and use restrictions before ingestion.

## Visual and animation

| Source | Potential use | Admission status |
|---|---|---|
| Original commissioned artwork | Character, style, production-pair datasets | Admit only with contract language explicitly allowing ML training, derivative adapters and intended commercial use |
| User-created artwork | Character/style adapters | Separate opt-in, consent ID, withdrawal path and rights confirmation required |
| Creator contributions | Any relevant visual/audio task | Signed permission and asset scope required |
| Public-domain/CC0 artwork | General visual concepts | Verify item-level provenance and public-domain/CC0 status |
| Anita hand-drawn animation dataset | Keyframes, rough/clean, colour and animation research | Candidate only; item-level licence filtering is required. Mixed CC BY / CC BY-NC-SA terms mean do not ingest the entire dataset into a commercial training run |
| Jude OC YouTube channel | User-specified African character/animation reference direction | Reference-only until creator grants explicit training permission or a suitable licence covers the specific assets |

## Speech and audio

### Mozilla Common Voice

Mozilla's current dataset documentation says language datasets are CC0 and current releases are distributed through Mozilla Data Collective. The catalogue lists African language locales including Adamawa Fulfulde, Afaan Oromo, Afrikaans and Amharic, among others. Select exact language/version rows, preserve the dataset release metadata, and verify locale coverage and quality before training. Do not attempt to identify speakers. Common Voice is a candidate for ASR benchmarking and possible training subject to the exact release terms.

- Dataset documentation: https://common-voice.github.io/common-voice-docs/en/datasets/
- Dataset catalogue: https://commonvoice.mozilla.org/lss/datasets

### FLEURS

FLEURS is a multilingual ASR benchmark with 102 languages and roughly 10 hours of supervised training data per language. It is useful for evaluation and small-data experiments, not a substitute for a robust, representative production corpus. Inspect the exact dataset card, locale list, split and licence before use.

- Dataset card: https://huggingface.co/datasets/google/fleurs

### SunflowerASR

The 2026 PMLR paper describes an ASR model fine-tuned for 51 African languages from Whisper-large-v3 using 7,412 hours of speech. It is a strong candidate to benchmark for African-language transcription. The paper alone does not establish that every model weight, underlying dataset, training corpus or dependency is cleared for commercial redistribution or fine-tuning. Verify the exact released checkpoint and licence before integrating or adapting it.

- Paper: https://proceedings.mlr.press/v362/hu26a.html

## Dataset admission checklist

- [ ] Exact dataset release/version recorded.
- [ ] Asset-level source and licence verified.
- [ ] Training/fine-tuning use expressly allowed.
- [ ] Commercial use and derivative adapter rights checked.
- [ ] Attribution/share-alike/non-commercial obligations captured.
- [ ] Speaker/creator consent recorded where required.
- [ ] No identity inference, sensitive personal data or prohibited content.
- [ ] Exact split and duplicate/leakage policy recorded.
- [ ] SHA-256 hashes computed and verified.
- [ ] Evaluation split is not used for training or prompt tuning.

## Research references

- FLUX.2 Klein model overview and variant licences: https://docs.bfl.ai/flux_2/flux2_overview
- FLUX.2 Klein fine-tuning guide: https://docs.eu.bfl.ai/flux_2/flux2_klein_training
- Hugging Face Diffusers LoRA training: https://huggingface.co/docs/diffusers/training/lora
- SAM 2 repository: https://github.com/facebookresearch/sam2
- LTX-2.5 is the current LTX generation; check the LTX-2 repository and its separate model-weight terms: https://github.com/Lightricks/LTX-2
- FILM frame interpolation implementation: https://github.com/google-research/frame-interpolation
- MuseTalk code repository (MIT code licence; not a blanket licence for weights/data/likeness): https://github.com/TMElyralab/MuseTalk
