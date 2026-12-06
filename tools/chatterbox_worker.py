"""Chatterbox voice worker. Runs inside the Chatterbox Python env (%USERPROFILE%\\.chatterbox\\venv, Python 3.11 + CUDA torch),
not the studio env: tts.py writes a job list and calls this once per batch, so the model loads once per batch.

  python chatterbox_worker.py jobs.json
  jobs.json = [{"text": "...", "out": "raw.wav", "ref": null | "voice.wav", "seed": 1, "exaggeration": .5, "cfg": .5}, ...]
"""
import json, sys, os, warnings
warnings.filterwarnings('ignore')


def main(path):
    import torch, soundfile as sf
    from chatterbox.tts import ChatterboxTTS
    jobs = json.load(open(path, encoding='utf8'))
    dev = 'cuda' if torch.cuda.is_available() else 'cpu'
    m = ChatterboxTTS.from_pretrained(device=dev)
    # generate(audio_prompt_path=...) overwrites the model's voice, and a job without a ref then keeps the LAST
    # character's voice: the narrator drifted toward whoever spoke before. Keep each voice and set it per job.
    import copy
    voices = {None: copy.copy(m.conds)}
    res = []
    torch.set_grad_enabled(False)
    for i, j in enumerate(jobs, 1):
        ref, ex = j.get('ref') or None, float(j.get('exaggeration', .5))
        if (ref, ex) not in voices:
            if ref: m.prepare_conditionals(ref, exaggeration=ex)
            else: m.conds = copy.copy(voices[None])
            voices[(ref, ex)] = copy.copy(m.conds)
        m.conds = copy.copy(voices[(ref, ex)])   # shallow: generate() swaps conds.t3, never edits the tensors
        torch.manual_seed(int(j.get('seed', 1)))
        w = m.generate(j['text'], audio_prompt_path=None, exaggeration=ex,
                       cfg_weight=float(j.get('cfg', .5)), temperature=float(j.get('temperature', .8)))
        a = w.squeeze(0).cpu().numpy()
        sf.write(j['out'], a, m.sr)
        f0 = pitch(a, m.sr); res.append(f0)
        print(f'cb {i}/{len(jobs)} {len(a) / m.sr:.2f}s f0 {f0:.0f}', flush=True)
    json.dump(res, open(path + '.f0.json', 'w'))


def pitch(a, sr):
    """median voiced pitch (Hz) of the first 6 s: a take whose pitch is far from the voice's usual one sounds like
    another person, so tts.py makes it again"""
    try:
        import librosa, numpy as np
        x = librosa.resample(a[:sr * 6].astype('float32'), orig_sr=sr, target_sr=16000)
        f0, _, _ = librosa.pyin(x, fmin=60, fmax=320, sr=16000)
        f0 = f0[~np.isnan(f0)]
        return float(np.median(f0)) if len(f0) > 10 else 0.0
    except Exception:
        return 0.0


if __name__ == '__main__':
    main(sys.argv[1])
