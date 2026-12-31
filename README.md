# Pixel Gladiator Arena

## Run on your computer
Needs Node 20+.

    npm install
    npm start        # open http://localhost:3000 in two browser windows

Click "Create room" in one, then open the same address (with ?room=CODE) in the other.
`npm test` plays a full bot tournament (about 2 minutes).

## Put it on Render
1. Create a GitHub repository and upload these files (without node_modules).
2. In Render: New > Web Service > choose the repository.
3. Build command `npm install`, start command `npm start`.
4. Send your friend the Render address.
Free Render services sleep when idle, so the first visit can be slow. Rooms are kept in memory and are lost if the server restarts.

## Controls
The round buttons on the left show your abilities and their keys.

A/D move, Shift run, Space jump, W/S move up and down in the arena, C crouch, mouse moves the active arm, right click kicks,
Q (or double-tap A/D) dash, X switch hand, F bow (hold click, release), H heal, G skeletons, R roots, T god's head,
1-5 quick equip, 6 the "any item" square, E enter / talk / work, I equipment, Y start the fight early, M music on/off.

## Tavern Lane
The archway near the left end of town leads to Tavern Lane: your tavern, the pig pen, the toilet, the old master and the Infinity cave.

**Town jobs** (press E at the spot; E or Escape stops without pay):
- **Wash dishes** in your tavern: 15 s, 25 gold.
- **Feed the pigs**: open the recipe book, find the meal the pigs want and drop things into the pot in that order, then serve.
  Right meal: 30 gold. Wrong meal: the pig mafia attacks. Pigs jump on you. The boss shoots, gets tired and sleeps: hit him then. Winning pays 15 gold.
- **Clean the toilet**: move your hand with the mouse, rub the sponge on the soap, then scrub every dirty spot. 35 gold.

**The old master** takes you only after every training stat is maxed. Press Space or click when the ring is inside the green circle.
5 breaths make one level (5 levels): the staff fires more often, +6 magic, and mana comes back during fights.
From level 1 training has no limit, and extra muscle adds no weight.
An arm trained to level 4 or more sends shock waves when you punch with a fist (they don't affect the knight or the golems).

**Infinity cave:** walk any way with W A S D, mine with Space or click. Red ore from depth 9, pink from 18, blue from 30.
Orcs, goblins, trolls and pig riders jump out after you mine (also in the old cave, less often).
If you lose, you lose half of your ores (rounded up).

Numbers: `JOBS`, `RECIPES`, `SCRUB`, `MASTER`, `SHOCK`, `AMBUSH`, `FOE`, `PACKS` in `shared/data.js`.

## Upgrades, armor and the free square
- The building with your "Want stronger weapon?" sign upgrades weapons and the bow, three levels, +15% damage and +20% durability each.
- Armor is bought piece by piece. Parts that belong together (both shoulders, both greaves, both boots) come as one pair.
- Training an arm or the legs gives +15 health per level; sit-ups still give +20.
- During a boss fight the town clock runs at a quarter speed. If it runs out, the boss fight is broken off with no penalty.
- The secret code opens the god panel (`GOD_CODE` in `shared/data.js`). Anyone in the game who knows it can use it.

## Weight, pushing and knockdowns
- Everything weighs something (WEIGHT in shared/data.js). Heavier = slower and lower jumps. Leg muscle makes you faster overall.
- Every attack pushes. The push grows with how much heavier you are than your rival, and with a heavier weapon.
- A big push knocks you down; a big kick sends you flying. Mash Space to get up (at least 1 second).
- A heavy weapon still needs strength: if you are too weak you swing it slowly and it pushes less.

## Creatures and the witch
- A wild horse trots along the street and a rot waits somewhere in the cave (one of each for every player). Walk up and press E to catch it.
- The Witch (middle of town) fits it onto you for 90 gold. It lasts the whole match, unless the limb is cut off.
- A lost arm or leg can be healed by the wizard (Alchemist, Heal tab) for 60 gold; it comes back the way it was.
- Horse legs: much faster, +60 health, no greaves or boots.
- Root arm: 10% weaker, can't hold weapons, click shoots leaves, R sends roots that hold your rival for 2 s (10 s wait, jump to dodge).

## Equipment
I opens it in town: take off, wear and swap weapons and armor; things you replace go into the backpack (8 places). Potions you carry show on your belt.

## Rules I chose (change them in shared/data.js)
- First to 3 wins takes the match. You get 3 minutes in the town between fights.
- 160 gold to start, +120 after each fight, +60 extra for the winner.
- Head or torso at 0, or total health at 0, ends the fight.
- After 90 s damage doubles; at 150 s the healthier fighter wins.
- A lost limb stays lost until you buy a new one. Head and torso heal between fights.
- A player disconnected for 30 s forfeits.

## Cave and ores
The old cave is at the right end of town, next to the Sell Shop. Inside you hold a pickaxe: click an ore near you (or press Space). Ores sit on the floor, walls and ceiling. The cave has 5 levels going down: stand at a ladder and press S to climb down, W to climb up. The deeper you go, the better the ores. New ores appear each town visit. Diamond armor costs coins plus blue ore (chest 3, legs 2, boots 1, shoulder 1). Ore prices are in ORES in shared/data.js.

## Adding art
All sprites are in one image, public/sheet.png; public/sheet.json says where each one is.
To change one sprite, put a PNG with its name in public/override (for example public/override/head.png) and restart the game.
To edit them all as separate files: `python3 tools/sheet.py unpack mysprites`, edit, then `python3 tools/sheet.py pack mysprites`.
Your originals are in tools/source; `python3 tools/slice.py` re-cuts them into the sheet. These scripts need Pillow. Files in override always win.
Diamond armor comes from tools/source/armor_blue.png and gem armor from armor_gem.png. On the legs it is painted onto the outline of each walking/crouching pose.
Body parts are listed in BODY in shared/data.js ("sprite" = file name), and new ones must be added to the sheet with tools/sheet.py.
Arm art points down, hand at the bottom.

## Still placeholders (drawn in code)
Sword, hammer, spear, shield, armor, the colosseum, the sand and city ground, and the synthesised sounds.

## Files
    shared/data.js    weapons, armor, body parts, prices, rules
    server/world.js   physics, arm control, damage
    server/match.js   city, shop, tournament, reconnects
    server/index.js   web server and WebSockets
    public/js         input, rendering, sound

## Fighting controls
- 1 left hand, 2 right hand, 3 bow, 4 and 5 swap in your first two spare weapons from the backpack.
- Q (or double-tap A / D) dashes. H drinks a healing potion. You can't be hurt by the troll during a dash.

## The goblins' quest
- The goblins stand in town between Training and the Sell Shop. Only the first player to accept gets the job.
- Three crystals are hidden in the Old Street (archway between Training and the Sell Shop). Search the barrels, crates and carts with E. Take the one with the most magic clouds and point it at the door on the third floor, on the right.
- W / S move up and down in the troll fight, as in the arena.
- The troll: arm smash (leave the red area, jump the rocks), ground wave (jump), leap (get off the red spot, then hit him). The town clock runs at a quarter speed while you fight; your rival keeps playing.
- Losing costs nothing and the door stays open. A fight lasts 3 minutes at most.
- Kill him, take the head (E), leave through the left door and talk to the goblins: two goblin blades. Holding one, G summons two skeletons once per battle.
- All troll and skeleton numbers are in shared/data.js. To use your own skeleton art, add public/override/skeleton.png.

## The fallen god
One player per match can take this job. It runs beside the town, like the troll: the town clock runs at a quarter speed while you are away.

1. Go through the archway to the Old Street and talk (E) to the old man.
2. Take the path to the mountains at the far end of that street.
3. The two golems are linked and can't be hurt. Smash the box, pick up the red rune.
4. Stand by a golem and press E to climb. **A / D** in turns climb, **Q / E** swing out of the way of his fist.
5. At the top, click the line between the golems to throw the rune, then fight them.
6. The god takes his power back and admits he lied. **1** fights him, **2** goes home with nothing.

| Attack | Way out |
| --- | --- |
| Golem stomp | jump |
| Golem hand smash | leave the red area |
| Golem eye laser | weapon or shield, facing him |
| Thunder blast | crouch (C) |
| Energy dash | step off the line, jump or dash |
| Energy waves | jump |

Beating the god gives you his head. **T** in the arena fires it, once. A rival with no weapon or shield turned towards you
is burnt away. With a weapon they keep head, torso and that arm; with a shield, head, torso and both arms. The rest burns off.

Numbers to tune are `GOLEMS`, `GOD` and `BEAM` in `shared/data.js`.

## Lifting weapons
Each weapon asks for arm strength. A fresh arm has 10; each dumbbell level adds 2, push-ups add 1 per level, a muscle arm starts at 15.

| Weapon | Needs |
| --- | --- |
| Staffs | 9-10 |
| Sword, spear, shield, goblin blade | 10 |
| Axe, blue axe | 13 |
| Skull axe | 16 |
| Hammer | 17 |

Short by 1-3: the hand is slow ("struggling"). Short by more: the weapon can't be raised ("TOO HEAVY").
The numbers are `strength` in `WEAPONS` and `LIFT` in `shared/data.js`.

## The knight and the God of Luck (Old Street)
- **Knight** (`E`): first he fights from his horse (charge, horse smash). At half health he jumps off, the horse stands up
  (arm smash, mud kick, fire breath) and the knight throws his lance and goes to fetch it. Beat both and the lance is yours.
  One player fights at a time, losing costs nothing, and there is only one lance per match.
- **Shrine** (`E`, 30 gold a spin): devil heart 12.5%, golden spear 12.5%, nothing 25%, 60 gold back 30%, 10 gold back 20%.
- **Devil heart**: when you die in the arena you get 5 s to press `E`: full heal and a boost for that fight,
  then -10% of every stat for the rest of the match. **Golden spear**: whoever it cuts hits 30% harder for 5 s.
All numbers are at the bottom of `shared/data.js` (`KNIGHT`, `SHRINE`, `DEVIL`, `RAGE`).

## Lag and bandwidth
Messages are compressed, moving pictures go out 30 times a second, and on a slow connection old ones are
dropped instead of queued. If a player's messages stop for 0.7 s, their fighter stops walking.
