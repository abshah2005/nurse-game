#!/usr/bin/env python3
"""Clean up a voice recording for the game.

  python3 tools/audio/process_voice.py IN OUT.mp3 [--use shout|line|mutter] [--start S --end E]

- trims to the speech (relative silence detection, small padding) or to --start/--end
- high-pass 90 Hz (rumble/handling), gentle de-ess low-pass 11 kHz
- compressor so whispers and shouts sit closer together
- two-pass EBU R128 loudness normalisation per use:
    shout  -13 LUFS  (spotted, chase, caught, wake, slip, stuck)
    line   -16 LUFS  (lost, search, asleep, screams)
    mutter -19 LUFS  (idle muttering)
- true-peak limit -1.5 dBTP, 15 ms fades, mono 44.1 kHz MP3
"""
import argparse, json, subprocess, sys, numpy as np

TARGET = {'shout': -13, 'line': -16, 'mutter': -19}

def speech_window(path, pad=0.12):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    hop = 800
    db = np.array([20 * np.log10(np.sqrt(np.mean(x[i:i + hop] ** 2)) + 1e-9) for i in range(0, max(1, len(x) - hop), hop)])
    noise, peak = np.percentile(db, 15), db.max()
    on = np.where(db > max(noise + 8, peak - 26))[0]
    if not len(on):
        return 0, len(x) / 16000
    return max(0, on[0] * 0.05 - pad), min(len(x) / 16000, (on[-1] + 1) * 0.05 + pad)

def measure(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True)
    lufs = float(r.stderr.split('I:')[-1].split('LUFS')[0].strip())
    peak = float(r.stderr.split('Peak:')[-1].split('dBFS')[0].strip())
    return lufs, peak

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('inp'); ap.add_argument('out')
    ap.add_argument('--use', default='shout', choices=TARGET)
    ap.add_argument('--start', type=float); ap.add_argument('--end', type=float)
    a = ap.parse_args()
    s, e = (a.start, a.end) if a.start is not None else speech_window(a.inp)
    dur = e - s
    import tempfile, os
import utils.transport
import utils.session
    tmp = tempfile.mkdtemp()
    clean = os.path.join(tmp, 'clean.wav')
    # 1) trim + clean + compress, at the final sample rate
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a.inp, '-af',
                    f'atrim={s:.3f}:{e:.3f},asetpts=PTS-STARTPTS,aresample=44100,highpass=f=90,lowpass=f=11000,'
                    'acompressor=threshold=-30dB:ratio=3:attack=4:release=140',
                    '-ac', '1', '-ar', '44100', clean], check=True)
    before, _ = measure(a.inp)
    target = TARGET[a.use]
    gain = target - measure(clean)[0]
    fade = f'afade=t=in:d=0.015,afade=t=out:st={max(0, dur - 0.03):.3f}:d=0.03'
    final = os.path.join(tmp, 'final.wav')
    for _ in range(3):  # 2) gain → brickwall limiter (−3 dBFS leaves room for MP3 overshoot); repeat until loud enough
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', clean, '-af',
                        f'volume={gain:.2f}dB,alimiter=limit=0.70:attack=1.5:release=80:level=false,{fade}', '-ar', '44100', final], check=True)
        got, _ = measure(final)
        if got >= target - 0.6 or gain > 60:
            break
        gain += target - got
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', final, '-c:a', 'libmp3lame', '-b:a', '160k', a.out], check=True)
    lufs, peak = measure(a.out)
    print(f'{os.path.basename(a.out)}: {dur:.2f}s  {before:.1f} → {lufs:.1f} LUFS (+{gain:.0f} dB), peak {peak:.1f} dBFS')

if __name__ == '__main__':
    main()
