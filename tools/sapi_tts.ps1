# Windows built-in text-to-speech (System.Speech) with word boundaries. Used by tts.py --engine sapi.
#   sapi_tts.ps1 <text.txt> <out.wav> <out.json> [voice name] [rate -10..10]
param([string]$TextFile, [string]$OutWav, [string]$OutJson, [string]$Voice = '', [int]$Rate = 0)
Add-Type -AssemblyName System.Speech
$text = [System.IO.File]::ReadAllText($TextFile)
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
if ($Voice -ne '') { try { $s.SelectVoice($Voice) } catch { Write-Host "voice '$Voice' not found, using default" } }
$s.Rate = $Rate
$words = New-Object System.Collections.ArrayList
Register-ObjectEvent -InputObject $s -EventName SpeakProgress -SourceIdentifier fcsProg | Out-Null
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$s.SetOutputToWaveFile($OutWav, $fmt)
$s.Speak($text)
$s.SetOutputToNull()
foreach ($e in (Get-Event -SourceIdentifier fcsProg)) {
  $a = $e.SourceEventArgs
  [void]$words.Add(@{ w = $a.Text; s = $a.AudioPosition.TotalSeconds; pos = $a.CharacterPosition })
  Remove-Event -EventIdentifier $e.EventIdentifier
}
Unregister-Event -SourceIdentifier fcsProg
# events are not guaranteed to arrive in order: sort by position in the text
$words = @($words | Sort-Object { $_.pos })
$len = (Get-Item $OutWav).Length
$dur = ($len - 44) / (24000 * 2)
# map engine words back onto the script's own words (keeps punctuation the way it was written)
$scriptWords = $text -split '\s+' | Where-Object { $_ -ne '' }
$out = @()
for ($i = 0; $i -lt $scriptWords.Count; $i++) {
  $st = if ($i -lt $words.Count) { $words[$i].s } else { $dur - 0.1 }
  $en = if ($i + 1 -lt $words.Count) { $words[$i + 1].s } else { $dur }
  $out += @{ w = $scriptWords[$i]; s = [math]::Round($st, 3); e = [math]::Round([math]::Min($en, $st + 1.2), 3) }
}
@{ dur = $dur; words = $out } | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 $OutJson
$s.Dispose()
