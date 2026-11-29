/* Story Mode FPS (2026-11-28, v3): a Wolfenstein/Doom-style raycaster at 320x200 for the 16-bit look.
   Levels live in LEVELS (map, wall/floor themes, checkpoints, boss, helper, story beats). Each one: a linear path of rooms and doors,
   two side rooms (more enemies + a new gun each), jump gaps, then a boss guarding a caged helper.
     1 "The Freezer": boss GWOMPA (snowballs), rescue Scrub-Zero.
     2 "Sweet Dream Castle": sewer -> factory -> a pastel dream land with star bounce pads; boss KING DOUBLE DEE (hammers), rescue Sirby.
   Textures, sprites and sound effects are generated in code; music is the game's mp3s; helper sprites come from ../art16/.
   Text (messages, hints, the boss name, dialog) is drawn at full screen resolution so it stays sharp and readable. */
(function () {
  "use strict";
  const W = 320, H = 200, VH = 168, HUD = H - VH, TEX = 64;
  const screen = document.getElementById("screen"), sctx = screen.getContext("2d");
  const frame = document.createElement("canvas"); frame.width = W; frame.height = H; const fctx = frame.getContext("2d");
  const img = fctx.createImageData(W, VH), buf = new Uint32Array(img.data.buffer), zbuf = new Float32Array(W);
  const $ = id => document.getElementById(id);

  /* ---------------- the loaded level (filled in by loadLevel from LEVELS, further down) ----------------
     Map legend (all levels): # brick  M metal  I ice  S slimy sewer brick  K candy wall  Q castle wall  D door  L boss gate  _ pit (jump it!)  . floor
     P start  e drone  f drone over a pit  g robot dog  w waddle-bot  h health  a ammo  2 Scatter Blaster  3 Rapid Zapper  J star bounce pad
     y yellow snow  p poop pile  B boss  C caged helper.  Maps are made by a script that checks every room is reachable (jumps and pads included). */
  let L, LN = 1, MAP, MW = 1, MH = 1, CT, WT, LIP, FT, CE, PT, PAD, DEC = [], helperSp, bossSp;
  const inArena = (x, y) => x >= L.arena[0] && x <= L.arena[2] && y >= L.arena[1] && y <= L.arena[3];

  /* ---------------- textures (64x64, drawn in code, read into pixel arrays) ---------------- */
  const rnd = (() => { let s = 12345; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  function texture(draw, grit) {
    const c = document.createElement("canvas"); c.width = c.height = TEX; const g = c.getContext("2d"); draw(g);
    const d = g.getImageData(0, 0, TEX, TEX), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const n = (rnd() - .5) * (grit || 18); p[i] = Math.max(0, Math.min(255, p[i] + n)); p[i + 1] = Math.max(0, Math.min(255, p[i + 1] + n)); p[i + 2] = Math.max(0, Math.min(255, p[i + 2] + n)); }
    return new Uint32Array(d.data.buffer.slice(0));
  }
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const doorTex = (stripeA, stripeB, light) => texture(g => { R(g, 0, 0, 64, 64, "#5a606c"); R(g, 2, 2, 60, 60, "#6e7482"); for (let k = 0; k < 8; k++) R(g, k * 8, 28, 4, 8, stripeA), R(g, k * 8 + 4, 28, 4, 8, stripeB);
    R(g, 31, 2, 2, 24, "#3a3f4a"); R(g, 31, 38, 2, 24, "#3a3f4a"); R(g, 8, 8, 16, 14, "#4a505e"); R(g, 40, 8, 16, 14, "#4a505e"); R(g, 8, 42, 16, 14, "#4a505e"); R(g, 40, 42, 16, 14, "#4a505e"); R(g, 2, 2, 60, 1, "#9aa3b4");
    if (light) { R(g, 27, 10, 10, 10, "#1a1d24"); R(g, 29, 12, 6, 6, light); } });
  const T = {
    brick: texture(g => { R(g, 0, 0, 64, 64, "#3a2a22"); for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) { const x = col * 16 + (row % 2 ? 8 : 0), y = row * 8, v = Math.floor(rnd() * 30);
      R(g, x + 1, y + 1, 14, 6, `rgb(${130 + v},${52 + v / 2},${36})`); R(g, x + 1, y + 1, 14, 1, `rgb(${165 + v},${80 + v / 2},${58})`); R(g, x + 1, y + 6, 14, 1, `rgb(${90 + v},${34},${26})`); } }),
    metal: texture(g => { R(g, 0, 0, 64, 64, "#4a505e"); R(g, 2, 2, 60, 60, "#5c6372"); R(g, 2, 2, 60, 2, "#7a8394"); R(g, 2, 60, 60, 2, "#3a3f4a"); R(g, 31, 2, 2, 60, "#3a3f4a");
      [[6, 6], [56, 6], [6, 56], [56, 56], [26, 6], [36, 56]].forEach(([x, y]) => { R(g, x - 1, y - 1, 3, 3, "#2a2e36"); R(g, x - 1, y - 1, 2, 2, "#9aa3b4"); });
      R(g, 10, 28, 18, 6, "#1a2a33"); R(g, 11, 29, 16, 4, "#5df2ff"); R(g, 38, 20, 18, 3, "#2a2e36"); R(g, 38, 26, 18, 3, "#2a2e36"); R(g, 38, 32, 18, 3, "#2a2e36"); }),
    ice: texture(g => { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, "#b8e6f8"); gr.addColorStop(1, "#7fbfe0"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      g.strokeStyle = "#e8f8ff"; g.lineWidth = 1; for (let k = 0; k < 5; k++) { g.beginPath(); let x = rnd() * 64, y = rnd() * 64; g.moveTo(x, y); for (let s = 0; s < 4; s++) { x += (rnd() - .5) * 24; y += (rnd() - .5) * 24; g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = "#5f9fc8"; for (let k = 0; k < 4; k++) { g.beginPath(); let x = rnd() * 64, y = rnd() * 64; g.moveTo(x, y); for (let s = 0; s < 3; s++) { x += (rnd() - .5) * 20; y += (rnd() - .5) * 20; g.lineTo(x, y); } g.stroke(); } }, 12),
    door: doorTex("#ffc22a", "#1a1a1a"),
    gate: doorTex("#5ab8ff", "#e8f8ff", "#ff3040"),
    gateOpen: doorTex("#5ab8ff", "#e8f8ff", "#5df2a4"),
    floor: texture(g => { R(g, 0, 0, 64, 64, "#3a3f4a"); R(g, 0, 0, 64, 1, "#262a32"); R(g, 0, 32, 64, 1, "#262a32"); R(g, 0, 0, 1, 64, "#262a32"); R(g, 32, 0, 1, 64, "#262a32");
      R(g, 1, 1, 31, 1, "#4a505c"); R(g, 33, 33, 31, 1, "#4a505c"); R(g, 33, 1, 31, 1, "#4a505c"); R(g, 1, 33, 31, 1, "#4a505c"); }, 14),
    icefloor: texture(g => { R(g, 0, 0, 64, 64, "#6fa6c4"); g.strokeStyle = "#9fd0e8"; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(rnd() * 64, rnd() * 64); g.lineTo(rnd() * 64, rnd() * 64); g.stroke(); } }, 10),
    yellow: texture(g => { R(g, 0, 0, 64, 64, "#6fa6c4"); [[10, 12, 22, 14], [34, 30, 20, 16], [14, 42, 14, 10]].forEach(([x, y, w, h]) => { g.fillStyle = "#c8b23a"; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, .3, 0, 7); g.fill();
      g.fillStyle = "#f0dc5a"; g.beginPath(); g.ellipse(x + w / 2 - 2, y + h / 2 - 1, w / 3, h / 3, .3, 0, 7); g.fill(); g.fillStyle = "#fff6b0"; g.fillRect(x + w / 2 - 3, y + h / 2 - 3, 2, 1); }); }, 10),
    pit: texture(g => { R(g, 0, 0, 64, 64, "#05070d"); for (let k = 0; k < 14; k++) R(g, rnd() * 64, rnd() * 64, 1, 1, ["#1a2540", "#2a3a60", "#3a2a60"][k % 3]); R(g, 20, 30, 2, 2, "#5a2a8a"); }, 6),
    slush: texture(g => { R(g, 0, 0, 64, 64, "#0b2a3a"); for (let k = 0; k < 7; k++) { const x = rnd() * 56, y = rnd() * 56; R(g, x, y, 6 + rnd() * 6, 3 + rnd() * 3, "#3f7f9f"); R(g, x, y, 4, 1, "#9fd0e8"); } }, 8),
    ceil: texture(g => { R(g, 0, 0, 64, 64, "#22252c"); R(g, 0, 0, 64, 2, "#16181d"); R(g, 0, 0, 2, 64, "#16181d"); R(g, 22, 22, 20, 20, "#3a3f4a"); R(g, 24, 24, 16, 16, "#d8e4ff"); R(g, 24, 24, 16, 3, "#ffffff"); }, 10),
    slime: texture(g => { R(g, 0, 0, 64, 64, "#1e2a1a"); for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) { const x = col * 16 + (row % 2 ? 8 : 0), y = row * 8, v = Math.floor(rnd() * 24);
      R(g, x + 1, y + 1, 14, 6, `rgb(${70 + v},${86 + v},${58})`); R(g, x + 1, y + 1, 14, 1, `rgb(${96 + v},${112 + v},${72})`); }
      for (let k = 0; k < 6; k++) { const x = rnd() * 60; R(g, x, 0, 3, 10 + rnd() * 30, "#5fae3a"); R(g, x, 0, 1, 8 + rnd() * 20, "#9fe06a"); } }),
    sewerfloor: texture(g => { R(g, 0, 0, 64, 64, "#2c3328"); for (let k = 0; k < 10; k++) R(g, rnd() * 60, rnd() * 60, 2 + rnd() * 6, 2 + rnd() * 4, "#3c4636"); g.fillStyle = "#3f6a2e"; g.beginPath(); g.ellipse(40, 44, 14, 6, 0, 0, 7); g.fill(); R(g, 34, 42, 6, 1, "#7fc25a"); }, 14),
    sludge: texture(g => { R(g, 0, 0, 64, 64, "#1f3a12"); for (let k = 0; k < 9; k++) { const x = rnd() * 56, y = rnd() * 56; g.fillStyle = "#4f8a22"; g.beginPath(); g.arc(x, y, 3 + rnd() * 4, 0, 7); g.fill(); R(g, x - 1, y - 2, 2, 1, "#a8e05a"); } }, 8),
    candy: texture(g => { R(g, 0, 0, 64, 64, "#ffb8d8"); R(g, 0, 0, 64, 6, "#ff8ac0"); R(g, 0, 58, 64, 6, "#ff8ac0"); for (let x = 0; x < 64; x += 8) R(g, x, 6, 4, 2, "#ffffff");
      const star = (cx, cy, r, c) => { g.fillStyle = c; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .45 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.fill(); };
      star(20, 26, 9, "#ffe14a"); star(46, 42, 7, "#ffe14a"); star(20, 26, 4, "#fff6b0"); [[44, 16], [10, 48], [32, 52], [54, 28]].forEach(([x, y]) => R(g, x, y, 3, 3, "#ffffff")); }, 8),
    castle: texture(g => { R(g, 0, 0, 64, 64, "#9a86c8"); for (let row = 0; row < 4; row++) for (let col = -1; col < 3; col++) { const x = col * 32 + (row % 2 ? 16 : 0), y = row * 16;
      R(g, x + 1, y + 1, 30, 14, "#b8a6e0"); R(g, x + 1, y + 1, 30, 2, "#d8ccf4"); R(g, x + 1, y + 13, 30, 2, "#7a68a8"); }
      g.fillStyle = "#ffe14a"; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 4 : 9; g.lineTo(32 + Math.cos(a) * rr, 34 + Math.sin(a) * rr); } g.fill(); }, 10),
    grass: texture(g => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) R(g, x * 32, y * 32, 32, 32, (x + y) % 2 ? "#7fd36a" : "#9fe47e");
      [[8, 10, "#ffffff"], [40, 44, "#ff8ac0"], [50, 14, "#ffe14a"], [18, 50, "#ffffff"]].forEach(([x, y, c]) => { R(g, x, y, 3, 3, c); R(g, x + 1, y + 1, 1, 1, "#ffcf3a"); }); }, 8),
    sky: texture(g => { R(g, 0, 0, 64, 64, "#8fd0ff"); [[16, 20, 12], [44, 44, 14], [52, 12, 7]].forEach(([x, y, r]) => { g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r * .9, y + 2, r * .7, 0, 7); g.arc(x - r * .9, y + 3, r * .6, 0, 7); g.fill(); }); }, 6),
    skypit: texture(g => { R(g, 0, 0, 64, 64, "#3a6ac8"); [[18, 24, 8], [46, 46, 10]].forEach(([x, y, r]) => { g.fillStyle = "#c8e4ff"; g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r, y + 2, r * .7, 0, 7); g.fill(); }); [[8, 8], [56, 30], [30, 58]].forEach(([x, y]) => R(g, x, y, 2, 2, "#fff6b0")); }, 6),
    pad: texture(g => { R(g, 0, 0, 64, 64, "#9fe47e"); g.fillStyle = "#ff5aa8"; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.fillStyle = "#ffe14a"; g.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 9 : 22; g.lineTo(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr); } g.fill(); R(g, 28, 18, 4, 3, "#ffffff"); }, 4),
    iceceil: texture(g => { R(g, 0, 0, 64, 64, "#5a8aa8"); for (let k = 0; k < 6; k++) { const x = rnd() * 60; R(g, x, 0, 3, 6 + rnd() * 10, "#cfeeff"); R(g, x + 1, 0, 1, 4 + rnd() * 6, "#ffffff"); } }, 10)
  };
  const WALLTEX = {"#": T.brick, M: T.metal, I: T.ice, S: T.slime, K: T.candy, Q: T.castle};
  const ct = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? 1 : CT[y * MW + x];

  /* ---------------- sprites ---------------- */
  const pix = cv => { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height); return {w: cv.width, h: cv.height, p: new Uint32Array(d.data.buffer.slice(0)), cv}; };
  const mk = (w, h, body, det) => pix(SPRITE16.make(w, h, body, det));
  const FUR = "#eef3fa";
  const SP = {
    drone: mk(64, 64, S => { S.R(6, 13, 52, 3, "#3d1a80", {flat: true}); S.E(10, 12, 9, 2, "#cfd6e6", {flat: true}); S.E(54, 12, 9, 2, "#cfd6e6", {flat: true}); S.R(30, 14, 4, 8, "#3d1a80");
      S.R(19, 42, 4, 10, "#3d1a80"); S.R(41, 42, 4, 10, "#3d1a80"); S.RR(12, 20, 40, 26, 9, "#7a3cff", {R: 9}); S.RR(15, 20, 34, 6, 3, "#b69cff", {R: 3}); S.E(32, 34, 10, 8, "#1a0b33", {R: 5}); S.RR(27, 44, 10, 12, 2, "#2b2f38", {R: 3}); },
      D => { D(28, 31, 8, 6, "#ff4d6d"); D(30, 32, 4, 4, "#ffb3c0"); D(29, 31, 2, 1, "#ffffff"); D(31, 54, 2, 2, "#ff4d6d"); }),
    dog: mk(64, 64, S => { const Y = "#f2c230", K = "#3a3f4a"; [[16, 6], [24, -6], [40, -6], [48, 6]].forEach(([x, o]) => { S.L([[x, 34], [x + o * .4, 46], [x, 58]], 4, K, {R: 2}); });
      S.RR(8, 22, 46, 16, 6, Y, {R: 7}); S.R(8, 31, 46, 5, "#2b2f38", {flat: true}); S.RR(44, 12, 18, 14, 4, Y, {R: 5}); S.RR(20, 14, 20, 7, 2, "#2b2f38", {R: 3}); S.R(38, 15, 16, 3, "#2b2f38"); },
      D => { D(55, 16, 6, 6, "#1a1d24"); D(57, 17, 3, 3, "#ff4d6d"); D(56, 17, 1, 1, "#ffffff"); }),
    health: mk(32, 32, S => { S.RR(4, 10, 24, 18, 3, "#eaf2ff", {R: 5}); S.R(12, 7, 8, 4, "#c9d2e0"); }, D => { D(14, 13, 4, 12, "#e8304e"); D(10, 17, 12, 4, "#e8304e"); D(14, 13, 4, 1, "#ff8a9a"); }),
    ammo: mk(32, 32, S => { S.RR(9, 7, 14, 22, 3, "#5df2a4", {R: 4}); S.R(13, 4, 6, 4, "#c9d2e0"); }, D => { D(15, 11, 3, 5, "#1a3a2a"); D(13, 15, 5, 2, "#1a3a2a"); D(14, 17, 3, 5, "#1a3a2a"); D(11, 9, 1, 16, "#c8ffe0"); }),
    /* GWOMPA: a shaggy ice-cream-factory yeti. Blue face, curly ram horns (one wearing a stolen cone), big underbite tusks, snowball in hand. */
    boss: mk(128, 128, S => {
      S.RR(34, 90, 24, 36, 9, FUR, {fur: true, tex: .5, R: 8}); S.RR(70, 90, 24, 36, 9, FUR, {fur: true, tex: .5, R: 8});
      S.E(46, 124, 15, 5, "#8aa0c0", {R: 3}); S.E(82, 124, 15, 5, "#8aa0c0", {R: 3});
      S.L([[30, 52], [14, 78], [14, 104]], 17, FUR, {fur: true, tex: .5, R: 8});
      S.E(64, 72, 42, 34, FUR, {fur: true, tex: .55, R: 16});
      S.E(64, 82, 24, 20, "#c6dcf0", {fur: true, tex: .4, R: 10});
      S.L([[98, 52], [114, 40], [114, 22]], 17, FUR, {fur: true, tex: .5, R: 8});
      S.E(114, 16, 11, 10, "#ffffff", {R: 6});
      S.E(64, 38, 24, 21, FUR, {fur: true, tex: .55, R: 10});
      S.E(64, 44, 16, 13, "#4f8fd8", {R: 7});
      S.L([[44, 28], [32, 22], [28, 10], [36, 4], [42, 10]], 7, "#e8d29a", {R: 3});
      S.L([[84, 28], [96, 22], [100, 10], [92, 4], [86, 10]], 7, "#e8d29a", {R: 3});
      S.P([[5, 100], [23, 100], [14, 124]], "#d89a4a", {flat: true});
      S.E(14, 96, 9, 7, "#ff8ac8", {R: 5});
      S.E(64, 52, 11, 5, "#2a1030", {R: 3});
    }, (D, DL) => {
      D(54, 37, 6, 4, "#ffe040"); D(68, 37, 6, 4, "#ffe040"); D(56, 38, 2, 2, "#1a0b12"); D(70, 38, 2, 2, "#1a0b12");
      DL([[52, 34], [60, 36]], "#1a2a50"); DL([[76, 34], [68, 36]], "#1a2a50"); DL([[52, 33], [60, 35]], "#1a2a50"); DL([[76, 33], [68, 35]], "#1a2a50");
      D(61, 43, 6, 3, "#ff8aa0"); D(62, 43, 2, 1, "#ffd0dc");
      D(55, 47, 3, 6, "#fffbea"); D(70, 47, 3, 6, "#fffbea"); D(56, 47, 1, 2, "#ffffff");
      D(60, 53, 2, 2, "#fffbea"); D(64, 53, 2, 2, "#fffbea"); D(67, 53, 2, 2, "#fffbea");
      [[9, 104], [14, 106], [19, 104]].forEach(([x, y]) => D(x, y, 2, 4, "#3a4a60"));
      D(110, 12, 3, 2, "#ffffff"); D(10, 93, 4, 2, "#ffd0ec"); DL([[8, 104], [18, 114]], "#a8702a"); DL([[18, 104], [10, 114]], "#a8702a");
    }),
    scatterGun: mk(48, 24, S => { S.RR(2, 6, 40, 6, 2, "#3a3f4a", {R: 2}); S.RR(2, 12, 40, 6, 2, "#3a3f4a", {R: 2}); S.RR(24, 4, 20, 18, 4, "#e84a3a", {R: 5}); S.RR(30, 16, 8, 8, 2, "#7a2a20", {R: 3}); },
      D => { D(3, 8, 2, 2, "#000"); D(3, 14, 2, 2, "#000"); D(28, 6, 12, 1, "#ff9a8a"); }),
    zapperGun: mk(48, 24, S => { S.RR(4, 8, 30, 8, 3, "#2b3446", {R: 3}); [8, 14, 20, 26].forEach(x => S.E(x, 12, 2, 6, "#5df2ff", {R: 2})); S.RR(28, 5, 18, 14, 4, "#3a8fd8", {R: 5}); S.RR(34, 15, 7, 9, 2, "#1a3a6a", {R: 3}); },
      D => { D(4, 11, 2, 2, "#e8ffff"); D(31, 7, 12, 1, "#a0e8ff"); })
  };
  SP.drone.r = .32; SP.dog.r = .44; SP.boss.r = .75;
  /* view-model guns (bottom of the screen) */
  const GUNVIEW = {
    blaster: SPRITE16.make(96, 72, S => { S.RR(40, 2, 16, 30, 5, "#2b3446", {R: 5}); S.RR(30, 20, 36, 40, 8, "#4a5470", {R: 10}); S.R(34, 26, 4, 22, "#5c6888", {flat: true}); S.R(58, 26, 4, 22, "#5c6888", {flat: true});
      S.E(48, 32, 7, 9, "#ffc857", {R: 5}); S.RR(22, 44, 52, 30, 12, "#ffc857", {R: 12}); S.RR(28, 50, 40, 6, 3, "#e0a83a", {soft: true}); },
      D => { D(45, 4, 6, 3, "#5df2ff"); D(46, 28, 3, 4, "#fff6b0"); D(30, 58, 36, 1, "#b8862b"); D(30, 64, 36, 1, "#b8862b"); }),
    scatter: SPRITE16.make(96, 72, S => { S.RR(30, 0, 15, 40, 5, "#3a3f4a", {R: 5}); S.RR(51, 0, 15, 40, 5, "#3a3f4a", {R: 5}); S.RR(24, 28, 48, 26, 8, "#e84a3a", {R: 10}); S.RR(20, 46, 56, 28, 12, "#b8352a", {R: 12}); S.R(28, 34, 40, 4, "#ff7a6a", {flat: true}); },
      D => { D(34, 2, 7, 3, "#0a0a0a"); D(55, 2, 7, 3, "#0a0a0a"); D(30, 56, 36, 1, "#7a2018"); }),
    zapper: SPRITE16.make(96, 72, S => { S.RR(41, 0, 14, 44, 5, "#2b3446", {R: 5}); [8, 16, 24, 32].forEach(y => S.E(48, y, 11, 2, "#5df2ff", {R: 2})); S.RR(26, 34, 44, 40, 10, "#3a8fd8", {R: 12}); S.RR(32, 42, 32, 6, 3, "#7ac8ff", {soft: true}); },
      D => { D(45, 1, 6, 3, "#e8ffff"); D(34, 62, 28, 1, "#1a3a6a"); })
  };
  const GUNS = {
    blaster: {key: "1", name: "BLASTER", cool: .26, ammo: 1, rays: 1, spread: 0, jitter: 0, dmg: 1, sfx: "shoot", tr: "bolt", tv: 26},
    scatter: {key: "2", name: "SCATTER BLASTER", cool: .7, ammo: 2, rays: 7, spread: .17, jitter: 0, dmg: 1, sfx: "scatter", tr: "pellet", tv: 18},
    zapper: {key: "3", name: "RAPID ZAPPER", cool: .085, ammo: 1, rays: 1, spread: 0, jitter: .035, dmg: 1, sfx: "zap", tr: "zbolt", tv: 30}
  };
  const ORDER = ["blaster", "scatter", "zapper"];
  const glow = (size, inner, outer) => { const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(.35, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, 7); g.fill();
    const d = g.getImageData(0, 0, size, size); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 90 ? 255 : 0; g.putImageData(d, 0, 0); return pix(c); };
  SP.shot = glow(16, "#ff6b3d", "rgba(255,40,60,.6)"); SP.pellet = glow(10, "#ffb02a", "rgba(255,120,20,.7)"); SP.bolt = glow(10, "#fff07a", "rgba(255,200,60,.7)"); SP.zbolt = glow(10, "#9ff6ff", "rgba(60,200,255,.7)"); SP.laser = glow(12, "#5df2ff", "rgba(40,180,255,.6)");
  SP.pee = mk(48, 20, S => { S.E(24, 13, 22, 7, "#e8f4ff", {R: 4}); S.E(22, 12, 14, 5, "#f2d84a", {R: 3}); S.E(31, 14, 6, 3, "#e8c83a", {R: 2}); }, D => { D(17, 10, 3, 1, "#fff6b0"); D(28, 13, 2, 1, "#fff6b0"); });
  SP.snowball = mk(32, 32, S => S.E(16, 16, 13, 13, "#f4faff", {R: 9, tex: .3}), D => { D(9, 9, 4, 2, "#ffffff"); D(19, 20, 3, 2, "#b8d4ee"); });
  const puffs = (cols, grey) => [0, 1, 2, 3].map(k => { const c = document.createElement("canvas"); c.width = c.height = 48; const g = c.getContext("2d");
    for (let i = 0; i < 10; i++) { const a = rnd() * 6.28, d = rnd() * 6 * (k + 1), r = 6 + k * 3 + rnd() * 6; g.fillStyle = k > 2 ? grey : cols[Math.floor(rnd() * cols.length)]; g.beginPath(); g.arc(24 + Math.cos(a) * d, 24 + Math.sin(a) * d, r, 0, 7); g.fill(); }
    return pix(c); });
  SP.boom = puffs(["#fff6b0", "#ffc857", "#ff6b3d"], "#4a4a52"); SP.splat = puffs(["#ffffff", "#e8f4ff", "#cfe6fa"], "#b8d4ee");
  const flashCv = (() => { const c = document.createElement("canvas"); c.width = c.height = 40; const g = c.getContext("2d"); g.fillStyle = "#fff6b0"; g.beginPath();
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, r = k % 2 ? 8 : 19; g.lineTo(20 + Math.cos(a) * r, 20 + Math.sin(a) * r); } g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(20, 20, 6, 0, 7); g.fill(); return c; })();
  /* KING DOUBLE DEE: a big round royal penguin-ish king (not anybody you know). Gold crown, purple robe with gold trim, a VERY full pink tube top, a giant mallet. */
  SP.kingdd = mk(128, 128, S => {
    S.P([[22, 50], [40, 46], [38, 120], [14, 122]], "#7a3ab8", {R: 6}); S.P([[106, 50], [88, 46], [90, 120], [114, 122]], "#7a3ab8", {R: 6});
    S.E(46, 122, 17, 6, "#ff9a3a", {R: 4}); S.E(82, 122, 17, 6, "#ff9a3a", {R: 4});
    S.E(64, 82, 38, 38, "#4a8ae0", {R: 16});
    S.E(64, 96, 24, 20, "#f4e6c8", {R: 10});
    S.E(50, 70, 15, 13, "#ff6aa8", {R: 9}); S.E(78, 70, 15, 13, "#ff6aa8", {R: 9}, );
    S.E(64, 52, 32, 8, "#ffffff", {fur: true, tex: .6, R: 4});
    S.L([[30, 62], [20, 86]], 13, "#4a8ae0", {R: 6}); S.E(18, 90, 8, 8, "#ffffff", {R: 5});
    S.L([[100, 60], [112, 44]], 13, "#4a8ae0", {R: 6});
    S.L([[113, 50], [117, 14]], 6, "#8a5a2a", {R: 3}); S.RR(98, 2, 28, 18, 5, "#c8964a", {R: 6}); S.E(113, 44, 8, 8, "#ffffff", {R: 5});
    S.E(64, 32, 26, 22, "#4a8ae0", {R: 12});
    S.E(64, 38, 18, 13, "#f4e6c8", {R: 7});
    S.E(64, 44, 11, 5, "#ff9a3a", {R: 3});
    S.P([[42, 18], [44, 2], [52, 11], [64, 0], [76, 11], [84, 2], [86, 18]], "#ffd23a", {flat: true});
  }, (D, DL) => {
    D(55, 32, 5, 6, "#ffffff"); D(68, 32, 5, 6, "#ffffff"); D(57, 34, 2, 3, "#1a1030"); D(70, 34, 2, 3, "#1a1030");
    DL([[52, 29], [60, 31]], "#1a2a50"); DL([[76, 29], [68, 31]], "#1a2a50");
    D(58, 47, 12, 2, "#c8601a"); D(60, 49, 8, 1, "#c8601a");
    D(44, 66, 4, 2, "#ffc0dc"); D(72, 66, 4, 2, "#ffc0dc"); DL([[63, 62], [64, 80]], "#c8407a");
    D(50, 8, 3, 3, "#ff3a5a"); D(63, 4, 3, 3, "#3ac8ff"); D(76, 8, 3, 3, "#5df2a4");
    DL([[38, 50], [36, 118]], "#ffd23a"); DL([[90, 50], [92, 118]], "#ffd23a"); D(62, 100, 4, 3, "#d8c098");
    D(100, 6, 24, 2, "#e8b870"); D(100, 16, 24, 2, "#a87a3a");
  });
  SP.hammer = [0, 1, 2, 3].map(k => { const c = document.createElement("canvas"); c.width = c.height = 40; const g = c.getContext("2d"); g.translate(20, 20); g.rotate(k * Math.PI / 2);
    g.fillStyle = "#8a5a2a"; g.fillRect(-2, -2, 4, 18); g.fillStyle = "#3a2410"; g.fillRect(-14, -12, 28, 12); g.fillStyle = "#c8964a"; g.fillRect(-13, -11, 26, 10); g.fillStyle = "#e8b870"; g.fillRect(-13, -11, 26, 2); g.fillStyle = "#ffd23a"; g.fillRect(-3, -11, 6, 10); return pix(c); });
  SP.dust = puffs(["#e8d8b8", "#c8b090", "#fff0d0"], "#a89070");
  SP.poop = mk(48, 32, S => { S.E(24, 26, 18, 6, "#6b3f1a", {R: 4}); S.E(24, 19, 13, 6, "#7a4a24", {R: 4}); S.E(24, 12, 8, 5, "#8b5a2b", {R: 3}); S.E(26, 6, 3, 3, "#8b5a2b", {R: 2}); },
    D => { D(18, 17, 4, 1, "#a87a4a"); D(20, 10, 3, 1, "#a87a4a"); D(8, 2, 1, 3, "#9aa04a"); D(38, 1, 1, 3, "#9aa04a"); D(30, 0, 1, 2, "#9aa04a"); });
  SP.waddle = mk(64, 64, S => { S.E(22, 58, 10, 5, "#c8401a", {R: 3}); S.E(42, 58, 10, 5, "#c8401a", {R: 3}); S.E(32, 36, 22, 21, "#ff9a3a", {R: 11}); S.E(32, 40, 15, 12, "#ffe0b0", {R: 7});
    S.L([[12, 38], [6, 46]], 6, "#ff9a3a", {R: 3}); S.L([[52, 38], [58, 46]], 6, "#ff9a3a", {R: 3}); S.R(29, 8, 6, 8, "#3a3f48"); },
    D => { D(22, 34, 20, 6, "#1a1d24"); D(25, 35, 4, 4, "#ff4d6d"); D(35, 35, 4, 4, "#ff4d6d"); D(26, 35, 1, 1, "#ffffff"); D(36, 35, 1, 1, "#ffffff"); D(30, 5, 4, 4, "#ff4d6d"); D(28, 46, 8, 1, "#c87a4a"); });
  SP.waddle.r = .36; SP.kingdd.r = .8;
  const heroFace = (() => { const c = document.createElement("canvas"); c.width = 34; c.height = 30; const g = c.getContext("2d");
    R(g, 3, 5, 28, 22, "#ffc857"); R(g, 3, 23, 28, 4, "#b8862b"); R(g, 15, 2, 4, 4, "#3a3f48"); R(g, 6, 10, 22, 8, "#14161c"); R(g, 9, 12, 4, 4, "#eaf2ff"); R(g, 21, 12, 4, 4, "#eaf2ff"); R(g, 13, 21, 8, 1, "#3a2a10"); return c; })();
  const cageSp = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    R(g, 8, 0, 112, 8, "#5c6372"); R(g, 8, 0, 112, 2, "#9aa3b4"); R(g, 8, 120, 112, 8, "#5c6372");
    for (let x = 12; x < 120; x += 13) { R(g, x, 6, 4, 116, "#6e7482"); R(g, x, 6, 1, 116, "#b8c0d0"); R(g, x + 3, 6, 1, 116, "#3a3f4a"); }
    R(g, 54, 58, 20, 16, "#c9a24a"); R(g, 56, 60, 16, 12, "#ffd25a"); R(g, 62, 63, 4, 6, "#3a2a10"); return pix(c); })();

  /* ---------------- sound effects (generated) ---------------- */
  const SFX = (() => { let ac = null, on = true; try { on = localStorage.getItem("bot-blaster-sfx") !== "off"; } catch (e) {}
    const ctx = () => { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } if (ac.state === "suspended") ac.resume(); return ac; };
    const tone = (a, f0, f1, d, type, v, dl) => { const t = a.currentTime + (dl || 0), o = a.createOscillator(), gn = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + d + .02); };
    const noise = (a, d, v, f, k, dl) => { const t = a.currentTime + (dl || 0), n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
      const s = a.createBufferSource(), fl = a.createBiquadFilter(), gn = a.createGain(); s.buffer = b; fl.type = k || "lowpass"; fl.frequency.value = f; gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl); fl.connect(gn); gn.connect(a.destination); s.start(t); };
    const DEF = { shoot: a => { tone(a, 700, 160, .12, "square", .08); noise(a, .08, .08, 2500); }, scatter: a => { noise(a, .3, .28, 1400); tone(a, 220, 50, .25, "square", .12); },
      zap: a => tone(a, 1900, 900, .05, "sawtooth", .045), hit: a => tone(a, 300, 120, .06, "square", .07), boom: a => { noise(a, .45, .25, 900); tone(a, 140, 40, .4, "sine", .2); },
      eshot: a => tone(a, 520, 220, .12, "triangle", .06), laser: a => tone(a, 1600, 600, .1, "sawtooth", .04), hurt: a => { tone(a, 380, 70, .3, "sawtooth", .15); noise(a, .15, .1, 600); },
      pick: a => { tone(a, 880, 880, .07, "square", .06); tone(a, 1320, 1320, .1, "square", .06, .07); }, door: a => { noise(a, .5, .08, 300); tone(a, 90, 60, .5, "sawtooth", .05); },
      gun: a => [440, 554, 659, 880].forEach((f, i) => tone(a, f, f, .12, "square", .07, i * .08)),
      click: a => tone(a, 200, 180, .03, "square", .05), win: a => { [523, 659, 784, 1047].forEach((f, i) => tone(a, f, f, .18, "square", .08, i * .14)); },
      jump: a => tone(a, 260, 620, .14, "square", .05), land: a => noise(a, .08, .08, 500), fall: a => tone(a, 700, 60, .7, "triangle", .1),
      check: a => { tone(a, 660, 660, .1, "triangle", .08); tone(a, 990, 990, .16, "triangle", .08, .1); },
      roar: a => { tone(a, 110, 55, 1.1, "sawtooth", .22); tone(a, 160, 70, 1, "square", .08); noise(a, 1, .18, 700); },
      throw: a => { noise(a, .2, .12, 1800, "bandpass"); tone(a, 300, 160, .15, "triangle", .05); }, splat: a => noise(a, .22, .18, 2400),
      boing: a => { tone(a, 180, 900, .35, "sine", .14); tone(a, 360, 1400, .25, "triangle", .05); }, whoosh: a => noise(a, .25, .12, 900, "bandpass"), thud: a => { noise(a, .25, .2, 400); tone(a, 120, 50, .25, "sine", .15); },
      free: a => [784, 988, 1175, 1568].forEach((f, i) => tone(a, f, f, .1, "triangle", .07, i * .07)),
      bosshit: a => { tone(a, 180, 90, .12, "square", .09); }, blip: (a, f) => tone(a, f, f * .97, .05, "square", .05), ice: a => { noise(a, .4, .15, 4000, "highpass"); tone(a, 2400, 800, .3, "triangle", .06); } };
    return { play(n, arg) { if (!on) return; const a = ctx(); if (a && DEF[n]) try { DEF[n](a, arg); } catch (e) {} }, toggle() { on = !on; try { localStorage.setItem("bot-blaster-sfx", on ? "on" : "off"); } catch (e) {} return on; } }; })();

  /* ---------------- music: the game's own mp3s (M = on/off, shared with Endless) ---------------- */
  const MUS = (() => { const a = new Audio(); a.volume = .4; let on = true, cur = null; try { on = localStorage.getItem("bot-blaster-music") !== "off"; } catch (e) {}
    return {
      play(song, loop) { if (cur === song && !a.paused) return; cur = song; a.loop = !!loop; a.src = "../music/" + encodeURIComponent(song) + ".mp3"; if (on) a.play().catch(() => {}); },
      toggle() { on = !on; try { localStorage.setItem("bot-blaster-music", on ? "on" : "off"); } catch (e) {} if (on && cur) a.play().catch(() => {}); else a.pause(); return on; },
      stop() { a.pause(); cur = null; }
    }; })();


  /* ---------------- the levels ---------------- */
  const LEVELS = {
    1: {
      title: "The Freezer", helperName: "Scrub-Zero",
      map: [
        "###############MMMMMMMMMMMMMMMMMMMMM########",
        "#.......#######M...........M......aM########",
        "#.......#######M...e.......M..e....M########",
        "#..P....D.._...D........e..M.....e.M########",
        "#.......#######M...........D...2...M########",
        "#.....e.#######M...........M....g..M########",
        "#.a.....#######M.h....g....M.e.....M########",
        "###############M.........a.Mh....g.M########",
        "#a...e....#####MMMMMMDMMMMMMMMMMMMMM########",
        "#.g.....g.##########M.M#####################",
        "#....3....##########M.M#####################",
        "#..e...g.a##########M.M#####################",
        "#####D#######MMMMMMMMDMMMMMMMMMM############",
        "#........####M_____....._______M############",
        "#......a.####M___f_.....___f___M############",
        "#..e.....####M_________________M############",
        "#........D._.D._.._....._...___M############",
        "#........####M__.._...___.h.___M############",
        "#.....g..####M__.._____f_a..___M############",
        "#.h......####M_________________M############",
        "#........####MMMMMMMMMMMMMMMMMMMIIIIIIII####",
        "###IDI###############I.h.............a.I####",
        "###I.I###############I................yIIIII",
        "###I.I###############I..............y..I...I",
        "IIIIDIIIIIIIIIIIIIIIII..........B......L.C.I",
        "I........._.......h..I...............y.I...I",
        "I........._...e......I.................IIIII",
        "I....e...._......g...I.............y...I####",
        "I.a......._.a..g.....I.a.............h.I####",
        "IIIIIIIIIIIIIIIDIIIIIIIIIIIIIIIIIIIIIDIIIII#",
        "##############I.I################Ia.......I#",
        "##############I.I################I....e.y.I#",
        "#####IIIIIIIIIIDIIIIIIIIII#######I.y......I#",
        "#####I..................aI#######I..g..y..I#",
        "#####I...e..........e....IIIIIIIII........I#",
        "#####I................g..D..._...D..y.....I#",
        "#####I..........a........IIIIIIIII...y..g.I#",
        "#####I......e.....g....y.I#######I.e..y...I#",
        "#####I.h.................I#######I.......hI#",
        "#####IIIIIIIIIIIIIIIIIIIII#######IIIIIIIIII#"
          ],
      theme: (x, y) => y >= 21 ? {floor: T.icefloor, ceil: T.iceceil, pit: T.slush} : {floor: T.floor, ceil: T.ceil, pit: T.pit},
      arena: [22, 21, 38, 28],
      checkpoints: [
        {x0: 19, y0: 13, x1: 23, y1: 14, px: 21.5, py: 13.5, ang: Math.PI / 2, name: "the platform room"},
        {x0: 1, y0: 13, x1: 8, y1: 20, px: 7.5, py: 16.5, ang: Math.PI, name: "the brick hall"},
        {x0: 1, y0: 25, x1: 20, y1: 28, px: 4.5, py: 25.5, ang: Math.PI / 2, name: "the ice room"},
        {x0: 6, y0: 33, x1: 24, y1: 38, px: 15.5, py: 33.5, ang: Math.PI / 2, name: "the lower freezer"},
        {x0: 22, y0: 21, x1: 38, y1: 28, px: 37.5, py: 27.5, ang: -Math.PI / 2, name: "the boss room"}],
      zones: [
        {test: (x, y) => x >= 19 && x <= 23 && y >= 13 && y <= 14, say: ["PLATFORM ROOM! Jump from island to island."]},
        {test: (x, y) => y >= 21, say: ["Brrr. The frozen wing. Scrub-Zero must be close."]}],
      decals: {y: {floor: T.yellow, sp: SP.pee, s: .14, talk: ["Hmmmm... yellow snow.", "We are getting closer."]}},
      intro: ["Find Scrub-Zero. He's locked up deep in the freezer.", "Doors open when you walk up to them."],
      songs: {level: "Sector 7 March", boss: "Pixelated Fury", win: "Pixel Victory"},
      boss: {name: "GWOMPA", sp: SP.boss, s: 1.55, hp: 180, proj: "snow", roar: "roar",
        intro: ["GWOMPA!", "He throws snowballs. Keep moving, or jump over the low ones!"], down: ["GWOMPA IS DOWN!", "The ice gate is open. Go free Scrub-Zero!"]},
      helper: {key: "scrubzero", name: "SCRUB-ZERO", voice: 260, sfx: "ice", flash: "200,240,255",
        lines: ["About time, scrub. That big furball ate my lunch.", "I owe you one. I'm coming with you.", "Let's go freeze some bots into ice cubes."]}
    },
    2: {
      title: "Sweet Dream Castle", helperName: "Sirby",
      map: [
        "#########QQQQQQQQQQQQQQQQQQQQKKKKKKKKKKKKKKKKKKK",
        "#########Q.a...............a.K.a......_........K",
        "#########Q...................K........_.....w..K",
        "#########Q...................K.....w.._........K",
        "#####QQQQQ...................D........_......a.K",
        "#####Q...Q...................K........_...w....K",
        "#####Q.C.L........B..........K........_.e......K",
        "#####Q...Q...................K........_.......hK",
        "#####QQQQQ...................KKKKDKKKKKKKKKKKKKK",
        "#########Q...................K.................K",
        "#########Q...................K..e............e.K",
        "#########Q...................K.a......w........K",
        "#########Q.a...............h.K.................K",
        "#########QQQQQQQQQQQQQQQQQQQQK_________________K",
        "#############################K_________________K",
        "#############################KJJJJJJJJJJJJJJJJJK",
        "#############################K.................K",
        "#############################Ka..w.........w...K",
        "#############################K................hK",
        "################SSSSSSSSSSS##KKKKKKKDKKKKKKKKKKK",
        "################S........hS#########.###......a#",
        "################S.g.....e.S#########.###.g...g.#",
        "################S....2....S#########p###...3...#",
        "################S...e.....S#########.###...e...#",
        "################Sa......g.S#########.###.e.....#",
        "################SSSSSDSSSSSSS#######D#######D###",
        "SSSSSSSSSS######S...........S####......_.....a.#",
        "S........S######S..........aS####......_..e....#",
        "S......e.S######S...e.......S####...e.._.......#",
        "S........SSSSSSSS...........S####......_.......#",
        "S........D.._...D.....g.....D...D......_.......#",
        "S...P....SSSSSSSS........g..S####....a._.......#",
        "S........S######S...........S####......_....g..#",
        "S........S######S......e....S####..h..._.g.....#",
        "S.a......S######S.h.........S####......_.......#",
        "SSSSSSSSSS######SSSSSSSSSSSSS###################"
      ],
      theme: (x, y) => y < 20 ? {floor: T.grass, ceil: T.sky, pit: T.skypit} : x < 29 ? {floor: T.sewerfloor, ceil: T.ceil, pit: T.sludge} : {floor: T.floor, ceil: T.ceil, pit: T.pit},
      arena: [10, 1, 28, 12], bright: (x, y) => y < 20,
      checkpoints: [
        {x0: 17, y0: 26, x1: 27, y1: 34, px: 17.5, py: 30.5, ang: 0, name: "the sewer hall"},
        {x0: 33, y0: 26, x1: 46, y1: 34, px: 33.5, py: 30.5, ang: 0, name: "the factory"},
        {x0: 30, y0: 16, x1: 46, y1: 18, px: 36.5, py: 18.5, ang: -Math.PI / 2, name: "dream land"},
        {x0: 10, y0: 1, x1: 28, y1: 12, px: 28.5, py: 4.5, ang: Math.PI, name: "the castle"}],
      zones: [
        {test: (x, y) => x >= 33 && y >= 26, say: ["A robot factory. Sirby must be past here somewhere."]},
        {test: (x, y) => y < 20, say: ["Whoa... everything just got super cute.", "STAR PADS bounce you way up. Walk onto one!"], col: "#ffb8e0", song: "Happy to Be Wrong"},
        {test: (x, y) => y < 8 && x >= 30, say: ["That castle up ahead... that's where Sirby is."], col: "#ffb8e0"}],
      decals: {p: {sp: SP.poop, s: .3, talk: ["It's poop. Let's continue on."]}},
      intro: ["KING DOUBLE DEE snatched Sirby. Go get him back!", "Doors open when you walk up to them."],
      songs: {level: "Neon Alley Chase", boss: "Pixelated Fury", win: "Pixel Victory", dream: "Happy to Be Wrong"},
      boss: {name: "KING DOUBLE DEE", sp: SP.kingdd, s: 1.6, hp: 220, proj: "hammer", roar: "roar",
        intro: ["KING DOUBLE DEE!", "He throws hammers. Keep moving!"], down: ["KING DOUBLE DEE IS DOWN!", "The castle gate is open. Go free Sirby!"]},
      helper: {key: "sirby", name: "SIRBY", voice: 720, sfx: "free", flash: "255,200,235",
        lines: ["Hiyo! Hiyo!", "King Double Dee locked me up for eating his cake.", "...Okay, I ate ALL the cakes. Let's go suck up some bots!"]}
    }
  };
  /* build the per-cell lookups for a level. CT: 0 floor, 1 wall, 2 door/gate, 3 pit, 4 cage. FT/CE/PT: floor/ceiling/pit texture. LIP: pit edges (hazard stripes). PAD: star pads. */
  function loadLevel(n) {
    LN = LEVELS[n] ? n : 1; L = LEVELS[LN]; MAP = L.map; MW = MAP[0].length; MH = MAP.length;
    CT = new Uint8Array(MW * MH); WT = []; LIP = new Uint8Array(MW * MH); FT = []; CE = []; PT = []; PAD = new Uint8Array(MW * MH); DEC = [];
    MAP.forEach((row, y) => [...row].forEach((ch, x) => { const i = y * MW + x, th = L.theme(x, y);
      CT[i] = "#MISKQ".includes(ch) ? 1 : ch === "D" || ch === "L" ? 2 : ch === "_" || ch === "f" ? 3 : ch === "C" ? 4 : 0; WT[i] = WALLTEX[ch] || T.brick;
      FT[i] = th.floor; CE[i] = th.ceil; PT[i] = th.pit; if (ch === "J") { PAD[i] = 1; FT[i] = T.pad; }
      const dc = L.decals[ch]; if (dc) { if (dc.floor) FT[i] = dc.floor; DEC.push({x: x + .5, y: y + .5, ch, sp: dc.sp, s: dc.s}); } }));
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (ct(x, y) === 0 || ct(x, y) === 2) LIP[y * MW + x] = (ct(x - 1, y) === 3 ? 1 : 0) | (ct(x + 1, y) === 3 ? 2 : 0) | (ct(x, y - 1) === 3 ? 4 : 0) | (ct(x, y + 1) === 3 ? 8 : 0);
    helperSp = pix(HELPERS16.build(L.helper.key)); bossSp = L.boss.sp;
  }

  /* ---------------- game state ---------------- */
  let G;
  function reset() {
    G = {px: 1.5, py: 1.5, ang: 0, hp: 100, ammo: 60, kills: 0, total: 0, t: 0, cool: 0, flash: 0, hurt: 0, bob: 0, map: false, freed: false, freeT: 0, over: false,
      jz: 0, vz: 0, fall: -1, safe: null, gun: "blaster", owned: {blaster: true}, toasts: [], hint: "", dialog: null, once: {}, check: null, gapJumps: 0, overGap: false, tracers: [],
      doors: {}, enemies: [], items: [], shots: [], booms: [], snow: [], cage: null, boss: null, padHint: 0};
    MAP.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === "P") { G.px = x + .5; G.py = y + .5; }
      if (ch === "D" || ch === "L") G.doors[x + "," + y] = {open: 0, t: 0, locked: ch === "L"};
      if (ch === "e" || ch === "f" || ch === "g" || ch === "w") { const ty = ch === "g" ? "dog" : ch === "w" ? "waddle" : "drone"; G.enemies.push({x: x + .5, y: y + .5, hx: x + .5, hy: y + .5, type: ty, hp: ty === "dog" ? 5 : 3, awake: false, cool: 1 + Math.random() * 2, strafe: Math.random() < .5 ? 1 : -1, st: 0, flash: 0, bob: Math.random() * 6}); G.total++; }
      if (ch === "h" || ch === "a") G.items.push({x: x + .5, y: y + .5, type: ch === "h" ? "health" : "ammo"});
      if (ch === "2") G.items.push({x: x + .5, y: y + .5, type: "scatter"});
      if (ch === "3") G.items.push({x: x + .5, y: y + .5, type: "zapper"});
      if (ch === "B") G.boss = {x: x + .5, y: y + .5, hx: x + .5, hy: y + .5, hp: L.boss.hp, max: L.boss.hp, awake: false, cool: 2, swipe: 0, flash: 0, n: 0, bob: 0, dead: false};
      if (ch === "C") G.cage = {x: x + .5, y: y + .5};
    }));
    G.safe = {x: G.px, y: G.py}; G.check = {px: G.px, py: G.py, ang: 0};
    say(L.intro[0], 6); const g0 = G; setTimeout(() => { if (G === g0 && !G.over && G.t < 9) say(L.intro[1], 5); }, 3000);
  }
  /* on-screen messages: big, sharp, and they stay up long enough to read (at least 3.5 seconds) */
  function say(m, s, col) { if (!G) return; G.toasts = G.toasts.filter(t => t.txt !== m); G.toasts.push({txt: m, t: 0, life: Math.max(3.5, s || 4), col: col || "#ffe680"}); if (G.toasts.length > 3) G.toasts.shift(); }
  const cellCh = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? "#" : MAP[y][x];
  const door = (x, y) => G.doors[x + "," + y];
  function solidFor(x, y, flyer) { const cx = Math.floor(x), cy = Math.floor(y), c = ct(cx, cy);
    if (c === 1) return true; if (c === 2) return door(cx, cy).open < .9; if (c === 4) return !G.freed; if (c === 3) return !flyer && flyer !== undefined; return false; }
  const solid = (x, y) => solidFor(x, y);
  const free = (x, y, r, flyer) => !solidFor(x - r, y - r, flyer) && !solidFor(x + r, y - r, flyer) && !solidFor(x - r, y + r, flyer) && !solidFor(x + r, y + r, flyer);
  function sight(x0, y0, x1, y1) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / .1); for (let i = 1; i < n; i++) { const t = i / n, x = Math.floor(x0 + (x1 - x0) * t), y = Math.floor(y0 + (y1 - y0) * t), c = ct(x, y); if (c === 1 || (c === 2 && door(x, y).open < .5)) return false; } return true; }

  /* ---------------- input ---------------- */
  const keys = {}; let mouseDown = false, locked = false, started = false;
  addEventListener("keydown", e => { const k = e.key.toLowerCase(); if (keys[k]) { if (k === "tab" || k === " ") e.preventDefault(); return; } keys[k] = true;
    if (k === "tab") { e.preventDefault(); G.map = !G.map; } if (k === " ") { e.preventDefault(); jump(); }
    if (k === "e") use(); if (k === "n") say(SFX.toggle() ? "Sound effects on" : "Sound effects off", 3); if (k === "m") say(MUS.toggle() ? "Music on" : "Music off", 3);
    if (k === "q") cycleGun(1); const n = ORDER.findIndex(g => GUNS[g].key === k); if (n >= 0) pickGun(ORDER[n]); });
  addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });
  screen.addEventListener("mousedown", e => { if (!started || G.over) return; if (!locked && screen.requestPointerLock) screen.requestPointerLock(); if (G.dialog) { nextLine(); return; } mouseDown = true; });
  addEventListener("mouseup", () => { mouseDown = false; });
  addEventListener("wheel", e => { if (started && !G.over) cycleGun(e.deltaY > 0 ? 1 : -1); }, {passive: true});
  document.addEventListener("pointerlockchange", () => { locked = document.pointerLockElement === screen; });
  addEventListener("mousemove", e => { if (locked && !G.over && !G.dialog) G.ang += e.movementX * .0028; });
  let SC = 1;
  function fit() { SC = Math.max(1, Math.min(innerWidth / W, innerHeight / H)); const w = Math.round(W * SC), h = Math.round(H * SC);
    screen.width = w; screen.height = h; screen.style.width = w + "px"; screen.style.height = h + "px"; }
  addEventListener("resize", fit); fit();

  function pickGun(g) { if (!started || G.over || !G.owned[g] || G.gun === g) return; G.gun = g; G.cool = Math.max(G.cool, .2); SFX.play("click"); say(GUNS[g].name, 2.5, "#9ff0ff"); }
  function cycleGun(dir) { const own = ORDER.filter(g => G.owned[g]); if (own.length < 2) return; pickGun(own[(own.indexOf(G.gun) + dir + own.length) % own.length]); }
  function jump() { if (!started || G.over || G.dialog || G.fall >= 0 || G.jz > 0) return; G.vz = 4.6; G.jz = .001; SFX.play("jump"); }
  function use() {
    if (!started || G.over) return;
    if (G.dialog) { nextLine(); return; }
    const fx = G.px + Math.cos(G.ang) * 1.1, fy = G.py + Math.sin(G.ang) * 1.1, cx = Math.floor(fx), cy = Math.floor(fy);
    if (ct(cx, cy) === 2) { const d = door(cx, cy); if (d.locked) { say("Locked tight. Beat " + L.boss.name + " to open it.", 4, "#ff9a9a"); return; } if (d.open < .1) SFX.play("door"); d.t = 5; return; }
    if (G.cage && !G.freed && Math.hypot(G.cage.x - G.px, G.cage.y - G.py) < 1.6) {
      const hp = L.helper; G.freed = true; G.freeT = 0; G.toasts = []; SFX.play(hp.sfx); setTimeout(() => SFX.play("win"), 400); MUS.play(L.songs.win, false);
      talk(hp.name, helperSp.cv, hp.voice, hp.lines, () => finish(true));
    }
  }
  /* old-school talking: the words type out with a "blem blem blep" beep and the speaker's head bobs */
  const CPS = 28;
  function talk(who, face, voice, lines, done, top) { mouseDown = false; G.dialog = {who, face, voice, lines, done, top, i: 0, t: 0, shown: 0}; }
  const typed = D => D.shown >= D.lines[D.i].length;
  function nextLine() { const D = G.dialog; if (!D || D.t < .25) return;
    if (!typed(D)) { D.t = D.lines[D.i].length / CPS; D.shown = D.lines[D.i].length; return; }
    D.i++; D.t = 0; D.shown = 0; SFX.play("click"); if (D.i >= D.lines.length) { G.dialog = null; if (D.done) D.done(); } }
  function tickDialog(dt) { const D = G.dialog; D.t += dt; const line = D.lines[D.i], n = Math.min(line.length, Math.floor(D.t * CPS));
    for (let k = D.shown; k < n; k++) if (k % 2 === 0 && line[k] !== " ") SFX.play("blip", D.voice * (.85 + Math.random() * .3));
    D.shown = n; if (typed(D) && D.t > line.length / CPS + 4.5) nextLine(); }

  /* ---------------- update ---------------- */
  function update(dt) {
    G.t += dt; G.flash = Math.max(0, G.flash - dt); G.hurt = Math.max(0, G.hurt - dt); G.cool -= dt;
    G.toasts.forEach(t => t.t += dt); G.toasts = G.toasts.filter(t => t.t < t.life);
    if (G.dialog) { tickDialog(dt); if (G.freed) G.freeT += dt; return; }   // the world waits while someone is talking
    if (keys.arrowleft) G.ang -= 2.6 * dt; if (keys.arrowright) G.ang += 2.6 * dt;
    // falling into a pit: drop, then come back at the last safe spot
    if (G.fall >= 0) { G.fall += dt; if (G.fall > .8) { G.fall = -1; G.px = G.safe.x; G.py = G.safe.y; G.jz = 0; G.vz = 0; say("You fell in! -10 health. Jump with SPACE.", 4, "#ff9a9a"); hurt(10); } return; }
    // jumping
    if (G.jz > 0) { G.vz -= 12.5 * dt; G.jz += G.vz * dt; if (ct(Math.floor(G.px), Math.floor(G.py)) === 3) G.overGap = true;
      if (G.jz <= 0) { G.jz = 0; G.vz = 0; SFX.play("land"); if (G.overGap && ct(Math.floor(G.px), Math.floor(G.py)) !== 3) { G.gapJumps++; if (G.bounced) G.padHint++; } G.overGap = false; G.bounced = false; } }
    const sp = (keys.shift ? 4.6 : 3) * dt, ca = Math.cos(G.ang), sa = Math.sin(G.ang);
    let mx = 0, my = 0; if (keys.w || keys.arrowup) { mx += ca; my += sa; } if (keys.s || keys.arrowdown) { mx -= ca; my -= sa; } if (keys.a) { mx += sa; my -= ca; } if (keys.d) { mx -= sa; my += ca; }
    const ml = Math.hypot(mx, my); if (ml) { mx = mx / ml * sp; my = my / ml * sp; if (free(G.px + mx, G.py, .22)) G.px += mx; if (free(G.px, G.py + my, .22)) G.py += my; if (G.jz === 0) G.bob += dt * (keys.shift ? 12 : 9); }
    const ncx = Math.floor(G.px), ncy = Math.floor(G.py);
    const overPit = [[-.12, -.12], [.12, -.12], [-.12, .12], [.12, .12]].every(([ox, oy]) => ct(Math.floor(G.px + ox), Math.floor(G.py + oy)) === 3);
    if (G.jz === 0) { if (overPit) { G.fall = 0; SFX.play("fall"); return; } if (ct(ncx, ncy) === 0) G.safe = {x: ncx + .5, y: ncy + .5}; }
    // hint before a gap: shown the whole time you're near one
    let nearPit = false; for (let y = ncy - 2; y <= ncy + 2 && !nearPit; y++) for (let x = ncx - 2; x <= ncx + 2; x++) if (ct(x, y) === 3 && Math.hypot(x + .5 - G.px, y + .5 - G.py) < 2.2) { nearPit = true; break; }
    let nearPad = false; if (nearPit) for (let y = ncy - 3; y <= ncy + 3 && !nearPad; y++) for (let x = ncx - 3; x <= ncx + 3; x++) if (x >= 0 && y >= 0 && x < MW && y < MH && PAD[y * MW + x]) { nearPad = true; break; }
    G.hint = nearPad ? (G.padHint < 2 ? "WALK ONTO A STAR PAD TO BOUNCE ACROSS" : "") : nearPit && G.gapJumps < 3 ? "PRESS  SPACE  TO JUMP OVER THE GAP" : "";   // after 3 good jumps you know how
    // one-time story beats and checkpoints
    L.zones.forEach((z, i) => { if (!G.once["z" + i] && z.test(ncx, ncy)) { G.once["z" + i] = 1; z.say.forEach(m => say(m, 6, z.col || "#9ff0ff")); if (z.song) MUS.play(z.song, true); } });
    // things on the floor your bot comments on (yellow snow, poop...): the first time one is in front of you and in sight
    for (const dk of DEC) { if (G.once["d" + dk.ch]) continue; const dx = dk.x - G.px, dy = dk.y - G.py, d = Math.hypot(dx, dy);
      if (d < 3.2 && d > .3 && (dx * ca + dy * sa) / d > .8 && sight(G.px, G.py, dk.x, dk.y)) { G.once["d" + dk.ch] = 1; talk("YOU", heroFace, 560, L.decals[dk.ch].talk, null, true); return; } }
    // star pads: walk on one and it launches you way up (over gaps a normal jump can't make)
    if (G.jz === 0 && PAD[ncy * MW + ncx]) { G.vz = 8; G.jz = .001; G.bounced = true; SFX.play("boing"); }
    L.checkpoints.forEach((c, i) => { if (ncx >= c.x0 && ncx <= c.x1 && ncy >= c.y0 && ncy <= c.y1 && !G.once["cp" + i]) { G.once["cp" + i] = 1; G.check = c; SFX.play("check"); say("Checkpoint: " + c.name, 4, "#5df2a4"); } });
    // doors: open when you walk up (or press E), close a few seconds after you leave. The boss gate stays shut until he's beaten.
    for (const k in G.doors) { const d = G.doors[k], [x, y] = k.split(",").map(Number), near = Math.hypot(x + .5 - G.px, y + .5 - G.py) < 1.5;
      if (d.locked) { if (near && !G.once.gateMsg) { G.once.gateMsg = 1; say("Locked. Beat " + L.boss.name + " to open it.", 5, "#ff9a9a"); } continue; }
      if (near && d.open < .05 && d.t <= 0) SFX.play("door"); if (near) d.t = Math.max(d.t, 3); d.t -= dt;
      const inside = Math.floor(G.px) === x && Math.floor(G.py) === y || G.enemies.some(e => Math.floor(e.x) === x && Math.floor(e.y) === y);
      d.open = Math.max(0, Math.min(1, d.open + (d.t > 0 || inside ? 1.6 : -1.2) * dt)); }
    if ((mouseDown || keys.f || keys.control) && G.cool <= 0) fire();
    // enemies
    for (const e of G.enemies) {
      e.flash = Math.max(0, e.flash - dt); e.bob += dt; const dx = G.px - e.x, dy = G.py - e.y, d = Math.hypot(dx, dy), see = d < 13 && sight(e.x, e.y, G.px, G.py);
      if (!e.awake && see) e.awake = true; if (!e.awake) continue;
      if (e.type === "waddle") { const ux = dx / d, uy = dy / d, v = 1.7 * dt, r = SP.waddle.r; e.cool -= dt;
        if (d > .7) { if (free(e.x + ux * v, e.y, r, false)) e.x += ux * v; if (free(e.x, e.y + uy * v, r, false)) e.y += uy * v; }
        else if (e.cool <= 0 && G.jz < .4) { e.cool = 1; hurt(8); SFX.play("thud"); } continue; }
      e.st -= dt; if (e.st <= 0) { e.st = 1.2 + Math.random() * 1.5; e.strafe = -e.strafe; }
      const fly = e.type === "drone", spd = (fly ? 1.4 : 2.3) * dt, want = d > 4.5 ? 1 : d < 2.6 ? -1 : 0, ux = dx / d, uy = dy / d;
      const vx = (ux * want + -uy * e.strafe * .7) * spd, vy = (uy * want + ux * e.strafe * .7) * spd, r = SP[e.type].r;
      if (free(e.x + vx, e.y, r, fly)) e.x += vx; else e.strafe = -e.strafe; if (free(e.x, e.y + vy, r, fly)) e.y += vy; else e.strafe = -e.strafe;
      e.cool -= dt;
      if (see && e.cool <= 0) {
        const a = Math.atan2(dy, dx);
        if (fly) { e.cool = 1.6 + Math.random() * 1.1; G.shots.push({x: e.x, y: e.y, vx: Math.cos(a) * 4.2, vy: Math.sin(a) * 4.2, dmg: 10, sp: SP.shot, z: .5}); SFX.play("eshot"); }
        else { e.cool = 1.3 + Math.random() * .7; for (let k = 0; k < 2; k++) setTimeout(() => { if (G.enemies.includes(e)) G.shots.push({x: e.x, y: e.y, vx: Math.cos(a) * 8, vy: Math.sin(a) * 8, dmg: 7, sp: SP.laser, z: .55}); SFX.play("laser"); }, k * 140); }
      }
    }
    updateBoss(dt);
    for (let i = G.shots.length - 1; i >= 0; i--) { const s = G.shots[i]; s.x += s.vx * dt; s.y += s.vy * dt;
      if (solid(s.x, s.y)) { G.shots.splice(i, 1); continue; }
      if (Math.hypot(s.x - G.px, s.y - G.py) < .3) { G.shots.splice(i, 1); hurt(s.dmg); } }
    for (let i = G.snow.length - 1; i >= 0; i--) { const s = G.snow[i]; s.x += s.vx * dt; s.y += s.vy * dt; s.vz -= 6 * dt * 2; s.z += s.vz * dt;
      const hitP = Math.hypot(s.x - G.px, s.y - G.py) < .45 && Math.abs(s.z - (G.jz + .45)) < .55;
      const ham = s.kind === "hammer", fx = ham ? "dust" : "snow";
      if (hitP) { G.snow.splice(i, 1); hurt(s.dmg); G.booms.push({x: s.x, y: s.y, t: 0, [fx]: true, z: s.z}); SFX.play(ham ? "thud" : "splat"); say(ham ? "BONK! Hammer to the head!" : "SPLAT! Snowball to the face!", 3.5, ham ? "#ffd08a" : "#cfeeff"); continue; }
      if (s.z <= 0 || solid(s.x, s.y)) { G.snow.splice(i, 1); const bx = s.x - s.vx * dt, by = s.y - s.vy * dt; G.booms.push({x: bx, y: by, t: 0, [fx]: true, z: Math.max(0, s.z)}); SFX.play(ham ? "thud" : "splat");
        // 2026-11-28: missed snowballs/hammers drop ammo every so often (always when you're running low) so you never have to run back through the level
        const ammoOut = G.items.filter(it => it.drop).length;
        if (ammoOut < 3 && !solid(bx, by) && inArena(Math.floor(bx), Math.floor(by)) && (G.ammo < 25 || Math.random() < .3)) G.items.push({x: bx, y: by, type: "ammo", drop: true}); } }
    for (let i = G.tracers.length - 1; i >= 0; i--) { const t = G.tracers[i], st = Math.hypot(t.vx, t.vy) * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.left -= st;
      if (t.left <= 0) { G.tracers.splice(i, 1); G.booms.push({x: t.x, y: t.y, t: .24, z: .38, spark: true}); } }
    for (let i = G.booms.length - 1; i >= 0; i--) { G.booms[i].t += dt; if (G.booms[i].t > .45) G.booms.splice(i, 1); }
    for (let i = G.items.length - 1; i >= 0; i--) { const it = G.items[i]; if (Math.hypot(it.x - G.px, it.y - G.py) > .55 || G.jz > .3) continue;
      if (it.type === "health") { if (G.hp >= 100) continue; G.hp = Math.min(100, G.hp + 25); say("+25 health", 3.5, "#ff9aaa"); SFX.play("pick"); }
      else if (it.type === "ammo") { G.ammo += 20; say("+20 ammo", 3.5); SFX.play("pick"); }
      else { G.owned[it.type] = true; G.gun = it.type; G.ammo += 30; SFX.play("gun");
        say("You found the " + GUNS[it.type].name + "!", 6, "#9ff0ff"); say("Press " + GUNS[it.type].key + " to use it, 1 for the blaster, or roll the mouse wheel.", 6, "#9ff0ff"); }
      G.items.splice(i, 1); }
    if (G.cage && !G.freed && G.boss.dead && Math.hypot(G.cage.x - G.px, G.cage.y - G.py) < 1.8) G.hint = "PRESS  E  TO FREE " + L.helper.name;
  }
  function updateBoss(dt) {
    const B = G.boss; if (!B || B.dead) return;
    B.flash = Math.max(0, B.flash - dt); B.swipe -= dt;
    const dx = G.px - B.x, dy = G.py - B.y, d = Math.hypot(dx, dy), see = sight(B.x, B.y, G.px, G.py);
    if (!B.awake) { if (inArena(Math.floor(G.px), Math.floor(G.py)) && see) { B.awake = true; B.cool = 1.6; SFX.play(L.boss.roar); MUS.play(L.songs.boss, true);
      L.boss.intro.forEach(m => say(m, 6, "#ff9a9a")); } return; }
    const angry = B.hp < B.max / 2; if (angry && !B.angry) { B.angry = true; SFX.play(L.boss.roar); say(L.boss.name + " IS MAD NOW!", 4, "#ff9a9a"); }
    B.bob += dt * (angry ? 9 : 6);
    const spd = (angry ? 1.6 : 1.05) * dt, ux = dx / d, uy = dy / d;
    if (d > 2.2) { const nx = B.x + ux * spd, ny = B.y + uy * spd; if (inArena(Math.floor(nx), Math.floor(B.y)) && free(nx, B.y, .6)) B.x = nx; if (inArena(Math.floor(B.x), Math.floor(ny)) && free(B.x, ny, .6)) B.y = ny; }
    if (d < 1.5 && B.swipe <= 0) { B.swipe = 1.4; hurt(18); SFX.play("bosshit"); say("SWIPE! Back off from the big guy!", 3.5, "#ff9a9a");
      const kx = G.px + ux * .8, ky = G.py + uy * .8; if (free(kx, ky, .22)) { G.px = kx; G.py = ky; } }
    B.cool -= dt;
    if (B.cool <= 0 && see) { B.n++; B.cool = angry ? 1.15 : 1.75; SFX.play(L.boss.proj === "hammer" ? "whoosh" : "throw");
      const spread = B.n % 3 === 0 ? [-.22, 0, .22] : [0];
      spread.forEach(o => { const a = Math.atan2(dy, dx) + o, v = 5.5, T2 = Math.max(.25, d / v), z0 = 1.25;
        G.snow.push({x: B.x + ux * .5, y: B.y + uy * .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: z0, vz: (.45 - z0 + 6 * T2 * T2) / T2, dmg: L.boss.proj === "hammer" ? 14 : 12, kind: L.boss.proj}); }); }
  }
  function hurt(n) { if (G.over) return; G.hp -= n; G.hurt = .35; SFX.play("hurt"); if (G.hp <= 0) { G.hp = 0; finish(false); } }

  /* one ray through the map: sets cDist (perpendicular to the camera plane when rd isn't unit), cTex, cU, cSide */
  let cDist = 30, cTex = T.brick, cU = 0, cSide = 0;
  function cast(ox, oy, rdx, rdy) {
    let mx = Math.floor(ox), my = Math.floor(oy); const ddx = Math.abs(1 / rdx), ddy = Math.abs(1 / rdy), sx = rdx < 0 ? -1 : 1, sy = rdy < 0 ? -1 : 1;
    let sdx = (rdx < 0 ? ox - mx : mx + 1 - ox) * ddx, sdy = (rdy < 0 ? oy - my : my + 1 - oy) * ddy, side = 0;
    cDist = 30; cTex = T.brick; cU = 0; cSide = 0;
    for (let step = 0; step < 80; step++) {
      if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; }
      const c = ct(mx, my); if (c === 0 || c === 3 || c === 4) continue;
      if (c === 2) {
        const dr = door(mx, my); let t, hit;
        if (side === 0) { t = (mx + .5 - ox) / rdx; hit = oy + t * rdy; if (Math.floor(hit) !== my) continue; }
        else { t = (my + .5 - oy) / rdy; hit = ox + t * rdx; if (Math.floor(hit) !== mx) continue; }
        const fr = hit - Math.floor(hit); if (fr < dr.open) continue;
        cDist = t; cTex = cellCh(mx, my) === "L" ? (dr.locked ? T.gate : T.gateOpen) : T.door; cU = fr - dr.open; cSide = side; return;
      }
      cDist = side === 0 ? sdx - ddx : sdy - ddy; cTex = WT[my * MW + mx]; cSide = side;
      let u = side === 0 ? oy + cDist * rdy : ox + cDist * rdx; u -= Math.floor(u);
      if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) u = 1 - u; cU = u; return;
    }
  }
  function fire() {
    const gn = GUNS[G.gun];
    if (G.ammo < gn.ammo) { G.cool = .3; SFX.play("click"); if (!G.toasts.some(t => t.txt.startsWith("Out of ammo"))) say("Out of ammo! Find a green battery.", 4, "#ff9a9a"); return; }
    G.ammo -= gn.ammo; G.cool = gn.cool; G.flash = .07; SFX.play(gn.sfx);
    const targets = G.enemies.slice(); if (G.boss && G.boss.awake && !G.boss.dead) targets.push(G.boss);
    for (let k = 0; k < gn.rays; k++) {
      const a = G.ang + (gn.rays > 1 ? (k / (gn.rays - 1) - .5) * gn.spread : 0) + (Math.random() - .5) * gn.jitter, ca = Math.cos(a), sa = Math.sin(a);
      cast(G.px, G.py, ca, sa); let best = null, bd = cDist;
      for (const e of targets) { if (e.hp <= 0) continue; const rx = e.x - G.px, ry = e.y - G.py, depth = rx * ca + ry * sa, side = -rx * sa + ry * ca, r = e === G.boss ? SP.boss.r : SP[e.type].r;
        if (depth > 0 && depth < bd && Math.abs(side) < r + .05) { bd = depth; best = e; } }
      if (best) damage(best, gn.dmg);
      G.tracers.push({x: G.px + ca * .3, y: G.py + sa * .3, vx: ca * gn.tv, vy: sa * gn.tv, left: Math.max(.1, bd - .4), sp: SP[gn.tr], hit: !!best});   // you can see every shot fly
    }
    G.enemies.forEach(e => { if (Math.hypot(e.x - G.px, e.y - G.py) < 5) e.awake = true; });   // the noise wakes up anything close by
  }
  function damage(e, n) {
    if (e === G.boss) { const B = e; if (B.dead) return; B.hp -= n; B.flash = .05; SFX.play("bosshit");
      if (B.hp <= 0) { B.hp = 0; B.dead = true; G.kills++; for (let k = 0; k < 6; k++) setTimeout(() => { G.booms.push({x: B.x + (Math.random() - .5), y: B.y + (Math.random() - .5), t: 0, z: Math.random() * .8, big: true}); SFX.play("boom"); }, k * 160);
        const gate = Object.values(G.doors).find(d => d.locked); if (gate) { gate.locked = false; gate.t = 1e9; }
        G.items.push({x: B.x, y: B.y, type: "health"}); MUS.play(L.songs.dream || L.songs.level, true);
        L.boss.down.forEach(m => say(m, 6, "#5df2a4")); }
      return; }
    e.hp -= n; e.flash = .12; e.awake = true; SFX.play("hit");
    if (e.hp <= 0) { G.enemies.splice(G.enemies.indexOf(e), 1); G.kills++; G.booms.push({x: e.x, y: e.y, t: 0, z: e.type === "drone" ? .4 : .2}); SFX.play("boom"); if (Math.random() < .35) G.items.push({x: e.x, y: e.y, type: "ammo"}); }
  }
  function finish(won) {
    G.over = true; mouseDown = false; if (document.exitPointerLock) document.exitPointerLock();
    const st = `Kills ${G.kills} / ${G.total + 1} &middot; Time ${Math.floor(G.t / 60)}:${String(Math.floor(G.t % 60)).padStart(2, "0")} &middot; Health ${G.hp}%`;
    if (won) { markDone(LN); $("won-title").textContent = L.helper.name + " RESCUED!"; $("won-sub").textContent = L.helperName + " joined your team!"; $("next").hidden = !LEVELS[LN + 1];
      $("won-stats").innerHTML = st; $("won").hidden = false; } else { $("dead-stats").innerHTML = st; $("dead").hidden = false; MUS.stop(); }
  }

  /* ---------------- render ---------------- */
  const shade = (c, f) => { const r = Math.min(255, (c & 255) * f), g = Math.min(255, ((c >> 8) & 255) * f), b = Math.min(255, ((c >> 16) & 255) * f); return 0xff000000 | (b << 16) | (g << 8) | r; };
  let fogMin = .18, fogFar = 11;                                   // dream land is bright and sunny: much lighter fog there
  const fog = d => Math.max(fogMin, Math.min(1, 1.15 - d / fogFar));
  const STRIPE_Y = 0xff2ac2ff, STRIPE_K = 0xff1a1a1a;
  let bossScr = null;
  function render() {
    const dirX = Math.cos(G.ang), dirY = Math.sin(G.ang), plX = -dirY * .66, plY = dirX * .66, half = VH / 2;
    const bright = L.bright && L.bright(G.px, G.py); fogMin = bright ? .62 : .18; fogFar = bright ? 26 : 11;
    const eye = G.fall >= 0 ? Math.max(.06, .5 - G.fall * .9) : Math.min(.9, .5 + G.jz * .42);
    const rx0 = dirX - plX, ry0 = dirY - plY;
    // floor (with pits and yellow/black hazard stripes on their edges)
    for (let y = Math.floor(half) + 1; y < VH; y++) {
      const rowD = eye * VH / (y - half), f = fog(rowD), stx = rowD * 2 * plX / W, sty = rowD * 2 * plY / W;
      let fx = G.px + rowD * rx0, fy = G.py + rowD * ry0; const yo = y * W;
      for (let x = 0; x < W; x++, fx += stx, fy += sty) {
        const cx = fx | 0, cy = fy | 0, ux = fx - cx, uy = fy - cy, ti = ((uy * TEX) & 63) * TEX + ((ux * TEX) & 63), ci = cy * MW + cx;
        if (cx < 0 || cy < 0 || cx >= MW || cy >= MH) { buf[yo + x] = 0xff000000; continue; }
        let c;
        if (CT[ci] === 3) c = shade(PT[ci][ti], .55 + .2 * Math.sin(G.t * 2 + cx));
        else { const lp = LIP[ci];
          if (lp && ((lp & 1 && ux < .09) || (lp & 2 && ux > .91) || (lp & 4 && uy < .09) || (lp & 8 && uy > .91))) c = (((fx + fy) * 6) | 0) & 1 ? STRIPE_Y : STRIPE_K;
          else c = FT[ci][ti]; }
        buf[yo + x] = shade(c, f);
      }
    }
    // ceiling
    for (let y = 0; y < half; y++) {
      const rowD = (1 - eye) * VH / (half - y), f = fog(rowD) * .9, stx = rowD * 2 * plX / W, sty = rowD * 2 * plY / W;
      let fx = G.px + rowD * rx0, fy = G.py + rowD * ry0; const yo = y * W;
      for (let x = 0; x < W; x++, fx += stx, fy += sty) { const cx = fx | 0, cy = fy | 0, ti = (((fy - cy) * TEX) & 63) * TEX + (((fx - cx) * TEX) & 63);
        buf[yo + x] = cx < 0 || cy < 0 || cx >= MW || cy >= MH ? 0xff000000 : shade(CE[cy * MW + cx][ti], f); }
    }
    // walls
    for (let x = 0; x < W; x++) {
      const camX = 2 * x / W - 1; cast(G.px, G.py, dirX + plX * camX, dirY + plY * camX);
      zbuf[x] = cDist;
      const lh = VH / cDist, top = half - (1 - eye) * lh, bot = half + eye * lh, tx = Math.min(63, (cU * TEX) | 0), f = fog(cDist) * (cSide ? .78 : 1);
      for (let y = Math.max(0, Math.floor(top)); y < Math.min(VH, Math.ceil(bot)); y++) { const ty = Math.max(0, Math.min(63, (((y - top) / lh) * TEX) | 0)); buf[y * W + x] = shade(cTex[ty * TEX + tx], f); }
    }
    // sprites, far to near
    const invDet = 1 / (plX * dirY - dirX * plY), list = [];
    G.items.forEach(it => { const gunPick = it.type === "scatter" || it.type === "zapper"; list.push({x: it.x, y: it.y, sp: gunPick ? SP[it.type + "Gun"] : SP[it.type], s: gunPick ? .28 : .32, z: gunPick ? .15 + Math.sin(G.t * 3) * .05 : 0}); });
    G.enemies.forEach(e => list.push({x: e.x, y: e.y, sp: SP[e.type], s: e.type === "drone" ? .62 : e.type === "waddle" ? .72 : .95, z: e.type === "drone" ? .28 + Math.sin(e.bob * 3) * .05 : e.type === "waddle" ? Math.abs(Math.sin(e.bob * 6)) * .04 : 0, flash: e.flash > 0}));
    const B = G.boss; if (B && !B.dead) list.push({x: B.x, y: B.y, sp: bossSp, s: L.boss.s, z: Math.abs(Math.sin(B.bob)) * .05, glow: B.flash > 0, boss: true});
    G.shots.forEach(s => list.push({x: s.x, y: s.y, sp: s.sp, s: .18, z: s.z}));
    G.snow.forEach(s => list.push(s.kind === "hammer" ? {x: s.x, y: s.y, sp: SP.hammer[Math.floor(G.t * 14) & 3], s: .34, z: s.z - .17} : {x: s.x, y: s.y, sp: SP.snowball, s: .26, z: s.z - .13}));
    G.booms.forEach(b => list.push({x: b.x, y: b.y, sp: (b.snow ? SP.splat : b.dust ? SP.dust : SP.boom)[Math.min(3, Math.floor(b.t / .12))], s: b.big ? 1.2 : b.snow || b.dust ? .4 : b.spark ? .16 : .7, z: b.z || 0}));
    DEC.forEach(p => list.push({x: p.x, y: p.y, sp: p.sp, s: p.s, z: 0}));
    G.tracers.forEach(t => list.push({x: t.x, y: t.y, sp: t.sp, s: .09, z: .4}));
    const talking = G.dialog && G.dialog.face === helperSp.cv && !typed(G.dialog);
    if (G.cage) { list.push({x: G.cage.x, y: G.cage.y, sp: helperSp, s: .9, z: talking ? Math.abs(Math.sin(G.dialog.t * 14)) * .04 : 0});
      if (!G.freed || G.freeT < 1) list.push({x: G.cage.x - Math.cos(G.ang) * .02, y: G.cage.y - Math.sin(G.ang) * .02, sp: cageSp, s: 1, z: G.freed ? G.freeT * 1.2 : 0}); }
    list.forEach(o => { const rx = o.x - G.px, ry = o.y - G.py; o.tx = invDet * (dirY * rx - dirX * ry); o.ty = invDet * (-plY * rx + plX * ry); });
    list.sort((a, b) => b.ty - a.ty);
    bossScr = null;
    for (const o of list) {
      if (o.ty <= .1) continue;
      const sp = o.sp, scr = (W / 2) * (1 + o.tx / o.ty), unit = VH / o.ty, sh = unit * o.s, sw = sh * sp.w / sp.h;
      const bottom = half + eye * unit - o.z * unit, topY = bottom - sh, left = scr - sw / 2, f = fog(o.ty);
      const x0 = Math.max(0, Math.floor(left)), x1 = Math.min(W, Math.ceil(left + sw)), y0 = Math.max(0, Math.floor(topY)), y1 = Math.min(VH, Math.ceil(bottom));
      if (o.boss) { const cxs = Math.max(0, Math.min(W - 1, Math.round(scr))); if (x1 > 0 && x0 < W && o.ty < zbuf[cxs] + .5) bossScr = {x: scr, y: topY, w: sw}; }
      for (let x = x0; x < x1; x++) { if (o.ty >= zbuf[x]) continue; const tx = Math.min(sp.w - 1, ((x - left) / sw * sp.w) | 0);
        for (let y = y0; y < y1; y++) { const ty = Math.min(sp.h - 1, ((y - topY) / sh * sp.h) | 0), c = sp.p[ty * sp.w + tx]; if ((c >>> 24) < 128) continue; buf[y * W + x] = o.flash ? 0xffffffff : o.glow ? shade(c, Math.min(1.6, f * 1.5)) : shade(c, f); } }
    }
    fctx.putImageData(img, 0, 0);
    // the gun, with bob and recoil
    const gv = GUNVIEW[G.gun], bx = Math.cos(G.bob) * 4, by = Math.abs(Math.sin(G.bob)) * 4 + (G.flash > 0 ? 5 : 0) + (G.jz > 0 ? 6 : 0);
    if (!G.dialog) { if (G.flash > 0) fctx.drawImage(flashCv, W / 2 - 20 + bx, VH - 92 + by); fctx.drawImage(gv, W / 2 - 48 + bx, VH - 66 + by); }
    // crosshair
    fctx.fillStyle = "rgba(255,255,255,.75)"; fctx.fillRect(W / 2 - 1, half - 5, 2, 3); fctx.fillRect(W / 2 - 1, half + 3, 2, 3); fctx.fillRect(W / 2 - 5, half - 1, 3, 2); fctx.fillRect(W / 2 + 3, half - 1, 3, 2);
    if (G.hurt > 0) { fctx.fillStyle = `rgba(255,30,40,${G.hurt * .9})`; fctx.fillRect(0, 0, W, VH); }
    if (G.fall >= 0) { fctx.fillStyle = `rgba(0,0,0,${Math.min(1, G.fall * 1.4)})`; fctx.fillRect(0, 0, W, VH); }
    if (G.freed && G.freeT < .6) { fctx.fillStyle = `rgba(${L.helper.flash},${.6 - G.freeT})`; fctx.fillRect(0, 0, W, VH); }
    hud(); if (G.map) minimap();
    sctx.imageSmoothingEnabled = false; sctx.drawImage(frame, 0, 0, screen.width, screen.height);
    overlayText();
  }
  /* sharp text on top of the pixel picture */
  function outlined(txt, x, y, size, col, align) {
    sctx.font = `800 ${size}px system-ui, "Segoe UI", sans-serif`; sctx.textAlign = align || "center"; sctx.textBaseline = "middle";
    sctx.lineJoin = "round"; sctx.lineWidth = Math.max(3, size * .2); sctx.strokeStyle = "rgba(0,0,0,.9)"; sctx.strokeText(txt, x, y); sctx.fillStyle = col; sctx.fillText(txt, x, y);
  }
  function wrap(txt, maxW) { const words = txt.split(" "), lines = []; let line = ""; words.forEach(w => { const t = line ? line + " " + w : w; if (sctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }); if (line) lines.push(line); return lines; }
  function overlayText() {
    const S = SC, fs = Math.round(Math.max(18, Math.min(40, S * 7.5))), B = G.boss, bossFight = B && B.awake && !B.dead;
    // messages: across the top, or (during the boss fight, so they never cover him) low on the screen
    if (!(G.dialog && G.dialog.top)) G.toasts.forEach((t, i) => { sctx.globalAlpha = Math.min(1, t.t * 6, (t.life - t.t) * 2);
      const y = (14 + i * 13) * S; outlined(t.txt, screen.width / 2, y, fs, t.col); }); sctx.globalAlpha = 1;
    // jump / use hint, pulsing, near the top (under the messages)
    if (G.hint && !G.dialog && G.fall < 0) { const p = .75 + .25 * Math.sin(G.t * 6); sctx.globalAlpha = p; outlined(G.hint, screen.width / 2, (16 + G.toasts.length * 13) * S, Math.round(fs * 1.1), "#ffffff"); sctx.globalAlpha = 1; }
    // boss name and health bar sitting just above his head (never across his face); pinned to the top edge when his head is off screen
    if (bossFight && !G.dialog) {                        // name + health bar pinned at the bottom of the view, over the gun, so it never covers him
      const x = screen.width / 2, bw = 180 * S, bh = Math.max(10, 6 * S), y = (VH - 10) * S;
      outlined(L.boss.name, x, y - 11 * S, Math.round(fs * .95), "#ff9a9a");
      sctx.fillStyle = "rgba(0,0,0,.85)"; sctx.fillRect(x - bw / 2 - 3, y - bh / 2 - 3, bw + 6, bh + 6);
      sctx.fillStyle = "#4a1020"; sctx.fillRect(x - bw / 2, y - bh / 2, bw, bh); sctx.fillStyle = B.angry ? "#ff3040" : "#ff7a3a"; sctx.fillRect(x - bw / 2, y - bh / 2, bw * B.hp / B.max, bh);
    }
    // talking: a dialog box with a portrait that bobs while the words type out
    const D = G.dialog; if (D) {
      const bx = 10 * S, by = (D.top ? 6 : VH - 62) * S, bw = screen.width - 20 * S, bh = 56 * S, busy = !typed(D), bob = busy ? Math.round(Math.abs(Math.sin(D.t * 14)) * 3) * S : 0;
      sctx.fillStyle = "rgba(8,12,24,.92)"; sctx.fillRect(bx, by, bw, bh); sctx.strokeStyle = "#5ab8ff"; sctx.lineWidth = Math.max(2, S); sctx.strokeRect(bx, by, bw, bh);
      sctx.imageSmoothingEnabled = false; const fw = 48 * S, fh = fw * D.face.height / D.face.width; sctx.drawImage(D.face, bx + 4 * S, by + 4 * S + (48 * S - fh) / 2 - bob, fw, fh);
      outlined(D.who, bx + 58 * S, by + 10 * S, Math.round(fs * .8), "#9ff0ff", "left");
      sctx.font = `700 ${fs}px system-ui, "Segoe UI", sans-serif`; const full = wrap("\u201c" + D.lines[D.i] + "\u201d", bw - 66 * S);
      let left = D.shown + 1; full.forEach((l, i) => { const part = l.slice(0, Math.max(0, left)); left -= l.length + 1; if (part) outlined(part, bx + 58 * S, by + (24 + i * 11) * S, fs, "#ffffff", "left"); });
      if (!busy) outlined("click or press E", bx + bw - 6 * S, by + bh - 6 * S, Math.round(fs * .55), "#8a93a6", "right");
    }
  }
  function hud() {
    const y = VH; fctx.fillStyle = "#2a2e38"; fctx.fillRect(0, y, W, HUD); fctx.fillStyle = "#4a505e"; fctx.fillRect(0, y, W, 2); fctx.fillStyle = "#16181d"; fctx.fillRect(0, H - 2, W, 2);
    const box = (x, w, label, val, col) => { fctx.fillStyle = "#1a1d24"; fctx.fillRect(x, y + 4, w, HUD - 8); fctx.fillStyle = "#8a93a6"; fctx.font = "bold 7px monospace"; fctx.textAlign = "center"; fctx.fillText(label, x + w / 2, y + 26);
      fctx.font = "bold 14px monospace"; fctx.fillStyle = col; fctx.fillText(val, x + w / 2, y + 18); };
    box(4, 54, "HEALTH", G.hp + "%", G.hp > 30 ? "#ff5a6a" : "#ff2030"); box(61, 48, "AMMO", String(G.ammo), "#ffc857");
    // owned guns: 1 2 3
    fctx.fillStyle = "#1a1d24"; fctx.fillRect(112, y + 4, 30, HUD - 8); fctx.font = "bold 8px monospace";
    ORDER.forEach((g, i) => { fctx.fillStyle = G.gun === g ? "#ffe680" : G.owned[g] ? "#c8d2ea" : "#3a3f4a"; fctx.fillText(GUNS[g].key, 119 + i * 8, y + 16); }); fctx.fillStyle = "#8a93a6"; fctx.font = "bold 7px monospace"; fctx.fillText("GUNS", 127, y + 26);
    box(W - 122, 52, "KILLS", G.kills + "/" + (G.total + 1), "#5df2a4");
    fctx.fillStyle = "#1a1d24"; fctx.fillRect(W - 66, y + 4, 62, HUD - 8); fctx.fillStyle = "#8a93a6"; fctx.font = "bold 7px monospace"; fctx.fillText("RESCUE", W - 35, y + 26);
    fctx.drawImage(helperSp.cv, W - 50, y + 3, 20, 20); if (G.freed) { fctx.fillStyle = "#5df2a4"; fctx.fillText("FREED", W - 35, y + 14); }
    // your bot's face: yellow head, visor eyes; red and gritted when hurt
    const fx = W / 2 + 4, fy = y + 3, hurtLook = G.hurt > 0 || G.hp < 30; fctx.fillStyle = "#1a1d24"; fctx.fillRect(fx - 3, fy - 1, 34, 28);
    fctx.fillStyle = hurtLook ? "#e0a83a" : "#ffc857"; fctx.fillRect(fx, fy + 2, 28, 22); fctx.fillStyle = "#b8862b"; fctx.fillRect(fx, fy + 20, 28, 4); fctx.fillStyle = "#3a3f48"; fctx.fillRect(fx + 12, fy - 1, 4, 4);
    fctx.fillStyle = "#14161c"; fctx.fillRect(fx + 3, fy + 7, 22, 8); const look = Math.sin(G.t * .7) > .6 ? 1 : Math.sin(G.t * .7) < -.6 ? -1 : 0;
    fctx.fillStyle = hurtLook ? "#ff4d6d" : "#eaf2ff"; fctx.fillRect(fx + 6 + look * 2, fy + 9, 4, 4); fctx.fillRect(fx + 18 + look * 2, fy + 9, 4, 4);
    fctx.fillStyle = "#3a2a10"; if (G.hp < 30) { fctx.fillRect(fx + 8, fy + 18, 12, 2); } else fctx.fillRect(fx + 10, fy + 18, 8, 1);
  }
  function minimap() {
    const s = 4, ox = Math.floor((W - MW * s) / 2), oy = Math.floor((VH - MH * s) / 2); fctx.fillStyle = "rgba(5,7,13,.85)"; fctx.fillRect(ox - 4, oy - 4, MW * s + 8, MH * s + 8);
    MAP.forEach((row, y) => [...row].forEach((ch, x) => { const col = {"#": "#8a3a26", M: "#6e7482", I: "#9fd8f0", S: "#4f7a3a", K: "#ff9ac8", Q: "#b8a6e0", D: "#ffc22a", L: "#5ab8ff", _: "#1a2540", f: "#1a2540", J: "#ff5aa8"}[ch]; if (col) { fctx.fillStyle = col; fctx.fillRect(ox + x * s, oy + y * s, s - 1, s - 1); } }));
    if (G.cage) { fctx.fillStyle = G.freed ? "#5df2a4" : "#5ab8ff"; fctx.fillRect(ox + G.cage.x * s - 2, oy + G.cage.y * s - 2, 4, 4); }
    G.enemies.filter(e => e.awake).forEach(e => { fctx.fillStyle = "#ff4d6d"; fctx.fillRect(ox + e.x * s - 1, oy + e.y * s - 1, 2, 2); });
    if (G.boss && G.boss.awake && !G.boss.dead) { fctx.fillStyle = "#ffffff"; fctx.fillRect(ox + G.boss.x * s - 2, oy + G.boss.y * s - 2, 4, 4); }
    fctx.fillStyle = "#ffe680"; fctx.fillRect(ox + G.px * s - 2, oy + G.py * s - 2, 4, 4); fctx.strokeStyle = "#ffe680"; fctx.beginPath(); fctx.moveTo(ox + G.px * s, oy + G.py * s); fctx.lineTo(ox + (G.px + Math.cos(G.ang) * 1.5) * s, oy + (G.py + Math.sin(G.ang) * 1.5) * s); fctx.stroke();
  }

  /* ---------------- loop ---------------- */
  let last = 0;
  function loop(now) { const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (started && !G.over) update(dt); render(); requestAnimationFrame(loop); }
  function lockMouse() { if (screen.requestPointerLock) try { const p = screen.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  function hideOverlays() { $("title").hidden = true; $("dead").hidden = true; $("won").hidden = true; }
  /* story progress (separate from the Endless save so the Endless reset button can't wipe it) */
  const PROG_KEY = "bot-blaster-story";
  const prog = () => { try { return JSON.parse(localStorage.getItem(PROG_KEY)) || {done: {}}; } catch (e) { return {done: {}}; } };
  function markDone(n) { const p = prog(); p.done[n] = true; try { localStorage.setItem(PROG_KEY, JSON.stringify(p)); } catch (e) {} }
  function paintLevels() { const p = prog(), box = $("levels"); if (!box) return; box.innerHTML = "";
    Object.keys(LEVELS).forEach(k => { const b = document.createElement("button"); b.className = "btn" + (+k === LN ? "" : " alt"); b.type = "button";
      b.textContent = "Level " + k + ": " + LEVELS[k].title + " (rescue " + LEVELS[k].helperName + ")" + (p.done[k] ? " \u2713" : ""); b.addEventListener("click", () => begin(+k)); box.appendChild(b); }); }
  function begin(n) { hideOverlays(); if (n) { loadLevel(n); history.replaceState(null, "", "?level=" + LN); } reset(); started = true; SFX.play("pick"); MUS.play(L.songs.level, true); lockMouse(); }
  /* back to the last checkpoint: same world (beaten enemies stay beaten), full health; the boss heals up and waits again */
  function fromCheckpoint() {
    hideOverlays(); const c = G.check; G.over = false; G.hp = 100; G.ammo = Math.max(G.ammo, 40); G.px = c.px; G.py = c.py; G.ang = c.ang || 0; G.safe = {x: c.px, y: c.py};
    G.jz = 0; G.vz = 0; G.fall = -1; G.shots = []; G.snow = []; G.hurt = 0; G.toasts = []; G.enemies.forEach(e => { e.awake = false; });
    const B = G.boss; if (B && !B.dead) { B.awake = false; B.angry = false; B.hp = B.max; B.x = B.hx; B.y = B.hy; }
    say("Back at the checkpoint. You got this!", 4, "#5df2a4"); MUS.play(c.py < 20 && L.songs.dream ? L.songs.dream : L.songs.level, true); lockMouse();
  }
  $("retry").addEventListener("click", fromCheckpoint); $("restart").addEventListener("click", () => begin()); $("again").addEventListener("click", () => begin());
  $("next").addEventListener("click", () => begin(LN + 1));
  loadLevel(+(new URLSearchParams(location.search).get("level")) || 1); paintLevels(); reset(); requestAnimationFrame(loop);
  window.__fps = {get G() { return G; }, keys, begin, fromCheckpoint, use, jump, hurt: n => hurt(n), get MAP() { return MAP; }, get LN() { return LN; }};   // for automated tests
})();
