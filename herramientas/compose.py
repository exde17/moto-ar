# Build holograma.mp4: color on top, mask below (540x1920), frames ping-ponged to cover the voice-over.
import sys, os, glob, json, subprocess
import numpy as np
from PIL import Image

S, OUT = sys.argv[1], sys.argv[2]
fps = 24
script = json.load(open(os.path.join(S, 'tts', 'guion.json'), encoding='utf-8'))
total = int(round(script['duration'] * fps))
names = sorted(os.path.basename(f) for f in glob.glob(os.path.join(S, 'mask', '*.png')))
n = len(names)
cycle = list(range(n)) + list(range(n - 2, 0, -1))   # ida y vuelta
order = [cycle[i % len(cycle)] for i in range(total)]

ff = subprocess.Popen([
    'ffmpeg', '-v', 'error', '-y',
    '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '540x1920', '-r', str(fps), '-i', '-',
    '-i', os.path.join(S, 'tts', 'voz.wav'),
    '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-crf', '23', '-preset', 'slow',
    '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)

cache = {}
for idx in order:
    if idx not in cache:
        name = names[idx]
        col = np.asarray(Image.open(os.path.join(S, 'in', name)).convert('RGB'), dtype=np.float32)
        a = np.asarray(Image.open(os.path.join(S, 'mask', name)).convert('L'), dtype=np.float32) / 255
        col = col * (a[..., None] > 0.02)          # fondo en negro para que no "sangre" el blanco de la pared
        frame = np.concatenate([col, np.repeat(a[..., None] * 255, 3, axis=2)], axis=0)
        cache[idx] = frame.clip(0, 255).astype(np.uint8).tobytes()
    ff.stdin.write(cache[idx])
ff.stdin.close()
ff.wait()
print('frames', total, 'exit', ff.returncode)
