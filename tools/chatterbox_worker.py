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
    for i, j in enumerate(jobs, 1):
        torch.manual_seed(int(j.get('seed', 1)))
        w = m.generate(j['text'], audio_prompt_path=j.get('ref') or None, exaggeration=float(j.get('exaggeration', .5)),
                       cfg_weight=float(j.get('cfg', .5)), temperature=float(j.get('temperature', .8)))
        a = w.squeeze(0).cpu().numpy()
        sf.write(j['out'], a, m.sr)
        print(f'cb {i}/{len(jobs)} {len(a) / m.sr:.2f}s', flush=True)


if __name__ == '__main__':
    main(sys.argv[1])
