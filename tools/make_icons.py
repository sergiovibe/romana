"""Малює іконки застосунку (потрібен Pillow). Запускати лише якщо змінюється вигляд іконки."""
import os
from PIL import Image, ImageDraw, ImageFont
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
BG, INK = '#f2b632', '#241900'


def draw(size, scale, radius):
    s = size * 4
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * radius), fill=BG)
    f = ImageFont.truetype('georgiab.ttf', int(s * scale))
    b = d.textbbox((0, 0), 'ă', font=f)
    d.text(((s - b[0] - b[2]) / 2, (s - b[1] - b[3]) / 2), 'ă', font=f, fill=INK)
    return im.resize((size, size), Image.LANCZOS)


draw(192, .86, .22).save(f'{OUT}/icon-192.png')
draw(512, .86, .22).save(f'{OUT}/icon-512.png')
draw(512, .62, 0).convert('RGB').save(f'{OUT}/icon-maskable-512.png')
draw(180, .78, 0).convert('RGB').save(f'{OUT}/apple-touch-icon.png')
