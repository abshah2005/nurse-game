#!/usr/bin/env python3
"""Process recordings listed in tools/audio/voice_map.json into sounds/voice/<cat>/ and rebuild sounds/manifest.json.
Usage: python3 tools/audio/build_voices.py <folder with the original recordings>"""
import json, sys, glob, os, subprocess
USE = {'chase': 'shout', 'spotted': 'shout', 'caught': 'shout', 'stuck': 'shout', 'slip': 'shout', 'wake': 'shout',
       'lost': 'line', 'search': 'line', 'asleep': 'line', 'idle': 'mutter'}
src = sys.argv[1]
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
mp = json.load(open(os.path.join(root, 'tools/audio/voice_map.json')))
man = json.load(open(os.path.join(root, 'sounds/manifest.json')))
for cat in man['voice']: man['voice'][cat] = [e for e in man['voice'][cat] if isinstance(e, dict) and not e.get('auto')]
for rec, cat, slug, text in mp:
    cands = [p for p in glob.glob(os.path.join(src, f'*{rec}.m4a')) if os.path.basename(p).split('-', 1)[-1] == f'{rec}.m4a']
    if not cands: print('missing', rec); continue
    out_dir = os.path.join(root, 'sounds/voice', cat); os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, slug + '.mp3')
    subprocess.run([sys.executable, os.path.join(root, 'tools/audio/process_voice.py'), cands[0], out, '--use', USE[cat]], check=True)
    man['voice'][cat].append({'file': slug + '.mp3', 'text': text, 'auto': True})
json.dump(man, open(os.path.join(root, 'sounds/manifest.json'), 'w'), ensure_ascii=False, indent=1)
print('manifest updated')
