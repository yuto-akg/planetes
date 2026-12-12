"""Blender で書き出した透過 PNG を、サイトのスクロール映像用の WebP 連番にする。
使い方: py -I tools/film_frames.py <入力フォルダー> <出力フォルダー> [--step 2] [--q 80] [--count 100]"""
import argparse, glob, os
from PIL import Image, ImageChops
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--step', type=int, default=2); ap.add_argument('--q', type=int, default=80); ap.add_argument('--count', type=int, default=100)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
fs = sorted(glob.glob(os.path.join(a.src, 'f*.png')))[::a.step][:a.count]; total = 0; mask = None
for n, f in enumerate(fs):
    im = Image.open(f).convert('RGBA'); s = im.height          # 高さを一辺とする正方形（本体は中央）
    x = (im.width - s) // 2; im = im.crop((x, 0, x + s, s))
    if mask is None:                                           # 影が画像の端で切れて見えないよう、縁 4% をぼかす
        e = s * 0.04; ramp = Image.new('L', (s, 1)); ramp.putdata([int(255 * min(1, min(i, s - 1 - i) / e)) for i in range(s)])
        h = ramp.resize((s, s)); mask = ImageChops.multiply(h, h.transpose(Image.Transpose.ROTATE_90))
    al = im.getchannel('A').point(lambda v: max(0, round((v - 5) * 255 / 250)))   # 床に残るごく薄いもやを消す
    im.putalpha(ImageChops.multiply(al, mask))
    p = os.path.join(a.out, f'{n:03d}.webp'); im.save(p, quality=a.q, method=6); total += os.path.getsize(p)
print(len(fs), 'frames', round(total / 1e6, 2), 'MB')
