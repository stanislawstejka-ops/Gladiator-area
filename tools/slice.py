# Cuts the original art (tools/source/*.png) into sprites and packs them into public/sheet.png.
from PIL import Image, ImageDraw
import os, tempfile
import sheet as packer
here = os.path.dirname(os.path.abspath(__file__))
src, out = here + '/source', tempfile.mkdtemp()
packer.unpack(out)  # start from the current sheet, then re-cut over it
def load(n): return Image.open(f'{src}/{n}.png').convert('RGBA')
def clear_white(im):
    w, h = im.size
    pts = [(x, y) for x in range(0, w, 8) for y in (0, h-1)] + [(x, y) for y in range(0, h, 8) for x in (0, w-1)]
    for p in pts:
        r, g, b, a = im.getpixel(p)
        if a and r > 245 and g > 245 and b > 245: ImageDraw.floodfill(im, p, (0,0,0,0), thresh=12)
    return im
def save(im, name, scale=8):
    im = im.crop(im.getbbox())
    im = im.resize((round(im.width/scale), round(im.height/scale)), Image.NEAREST)
    im.save(f'{out}/{name}.png'); print(name, im.size)
body = clear_white(load('22323'))
for name, box in dict(head=(196,164,268,232), torso=(188,238,276,352), hips=(188,350,276,392),
    armL=(144,240,192,378), armR=(276,240,322,378), legL=(156,376,224,482), legR=(236,376,306,482),
    arm_muscle=(428,236,492,412), arm_toned=(348,244,412,386), leg_muscle=(0,366,72,490),
    torso_muscle=(46,70,178,154), torso_abs=(286,62,386,122),
    chest1=(54,166,170,242), abs1=(286,142,386,202)).items():
    save(body.crop(box), name)
for name, n in dict(house='22317', forge='22318', dark='22319').items():
    save(clear_white(load(n)), name)

def no_white(im):
    im.putdata([(0,0,0,0) if p[:3] == (255,255,255) else p for p in im.getdata()]); return im
w = no_white(load('weapons'))
for name, box in dict(axe=(16,8,128,232), axe_blue=(160,8,272,232), axe_skull=(288,0,408,248), arrow=(432,40,510,228),
    bow0=(48,252,132,492), bow1=(148,260,298,480), bow2=(320,290,512,466)).items():
    save(w.crop(box), name)
legs = no_white(load('legs'))
cols = [[(72,156),(184,276),(284,380)], [(64,148),(176,276),(276,364)], [(60,148),(156,252),(260,356)]]
for r, (y0, y1) in enumerate([(32,164),(180,308),(332,460)]):
    for c, (x0, x1) in enumerate(cols[r]): save(legs.crop((x0,y0,x1,y1)), f'leg{r}_{c}')
ui = clear_white(load('ui'))
for name, box in dict(ui_money=(32,56,264,120), ui_coin=(284,52,356,124), ui_interact=(32,168,352,240),
    ui_sell=(320,256,488,336), ui_buy=(320,360,488,440), ui_panel=(32,288,296,512)).items():
    save(ui.crop(box), name)

m = load('magic'); bg = m.getpixel((0,0))
m.putdata([(0,0,0,0) if p == bg else p for p in m.getdata()])
def cut(im, boxes):
    for name, box in boxes.items(): save(im.crop(box), name)
cut(m, dict(pot_rage=(12,28,68,108), pot_heal=(68,28,124,108), pot_mana=(140,20,180,108), pot_speed=(188,28,244,108),
    blood1=(356,52,396,108), blood2=(396,44,444,108), helm_knight=(36,132,132,284), helm_horned=(140,156,292,296), helm_wizard=(292,148,452,260),
    orb=(4,324,84,396), orb_fly=(88,324,220,404), splash=(0,412,128,512), staff1=(236,292,324,508), staff2=(332,292,420,508), staff3=(428,284,512,508)))
ar = no_white(load('armor'))
cut(ar, dict(leather_chest=(8,52,172,188), leather_thighL=(20,196,76,260), leather_thighR=(92,196,148,260), leather_shinL=(28,268,84,396), leather_shinR=(92,268,148,396), leather_bootL=(4,396,68,452), leather_bootR=(108,396,180,452)))
db = no_white(load('dumbbells'))
cut(db, dict(dumbbell=(292,372,508,500), bench=(20,220,292,428)))

for name, n in dict(house='house2', forge='forge2').items(): save(clear_white(load(n)), name)
# Buy/Sell keep your lettering but get their own colours so they stand out from the panel.
for name, main, shade in (('ui_buy', (60,163,112,255), (38,110,82,255)), ('ui_sell', (234,86,72,255), (150,50,60,255))):
    im = Image.open(f'{out}/{name}.png').convert('RGBA')
    swap = {(67,67,79,255): main, (39,39,54,255): shade}
    im.putdata([swap.get(p, p) for p in im.getdata()]); im.save(f'{out}/{name}.png')

# ---- sell shop, cave, ores (these sheets already have a transparent background) ----
for name, n in dict(sellshop='sellshop', cave='cave').items(): save(no_white(load(n)), name)
sheet = no_white(load('ores')).resize((128, 128), Image.NEAREST)
save(sheet.crop((0, 44, 128, 128)), 'cavebg', 1)
# cut each ore out as its own connected shape, so neighbours don't bleed into it
todo = {(x, y) for x in range(128) for y in range(44) if sheet.getpixel((x, y))[3]}
shapes_found = []
while todo:
    stack = [todo.pop()]; comp = []
    while stack:
        x, y = stack.pop(); comp.append((x, y))
        for q in ((x+1,y), (x-1,y), (x,y+1), (x,y-1)):
            if q in todo: todo.remove(q); stack.append(q)
    if len(comp) > 15: shapes_found.append(comp)
shapes_found.sort(key=min)
pick, blue, red, green, both = shapes_found
yellow = [p for p in both if p[0] < 93 or (p[0] < 95 and p[1] < 19)]
pink = [p for p in both if p not in set(yellow)]
for name, comp in dict(pickaxe=pick, ore_blue=blue, ore_red=red, ore_green=green, ore_yellow=yellow, ore_pink=pink).items():
    im = Image.new('RGBA', (128, 44))
    for p in comp: im.putpixel(p, sheet.getpixel(p))
    save(im, name, 1)

# Leather tunic and shoulder pieces from the body sheet: keep the leather, drop the skin around it.
def leather_only(im):
    skin = lambda p: p[0] > 225 and p[1] > 140
    im.putdata([(0,0,0,0) if (not p[3] or skin(p) or p[:3] in ((255,255,255), (0,0,0))) else p for p in im.getdata()]); return im
b2 = load('body2')
save(leather_only(b2.crop((0, 272, 176, 424))), 'leather_vest')
save(leather_only(b2.crop((392, 280, 444, 352))), 'leather_sleeveL')
save(leather_only(b2.crop((444, 280, 500, 352))), 'leather_sleeveR')

# The walking legs had black underpants pixels that stuck out when a leg swung.
# Paint them skin colour; the hips sprite on top already draws the underpants.
for r in range(3):
    for c in range(3):
        path = f'{out}/leg{r}_{c}.png'; im = Image.open(path).convert('RGBA')
        colours = [p for p in im.getdata() if p[3] and sum(p[:3]) > 200]
        skin = max(set(colours), key=colours.count)
        im.putdata([skin if p[3] and sum(p[:3]) < 60 else p for p in im.getdata()]); im.save(path)

# ---- diamond (blue) and gem (dark) armor, from the two armor sheets ----
# Each sheet is 128x128 art pixels drawn 8x. Skin and underpants are removed so only the armor stays.
SKIN = {(255,181,112), (242,166,94), (0,0,0)}
def piece(sheet, name, box):
    im = sheet.crop(box)
    im.putdata([(0,0,0,0) if (not p[3] or p[:3] in SKIN) else p for p in im.getdata()])
    save(im, name, 1)
for set_name, sheet_name, boxes in (
    ('diamond', 'armor_blue', dict(chest=(75,96,95,116), shoulderL=(76,118,85,127), shoulderR=(86,118,95,127),
        legL=(103,104,110,119), legR=(112,104,119,119), bootL=(105,120,113,126), bootR=(114,120,122,126))),
    ('gem', 'armor_gem', dict(chest=(1,59,22,77), shoulderL=(23,60,31,78), shoulderR=(32,60,40,78),
        legL=(41,61,51,78), legR=(52,61,62,78), bootL=(88,69,98,78), bootR=(99,69,109,78)))):
    sheet = load(sheet_name).resize((128, 128), Image.NEAREST)
    for part, box in boxes.items(): piece(sheet, f'{set_name}_{part}', box)

# ---- animated rooms: one sprite for every GIF frame (art is drawn 8x) ----
from PIL import ImageSequence
for name, file, top in (('smith_in', 'smith_inside', 200), ('gym_in', 'gym_inside', 176), ('wizard_in', 'wizard_inside', 184)):
    for i, frame in enumerate(ImageSequence.Iterator(Image.open(f'{src}/{file}.gif'))):
        frame.convert('RGBA').crop((0, top, 1024, top + 648)).resize((128, 81), Image.NEAREST).save(f'{out}/{name}{i}.png')
# ---- wizard house and the E button (both drawn 8x) ----
save(load('wizard_house'), 'wizard')
for i, frame in enumerate(ImageSequence.Iterator(Image.open(f'{src}/button_e.gif'))):
    frame.convert('RGBA').resize((128, 128), Image.NEAREST).save(f'{out}/button_e{i}.png')
for unused in ('tent', 'alchemist'):
    if os.path.exists(f'{out}/{unused}.png'): os.remove(f'{out}/{unused}.png')
# ---- witch, her rooms and the two creatures (all drawn 8x) ----
def small(name): return load(name).resize((128, 128), Image.NEAREST)
house = small('witch_house').crop((0, 0, 128, 101)); save(house.crop(house.getbbox()), 'witch_house', 1)
small('witch_inside').crop((0, 26, 128, 104)).save(f'{out}/witch_in0.png')
def without(im, box, drop):
    im = im.crop(box)
    im.putdata([(0, 0, 0, 0) if drop(p) else p for p in im.getdata()]); return im.crop(im.getbbox())
cut = small('witch_cut'); walls = (cut.getpixel((40, 8))[:3], cut.getpixel((40, 90))[:3], cut.getpixel((127, 1))[:3])
for name, box in (('witch_body', (0, 0, 36, 76)), ('witch_knife', (36, 0, 71, 32)), ('witch_table', (55, 29, 121, 77))):
    save(without(cut, box, lambda p: p[:3] in walls or not p[3]), name, 1)
mon = small('monsters')
horse = mon.crop((0, 48, 76, 96))
for x in range(20, 76):
    for y in range(4): horse.putpixel((x, y), (0, 0, 0, 0))  # hooves of the drawing above
def erase(im, x0, y0, x1, y1):
    for x in range(x0, x1):
        for y in range(y0, y1): im.putpixel((x, y), (0, 0, 0, 0))
# the horse comes apart into a body and two legs, so it can walk and gallop
body = horse.copy(); erase(body, 18, 25, 35, 48); erase(body, 41, 25, 58, 48); body.save(f'{out}/horse_body.png')
trunk = body.copy(); erase(trunk, 0, 0, 22, 25); erase(trunk, 0, 0, 27, 11); erase(trunk, 0, 0, 76, 8); trunk.save(f'{out}/horse_trunk.png')  # no neck or head: the centaur
horse.crop((21, 21, 34, 48)).save(f'{out}/horse_legF.png')
horse.crop((43, 21, 56, 48)).save(f'{out}/horse_legB.png')
save(mon.crop((86, 3, 115, 53)), 'rot', 1)
save(mon.crop((80, 61, 99, 107)), 'rot_arm', 1)
save(mon.crop((17, 113, 56, 128)), 'roots', 1)
save(mon.crop((52, 111, 67, 122)), 'leaf', 1)
wrap = mon.crop((0, 101, 18, 128))  # only the roots and leaves around the held player, not the player
wrap.putdata([p if p[3] and (abs(p[0] - p[1]) > 25 and p[1] < 130 and p[0] > 100 or p[1] > p[0] + 15) else (0, 0, 0, 0) for p in wrap.getdata()]); save(wrap, 'rootwrap', 1)
# ---- townsfolk who walk around the town ----
folk = load('townsfolk').resize((128, 128), Image.NEAREST)
knight = folk.crop((22, 62, 46, 115))
knight.putpixel((0, 14), (0, 0, 0, 0))  # a stray dot on the sheet
save(knight, 'knight', 1)
man = folk.crop((46, 8, 71, 48))
man.putdata([(0,0,0,0) if p[:3] == (67,67,79) else p for p in man.getdata()])
save(man, 'villager', 1)
save(folk.crop((90, 2, 100, 9)), 'beard', 1)
save(folk.crop((85, 47, 105, 52)), 'shoes', 1)

# ---- goblins, their dialog, the crystal (drawn 8x) ----
gob = load('goblins').resize((128, 128), Image.NEAREST)
for name, box in dict(crystal=(14, 0, 40, 54), goblin_dark=(85, 15, 106, 53), goblin=(104, 3, 126, 51), gob_talk0=(8, 57, 39, 80), gob_talk1=(43, 59, 73, 81),
                      face0=(78, 59, 99, 84), face1=(102, 60, 123, 85), dialog=(8, 89, 105, 121)).items():
    im = gob.crop(box)
    if name == 'goblin_dark':  # drop the bits of the other goblin standing next to him
        for x in range(104 - box[0], im.width):
            for y in range(22 - box[1], im.height): im.putpixel((x, y), (0, 0, 0, 0))
    save(im, name, 1)
# ---- the troll and its door (drawn 8x): the right door of every GIF frame loses its magic clouds ----
frames = [f.convert('RGBA').resize((128, 128), Image.NEAREST) for f in ImageSequence.Iterator(Image.open(f'{src}/troll.gif'))]
for i, f in enumerate(frames): f.crop((27, 2, 42, 44)).save(f'{out}/door{i}.png')
troll = frames[0]
def part(name, box, keep=lambda x, y: True):  # not cropped, so the joints stay where we expect them
    im = troll.crop(box); px = im.load()
    for x in range(im.width):
        for y in range(im.height):
            if not keep(x + box[0], y + box[1]): px[x, y] = (0, 0, 0, 0)
    im.save(f'{out}/{name}.png')
part('troll_head', (56, 1, 85, 23), lambda x, y: y < 15 or x >= 78)
part('troll_jaw', (56, 1, 85, 23), lambda x, y: y >= 15 and x < 78)
part('troll_torso', (64, 20, 108, 65), lambda x, y: not (x < 76 and y >= 56) and not (x < 80 and y < 23))
part('troll_armU', (12, 51, 42, 87)); part('troll_armF', (3, 82, 42, 121))
part('troll_fistU', (48, 54, 78, 90)); part('troll_fistF', (41, 84, 78, 121))
part('troll_thigh', (88, 76, 113, 102)); part('troll_shin', (78, 96, 111, 125))
# ---- the goblin blade: cut from a picture with a black background ----
pic = load('blades').crop((180, 70, 450, 625)); pic = pic.resize((pic.width // 10, pic.height // 10), Image.NEAREST)
for x in range(0, pic.width):
    for y in (0, pic.height - 1):
        if max(pic.getpixel((x, y))[:3]) < 40: ImageDraw.floodfill(pic, (x, y), (0, 0, 0, 0), thresh=60)
for y in range(0, pic.height):
    for x in (0, pic.width - 1):
        if pic.getpixel((x, y))[3] and max(pic.getpixel((x, y))[:3]) < 40: ImageDraw.floodfill(pic, (x, y), (0, 0, 0, 0), thresh=60)
save(pic, 'goblin_blade', 1)

# ---- the fallen god: golems, the god himself and the place in the mountains ----
def cut_parts(sheet_name, boxes):
    pic = small(sheet_name)
    for name, box in boxes.items(): save(pic.crop(box), name, 1)
cut_parts('golem', dict(golem_body=(2, 2, 54, 72), golem_arm=(58, 21, 81, 81), golem_leg=(86, 11, 117, 72), golem_wave=(5, 93, 71, 115), red_rune=(76, 85, 118, 123)))
cut_parts('god', dict(god_body=(18, 0, 39, 41), god_armL=(2, 7, 13, 38), god_armR=(45, 7, 56, 35), god_bolt=(5, 46, 17, 76), god_head=(42, 40, 69, 90),
    god_talk0=(9, 92, 33, 120), god_talk1=(44, 93, 68, 121), oldman=(76, 9, 106, 50), oldman_talk0=(85, 54, 106, 77), oldman_talk1=(87, 82, 108, 105)))
place = small('godplace').crop((0, 17, 128, 110))  # without the black bars
save_chest = place.crop((0, 78, 19, 93))
floor = place.getpixel((64, 75))
for x in range(save_chest.width):
    for y in range(save_chest.height):
        if save_chest.getpixel((x, y))[:3] == floor[:3]: save_chest.putpixel((x, y), (0, 0, 0, 0))
save(save_chest, 'chest_box', 1)
ImageDraw.Draw(place).rectangle((0, 76, 20, 92), fill=floor)  # the chest is its own sprite: it can be smashed
place.save(f'{out}/godplace.png')

# ---- the health bar and the four limb pictures ----
cut_parts('health', dict(hp_empty=(8, 32, 88, 57), hp_full=(8, 65, 88, 90), hp_leg=(18, 99, 29, 119), hp_arm=(34, 100, 46, 119), hp_torso=(53, 101, 73, 119), hp_head=(79, 98, 96, 118)))

# ---- the upgrade shop and the AK-47 (your art, drawn 8x), and the job props (tools/props.py) ----
save(clear_white(load('upgrade_store')), 'upgrade_store')
save(clear_white(load('ak47')), 'ak47')
import glob
for p in glob.glob(f'{src}/prop_*.png'): Image.open(p).convert('RGBA').save(f'{out}/{os.path.basename(p)[5:]}')
packer.pack(out)
