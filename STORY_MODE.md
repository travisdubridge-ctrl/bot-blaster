# Story Mode plan

Status (2026-11-28): step 1 done, level 1 rebuilt (v2) after Travis's playtest. Playable at `story/fps.html` ("Story Mode: Preview" on the main menu). The 16-bit helper sprites are in `art16/`. Endless mode is the live game in `index.html`.

Level 2, "Sweet Dream Castle" (side-scrolling platformer, v2 rework 2026-12-02 after Travis's playtest: "boss too much health, can't dodge the charge, powers lame, switching powers every 3 seconds, not fun"), rescue Sirby. Page: `story/platform.html` + `story/platform.js`.
- Direction (Travis, 2026-12-02): each story level is an "IP-different" take on a different popular game genre. Enemies, art and layout are original; King Double Dee and Sirby are this game's own characters.
- Controls: A/D move, Space/W jump (hold = higher), J/F/click shoot, E eat / free Sirby, Q spit the power out.
- Most enemies just POP (stomp them or shoot them; confetti + points; chained stomps = combo bonus): Gumgoon (gummy bear), Jellybean (hopper), Thistle (spiky: can't be stomped, shoot it), Chocolate Chomp (charges when it sees you), Cotton Bat (flyer).
- Only 4 enemies GLOW and carry a power, spaced out (one per section): Flambe = FIRE (flamethrower, burns cracked walls), Boomberry = BOMB (lobbed bombs, blow up cracked walls), Sparkplug = SPARK (electric burst all around you), Frosty Pop = ICE (freeze breath; frozen enemies become ice blocks you can stand on). Order: FIRE meadow, BOMB hills, ICE cave, SPARK castle yard. Knock one out, it becomes a dizzy snack: "Press E: EAT! for FIRE power".
- Sections: candy meadow (tutorial signs), cloud hops over a pit, hills with a jelly bounce pad to a gold-gumdrop cloud, thorns, and a cracked cookie vault (gold inside), licorice cave, then a SHOOTING STAR at the launch edge.
- Shooting star: auto-scrolling shooter (WASD steer in all directions, J shoot) through a candy-cloud tunnel (floor/ceiling heights), bird lines and sine waves, jets, ground turrets, triple-shot orbs, then mini-boss GUMBALL BLIMP (gumball spreads, releases birds). Popping it drops you in the castle yard checkpoint. Dying on the star restarts the star.
- Boss: KING DOUBLE DEE (150 HP): hammers in arcs, jump + ground-pound shockwaves (jump them or stand on the 2 clouds), and a BELLY SLIDE (warned by a wind-up; he's flat and low, jump over him). Stomp his head for 6 damage. Half health: faster, 3 hammers. Beat him, the gate opens, press E at the cage to free Sirby.
- 3 gold gumdrops (cloud above the jelly pad, inside the cookie vault, cloud in the castle yard), score, 5 checkpoints, candy hearts (+30 HP), falling in costs 20 HP.
- Music: Brisk Platform Groove (level), Pixel Dash (star), Pixelated Fury (boss), Happy to Be Wrong (after), Pixel Victory (win). Progress saved as done[2] in `bot-blaster-story`.
- The old FPS version of level 2 was removed from `story/fps.js` (still in git history, commit 8e4b231). `fps.html`'s level picker links to the platformer, and `fps.html?level=2` redirects there.
- Tests: headless Playwright playthrough (`window.__plat` test hooks) plus a bot that plays the whole level with real HP (logs deaths, damage causes, stuck spots). 2026-12-02 bot pass fixed: falling through clouds on low frame rates, cloud hops too narrow (now 5-6 tiles) and no checkpoint before them (added at tile 43), cookie vault trapping you inside (both walls cracked now), knockback pushing you INTO what hit you, King Double Dee pinning you in a corner (touching him knocks you clear and he pauses; clouds raised above his body so they're safe spots).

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
