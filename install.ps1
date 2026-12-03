# What If Studio - one-time Windows setup. Safe to run again: every step checks first.
#   powershell -ExecutionPolicy Bypass -File install.ps1             # everything
#   powershell -ExecutionPolicy Bypass -File install.ps1 -NoModels   # skip the ~1 GB voice models (then use: wis voice <p> --engine sapi)
#   powershell -ExecutionPolicy Bypass -File install.ps1 -NoChatterbox   # skip the ~4 GB Chatterbox voice (Kokoro is used instead)
param([switch]$NoModels, [switch]$NoChatterbox, [switch]$InstallMissing, [switch]$NoSkillLink)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
function Say($m) { Write-Host "== $m" -ForegroundColor Cyan }
function Need($cmd, $winget) {
  if (Get-Command $cmd -ErrorAction SilentlyContinue) { return $true }
  if ($InstallMissing) { Say "installing $winget"; winget install --silent --accept-package-agreements --accept-source-agreements $winget; return $true }
  Write-Host "missing: $cmd   install it with:  winget install $winget   (then open a new terminal and run install.ps1 again)" -ForegroundColor Yellow
  return $false
}
$ok = (Need 'ffmpeg' 'Gyan.FFmpeg') -and (Need 'node' 'OpenJS.NodeJS.LTS') -and (Need 'python' 'Python.Python.3.12')
if (-not $ok) { exit 1 }

Say 'Node packages (Playwright + Chromium)'
Push-Location $Root; npm install --no-audit --no-fund; npx --yes playwright install chromium; Pop-Location

# The Python env + models live in a SHORT path on purpose: onnxruntime's DLLs fail to load from deep folders (MAX_PATH).
# An existing Football Cartoon Studio install (~/.football-studio) has the same env and models and is reused.
$Home2 = if ($env:WIS_HOME) { $env:WIS_HOME } else { Join-Path $env:USERPROFILE '.what-if-studio' }
$Fcs = Join-Path $env:USERPROFILE '.football-studio'
if (-not $env:WIS_HOME -and -not (Test-Path (Join-Path $Home2 'venv\Scripts\python.exe')) -and (Test-Path (Join-Path $Fcs 'venv\Scripts\python.exe'))) {
  $Home2 = $Fcs; Say "reusing the Python environment and models in $Fcs"
}
Say "Python environment in $Home2\venv"
New-Item -ItemType Directory -Force -Path (Join-Path $Home2 'models') | Out-Null
$Py = Join-Path $Home2 'venv\Scripts\python.exe'
if (-not (Test-Path $Py)) { python -m venv (Join-Path $Home2 'venv') }
& $Py -m pip install -q --upgrade pip
& $Py -m pip install -q numpy scipy soundfile kokoro-onnx sherpa-onnx

if (-not $NoModels) {
  Say 'voice + word-timing models (about 1 GB, downloaded once)'
  $M = Join-Path $Home2 'models'
  $files = @{ 'kokoro-v1.0.onnx' = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx';
              'voices-v1.0.bin'  = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin' }
  foreach ($f in $files.Keys) { $p = Join-Path $M $f; if (-not (Test-Path $p)) { Write-Host "  $f"; curl.exe -fL -o $p $files[$f] } }
  if (-not (Get-ChildItem $M -Directory -Filter 'sherpa-onnx-nemo-parakeet*' -ErrorAction SilentlyContinue)) {
    Write-Host '  parakeet (word timings)'
    $tar = Join-Path $M 'p.tar.bz2'
    curl.exe -fL -o $tar 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2'
    tar -xjf $tar -C $M; Remove-Item $tar
  }
}

if (-not $NoChatterbox) {
  # Chatterbox (the default narrator voice) needs Python 3.11 + CUDA torch: its own env in %USERPROFILE%\.chatterbox (~4 GB)
  Say 'Chatterbox voice in %USERPROFILE%\.chatterbox (about 4 GB, once)'
  if (-not (Get-Command uv -ErrorAction SilentlyContinue)) { winget install --silent --accept-package-agreements --accept-source-agreements astral-sh.uv; $env:Path += ";$env:LOCALAPPDATA\Microsoft\WinGet\Links" }
  $Cb = Join-Path $env:USERPROFILE '.chatterbox\venv'; $CbPy = Join-Path $Cb 'Scripts\python.exe'
  if (-not (Test-Path $CbPy)) { uv venv --python 3.11 $Cb }
  uv pip install -q --python $CbPy chatterbox-tts 'setuptools<81'
  $gpu = Get-Command nvidia-smi -ErrorAction SilentlyContinue
  if ($gpu) { uv pip install -q --python $CbPy --reinstall torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124 }
  else { Write-Host '  no NVIDIA GPU found: Chatterbox will run on the CPU (slow). Consider -NoChatterbox.' -ForegroundColor Yellow }
}

if (-not $NoSkillLink) {
  # make /what-if available in Claude Code (a directory junction to this folder, no admin rights needed)
  $Skills = Join-Path $env:USERPROFILE '.claude\skills'; New-Item -ItemType Directory -Force -Path $Skills | Out-Null
  $Dst = Join-Path $Skills 'what-if'
  if ((Test-Path $Dst) -and (Get-Item $Dst -Force).LinkType) { [System.IO.Directory]::Delete($Dst, $false) }
  if (Test-Path $Dst) { Write-Host "skip skill link: $Dst exists and is not a link" -ForegroundColor Yellow }
  else { New-Item -ItemType Junction -Path $Dst -Target $Root | Out-Null; Say "linked /what-if -> $Root" }
}

Say 'checking'
& (Join-Path $Root 'wis.cmd') doctor
Write-Host "`nReady. In Claude Code: /what-if <your idea> (and a length, e.g. '10 minutes')" -ForegroundColor Green
