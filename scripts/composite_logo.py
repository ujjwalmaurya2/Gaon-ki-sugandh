"""
Stage 2 Brand Logo Compositing & WebP Optimization Pipeline for Gaon Ki Sugandh.

Detects the interior blank cream/white label badge on generated Stage 1 packshots,
composites the transparent official Gaon Ki Sugandh emblem (1:1 aspect ratio, never
cropped or stretched) directly onto the packaging label with realistic underlying
paper lighting/shading modulation, and exports an 800x800 optimized WebP image.
"""

import argparse
import os
from collections import deque
import numpy as np
from PIL import Image


def detect_interior_label(img_rgb: np.ndarray):
    """
    Find the largest bright, warm-cream rectangular label completely inside
    the packaging zone (bounded away from canvas borders and right-hand ingredient bowl).
    Returns (lx1, ly1, lx2, ly2) in full-resolution coordinates, or None.
    """
    h, w, _ = img_rgb.shape
    ds = 4
    small = img_rgb[::ds, ::ds].astype(np.float32)
    sh, sw, _ = small.shape

    r, g, b = small[:, :, 0], small[:, :, 1], small[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)

    for mask_fn in [
        lambda: (r - b >= 10) & (r >= g - 6) & (lum >= 155) & (sat < 85),
        lambda: (lum > 180) & (sat < 68) & (r >= b - 4),
        lambda: (lum > 165) & (sat < 78) & (r >= b - 2),
    ]:
        mask = mask_fn()
        visited = np.zeros((sh, sw), dtype=bool)
        best = None
        best_score = -1.0

        for sy in range(int(sh * 0.16), int(sh * 0.80)):
            for sx in range(int(sw * 0.16), int(sw * 0.66)):
                if mask[sy, sx] and not visited[sy, sx]:
                    dq = deque([(sy, sx)])
                    visited[sy, sx] = True
                    pts = []
                    touches_edge = False
                    while dq:
                        cy, cx = dq.popleft()
                        pts.append((cy, cx))
                        if cy <= 2 or cy >= sh - 3 or cx <= 2 or cx >= sw - 3:
                            touches_edge = True
                        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < sh and 0 <= nx < sw and not visited[ny, nx] and mask[ny, nx]:
                                visited[ny, nx] = True
                                dq.append((ny, nx))

                    if touches_edge:
                        continue
                    area = len(pts)
                    if area < sh * sw * 0.025 or area > sh * sw * 0.30:
                        continue
                    arr_pts = np.array(pts)
                    y1, x1 = arr_pts.min(axis=0)
                    y2, x2 = arr_pts.max(axis=0)
                    bw = (x2 - x1) * ds
                    bh = (y2 - y1) * ds
                    if bw < w * 0.18 or bh < h * 0.14:
                        continue
                    rect_fill = (area * ds * ds) / max(1, bw * bh)
                    if rect_fill < 0.70:
                        continue
                    score = area * rect_fill
                    if score > best_score:
                        best_score = score
                        best = (int(x1 * ds), int(y1 * ds), int(x2 * ds), int(y2 * ds))

        if best is not None:
            return best

    return None


def composite_logo(
    raw_path: str,
    logo_path: str,
    out_path: str,
    size: int = 800,
    manual_box=None,
):
    base = Image.open(raw_path).convert("RGB")
    if base.size != (size, size):
        base = base.resize((size, size), Image.Resampling.LANCZOS)

    logo = Image.open(logo_path).convert("RGBA")
    arr = np.array(base)

    box = manual_box if manual_box else detect_interior_label(arr)
    fallback_used = False
    if box is None:
        fallback_used = True
        cx, cy = int(size * 0.38), int(size * 0.49)
        side = int(size * 0.24)
        box = (cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)

    lx1, ly1, lx2, ly2 = box
    bw = lx2 - lx1
    bh = ly2 - ly1

    # Fit exact 1:1 logo emblem nicely inside the cream label with clean breathing space
    side = int(min(bw * 0.88, bh * 0.84))
    side = max(side, int(size * 0.16))
    side = min(side, int(size * 0.34))

    cx = (lx1 + lx2) // 2
    cy = (ly1 + ly2) // 2

    px1 = max(0, cx - side // 2)
    py1 = max(0, cy - side // 2)
    px2 = min(size, px1 + side)
    py2 = min(size, py1 + side)
    actual_side = min(px2 - px1, py2 - py1)
    px2 = px1 + actual_side
    py2 = py1 + actual_side

    logo_resized = logo.resize((actual_side, actual_side), Image.Resampling.LANCZOS)

    # Apply subtle lighting/curvature shading from the underlying label patch
    patch = arr[py1:py2, px1:px2].astype(np.float32)
    patch_lum = 0.299 * patch[:, :, 0] + 0.587 * patch[:, :, 1] + 0.114 * patch[:, :, 2]
    ref_lum = max(150.0, float(np.percentile(patch_lum, 78)))
    shading = np.clip(patch_lum / ref_lum, 0.86, 1.02)

    logo_arr = np.array(logo_resized).astype(np.float32)
    for c in range(3):
        logo_arr[:, :, c] = np.clip(logo_arr[:, :, c] * shading, 0, 255)

    logo_shaded = Image.fromarray(logo_arr.astype(np.uint8), "RGBA")

    out = base.convert("RGBA")
    out.alpha_composite(logo_shaded, (px1, py1))
    out_rgb = out.convert("RGB")

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    out_rgb.save(out_path, "WEBP", quality=86, method=6)
    return {
        "out_path": out_path,
        "detected_box": box,
        "placed_rect": (px1, py1, px2, py2),
        "fallback": fallback_used,
        "bytes": os.path.getsize(out_path),
    }


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--raw", required=True)
    p.add_argument("--logo", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--size", type=int, default=800)
    p.add_argument("--box", default=None, help="Optional manual label box x1,y1,x2,y2")
    args = p.parse_args()
    manual = tuple(int(v) for v in args.box.split(",")) if args.box else None
    print(composite_logo(args.raw, args.logo, args.out, args.size, manual))
