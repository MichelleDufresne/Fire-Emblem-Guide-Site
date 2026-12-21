from pathlib import Path
import cv2
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = np.asarray(Image.open(root / 'dist/map/world.webp').convert('RGB'))
height, width = source.shape[:2]
stamp_width, stamp_height = 270, 170
origins = [(x, -40 + row * 420) for row in range(9)
           for x in range((590 if row % 2 == 0 else 230) - 720, width, 720)]
patches = np.array([source[y:y+stamp_height, x:x+stamp_width] for x, y in origins
                    if x >= 0 and y >= 0 and x+stamp_width <= width and y+stamp_height <= height])
gray = np.array([cv2.cvtColor(p, cv2.COLOR_RGB2GRAY).astype(np.float32) for p in patches])
detail = np.median([p-cv2.GaussianBlur(p, (0, 0), 5) for p in gray], axis=0)
mask = (detail > 6).astype(np.uint8) * 255
mask = cv2.dilate(mask, np.ones((3, 3), np.uint8), iterations=1)
alphas = []
for patch in patches:
    background = cv2.inpaint(patch, mask, 4, cv2.INPAINT_NS).astype(np.float32)
    ocean = (background[:, :, 2] > background[:, :, 0] + 8) & (background.mean(axis=2) < 55)
    alpha = np.median((patch.astype(np.float32)-background)/(255-background), axis=2)
    alphas.append(np.where(ocean, alpha, np.nan))
alpha = np.nanmedian(alphas, axis=0)
alpha = np.clip(np.nan_to_num(alpha), 0, .5) * (mask > 0)
alpha[alpha < .003] = 0
full_mask = np.zeros((height, width), dtype=np.uint8)
for x, y in origins:
    x0, y0, x1, y1 = max(0, x), max(0, y), min(width, x+stamp_width), min(height, y+stamp_height)
    if x0 >= x1 or y0 >= y1:
        continue
    a = alpha[y0-y:y1-y, x0-x:x1-x, None]
    full_mask[y0:y1, x0:x1] |= np.uint8(a[:, :, 0] > 0) * 255
full_mask = cv2.dilate(full_mask, np.ones((3, 3), np.uint8), iterations=2)
result = cv2.inpaint(source, full_mask, 4, cv2.INPAINT_TELEA)
assert np.array_equal(source[full_mask == 0], result[full_mask == 0])
Image.fromarray(result).save(root / 'dist/map/world-hd.png', optimize=True)
print(f'{width} x {height}; {np.count_nonzero(full_mask)/full_mask.size:.2%} of pixels repaired; all remaining pixels unchanged.')
