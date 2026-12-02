# Story Mode plan

Status (2026-11-28): step 1 done, level 1 rebuilt (v2) after Travis's playtest. Playable at `story/fps.html` ("Story Mode: Preview" on the main menu). The 16-bit helper sprites are in `art16/`. Endless mode is the live game in `index.html`.

Level 2, "Sweet Dream Castle" (rebuilt 2026-12-02 as a side-scrolling platformer), rescue Sirby. Page: `story/platform.html` + `story/platform.js`.
- New direction (Travis, 2026-12-02): each story level is an "IP-different" take on a different popular game genre. Level 2 is a run-jump-shoot side-scroller where you eat knocked-out enemies to steal their power. Enemies, art and level layout are original; King Double Dee and Sirby are this game's own characters.
- Controls: A/D move, Space/W jump (hold = higher), J/F/click shoot, E eat / free Sirby, Q spit the power out.
- Knocked-out enemies become dizzy "snacks" for 8 s with a label: "Press E: EAT! for FIRE power".
- Enemies and their powers: Gumgoon (gummy bear, no power, +15 HP), Sparkplug (ZAP: lightning hits everything in front), Flambe (FIRE: flamethrower), Frosty Pop (ICE: freezes, frozen enemies take double damage), Boomberry (BOMB: lobbed bombs), Saw Bun (SAW: boomerang buzzsaw), Cotton Bat (FLAP: 3 extra air jumps).
- Sections: candy meadow with tutorial signs, cloud hops over a pit, a jelly bounce pad up to a high ledge plus candy thorns, a licorice cave with two pits, moving cloud platforms over a big pit, the castle yard, then the throne room. 4 checkpoints, candy-heart health pickups, falling in costs 20 HP.
- Boss: KING DOUBLE DEE (260 HP): walks at you, throws hammers in arcs, jumps and ground-pounds (shockwaves along the floor: jump them), belly-charges across the room. At half health he's faster and throws 3 hammers. The door shuts behind you. Beat him, the gate opens, press E at the cage to free Sirby.
- Music: Brisk Platform Groove (level), Pixelated Fury (boss), Happy to Be Wrong (after), Pixel Victory (win). Progress saved as done[2] in `bot-blaster-story`.
- The old FPS version of level 2 was removed from `story/fps.js` (still in git history, commit 8e4b231). `fps.html`'s level picker links to the platformer, and `fps.html?level=2` redirects there.
- Tests: headless Playwright playthrough (`window.__plat` test hooks). No pointer lock on this page.

The title screen picks the level. Progress is saved in localStorage key `bot-blaster-story`, separate from Endless. Levels are data in `LEVELS` in `story/fps.js`, and maps come from a generator script that checks reachability.

Level 1, "The Freezer" (v2):
- One linear path of rooms and doors.
- Two side rooms with more enemies: the east one holds the Scatter Blaster, the north one the Rapid Zapper.
- Jump gaps (Space), every one doable with a normal jump. The hint near the top of the screen stops after 3 successful jumps. There's also a platform room. Falling in costs 10 health and puts you back at the edge.
- Checkpoints.
- Extra lower freezer section. Yellow snow (frozen pee) near the end, where the hero says "Hmmmm... yellow snow. We are getting closer."
- Dialog is old-school: words type out with a beep voice and the speaker's head bobs.
- Every gun shot is visible as a flying bullet.
- Boss: GWOMPA, a yeti that throws snowballs, with his name and health bar above his head, 180 HP. Beating him opens the ice gate to Scrub-Zero's cage.
- Rescue dialog stays up until you click.
- Music comes from the game's mp3s.

## The loop

Repeat once per helper until all 10 are unlocked:

1. **Top-down stage.** Clear a top-down shooter stage, the same engine as Endless mode.
2. **Go inside.** Enter a building or an underground tunnel at the end of the stage.
3. **FPS stage, 16-bit.** Classic-Doom-style first-person corridors, fighting enemies. This stage alone switches to 16-bit graphics.
4. **Find or rescue the helper.** That helper is now unlocked for good.
5. **Back up top.** A top-down round again, with that chapter's boss at the end.

Other mechanics may get added to the FPS stages later.

## Each FPS level has a theme that matches its helper

Each theme parodies the helper's source, but is "intellectually different": no copied names, logos, maps or music. These themes are first ideas and still need Travis's approval.

| Helper | FPS level idea |
|---|---|
| Master Cheeks | Crashed space station shaped like a giant donut |
| Sirby | Squishy candy-cloud castle, floors that bounce |
| Drunky Plumbo | Flooded sewer pipes plus a wine cellar |
| Sweaty Sprintz | Steamy gym and sauna; speed boost pads |
| Burpo Man | Neon arcade maze; ghost-drones; beans as power pellets |
| Dookie Kong | Jungle banana-crate warehouse |
| Pimpachu | Nightclub on top of a power plant |
| Stinion | Mad scientist's underground lair |
| Ninja Shellby | Sewer dojo behind a pizza place |
| Scrub-Zero | Frozen temple / ice-cream factory freezer (frost-ninja helper; freezes drones into ice cubes) |

## Tech notes

- **FPS engine:** `story/fps.js` is a Wolfenstein/Doom-style raycaster on canvas, plain JS with no libraries.
  - Renders at 320x200 with code-generated textures, sliding doors, distance fog, and billboard sprites.
  - Two enemy types: drones and robot dogs (dogs drawn big so they sit at crosshair height), plus a boss. Health and ammo pickups, three guns.
  - Text is drawn on the full-resolution screen canvas (not the 320x200 frame) so it stays sharp.
  - Doom-style HUD with the bot's face, plus a Tab map.
  - The level is an ASCII `MAP` at the top of the file.
  - Headless-test gotcha: pointer lock makes headless Chromium crawl, so stub out `requestPointerLock` in tests.
- **Helper sprites:** Billboards from `art16/helpers16.js` (`HELPERS16.build(name)` returns a 128x128 canvas, drawn by `art16/engine16.js`). The gallery is `art16/gallery.html`.
- **Build order:**
  1. A raycaster prototype with one test level.
  2. The top-down to FPS transition, through a door or tunnel entrance.
  3. The rescue sequence.
  4. Content for each helper.
- **Separate saves:** Keep Story Mode progress apart from the Endless save, or the Endless reset button would wipe story progress.
