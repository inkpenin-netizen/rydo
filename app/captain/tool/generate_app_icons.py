"""Export native icon sizes from the existing logo. Requires Pillow.
Run: python tool/generate_app_icons.py (from app/captain).
"""
from pathlib import Path
import json
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / 'android/app/src/main/res'
logo = Image.open(ROOT / 'assets/images/pickus_logo.png').convert('RGBA')
logo = logo.crop(logo.getbbox())


def icon(size, fraction=.82, transparent=False, monochrome=False):
    artwork = logo.copy()
    if monochrome:
        artwork = Image.new('RGBA', logo.size, 'white')
        artwork.putalpha(logo.getchannel('A'))
    artwork = ImageOps.contain(artwork, (round(size*fraction), round(size*fraction)), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0) if transparent else 'white')
    canvas.alpha_composite(artwork, ((size-artwork.width)//2, (size-artwork.height)//2))
    return canvas if transparent else canvas.convert('RGB')


for density, scale in [('mdpi',1), ('hdpi',1.5), ('xhdpi',2), ('xxhdpi',3), ('xxxhdpi',4)]:
    mipmap = RES / f'mipmap-{density}'
    mipmap.mkdir(exist_ok=True)
    icon(round(48*scale)).save(mipmap/'ic_launcher.png')
    # Keep the wide wordmark inside the adaptive icon mask's safe area.
    icon(round(108*scale), .58, transparent=True).save(mipmap/'ic_launcher_foreground.png')
    drawable = RES / f'drawable-{density}'
    drawable.mkdir(exist_ok=True)
    icon(round(24*scale), .92, transparent=True, monochrome=True).save(drawable/'ic_stat_pickus.png')

catalog = ROOT / 'ios/Runner/Assets.xcassets/AppIcon.appiconset'
for entry in json.loads((catalog/'Contents.json').read_text())['images']:
    size = round(float(entry['size'].split('x')[0])*float(entry['scale'].rstrip('x')))
    icon(size).save(catalog/entry['filename'])
print('Generated Android launcher, adaptive and notification icons, and iOS app icons.')
