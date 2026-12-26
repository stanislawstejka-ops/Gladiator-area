# Packs all sprites into one image (public/sheet.png) and a list of where each one is (public/sheet.json).
#   python3 tools/sheet.py unpack folder   -> writes every sprite as folder/<name>.png
#   python3 tools/sheet.py pack folder     -> builds the sheet from the PNGs in a folder
from PIL import Image
import os, sys, json, glob
public = os.path.dirname(os.path.abspath(__file__)) + '/../public'

def unpack(folder):
    os.makedirs(folder, exist_ok=True)
    sheet = Image.open(f'{public}/sheet.png').convert('RGBA')
    for name, (x, y, w, h) in json.load(open(f'{public}/sheet.json')).items():
        sheet.crop((x, y, x + w, y + h)).save(f'{folder}/{name}.png')

def pack(folder, width=1024):
    images = {os.path.basename(p)[:-4]: Image.open(p).convert('RGBA') for p in glob.glob(f'{folder}/*.png')}
    spots, x, y, row = {}, 0, 0, 0
    for name, im in sorted(images.items(), key=lambda i: (-i[1].height, i[0])):  # tallest first, row by row
        if x + im.width > width: x, y, row = 0, y + row + 1, 0
        spots[name] = [x, y, im.width, im.height]
        x, row = x + im.width + 1, max(row, im.height)
    sheet = Image.new('RGBA', (width, y + row))
    for name, (x, y, w, h) in spots.items(): sheet.paste(images[name], (x, y))
    sheet.save(f'{public}/sheet.png')
    with open(f'{public}/sheet.json', 'w') as f:
        f.write('{\n' + ',\n'.join(f'"{n}": {json.dumps(spots[n])}' for n in sorted(spots)) + '\n}\n')
    print(len(spots), 'sprites ->', sheet.size)

if __name__ == '__main__':
    {'unpack': unpack, 'pack': pack}[sys.argv[1]](sys.argv[2])
