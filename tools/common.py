"""Shared helpers: config, paths, ffmpeg/ffprobe wrappers. Standard library only."""
import json, os, subprocess, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STUDIO = ROOT
DEFAULTS = {
    'video': {'width': 1920, 'height': 1080, 'fps': 30},
    'render': {'encoder': 'auto', 'workers': 0},
    'style': {},
    'voice': {'engine': 'chatterbox', 'exaggeration': .5, 'cfg': .5, 'retries': 6, 'narrator': 'am_michael', 'dialogue_default': 'am_adam', 'speed': 1.0, 'lang': 'en-us', 'align': 'parakeet'},
    'timing': {'first_pad_in': .1, 'pad_in': .08, 'gap_same_speaker': .2, 'gap_speaker_change': .35, 'hold': .3, 'min_scene': 1.6},
    'audio': {'sample_rate': 48000, 'voice_gain_db': 0, 'sfx_gain_db': -9, 'music_gain_db': -19, 'duck_db': -8, 'lufs': -14, 'true_peak': -1.5, 'music_fade': 2.5},
    'qc': {'min_motion': .4, 'min_luma_std': 6, 'contact_cols': 8},
    'paths': {'home': ''},
}
_cfg = None


def config():
    global _cfg
    if _cfg is None:
        c = json.loads(json.dumps(DEFAULTS))
        p = os.path.join(ROOT, 'config.json')
        if os.path.exists(p):
            for k, v in json.load(open(p, encoding='utf8')).items():
                if isinstance(v, dict): c.setdefault(k, {}).update(v)
                else: c[k] = v
        _cfg = c
    return _cfg


def home():
    """where the voice models + Python venv live. A SHORT path on purpose (Windows MAX_PATH breaks onnxruntime's DLLs
    in deep folders). WIS_HOME wins; otherwise ~/.what-if-studio, or an existing ~/.football-studio install is reused."""
    if os.environ.get('WIS_HOME'): return os.environ['WIS_HOME']
    h = os.path.expandvars(config()['paths'].get('home') or '')
    if h and '%' not in h and '$' not in h: return h
    mine = os.path.join(os.path.expanduser('~'), '.what-if-studio')
    fcs = os.path.join(os.path.expanduser('~'), '.football-studio')
    if not os.path.isdir(os.path.join(mine, 'venv')) and os.path.isdir(os.path.join(fcs, 'venv')): return fcs
    return mine


def chatterbox_python():
    """the Chatterbox env (Python 3.11 + CUDA torch), or None. CHATTERBOX_PY overrides."""
    p = os.environ.get('CHATTERBOX_PY') or os.path.join(os.path.expanduser('~'), '.chatterbox', 'venv', 'Scripts' if os.name == 'nt' else 'bin', 'python.exe' if os.name == 'nt' else 'python')
    return p if os.path.exists(p) else None


def voice_engine(vcfg):
    """the engine that will really be used: chatterbox falls back to kokoro when its env is not installed"""
    e = vcfg.get('engine', 'chatterbox')
    return 'kokoro' if e == 'chatterbox' and not chatterbox_python() else e


def models_dir():
    return os.path.join(home(), 'models')


def run(cmd, **kw):
    return subprocess.run([str(c) for c in cmd], check=True, **kw)


def ffprobe_duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True)
    try: return float(r.stdout.strip())
    except ValueError: return None


def ffprobe_frames(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', path], capture_output=True, text=True)
    try: return int(r.stdout.strip().strip(',').split(',')[0])
    except ValueError: return None


def node():
    return shutil.which('node') or 'node'


def say(msg):
    print(msg, flush=True)
