from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import sys

root = Path(__file__).resolve().parent
folder = root / "captures"


def sheet(filename, items, width, height):
    canvas = Image.new("RGB", ((width + 16) * len(items) + 16, height + 64), "#131b1c")
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 16)
    for i, (label, name) in enumerate(items):
        x = 16 + i * (width + 16)
        draw.text((x, 12), label, fill="#ede4d5", font=font)
        image = Image.open(folder / (name + ".jpg"))
        image.thumbnail((width, height))
        canvas.paste(image, (x + (width - image.width) // 2, 44))
    canvas.save(root / filename, quality=90)


for mode, width, height in [("desktop", 480, 300), ("mobile", 246, 532)]:
    if len(sys.argv) > 1 and sys.argv[1] == "final":
        sheet(f"comparison-{mode}.jpg", [
            ("Round 05", "before-" + mode),
            ("Through the Glass", "final-" + mode),
            ("Ceremony interior", "final-" + mode + "-inside"),
        ], width, height)
    else:
        sheet(f"prototypes-{mode}.jpg", [
            ("A. Architectural immersion", "prototype-a-" + mode),
            ("B. Architectural glass", "prototype-b-" + mode),
            ("C. Estate exhibition", "prototype-c-" + mode),
        ], width, height)
