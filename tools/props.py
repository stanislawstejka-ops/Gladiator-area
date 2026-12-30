# Draws the pig pen, pigs, toilet house and washing things (tools/source/prop_*.png), one pixel = one art pixel.
from PIL import Image, ImageDraw
import os
src = os.path.dirname(os.path.abspath(__file__)) + '/source'
K, K2 = (39,39,54), (67,67,79)                       # outlines, as in the other art
WOOD, DARK, LIGHT = (138,90,58), (90,63,54), (185,97,84)
STONE, STONE2 = (96,96,112), (126,126,143)
PINK, PINK2, SNOUT = (238,143,150), (197,98,122), (255,181,112)
MUD, MUD2, FEED, CREAM, BLUE, WATER = (110,74,58), (86,56,48), (242,193,78), (244,227,193), (75,91,171), (143,208,236)
def new(w, h): im = Image.new('RGBA', (w, h)); return im, ImageDraw.Draw(im)
def box(d, x, y, w, h, fill, line=K): d.rectangle([x, y, x+w-1, y+h-1], fill=fill, outline=line)
def save(im, name): im.save(f'{src}/prop_{name}.png')

# the pen: a little roof for the pigs, mud, the feeder (trough) and a fence drawn separately in front
im, d = new(76, 40)
box(d, 4, 14, 30, 24, DARK); box(d, 9, 22, 20, 16, K); d.polygon([(0,15),(19,2),(38,15)], fill=LIGHT, outline=K)
for x in range(7, 33, 6): d.line([x, 15, x, 21], fill=K)
box(d, 0, 36, 76, 4, MUD, None)
for x in range(2, 74, 7): d.point((x, 37 + x % 3), fill=MUD2)
box(d, 42, 8, 22, 9, WOOD); d.text((43, 7), '', fill=CREAM)
d.ellipse([48,10,57,15], fill=PINK, outline=K); d.point((51,12), fill=K); d.point((54,12), fill=K)   # sign: a pig's snout
box(d, 52, 17, 3, 20, DARK)
save(im, 'pigpen')
im, d = new(34, 12)
d.polygon([(1,3),(32,3),(29,10),(4,10)], fill=WOOD, outline=K); box(d, 3, 9, 3, 3, DARK); box(d, 28, 9, 3, 3, DARK)
d.line([4,4,29,4], fill=FEED)
for x in range(6, 28, 3): d.point((x, 2 + x % 2), fill=FEED)
save(im, 'feeder')
im, d = new(76, 16)
for y in (4, 10): box(d, 0, y, 76, 3, WOOD)
for x in range(1, 76, 12): box(d, x, 1, 4, 15, WOOD); d.point((x+1, 2), fill=LIGHT)
save(im, 'fence')
for n, head in ((0, 0), (1, 3)):   # pig, facing left: head up, then head down eating
    im, d = new(24, 16)
    for x in (6, 10, 16, 19): box(d, x, 11, 3, 5, PINK2)
    d.ellipse([4,2,22,13], fill=PINK, outline=K)
    d.line([22,5,23,3], fill=PINK2)
    y = 2 + head
    d.ellipse([0,y,10,y+9], fill=PINK, outline=K); d.polygon([(6,y+2),(9,y-2),(10,y+3)], fill=PINK2, outline=K)
    box(d, 0, y+4, 4, 4, SNOUT); d.point((1,y+5), fill=K); d.point((2,y+6), fill=K); d.point((5,y+3), fill=K)
    save(im, f'pig{n}')

# the toilet house in the street
im, d = new(44, 62)
box(d, 5, 12, 34, 50, WOOD)
for x in range(11, 38, 6): d.line([x, 13, x, 60], fill=DARK)
d.polygon([(0,14),(22,1),(43,14),(43,17),(0,17)], fill=DARK, outline=K)
box(d, 12, 24, 20, 38, LIGHT); box(d, 12, 30, 20, 3, DARK); box(d, 12, 52, 20, 3, DARK)
d.ellipse([18,35,26,43], fill=K); d.ellipse([21,33,29,41], fill=LIGHT)   # half moon
box(d, 28, 46, 2, 3, FEED)
box(d, 0, 58, 6, 4, STONE); box(d, 38, 59, 6, 3, STONE)
save(im, 'outhouse')
# inside: the toilet itself, a bucket, a brush
im, d = new(30, 34)
box(d, 3, 0, 14, 16, CREAM); box(d, 6, 3, 8, 3, STONE2); d.rectangle([7,8,12,9], fill=STONE)
box(d, 2, 15, 26, 5, CREAM); d.polygon([(5,19),(25,19),(21,28),(9,28)], fill=CREAM, outline=K); box(d, 10, 27, 10, 7, CREAM)
d.line([6,17,24,17], fill=WATER); d.line([22,21,19,26], fill=STONE2)
save(im, 'toilet')
im, d = new(16, 16)
d.polygon([(1,4),(14,4),(12,15),(3,15)], fill=STONE2, outline=K); d.line([3,5,12,5], fill=WATER); d.line([2,8,13,8], fill=STONE)
d.arc([1,0,14,9], 180, 360, fill=K)
save(im, 'bucket')
im, d = new(8, 24)
box(d, 3, 0, 3, 17, WOOD); box(d, 0, 16, 8, 4, DARK)
for x in range(0, 8, 2): d.line([x, 20, x, 23], fill=CREAM)
save(im, 'brush')
# washing up: a wooden tub and a plate
im, d = new(48, 24)
d.polygon([(2,6),(45,6),(40,23),(7,23)], fill=WOOD, outline=K)
for x in range(10, 40, 7): d.line([x, 8, x, 22], fill=DARK)
d.line([5,12,42,12], fill=K2); d.ellipse([2,2,45,10], fill=WATER, outline=K)
for x, y in ((10,3),(14,2),(31,4),(35,3),(22,2)): d.ellipse([x,y,x+4,y+3], fill=CREAM)
save(im, 'tub')
im, d = new(16, 16)
d.ellipse([0,0,15,15], fill=CREAM, outline=K); d.ellipse([3,3,12,12], outline=BLUE)
save(im, 'plate')
