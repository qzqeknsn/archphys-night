#!/usr/bin/env python3
"""Voice for the films: ElevenLabs TTS with character timestamps → vo/<id>.mp3 + vo/<id>.json
usage: make_vo.py films.js s1 [s2 ...] [--key ~/Desktop/geo-edits/secrets/elevenlabs.txt] [--voice ID]
json: {paras, times:[[t0,t1]...], words:[[w,t0,t1]...], model, voice} — one paragraph per beat (window.mapVO)."""
import argparse, base64, json, re, subprocess, sys, urllib.request
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument('films'); ap.add_argument('ids', nargs='+')
ap.add_argument('--key', default=str(Path.home() / 'Desktop/geo-edits/secrets/elevenlabs.txt'))
ap.add_argument('--voice', default='TX3LPaxmHKxFdv7VOQHJ')   # Liam — energetic (premade, works on the free plan)
ap.add_argument('--model', default='eleven_v3')
a = ap.parse_args()
KEY = Path(a.key).expanduser().read_text().strip().split()[0]
out = Path(a.films).resolve().parent / 'vo'; out.mkdir(exist_ok=True)

# read paragraphs with node (films.js is a browser script)
js = "globalThis.window={};await import(process.argv[1]);console.log(JSON.stringify(Object.fromEntries(window.FILMS.map(f=>[f.id,f.beats.map(b=>b.vo||'')]))))"
films = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js, Path(a.films).resolve().as_uri()]))

for fid in a.ids:
    paras = [p.strip() for p in films[fid]]
    text = '\n\n'.join(paras)
    body = json.dumps({'text': text, 'model_id': a.model}).encode()
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{a.voice}/with-timestamps?output_format=mp3_44100_128',
                                 data=body, headers={'xi-api-key': KEY, 'Content-Type': 'application/json'}, method='POST')
    print(f'[{fid}] {len(text)} chars …', flush=True)
    with urllib.request.urlopen(req, timeout=600) as r: d = json.load(r)
    (out / f'{fid}.mp3').write_bytes(base64.b64decode(d['audio_base64']))
    al = d['alignment']; ch, t0s, t1s = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
    full = ''.join(ch)
    if full != text: print('  ! alignment text differs from input; mapping by position', file=sys.stderr)
    # paragraph windows
    times, pos = [], 0
    for p in paras:
        i = full.find(p[:12], pos) if p else pos
        if i < 0: i = pos
        j = min(len(full), i + len(p)) - 1
        times.append([round(t0s[i], 3), round(t1s[max(i, j)], 3)]); pos = j + 1
    # words
    words, cur, ws = [], '', None
    for c, s, e in zip(ch, t0s, t1s):
        if c.isspace():
            if cur: words.append([cur, round(ws, 3), round(pe, 3)]); cur = ''
            continue
        if not cur: ws = s
        cur += c; pe = e
    if cur: words.append([cur, round(ws, 3), round(pe, 3)])
    (out / f'{fid}.json').write_text(json.dumps({'paras': paras, 'times': times, 'words': words, 'model': a.model, 'voice': a.voice}, ensure_ascii=False))
    print(f'  ok: {t1s[-1]:.1f} s, {len(words)} words')
