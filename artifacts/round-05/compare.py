from pathlib import Path
import sys
from PIL import Image, ImageOps, ImageDraw

root = Path(__file__).resolve().parent
base, result = sys.argv[1:3]
for device in ('desktop','mobile'):
    canvas = Image.new('RGB', (1320, 1044), '#292e25')
    labels = ImageDraw.Draw(canvas)
    for i, route in enumerate(('home','estate','packages','proposal','tour','model')):
        x, y = (i % 2) * 660, (i // 2) * 348
        labels.text((x+12, y+8), route.upper(), fill='#f1eee4')
        for j, folder in enumerate((base, result)):
            shot = Image.open(root / folder / f'{device}-{route}.jpg')
            shot.thumbnail((315,303))
            left = x + 12 + j * 322
            canvas.paste(shot, (left, y+26))
            labels.text((left, y+330), 'Before' if j == 0 else 'After', fill='#f1eee4')
    canvas.save(root / result / f'{device}-comparison.jpg', quality=89)
