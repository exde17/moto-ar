# Cut the person out of every frame and save the alpha masks (temporally smoothed).
import sys, os, glob
import numpy as np
from PIL import Image
from rembg import new_session, remove

src, dst, model = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else "u2net_human_seg")
limit = int(sys.argv[4]) if len(sys.argv) > 4 else 0
os.makedirs(dst, exist_ok=True)
session = new_session(model)
files = sorted(glob.glob(os.path.join(src, "*.png")))
if limit: files = files[::max(1, len(files)//limit)][:limit]
prev = None
for i, f in enumerate(files):
    m = remove(Image.open(f).convert("RGB"), session=session, only_mask=True)
    a = np.asarray(m, dtype=np.float32)
    if prev is not None and not limit:
        a = 0.6 * a + 0.4 * prev   # reduce edge flicker between frames
    prev = a
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(os.path.join(dst, os.path.basename(f)))
    if i % 24 == 0: print(i, "/", len(files), flush=True)
print("done", len(files))
