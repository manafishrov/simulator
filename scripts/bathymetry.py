"""Regenerate the small offshore elevation grids. Requires ImageMagick."""
import json
import subprocess
from pathlib import Path
from urllib.request import urlopen

grids = {}
for name, x, y in [('monterey', 82, 199), ('hawaii', 35, 228), ('atlantic', 196, 211)]:
    url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/{x}/{y}.png'
    rgb = subprocess.check_output(['magick', 'png:-', '-depth', '8', 'rgb:-'], input=urlopen(url).read())
    assert len(rgb) == 3 * 256 * 256
    # Decode before filtering so the low byte wraps correctly. Clip dry land.
    def depth(i):
        return max(0, 32768 - rgb[i]*256 - rgb[i+1] - rgb[i+2]/256)
    grids[name] = [round(sum(depth(3*((y+j)*256+x+i)) for i in range(4) for j in range(4))/16)
                   for y in range(0, 256, 4) for x in range(0, 256, 4)]
out = Path(__file__).resolve().parents[1] / 'src' / 'depths.json'
out.write_text(json.dumps(grids, separators=(',', ':')) + '\n')
