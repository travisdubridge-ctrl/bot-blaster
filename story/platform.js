/* Story Mode level 2, "Sweet Dream Castle" (2026-12-02): a side-scrolling platformer (replaces the old FPS version of level 2).
   Run, jump and shoot through a candy dream land. Knocked-out enemies turn into snacks: walk up and press E to EAT one
   and take its power (ZAP, FIRE, ICE, BOMB, SAW, FLAP). Boss: KING DOUBLE DEE (hammers, ground pounds, belly charges).
   Beat him, open the gate and free Sirby. All art, sound and the level are made in code; music is the game's mp3s.
   Original enemies and level layout; King Double Dee and Sirby are this game's own characters. */
(function () {
  "use strict";
  const W = 480, H = 270, T = 16;
  const screen = document.getElementById("screen"), ctx = screen.getContext("2d");
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (() => { let s = 777; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  let SC = 2;

  /* ---------------- sound effects (generated, same style as level 1) ---------------- */
  const SFX = (() => { let ac = null, on = true; try { on = localStorage.getItem("bot-blaster-sfx") !== "off"; } catch (e) {}
    const ac0 = () => { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } if (ac.state === "suspended") ac.resume(); return ac; };
    const tone = (a, f0, f1, d, type, v, dl) => { const t = a.currentTime + (dl || 0), o = a.createOscillator(), gn = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + d + .02); };
    const noise = (a, d, v, f, k, dl) => { const t = a.currentTime + (dl || 0), n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
      const s = a.createBufferSource(), fl = a.createBiquadFilter(), gn = a.createGain(); s.buffer = b; fl.type = k || "lowpass"; fl.frequency.value = f; gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl); fl.connect(gn); gn.connect(a.destination); s.start(t); };
    const DEF = {
      shoot: a => tone(a, 900, 300, .08, "square", .06), zap: a => { tone(a, 1900, 400, .18, "sawtooth", .07); noise(a, .15, .08, 5000, "highpass"); },
      fire: a => noise(a, .07, .05, 1200), ice: a => { tone(a, 2400, 1200, .12, "triangle", .06); }, bomb: a => tone(a, 300, 160, .12, "triangle", .06),
      saw: a => tone(a, 600, 900, .15, "sawtooth", .04), boom: a => { noise(a, .45, .25, 900); tone(a, 140, 40, .4, "sine", .2); },
      hit: a => tone(a, 300, 120, .06, "square", .07), ko: a => { tone(a, 500, 120, .3, "square", .08); }, hurt: a => { tone(a, 380, 70, .3, "sawtooth", .15); noise(a, .15, .1, 600); },
      jump: a => tone(a, 260, 620, .14, "square", .05), flap: a => tone(a, 420, 800, .1, "triangle", .06), land: a => noise(a, .06, .06, 500),
      boing: a => { tone(a, 180, 900, .35, "sine", .14); tone(a, 360, 1400, .25, "triangle", .05); },
      chomp: a => { tone(a, 160, 60, .12, "square", .12); noise(a, .1, .12, 900, "bandpass", .05); [523, 784, 1047].forEach((f, i) => tone(a, f, f, .1, "square", .06, .15 + i * .08)); },
      spit: a => { noise(a, .2, .1, 1500, "bandpass"); tone(a, 500, 200, .15, "triangle", .05); },
      pick: a => { tone(a, 880, 880, .07, "square", .06); tone(a, 1320, 1320, .1, "square", .06, .07); }, check: a => { tone(a, 660, 660, .1, "triangle", .08); tone(a, 990, 990, .16, "triangle", .08, .1); },
      roar: a => { tone(a, 110, 55, 1.1, "sawtooth", .22); tone(a, 160, 70, 1, "square", .08); noise(a, 1, .18, 700); }, throw: a => noise(a, .2, .12, 1800, "bandpass"),
      thud: a => { noise(a, .3, .25, 300); tone(a, 90, 40, .35, "sine", .25); }, fall: a => tone(a, 700, 60, .7, "triangle", .1),
      free: a => [784, 988, 1175, 1568].forEach((f, i) => tone(a, f, f, .1, "triangle", .07, i * .07)), win: a => [523, 659, 784, 1047].forEach((f, i) => tone(a, f, f, .18, "square", .08, i * .14)),
      blip: (a, f) => tone(a, f, f * .97, .05, "square", .05), click: a => tone(a, 200, 180, .03, "square", .05)
    };
    return { play(n, arg) { if (!on) return; const a = ac0(); if (a && DEF[n]) try { DEF[n](a, arg); } catch (e) {} }, toggle() { on = !on; try { localStorage.setItem("bot-blaster-sfx", on ? "on" : "off"); } catch (e) {} return on; } }; })();

  /* ---------------- music: the game's own mp3s (M = on/off, shared with the rest of the game) ---------------- */
  const MUS = (() => { const a = new Audio(); a.volume = .4; let on = true, cur = null; try { on = localStorage.getItem("bot-blaster-music") !== "off"; } catch (e) {}
    return { play(song, loop) { if (cur === song && !a.paused) return; cur = song; a.loop = !!loop; a.src = "../music/" + encodeURIComponent(song) + ".mp3"; if (on) a.play().catch(() => {}); },
      toggle() { on = !on; try { localStorage.setItem("bot-blaster-music", on ? "on" : "off"); } catch (e) {} if (on && cur) a.play().catch(() => {}); else a.pause(); return on; }, stop() { a.pause(); cur = null; } }; })();
  const SONGS = {level: "Brisk Platform Groove", boss: "Pixelated Fury", after: "Happy to Be Wrong", win: "Pixel Victory"};

  /* ---------------- sprites (16-bit engine from ../art16) ---------------- */
  const mk = (w, h, body, det) => SPRITE16.make(w, h, body, det);
  const flipCache = new Map();
  const flipped = cv => { let f = flipCache.get(cv); if (!f) { f = document.createElement("canvas"); f.width = cv.width; f.height = cv.height; const g = f.getContext("2d"); g.translate(cv.width, 0); g.scale(-1, 1); g.drawImage(cv, 0, 0); flipCache.set(cv, f); } return f; };

  // our robot, side view, facing right. Two walk frames + a jump frame.
  const hero = [0, 1, 2].map(k => mk(32, 32, S => {
    const lg = k === 0 ? [0, 0] : k === 1 ? [2, -2] : [-2, 1];
    S.R(10 + lg[0], 22, 5, 8, "#3a3f48"); S.R(17 + lg[1], 22, 5, 8, "#3a3f48");
    S.RR(8 + lg[0], 27, 9, 4, 2, "#2b2f38"); S.RR(16 + lg[1], 27, 9, 4, 2, "#2b2f38");
    S.RR(8, 13, 16, 11, 3, "#8a94a8", {R: 5});
    S.RR(6, 2, 20, 13, 3, "#ffc857", {R: 6});
    S.R(15, 0, 2, 3, "#3a3f48");
    S.RR(18, 16, 12, 5, 2, "#4a5470", {R: 3});
  }, (D, DL) => { D(14, 5, 11, 5, "#14161c"); D(21, 6, 3, 3, "#eaf2ff"); D(15, 0, 2, 1, "#ff4d6d"); D(29, 17, 1, 3, "#5df2ff"); D(10, 16, 4, 1, "#c8d0e0"); }));
  const heroFace = (() => { const c = document.createElement("canvas"); c.width = 34; c.height = 30; const g = c.getContext("2d"); const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    R(3, 5, 28, 22, "#ffc857"); R(3, 23, 28, 4, "#b8862b"); R(15, 2, 4, 4, "#3a3f48"); R(6, 10, 22, 8, "#14161c"); R(9, 12, 4, 4, "#eaf2ff"); R(21, 12, 4, 4, "#eaf2ff"); R(13, 21, 8, 1, "#3a2a10"); return c; })();

  /* ENEMIES (all original): each one hands over a power when you eat it. */
  const POWERS = {
    zap: {name: "ZAP", col: "#fff07a", tip: "Lightning hits everything in front of you"},
    fire: {name: "FIRE", col: "#ff8a2a", tip: "Hold J for a flamethrower"},
    ice: {name: "ICE", col: "#7ad8ff", tip: "Freeze enemies solid (frozen ones take double damage)"},
    bomb: {name: "BOMB", col: "#8a9aff", tip: "Lob bombs over walls and enemies"},
    saw: {name: "SAW", col: "#e8e8f0", tip: "Throw a buzzsaw that comes back"},
    flap: {name: "FLAP", col: "#ff9ad8", tip: "Press jump in the air to flap up to 3 more times"}
  };
  const ESP = {
    gumgoon: mk(32, 32, S => { S.E(9, 10, 4, 4, "#4ac85a", {g: "b"}); S.E(23, 10, 4, 4, "#4ac85a", {g: "b"}); S.E(16, 14, 9, 8, "#4ac85a", {g: "b", R: 6}); S.E(16, 23, 10, 8, "#4ac85a", {g: "b", R: 6});
      S.E(10, 30, 4, 2, "#2e9a3e"); S.E(22, 30, 4, 2, "#2e9a3e"); }, (D, DL) => { D(11, 12, 3, 3, "#14161c"); D(18, 12, 3, 3, "#14161c"); D(12, 12, 1, 1, "#fff"); D(19, 12, 1, 1, "#fff"); D(14, 17, 4, 1, "#1a5a24"); D(8, 22, 2, 4, "#a8f0b0"); }),
    sparkplug: mk(32, 32, S => { S.R(10, 2, 3, 9, "#e8c040"); S.R(19, 2, 3, 9, "#e8c040"); S.RR(7, 9, 18, 15, 4, "#d8dce8", {R: 6}); S.R(10, 23, 3, 7, "#3a3f48"); S.R(19, 23, 3, 7, "#3a3f48"); S.RR(8, 28, 6, 3, 1, "#2b2f38"); S.RR(18, 28, 6, 3, 1, "#2b2f38"); },
      (D, DL) => { D(10, 13, 4, 4, "#14161c"); D(18, 13, 4, 4, "#14161c"); D(11, 14, 1, 1, "#ffe04a"); D(19, 14, 1, 1, "#ffe04a"); D(9, 11, 5, 1, "#3a3f48"); D(18, 11, 5, 1, "#3a3f48"); D(12, 19, 8, 2, "#3a3f48"); D(11, 1, 1, 2, "#fff6a0"); D(20, 1, 1, 2, "#fff6a0"); }),
    flambe: mk(32, 32, S => { S.RR(9, 11, 14, 18, 3, "#fff0dc", {R: 6}); S.E(16, 11, 7, 3, "#f8e0c0"); S.E(16, 6, 4, 6, "#ff8a2a", {flat: true}); S.E(11, 30, 4, 2, "#c8a080"); S.E(21, 30, 4, 2, "#c8a080"); },
      (D, DL) => { D(15, 5, 2, 4, "#fff07a"); D(11, 16, 3, 3, "#14161c"); D(18, 16, 3, 3, "#14161c"); D(10, 14, 4, 1, "#7a3a1a"); D(18, 14, 4, 1, "#7a3a1a"); D(13, 22, 6, 2, "#c8401a"); D(9, 20, 2, 5, "#f0d0b0"); }),
    frostypop: mk(32, 32, S => { S.R(14, 23, 4, 8, "#d8b070"); S.RR(8, 2, 16, 23, 7, "#7ad8ff", {R: 7}); S.RR(8, 2, 16, 8, 7, "#c8f0ff", {R: 4}); },
      (D, DL) => { D(11, 12, 3, 4, "#14161c"); D(18, 12, 3, 4, "#14161c"); D(11, 12, 1, 1, "#fff"); D(18, 12, 1, 1, "#fff"); D(13, 18, 6, 1, "#2a6a9a"); D(21, 3, 3, 3, "#ffffff"); D(10, 6, 1, 8, "#e8fbff"); }),
    boomberry: mk(32, 32, S => { S.E(16, 19, 11, 11, "#4a5ad8", {R: 7}); S.E(13, 7, 5, 3, "#4ac85a", {rot: -.4}); S.L([[19, 9], [22, 4], [25, 3]], 2, "#6a4a2a"); },
      (D, DL) => { D(10, 16, 4, 4, "#14161c"); D(18, 16, 4, 4, "#14161c"); D(10, 16, 1, 1, "#fff"); D(18, 16, 1, 1, "#fff"); D(12, 24, 8, 2, "#1a1a6a"); D(25, 1, 2, 2, "#ffb02a"); D(8, 12, 3, 3, "#8a9aff"); }),
    sawbun: mk(32, 32, S => { for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; S.P([[16 + Math.cos(a) * 12, 16 + Math.sin(a) * 12], [16 + Math.cos(a + .2) * 16, 16 + Math.sin(a + .2) * 16], [16 + Math.cos(a + .4) * 12, 16 + Math.sin(a + .4) * 12]], "#c8ccd8", {flat: true, g: "t"}); }
      S.E(16, 16, 12, 12, "#d89a5a", {R: 6}); },
      (D, DL) => { DL([[16, 16], [18, 14], [20, 17], [17, 21], [12, 18], [13, 11], [20, 10], [24, 15]], "#8a4a1a"); D(11, 13, 3, 3, "#14161c"); D(19, 13, 3, 3, "#14161c"); D(12, 19, 8, 1, "#5a2a0a"); D(11, 7, 6, 2, "#ffe8c0"); }),
    cottonbat: mk(32, 32, S => { S.P([[10, 14], [1, 7], [3, 13], [0, 18], [9, 19]], "#ff7ac8", {flat: true}); S.P([[22, 14], [31, 7], [29, 13], [32, 18], [23, 19]], "#ff7ac8", {flat: true});
      S.E(16, 16, 8, 8, "#ffb8e8", {fur: true, tex: .5, R: 5}); S.E(12, 8, 2, 3, "#ffb8e8"); S.E(20, 8, 2, 3, "#ffb8e8"); },
      (D, DL) => { D(12, 14, 3, 3, "#14161c"); D(17, 14, 3, 3, "#14161c"); D(13, 14, 1, 1, "#fff"); D(18, 14, 1, 1, "#fff"); D(14, 19, 1, 2, "#fff"); D(17, 19, 1, 2, "#fff"); })
  };
  const ETYPES = {
    gumgoon: {hp: 3, speed: 34, power: null, name: "Gumgoon"}, sparkplug: {hp: 4, speed: 30, power: "zap", name: "Sparkplug"},
    flambe: {hp: 4, speed: 26, power: "fire", name: "Flambe"}, frostypop: {hp: 4, speed: 0, power: "ice", name: "Frosty Pop", hopper: true},
    boomberry: {hp: 4, speed: 0, power: "bomb", name: "Boomberry"}, sawbun: {hp: 5, speed: 90, power: "saw", name: "Saw Bun"},
    cottonbat: {hp: 2, speed: 0, power: "flap", name: "Cotton Bat", flyer: true}
  };

  /* KING DOUBLE DEE (same design as before): round royal penguin-ish king, gold crown, purple robe, a VERY full pink tube top, giant mallet. */
  const kingdd = mk(128, 128, S => {
    S.P([[22, 50], [40, 46], [38, 120], [14, 122]], "#7a3ab8", {R: 6}); S.P([[106, 50], [88, 46], [90, 120], [114, 122]], "#7a3ab8", {R: 6});
    S.E(46, 122, 17, 6, "#ff9a3a", {R: 4}); S.E(82, 122, 17, 6, "#ff9a3a", {R: 4});
    S.E(64, 82, 38, 38, "#4a8ae0", {R: 16}); S.E(64, 96, 24, 20, "#f4e6c8", {R: 10});
    S.E(50, 70, 15, 13, "#ff6aa8", {R: 9}); S.E(78, 70, 15, 13, "#ff6aa8", {R: 9});
    S.E(64, 52, 32, 8, "#ffffff", {fur: true, tex: .6, R: 4});
    S.L([[30, 62], [20, 86]], 13, "#4a8ae0", {R: 6}); S.E(18, 90, 8, 8, "#ffffff", {R: 5});
    S.L([[100, 60], [112, 44]], 13, "#4a8ae0", {R: 6});
    S.L([[113, 50], [117, 14]], 6, "#8a5a2a", {R: 3}); S.RR(98, 2, 28, 18, 5, "#c8964a", {R: 6}); S.E(113, 44, 8, 8, "#ffffff", {R: 5});
    S.E(64, 32, 26, 22, "#4a8ae0", {R: 12}); S.E(64, 38, 18, 13, "#f4e6c8", {R: 7}); S.E(64, 44, 11, 5, "#ff9a3a", {R: 3});
    S.P([[42, 18], [44, 2], [52, 11], [64, 0], [76, 11], [84, 2], [86, 18]], "#ffd23a", {flat: true});
  }, (D, DL) => {
    D(55, 32, 5, 6, "#ffffff"); D(68, 32, 5, 6, "#ffffff"); D(57, 34, 2, 3, "#1a1030"); D(70, 34, 2, 3, "#1a1030");
    DL([[52, 29], [60, 31]], "#1a2a50"); DL([[76, 29], [68, 31]], "#1a2a50"); D(58, 47, 12, 2, "#c8601a"); D(60, 49, 8, 1, "#c8601a");
    D(44, 66, 4, 2, "#ffc0dc"); D(72, 66, 4, 2, "#ffc0dc"); DL([[63, 62], [64, 80]], "#c8407a");
    D(50, 8, 3, 3, "#ff3a5a"); D(63, 4, 3, 3, "#3ac8ff"); D(76, 8, 3, 3, "#5df2a4");
    DL([[38, 50], [36, 118]], "#ffd23a"); DL([[90, 50], [92, 118]], "#ffd23a"); D(62, 100, 4, 3, "#d8c098"); D(100, 6, 24, 2, "#e8b870"); D(100, 16, 24, 2, "#a87a3a");
  });
  const kingFace = (() => { const c = document.createElement("canvas"); c.width = 64; c.height = 56; c.getContext("2d").drawImage(kingdd, 32, 0, 64, 56, 0, 0, 64, 56); return c; })();
  const sirby = HELPERS16.build("sirby");
  const hammer = [0, 1, 2, 3].map(k => { const c = document.createElement("canvas"); c.width = c.height = 24; const g = c.getContext("2d"); g.translate(12, 12); g.rotate(k * Math.PI / 2);
    g.fillStyle = "#8a5a2a"; g.fillRect(-1, -1, 3, 11); g.fillStyle = "#3a2410"; g.fillRect(-9, -8, 18, 8); g.fillStyle = "#c8964a"; g.fillRect(-8, -7, 16, 6); g.fillStyle = "#ffd23a"; g.fillRect(-2, -7, 4, 6); return c; });

  /* ---------------- tiles (drawn in code) ---------------- */
  const tileCv = (draw) => { const c = document.createElement("canvas"); c.width = c.height = T; draw(c.getContext("2d")); return c; };
  const TILE = {
    top: [0, 1, 2].map(v => tileCv(g => { g.fillStyle = "#c88a5a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#e8b080"; g.fillRect(0, 9, 16, 2); g.fillStyle = "#a8683a"; g.fillRect(0, 13, 16, 1);
      g.fillStyle = "#8ef0c8"; g.fillRect(0, 0, 16, 6); g.fillStyle = "#c8fff0"; g.fillRect(0, 0, 16, 2); for (let x = 0; x < 16; x += 4) { g.fillStyle = "#8ef0c8"; g.fillRect(x + v, 6, 3, 2 + ((x + v) % 3)); }
      ["#ff5a8a", "#ffe04a", "#5ac8ff"].forEach((col, i) => { g.fillStyle = col; g.fillRect((i * 5 + v * 3) % 15, 2 + i, 2, 1); }); })),
    dirt: [0, 1].map(v => tileCv(g => { g.fillStyle = "#c88a5a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#e8b080"; g.fillRect(0, 5, 16, 2); g.fillStyle = "#fff0e0"; g.fillRect(0, 11, 16, 1); g.fillStyle = "#a8683a"; g.fillRect(v * 7 + 2, 2, 2, 1); g.fillRect(9 - v * 5, 14, 3, 1); })),
    ctop: tileCv(g => { g.fillStyle = "#3a1a4a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#c83a6a"; g.fillRect(0, 0, 16, 4); g.fillStyle = "#ff7aa8"; g.fillRect(0, 0, 16, 1); g.fillStyle = "#5a2a6a"; g.fillRect(2, 8, 5, 2); g.fillRect(9, 12, 5, 2); }),
    cdirt: tileCv(g => { g.fillStyle = "#3a1a4a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#5a2a6a"; g.fillRect(1, 3, 6, 2); g.fillRect(8, 10, 6, 2); g.fillStyle = "#2a1038"; g.fillRect(0, 15, 16, 1); }),
    block: tileCv(g => { g.fillStyle = "#8a5ac8"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#b88aee"; g.fillRect(0, 0, 16, 2); g.fillRect(0, 0, 2, 16); g.fillStyle = "#5a2a8a"; g.fillRect(0, 14, 16, 2); g.fillRect(14, 0, 2, 16); g.fillStyle = "#6a3aa0"; g.fillRect(0, 7, 16, 1); g.fillRect(7, 0, 1, 7); g.fillRect(11, 8, 1, 6); }),
    cloud: tileCv(g => { g.fillStyle = "#f0b8d8"; g.beginPath(); g.arc(4, 9, 5, 0, 7); g.arc(12, 9, 5, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(4, 6, 5, 0, 7); g.arc(12, 6, 5, 0, 7); g.arc(8, 4, 4, 0, 7); g.fill(); g.fillStyle = "#fff4fa"; g.fillRect(2, 2, 4, 2); g.fillRect(10, 3, 3, 1); }),
    spike: tileCv(g => { for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? "#ffffff" : "#ff3a5a"; g.beginPath(); g.moveTo(k * 4, 16); g.lineTo(k * 4 + 2, 4); g.lineTo(k * 4 + 4, 16); g.fill(); } g.fillStyle = "#c82a4a"; g.fillRect(0, 14, 16, 2); }),
    jelly: tileCv(g => { g.fillStyle = "#3ac86a"; g.beginPath(); g.ellipse(8, 11, 8, 6, 0, 0, 7); g.fill(); g.fillStyle = "#8af0a8"; g.fillRect(3, 7, 4, 2); g.fillStyle = "#ffffff"; g.fillRect(4, 7, 2, 1); g.fillStyle = "#1a8a4a"; g.fillRect(0, 15, 16, 1); }),
    gate: tileCv(g => { g.fillStyle = "rgba(40,20,60,.6)"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#ffd23a"; g.fillRect(2, 0, 3, 16); g.fillRect(10, 0, 3, 16); g.fillStyle = "#fff0a0"; g.fillRect(2, 0, 1, 16); g.fillRect(10, 0, 1, 16); g.fillStyle = "#c8962a"; g.fillRect(0, 7, 16, 2); })
  };

  /* ---------------- the level ----------------
     Built from sections so every jump is doable (normal jump: ~6 tiles up-and-over, ~5.5 tiles high).
     # cake ground   B castle/licorice block   = cloud (stand on top, jump up through)   ^ candy thorns   J jelly bounce pad   G boss gate */
  const LW = 232, LH = 17;
  let M;
  const CAVE = [111, 150];
  function buildLevel() {
    M = [...Array(LH)].map(() => Array(LW).fill("."));
    const fill = (x0, x1, y0, y1, c) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) M[y][x] = c; };
    const ground = (x0, x1, top) => fill(x0, x1, top || 13, LH - 1, "#");
    // A: candy meadow
    ground(0, 40); fill(28, 31, 11, 12, "#");
    // B: cloud hops over a pit
    fill(43, 46, 11, 11, "="); fill(50, 53, 10, 10, "="); fill(57, 60, 11, 11, "="); fill(63, 66, 12, 12, "=");
    // C: hills, a jelly pad up to a high ledge, candy thorns on the low road
    ground(67, 110); M[12][78] = "J"; fill(81, 92, 6, 6, "="); fill(84, 86, 12, 12, "^"); fill(100, 102, 11, 12, "#"); fill(106, 110, 12, 12, "#");
    // D: licorice cave with two pits
    ground(111, 150); fill(111, 150, 0, 4, "B"); fill(120, 123, 13, 16, "."); fill(132, 135, 13, 16, "."); fill(127, 129, 10, 10, "B");
    // E: moving platforms over a big pit, then the castle yard
    ground(151, 158); ground(179, 195);
    // F: King Double Dee's throne room
    ground(196, 231); fill(231, 231, 0, 12, "B"); fill(224, 224, 7, 12, "G"); fill(224, 231, 6, 6, "B");
  }
  const ENEMY_LIST = [
    [12, "gumgoon"], [22, "sparkplug"], [36, "flambe"], [48, "cottonbat", 7], [60, "cottonbat", 6], [74, "gumgoon"], [88, "boomberry", 6], [97, "frostypop"], [104, "sawbun"],
    [116, "cottonbat", 8], [126, "sparkplug"], [140, "boomberry"], [145, "gumgoon"], [165, "cottonbat", 7], [172, "cottonbat", 6], [184, "flambe"], [189, "frostypop"]
  ];
  const SIGNS = [
    [3, ["A / D to move, SPACE to jump.", "J (or click) to shoot."]],
    [16, ["Knock out an enemy, then walk up", "and press E to EAT it and steal its power!"]],
    [76, ["Green jelly = big bounce!"]],
    [192, ["KING DOUBLE DEE's throne room.", "Sirby is in there somewhere..."]]
  ];
  const CHECKS = [3, 69, 148, 190];
  const HEALTH = [[34, 10], [91, 5], [145, 12], [187, 12]];
  const MOVERS = [{x0: 159, x1: 166, y: 11, w: 3, sp: 46}, {x0: 168, x1: 175, y: 10, w: 3, sp: 52}];
  const ARENA = 199, GATE_X = 224, CAGE_X = 227;

  const tileAt = (tx, ty) => (tx < 0 || tx >= LW) ? "B" : (ty < 0 ? "." : ty >= LH ? "." : M[ty][tx]);
  const solidCh = c => c === "#" || c === "B" || c === "G" || c === "^" || c === "J";

  /* ---------------- state ---------------- */
  let G = null, started = false, last = 0;
  const keys = {};
  function freshEnemies() {
    return ENEMY_LIST.map(([tx, type, ty], i) => { const d = ETYPES[type]; const y = d.flyer ? ty * T : (ty || 13) * T - 30;
      return {id: i, type, x: tx * T, y, hx: tx * T, hy: y, vx: d.speed ? -d.speed : 0, vy: 0, hp: d.hp, dir: -1, t: rnd() * 6, cd: 1 + rnd() * 2, frozen: 0, flash: 0, wind: 0, dead: false}; });
  }
  function reset() {
    buildLevel();
    G = {x: CHECKS[0] * T, y: 13 * T - 26, vx: 0, vy: 0, dir: 1, ground: false, coyote: 0, buf: 0, flaps: 0, hp: 100, inv: 0, cool: 0, power: null, eat: null, walkT: 0,
      enemies: freshEnemies(), snacks: [], shots: [], eshots: [], fx: [], toasts: [], items: HEALTH.map(([tx, ty]) => ({x: tx * T + 4, y: ty * T, taken: false})),
      movers: MOVERS.map(m => ({x: m.x0 * T, y: m.y * T, w: m.w * T, x0: m.x0 * T, x1: m.x1 * T, sp: m.sp, dir: 1, dx: 0})),
      check: 0, cam: 0, dialog: null, boss: null, arena: false, gateOpen: false, freed: false, over: false, time: 0, kills: 0, eaten: 0, shake: 0, sawOut: false};
    G.boss = {x: 212 * T, y: 13 * T - 126, vx: 0, vy: 0, hp: 260, max: 260, state: "wait", t: 0, dir: -1, flash: 0, ground: true, act: 0, jiggle: 0, dead: false};
  }
  function say(txt, s, col) { if (!G) return; G.toasts = G.toasts.filter(t => t.txt !== txt); G.toasts.push({txt, t: 0, life: Math.max(4, s || 4), col: col || "#ffe680"}); if (G.toasts.length > 3) G.toasts.shift(); }
  function talk(who, face, lines, done) { G.dialog = {who, face, lines, done, i: 0, t: 0}; }
  const CPS = 38;
  function nextLine() { const D = G.dialog; if (!D) return; const n = D.lines[D.i].length; if (D.t * CPS < n) { D.t = n / CPS + .01; return; } if (D.t < .2) return;
    D.i++; D.t = 0; if (D.i >= D.lines.length) { const done = D.done; G.dialog = null; if (done) done(); } }

  /* ---------------- physics helpers ---------------- */
  const PW = 16, PH = 26; // player box (sprite is 32x32, box centred at the bottom)
  function hitsSolid(x, y, w, h) { const x0 = Math.floor(x / T), x1 = Math.floor((x + w - .01) / T), y0 = Math.floor(y / T), y1 = Math.floor((y + h - .01) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { const c = tileAt(tx, ty); if (c === "G" && G.gateOpen) continue; if (solidCh(c)) return {tx, ty, c}; } return null; }
  // move a box with tile collisions; one-way clouds and moving platforms only from above. Returns flags.
  function moveBox(o, w, h, dt, opts) {
    const out = {ground: false, wallL: false, wallR: false, ceil: false, tile: null, mover: null};
    o.x += o.vx * dt; let s = hitsSolid(o.x, o.y, w, h);
    if (s) { if (o.vx > 0) { o.x = s.tx * T - w; out.wallR = true; } else if (o.vx < 0) { o.x = (s.tx + 1) * T; out.wallL = true; } o.vx = 0; }
    const prevBottom = o.y + h; o.y += o.vy * dt; s = hitsSolid(o.x, o.y, w, h);
    if (s) { if (o.vy > 0) { o.y = s.ty * T - h; out.ground = true; out.tile = s.c; } else if (o.vy < 0) { o.y = (s.ty + 1) * T; out.ceil = true; } o.vy = 0; }
    else if (o.vy >= 0) {
      const bottom = o.y + h, ty = Math.floor(bottom / T), top = ty * T;
      if (prevBottom <= top + .5 && bottom >= top) for (let tx = Math.floor(o.x / T); tx <= Math.floor((o.x + w - .01) / T); tx++) if (tileAt(tx, ty) === "=") { o.y = top - h; o.vy = 0; out.ground = true; out.tile = "="; break; }
      if (!out.ground && opts && opts.movers) for (const m of G.movers) if (o.x + w > m.x && o.x < m.x + m.w && prevBottom <= m.y + 1 && bottom >= m.y) { o.y = m.y - h; o.vy = 0; out.ground = true; out.mover = m; break; }
    }
    return out;
  }
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const pbox = () => ({x: G.x, y: G.y, w: PW, h: PH});
  const ebox = e => e.type === "cottonbat" ? {x: e.x + 6, y: e.y + 8, w: 20, h: 14} : {x: e.x + 7, y: e.y + 4, w: 18, h: 26};
  const bbox = () => ({x: G.boss.x + 26, y: G.boss.y + 30, w: 76, h: 96});

  /* ---------------- input ---------------- */
  const down = k => keys[k];
  addEventListener("keydown", e => {
    const k = e.key.toLowerCase(); if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
    if (keys[k]) return; keys[k] = true;
    if (!started || !G) return;
    if (G.dialog) { if (k === "e" || k === " " || k === "enter" || k === "j") nextLine(); return; }
    if (k === " " || k === "w" || k === "arrowup") G.buf = .12;
    if (k === "e") tryEat();
    if (k === "q") spit();
    if (k === "m") say(MUS.toggle() ? "Music on" : "Music off", 2);
    if (k === "n") say(SFX.toggle() ? "Sound on" : "Sound off", 2);
  });
  addEventListener("keyup", e => { const k = e.key.toLowerCase(); keys[k] = false; if ((k === " " || k === "w" || k === "arrowup") && G && G.vy < -200) G.vy *= .5; });
  let mouse = false;
  screen.addEventListener("mousedown", () => { mouse = true; if (G && G.dialog) nextLine(); });
  addEventListener("mouseup", () => { mouse = false; });
  addEventListener("blur", () => { for (const k in keys) keys[k] = false; mouse = false; });

  /* ---------------- eating powers ---------------- */
  function tryEat() {
    if (G.eat) return;
    const cx = G.x + PW / 2, cy = G.y + PH / 2;
    const s = G.snacks.filter(s => Math.abs(s.x + 16 - cx) < 44 && Math.abs(s.y + 16 - cy) < 40).sort((a, b) => Math.abs(a.x - G.x) - Math.abs(b.x - G.x))[0];
    if (s) { G.eat = {s, t: 0}; return; }
    if (G.boss.dead && !G.freed && Math.abs(cx - (CAGE_X * T + 16)) < 60) freeSirby();
  }
  function finishEat(s) {
    G.snacks = G.snacks.filter(x => x !== s); G.eaten++; SFX.play("chomp");
    const p = ETYPES[s.type].power;
    if (!p) { G.hp = Math.min(100, G.hp + 15); say("CHOMP! Tasty gummy: +15 HP", 4, "#5df2a4"); return; }
    G.power = p; G.flaps = 0; G.sawOut = false;
    say("CHOMP! You got " + POWERS[p].name + "!", 4.5, POWERS[p].col); say(POWERS[p].tip + ". Q spits it out.", 5, "#eaf2ff");
  }
  function spit() { if (!G.power) return; say("Spat out " + POWERS[G.power].name + ". Back to the blaster.", 4, "#c8d2ea"); SFX.play("spit"); G.power = null; }

  /* ---------------- shooting ---------------- */
  function fire() {
    if (G.cool > 0 || G.eat) return;
    const d = G.dir, mx = G.x + PW / 2 + d * 14, my = G.y + 12, p = G.power;
    if (p === "zap") { G.cool = .4; SFX.play("zap"); const box = {x: d > 0 ? mx : mx - 100, y: my - 26, w: 100, h: 52};
      G.fx.push({k: "bolt", x: mx, y: my, d, t: 0, life: .18}); G.enemies.forEach(e => { if (!e.dead && overlap(ebox(e), box)) damage(e, 2.2); }); if (!G.boss.dead && G.boss.state !== "wait" && overlap(bbox(), box)) bossHit(2.2); return; }
    if (p === "fire") { G.cool = .05; if (Math.random() < .3) SFX.play("fire"); G.shots.push({k: "flame", x: mx, y: my + (Math.random() * 6 - 3), vx: d * (230 + Math.random() * 60) + G.vx * .5, vy: -20 + Math.random() * 30, life: .38, t: 0, dmg: .45, r: 3, hit: new Set()}); return; }
    if (p === "ice") { G.cool = .3; SFX.play("ice"); G.shots.push({k: "ice", x: mx, y: my, vx: d * 330, vy: 0, life: 1.2, t: 0, dmg: 1, r: 4}); return; }
    if (p === "bomb") { G.cool = .7; SFX.play("bomb"); G.shots.push({k: "bomb", x: mx, y: my - 4, vx: d * 210 + G.vx * .4, vy: -300, life: 3, t: 0, dmg: 4, r: 5, grav: true}); return; }
    if (p === "saw") { if (G.sawOut) return; G.cool = .2; G.sawOut = true; SFX.play("saw"); G.shots.push({k: "saw", x: mx, y: my, vx: d * 380, vy: 0, life: 4, t: 0, dmg: 1.6, r: 7, hit: new Map(), back: false}); return; }
    G.cool = .2; SFX.play("shoot"); G.shots.push({k: "pellet", x: mx, y: my, vx: d * 400, vy: 0, life: .9, t: 0, dmg: 1, r: 3});
  }
  function damage(e, n) {
    if (e.dead) return; e.hp -= e.frozen > 0 ? n * 2 : n; e.flash = .12; SFX.play("hit");
    if (e.hp <= 0) { e.dead = true; G.kills++; SFX.play("ko"); G.fx.push({k: "pop", x: e.x + 16, y: e.y + 16, t: 0, life: .4});
      G.snacks.push({type: e.type, x: e.x, y: e.type === "cottonbat" ? e.y : e.y, vy: e.type === "cottonbat" ? 0 : -120, t: 0, life: 8, ground: false}); }
  }
  function bossHit(n) { const B = G.boss; if (B.dead) return; B.hp -= n; B.flash = .1; SFX.play("hit");
    if (B.hp <= B.max / 2 && !B.half) { B.half = true; say("KING DOUBLE DEE is mad now! Faster and more hammers!", 4.5, "#ffb8e0"); }
    if (B.hp <= 0) { B.hp = 0; B.dead = true; B.state = "down"; B.t = 0; G.eshots = []; SFX.play("roar"); MUS.play(SONGS.after, true);
      talk("KING DOUBLE DEE", kingFace, ["OW OW OW! Not the tube top! It's stretched out!", "Fine! Take the puffball! I'm going to go lie down..."], () => { G.gateOpen = true; SFX.play("free"); say("The gate is open! Walk to Sirby's cage and press E.", 6, "#5df2a4"); }); } }

  /* ---------------- update ---------------- */
  function update(dt) {
    G.time += dt; G.toasts.forEach(t => t.t += dt); G.toasts = G.toasts.filter(t => t.t < t.life); G.shake = Math.max(0, G.shake - dt);
    G.fx.forEach(f => f.t += dt); G.fx = G.fx.filter(f => f.t < f.life);
    if (G.dialog) { const D = G.dialog, before = Math.floor(D.t * CPS); D.t += dt; const now = Math.floor(D.t * CPS), line = D.lines[D.i];
      if (now > before && now <= line.length && line[now - 1] !== " " && now % 2 === 0) SFX.play("blip", D.who === "KING DOUBLE DEE" ? 140 : D.who === "SIRBY" ? 760 : 420);
      if (G.boss.state === "intro") G.boss.jiggle = .6; return; }
    // movers
    G.movers.forEach(m => { const ox = m.x; m.x += m.sp * m.dir * dt; if (m.x > m.x1) { m.x = m.x1; m.dir = -1; } if (m.x < m.x0) { m.x = m.x0; m.dir = 1; } m.dx = m.x - ox; });
    // player
    const left = down("a") || down("arrowleft"), right = down("d") || down("arrowright");
    const target = (right ? 1 : 0) - (left ? 1 : 0), spd = 150;
    if (G.eat) { G.vx *= .8; } else { G.vx += (target * spd - G.vx) * Math.min(1, dt * (G.ground ? 14 : 7)); if (target) G.dir = target; }
    G.vy = Math.min(720, G.vy + 1500 * dt);
    if (G.onMover) G.x += G.onMover.dx;
    G.coyote = G.ground ? .09 : Math.max(0, G.coyote - dt); G.buf = Math.max(0, G.buf - dt);
    if (G.buf > 0 && !G.eat) {
      if (G.coyote > 0) { G.vy = -545; G.buf = 0; G.coyote = 0; G.ground = false; SFX.play("jump"); }
      else if (G.power === "flap" && G.flaps < 3) { G.vy = -400; G.buf = 0; G.flaps++; SFX.play("flap"); G.fx.push({k: "puff", x: G.x + PW / 2, y: G.y + PH, t: 0, life: .35}); }
    }
    const wasGround = G.ground, r = moveBox(G, PW, PH, dt, {movers: true});
    G.ground = r.ground; G.onMover = r.mover;
    if (G.ground) { G.flaps = 0; if (!wasGround && G.vy === 0) SFX.play("land"); }
    if (r.ground && r.tile === "J") { G.vy = -660; G.ground = false; SFX.play("boing"); G.fx.push({k: "puff", x: G.x + PW / 2, y: G.y + PH, t: 0, life: .35}); }
    if (r.ground && r.tile === "^") { hurt(15); G.vy = -380; G.ground = false; }
    G.x = clamp(G.x, 0, LW * T - PW);
    if (G.ground || Math.abs(G.vx) > 5) G.walkT += dt * Math.abs(G.vx) / 40;
    if (G.y > LH * T + 30) { fellIn(); return; }
    G.inv = Math.max(0, G.inv - dt); G.cool = Math.max(0, G.cool - dt);
    if (down("j") || down("f") || mouse) fire();
    // eating animation: the snack slides into the robot's mouth
    if (G.eat) { G.eat.t += dt; const s = G.eat.s; s.x += (G.x - 8 - s.x) * Math.min(1, dt * 12); s.y += (G.y - 4 - s.y) * Math.min(1, dt * 12); if (G.eat.t > .35) { finishEat(s); G.eat = null; } }
    // checkpoints, health, signs
    CHECKS.forEach((cx, i) => { if (i > G.check && G.x > cx * T - 8) { G.check = i; SFX.play("check"); say("Checkpoint!", 4, "#5df2a4"); } });
    G.items.forEach(it => { if (!it.taken && overlap(pbox(), {x: it.x, y: it.y, w: 10, h: 10})) { it.taken = true; G.hp = Math.min(100, G.hp + 30); SFX.play("pick"); say("Candy heart: +30 HP", 4, "#ff8ab8"); } });
    // snacks: fall to the ground, blink, vanish
    G.snacks.forEach(s => { s.t += dt; if (s === (G.eat && G.eat.s)) return; if (s.type !== "cottonbat" || s.t > .2) { s.vy = Math.min(600, s.vy + 1200 * dt); const o = {x: s.x + 6, y: s.y + 4, vx: 0, vy: s.vy}; const rr = moveBox(o, 20, 26, dt, {movers: true}); s.x = o.x - 6; s.y = o.y - 4; s.vy = o.vy; if (rr.mover) s.x += rr.mover.dx; } });
    G.snacks = G.snacks.filter(s => s.t < s.life && s.y < LH * T + 40);
    updateEnemies(dt); updateShots(dt); updateBoss(dt);
    // camera
    const want = G.x + PW / 2 - W * .42; G.cam += (want - G.cam) * Math.min(1, dt * 6); G.cam = clamp(G.cam, 0, LW * T - W);
    if (G.arena && !G.boss.dead) G.cam = clamp(G.cam, ARENA * T - 40, LW * T - W);
  }
  function hurt(n) { if (G.over || G.inv > 0) return; G.hp -= n; G.inv = 1.1; G.shake = .25; SFX.play("hurt"); G.vx = -G.dir * 120; if (G.vy > -100) G.vy = -220;
    if (G.hp <= 0) { G.hp = 0; die(); } }
  function fellIn() { G.hp -= 20; SFX.play("fall"); if (G.hp <= 0) { G.hp = 0; die(); return; } toCheck(); say("Oops! Fell in. -20 HP", 4, "#ff8a9a"); }
  function toCheck() { const cx = CHECKS[G.check]; G.x = cx * T; G.y = 13 * T - PH - 2; G.vx = G.vy = 0; G.inv = 1.2; G.shots = []; G.eshots = []; G.eat = null; G.sawOut = false; G.cam = clamp(G.x - W * .42, 0, LW * T - W); }

  function updateEnemies(dt) {
    const px = G.x + PW / 2, py = G.y + PH / 2;
    G.enemies.forEach(e => {
      if (e.dead) return; const d = ETYPES[e.type]; e.t += dt; e.flash = Math.max(0, e.flash - dt);
      if (Math.abs(e.x - G.x) > W * 1.1 && !(e.type === "cottonbat")) return;  // asleep off screen
      if (e.frozen > 0) { e.frozen -= dt; if (!d.flyer) { e.vy = Math.min(600, e.vy + 1500 * dt); const o = {x: e.x + 7, y: e.y + 4, vx: 0, vy: e.vy}; moveBox(o, 18, 26, dt); e.x = o.x - 7; e.y = o.y - 4; e.vy = o.vy; } }
      else if (d.flyer) {
        const near = Math.abs(px - (e.x + 16)) < 130 && Math.abs(py - e.y) < 140;
        if (near) { e.x += clamp(px - 16 - e.x, -60, 60) * dt * 1.1; e.y += clamp(py - 20 - e.y, -50, 50) * dt * .9; } else { e.x += (e.hx - e.x) * dt * .8; e.y = e.y + (e.hy + Math.sin(e.t * 2.4) * 14 - e.y) * dt * 3; }
        e.dir = px < e.x + 16 ? -1 : 1;
      } else {
        if (d.hopper) { if (e.ground !== false && e.vy === 0) { e.cd -= dt; if (e.cd <= 0) { e.vy = -380; e.vx = (px < e.x ? -1 : 1) * 70; e.cd = 1.2; } else e.vx = 0; } }
        else if (d.speed) { e.vx = e.dir * d.speed; }
        e.vy = Math.min(600, e.vy + 1500 * dt);
        const o = {x: e.x + 7, y: e.y + 4, vx: e.vx, vy: e.vy}; const rr = moveBox(o, 18, 26, dt); e.x = o.x - 7; e.y = o.y - 4; e.vy = o.vy; e.ground = rr.ground;
        if (d.speed) { if (rr.wallL || rr.wallR) e.dir *= -1;
          else if (rr.ground) { const ahead = Math.floor((e.x + 16 + e.dir * 12) / T), below = Math.floor((e.y + 31) / T); const c = tileAt(ahead, below); if (!solidCh(c) && c !== "=") e.dir *= -1; } }
        if (d.hopper && rr.ground) e.vx = 0;
        if (!d.speed && !d.hopper) e.dir = px < e.x + 16 ? -1 : 1;
        if (e.y > LH * T + 20) { e.dead = true; }
        // attacks
        e.cd -= dt;
        if (e.type === "flambe" && e.cd <= 0 && Math.abs(px - e.x) < 200 && Math.abs(py - e.y) < 40) { e.cd = 2.2; const dir = px < e.x + 16 ? -1 : 1; e.dir = dir; G.eshots.push({k: "fireball", x: e.x + 16 + dir * 8, y: e.y + 10, vx: dir * 150, vy: 0, life: 2.5, dmg: 10}); SFX.play("fire"); }
        if (e.type === "boomberry" && e.cd <= 0 && Math.abs(px - e.x) < 230) { e.cd = 2.6; const dx = px - (e.x + 16), t = 1; G.eshots.push({k: "bomb", x: e.x + 16, y: e.y + 4, vx: clamp(dx / t, -170, 170), vy: -380, life: 4, dmg: 14, grav: true}); SFX.play("bomb"); }
        if (e.type === "sparkplug") { if (e.wind > 0) { e.wind -= dt; if (e.wind <= 0) { G.fx.push({k: "spark", x: e.x + 16, y: e.y + 14, t: 0, life: .3}); SFX.play("zap"); if (Math.abs(px - (e.x + 16)) < 46 && Math.abs(py - (e.y + 16)) < 34) hurt(12); e.cd = 1.8; } }
          else if (e.cd <= 0 && Math.abs(px - (e.x + 16)) < 52 && Math.abs(py - (e.y + 16)) < 34) e.wind = .55; }
      }
      if (!e.dead && e.frozen <= 0 && overlap(pbox(), ebox(e))) hurt(10);
    });
  }
  function updateShots(dt) {
    const solidAt = (x, y) => { const c = tileAt(Math.floor(x / T), Math.floor(y / T)); return c === "G" ? !G.gateOpen : solidCh(c); };
    G.shots.forEach(s => {
      s.t += dt; if (s.grav) s.vy += 900 * dt;
      if (s.k === "saw") { if (!s.back && (s.t > .45 || solidAt(s.x + Math.sign(s.vx) * 6, s.y))) s.back = true;
        if (s.back) { const dx = G.x + PW / 2 - s.x, dy = G.y + 12 - s.y, d = Math.hypot(dx, dy) || 1; s.vx = dx / d * 420; s.vy = dy / d * 420; if (d < 14) { s.dead = true; G.sawOut = false; } } }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.k !== "saw" && solidAt(s.x, s.y)) { if (s.k === "bomb") explode(s); s.dead = true; return; }
      const box = {x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2};
      for (const e of G.enemies) { if (e.dead || !overlap(box, ebox(e))) continue;
        if (s.k === "flame") { if (s.hit.has(e)) continue; s.hit.add(e); damage(e, s.dmg); continue; }
        if (s.k === "saw") { const lt = s.hit.get(e) || -1; if (s.t - lt < .25) continue; s.hit.set(e, s.t); damage(e, s.dmg); continue; }
        if (s.k === "bomb") { explode(s); s.dead = true; break; }
        if (s.k === "ice") e.frozen = 3; damage(e, s.dmg); s.dead = true; break; }
      if (!s.dead && !G.boss.dead && G.boss.state !== "wait" && G.boss.state !== "intro" && overlap(box, bbox())) {
        if (s.k === "flame") { if (!s.hit.has("B")) { s.hit.add("B"); bossHit(s.dmg); } }
        else if (s.k === "saw") { const lt = s.hit.get("B") || -1; if (s.t - lt > .25) { s.hit.set("B", s.t); bossHit(s.dmg); } }
        else { if (s.k === "bomb") explode(s); else bossHit(s.dmg); s.dead = true; } }
      if (s.t > s.life) { if (s.k === "bomb") explode(s); if (s.k === "saw") G.sawOut = false; s.dead = true; }
    });
    G.shots = G.shots.filter(s => !s.dead);
    // enemy and boss projectiles
    G.eshots.forEach(s => {
      s.life -= dt; if (s.grav) s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.k === "wave") { s.x += 0; if (s.x < ARENA * T - 40 || s.x > GATE_X * T) s.dead = true; if (overlap(pbox(), {x: s.x - 8, y: 13 * T - 18, w: 16, h: 18})) { hurt(s.dmg); s.dead = true; } return; }
      const c = tileAt(Math.floor(s.x / T), Math.floor((s.y + 4) / T));
      if (solidCh(c) && !(c === "G" && G.gateOpen)) { if (s.k === "bomb") { boomAt(s.x, s.y, 34, s.dmg); } s.dead = true; return; }
      const r = s.k === "hammer" ? 9 : 6;
      if (overlap(pbox(), {x: s.x - r, y: s.y - r, w: r * 2, h: r * 2})) { if (s.k === "bomb") boomAt(s.x, s.y, 34, s.dmg); else { hurt(s.dmg); if (s.k === "hammer") say("BONK! Hammer to the head!", 4, "#ffd08a"); } s.dead = true; }
      if (s.life <= 0) s.dead = true;
    });
    G.eshots = G.eshots.filter(s => !s.dead);
  }
  function explode(s) { SFX.play("boom"); G.shake = .2; G.fx.push({k: "boom", x: s.x, y: s.y, t: 0, life: .45, r: 44});
    G.enemies.forEach(e => { if (!e.dead) { const b = ebox(e); if (Math.hypot(b.x + b.w / 2 - s.x, b.y + b.h / 2 - s.y) < 48) damage(e, s.dmg); } });
    if (!G.boss.dead && G.boss.state !== "wait") { const b = bbox(); if (Math.abs(b.x + b.w / 2 - s.x) < 70 && Math.abs(b.y + b.h / 2 - s.y) < 70) bossHit(s.dmg); } }
  function boomAt(x, y, r, dmg) { SFX.play("boom"); G.fx.push({k: "boom", x, y, t: 0, life: .4, r}); if (Math.hypot(G.x + PW / 2 - x, G.y + PH / 2 - y) < r + 6) hurt(dmg); }

  /* KING DOUBLE DEE: walks at you, throws hammers in arcs, jumps and ground-pounds (shockwaves along the floor: jump them),
     and belly-charges across the room. Half health: faster and three hammers at a time. */
  function updateBoss(dt) {
    const B = G.boss; B.flash = Math.max(0, B.flash - dt); B.jiggle = Math.max(0, B.jiggle - dt);
    if (B.state === "wait") { if (G.x > ARENA * T) { G.arena = true; B.state = "intro"; MUS.play(SONGS.boss, true); SFX.play("roar");
        for (let y = 6; y <= 12; y++) M[y][ARENA - 2] = "B"; // the door slams shut behind you
        talk("KING DOUBLE DEE", kingFace, ["HOHOHO! So YOU'RE the little robot who wants my puffball back!", "Nobody gets past the KING... or THESE!", "Get ready to get BONKED!"], () => { B.state = "walk"; B.t = 0; }); }
      return; }
    if (B.state === "intro") return;
    const cx = B.x + 64, px = G.x + PW / 2, fast = B.half ? 1.4 : 1;
    B.vy = Math.min(900, B.vy + 1500 * dt);
    const o = {x: B.x + 26, y: B.y + 16, vx: B.vx, vy: B.vy}; const r = moveBox(o, 76, 110, dt); const landed = r.ground && !B.ground; B.ground = r.ground; B.x = o.x - 26; B.y = o.y - 16; B.vy = o.vy;
    B.x = clamp(B.x, ARENA * T - 30, GATE_X * T - 112);
    if (B.state === "down") { B.vx = 0; B.t += dt; return; }
    B.t += dt;
    if (B.state === "walk") { B.dir = px < cx ? -1 : 1; B.vx = B.dir * 40 * fast;
      if (B.t > 1.3 / fast) { B.vx = 0; B.t = 0; const pick = B.act++ % 4; B.state = pick === 0 || pick === 2 ? "throw" : pick === 1 ? "pound" : "charge"; if (B.state === "charge") { say("BELLY CHARGE! Jump over him!", 4, "#ffb8e0"); B.jiggle = 1; } } }
    else if (B.state === "throw") { B.vx = 0;
      if (B.t > .5 && !B.thrown) { B.thrown = true; SFX.play("throw"); const n = B.half ? 3 : 1; for (let i = 0; i < n; i++) { const dx = px - (cx + B.dir * 30); G.eshots.push({k: "hammer", x: cx + B.dir * 40, y: B.y + 30, vx: clamp(dx / 1.1, -260, 260) + (i - (n - 1) / 2) * 60, vy: -430 - i * 40, life: 4, dmg: 14, grav: true}); } }
      if (B.t > 1.2) { B.thrown = false; B.state = "walk"; B.t = 0; } }
    else if (B.state === "pound") {
      if (!B.jumped) { B.jumped = true; B.vy = -720; B.vx = clamp((px - cx) * 1.1, -170, 170); SFX.play("jump"); }
      if (landed && B.t > .2) { B.vx = 0; SFX.play("thud"); G.shake = .45; B.jiggle = .8; [-1, 1].forEach(d => G.eshots.push({k: "wave", x: cx, y: 13 * T - 10, vx: d * 210 * fast, vy: 0, life: 3, dmg: 14})); say("Shockwave! JUMP!", 4, "#ffd08a"); B.state = "rest"; B.t = 0; B.jumped = false; } }
    else if (B.state === "charge") { if (B.t < .6) { B.vx = 0; B.jiggle = .5; } else { B.vx = B.dir * 260 * fast; if (r.wallL || r.wallR || B.x <= ARENA * T - 30 || B.x >= GATE_X * T - 112) { B.vx = 0; SFX.play("thud"); G.shake = .3; B.state = "rest"; B.t = 0; } } }
    else if (B.state === "rest") { B.vx = 0; if (B.t > .7 / fast) { B.state = "walk"; B.t = 0; } }
    if (overlap(pbox(), bbox())) hurt(15);
  }
  function freeSirby() { G.freed = true; SFX.play("free");
    talk("SIRBY", sirby, ["Hiyo! Hiyo! You came for me!", "King Double Dee locked me up for eating his cake.", "...Okay, I ate ALL the cakes. Let's go suck up some bots!"], () => win()); }

  /* ---------------- win / lose ---------------- */
  const PROG_KEY = "bot-blaster-story";
  function markDone(n) { let p; try { p = JSON.parse(localStorage.getItem(PROG_KEY)) || {done: {}}; } catch (e) { p = {done: {}}; } p.done = p.done || {}; p.done[n] = true; try { localStorage.setItem(PROG_KEY, JSON.stringify(p)); } catch (e) {} }
  const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  function win() { G.over = true; markDone(2); MUS.play(SONGS.win, false); SFX.play("win"); $("won-stats").textContent = "Time " + mmss(G.time) + " · Enemies beaten: " + G.kills + " · Snacks eaten: " + G.eaten; $("won").hidden = false; }
  function die() { G.over = true; MUS.stop(); $("dead-stats").textContent = "Time " + mmss(G.time) + " · Enemies beaten: " + G.kills; $("dead").hidden = false; }
  function fromCheckpoint() { $("dead").hidden = true; G.over = false; G.hp = 100; toCheck(); G.snacks = [];
    const B = G.boss; if (!B.dead && G.arena) { B.hp = B.max; B.half = false; B.x = 212 * T; B.y = 13 * T - 126; B.state = "wait"; B.vx = 0; G.arena = false; for (let y = 6; y <= 12; y++) M[y][ARENA - 2] = "."; }
    MUS.play(B.dead ? SONGS.after : SONGS.level, true); say("Back at the checkpoint. You got this!", 4, "#5df2a4"); }
  function begin() { ["title", "dead", "won"].forEach(id => $(id).hidden = true); reset(); started = true; SFX.play("pick"); MUS.play(SONGS.level, true);
    talk("YOU", heroFace, ["KING DOUBLE DEE snatched Sirby and took him to his candy castle!", "Knock enemies out, then press E to EAT them and steal their powers.", "Let's go get Sirby back!"]); }

  /* ---------------- render ---------------- */
  function fit() { const dpr = Math.min(2, window.devicePixelRatio || 1); screen.width = Math.floor(innerWidth * dpr); screen.height = Math.floor(innerHeight * dpr); screen.style.width = innerWidth + "px"; screen.style.height = innerHeight + "px";
    SC = Math.min(screen.width / W, screen.height / H); }
  addEventListener("resize", fit); fit();
  const BGCL = Array.from({length: 26}, (_, i) => ({x: i * 170 + rnd() * 80, y: 20 + rnd() * 70, s: .6 + rnd() * .8}));
  function cloudShape(g, x, y, s, col) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, 26 * s, 10 * s, 0, 0, 7); g.ellipse(x - 16 * s, y + 3 * s, 14 * s, 8 * s, 0, 0, 7); g.ellipse(x + 15 * s, y + 2 * s, 16 * s, 9 * s, 0, 0, 7); g.ellipse(x + 2 * s, y - 7 * s, 13 * s, 9 * s, 0, 0, 7); g.fill(); }
  function drawBG(g, cam) {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#9ad8ff"); sky.addColorStop(.6, "#ffd0ec"); sky.addColorStop(1, "#fff0d8"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fff8c8"; g.beginPath(); g.arc(390 - cam * .02, 52, 22, 0, 7); g.fill();
    BGCL.forEach(c => { const x = ((c.x - cam * .15) % (26 * 170) + 26 * 170) % (26 * 170) - 80; if (x < W + 80) cloudShape(g, x, c.y, c.s, "rgba(255,255,255,.85)"); });
    // far candy castle on a hill, getting closer as you go
    const cx = 3000 - cam * .25; g.fillStyle = "#e8a8d8"; g.beginPath(); g.ellipse(cx + 40, 230, 220, 70, 0, 0, 7); g.fill();
    g.fillStyle = "#c88ad8"; g.fillRect(cx, 120, 80, 80); [[-14, 100], [32, 84], [78, 100]].forEach(([dx, y]) => { g.fillRect(cx + dx, y, 18, 200 - y); g.fillStyle = "#ff7ab8"; g.beginPath(); g.moveTo(cx + dx - 4, y); g.lineTo(cx + dx + 9, y - 22); g.lineTo(cx + dx + 22, y); g.fill(); g.fillStyle = "#c88ad8"; });
    g.fillStyle = "#6a3aa0"; g.fillRect(cx + 30, 160, 20, 40);
    // rolling hills (two layers)
    [[.3, "#b8f0c8", 196, 22], [.5, "#8ee0b0", 214, 16]].forEach(([p, col, base, amp]) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) { const wx = x + cam * p; g.lineTo(x, base - amp * Math.sin(wx / 90) - amp * .5 * Math.sin(wx / 37)); } g.lineTo(W, H); g.fill(); });
  }
  function drawTiles(g, cam) {
    const x0 = Math.max(0, Math.floor(cam / T)), x1 = Math.min(LW - 1, x0 + Math.ceil(W / T) + 1);
    // cave backdrop
    const cl = CAVE[0] * T - cam, cr = (CAVE[1] + 1) * T - cam; if (cr > 0 && cl < W) { g.fillStyle = "#2a1440"; g.fillRect(Math.max(0, cl), 0, Math.min(W, cr) - Math.max(0, cl), H);
      g.fillStyle = "#3a1a54"; for (let x = CAVE[0]; x <= CAVE[1]; x += 3) { const sx = x * T - cam; g.fillRect(sx + 4, 80 + (x * 37) % 70, 3, 20); } }
    // castle wall behind the throne room: stone rows, two pink banners
    const al = (ARENA - 3) * T - cam; if (al < W) { const l = Math.max(0, al); g.fillStyle = "#b080d8"; g.fillRect(l, 0, W - l, H); g.fillStyle = "#9a68c8";
      for (let y = 0; y < H; y += 16) { g.fillRect(l, y + 15, W - l, 1); for (let wx = (ARENA - 3) * T + ((y / 16) % 2) * 16; wx < LW * T; wx += 32) { const sx = wx - cam; if (sx >= l && sx < W) g.fillRect(sx, y, 1, 15); } }
      [205, 214].forEach(tx => { const sx = tx * T - cam; g.fillStyle = "#ffd23a"; g.fillRect(sx, 40, 20, 4); g.fillStyle = "#ff7ab8"; g.fillRect(sx + 2, 44, 16, 40); g.beginPath(); g.moveTo(sx + 2, 84); g.lineTo(sx + 10, 76); g.lineTo(sx + 18, 84); g.fillStyle = "#b080d8"; g.fill(); }); }
    for (let tx = x0; tx <= x1; tx++) for (let ty = 0; ty < LH; ty++) {
      const c = M[ty][tx]; if (c === ".") continue; const sx = Math.round(tx * T - cam), sy = ty * T - 2; const cave = tx >= CAVE[0] && tx <= CAVE[1];
      let im;
      if (c === "#") { const above = ty > 0 ? M[ty - 1][tx] : "."; const top = !(solidCh(above) && above !== "^" && above !== "J"); im = cave ? (top ? TILE.ctop : TILE.cdirt) : top ? TILE.top[tx % 3] : TILE.dirt[(tx + ty) % 2]; }
      else if (c === "B") im = cave ? TILE.cdirt : TILE.block; else if (c === "=") im = TILE.cloud; else if (c === "^") im = TILE.spike; else if (c === "J") im = TILE.jelly; else if (c === "G") { if (G.gateOpen) continue; im = TILE.gate; }
      if (im) g.drawImage(im, sx, sy);
    }
  }
  function spr(g, cv, x, y, dir, alpha) { if (alpha !== undefined) g.globalAlpha = alpha; g.drawImage(dir < 0 ? flipped(cv) : cv, Math.round(x), Math.round(y)); g.globalAlpha = 1; }
  function outlined(g, txt, x, y, size, col, align) { g.font = "800 " + size + "px system-ui, sans-serif"; g.textAlign = align || "center"; g.textBaseline = "middle"; g.lineWidth = Math.max(2, size / 4); g.strokeStyle = "#1a0a28"; g.lineJoin = "round"; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y); }
  function render() {
    const g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#1a1030"; g.fillRect(0, 0, screen.width, screen.height);
    const ox = (screen.width - W * SC) / 2, oy = (screen.height - H * SC) / 2; g.setTransform(SC, 0, 0, SC, ox, oy); g.imageSmoothingEnabled = false;
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    if (!G) { reset(); }
    const shake = G.shake > 0 ? (Math.random() - .5) * 6 * G.shake / .25 : 0, cam = Math.round(G.cam + shake);
    drawBG(g, G.cam); drawTiles(g, cam);
    g.save(); g.translate(-cam, -2);
    // signs and checkpoint flags
    SIGNS.forEach(([tx]) => { const x = tx * T; g.fillStyle = "#8a5a2a"; g.fillRect(x + 7, 13 * T - 22, 3, 22); g.fillStyle = "#fff0dc"; g.fillRect(x - 4, 13 * T - 36, 26, 16); g.fillStyle = "#c88a5a"; g.fillRect(x - 4, 13 * T - 22, 26, 2); g.fillStyle = "#3a2a10"; g.fillRect(x, 13 * T - 31, 16, 2); g.fillRect(x, 13 * T - 27, 12, 2); });
    CHECKS.forEach((tx, i) => { if (i === 0) return; const x = tx * T; g.fillStyle = "#eaeaf0"; g.fillRect(x, 13 * T - 40, 2, 40); g.fillStyle = i <= G.check ? "#5df2a4" : "#ff7ab8"; g.beginPath(); g.moveTo(x + 2, 13 * T - 40); g.lineTo(x + 18, 13 * T - 34); g.lineTo(x + 2, 13 * T - 28); g.fill(); });
    G.items.forEach(it => { if (it.taken) return; const b = Math.sin(G.time * 4) * 2; g.fillStyle = "#ff4d8a"; g.beginPath(); g.arc(it.x + 3, it.y + 3 + b, 3.5, 0, 7); g.arc(it.x + 8, it.y + 3 + b, 3.5, 0, 7); g.moveTo(it.x - .5, it.y + 4 + b); g.lineTo(it.x + 5.5, it.y + 11 + b); g.lineTo(it.x + 11.5, it.y + 4 + b); g.fill(); g.fillStyle = "#ffc0d8"; g.fillRect(it.x + 1, it.y + 1 + b, 2, 2); });
    G.movers.forEach(m => { for (let k = 0; k < m.w / T; k++) g.drawImage(TILE.cloud, Math.round(m.x + k * T), m.y); g.fillStyle = "#ff7ab8"; g.fillRect(Math.round(m.x) + 4, m.y + 12, m.w - 8, 2); });
    // boss arena cage + Sirby
    { const x = CAGE_X * T - 8, y = 13 * T - 52; g.drawImage(sirby, 0, 0, 128, 128, x + 4, y + 10 + Math.sin(G.time * 3) * 1.5, 40, 40);
      if (!G.freed) { g.fillStyle = "#5c6372"; g.fillRect(x, y, 48, 4); g.fillRect(x, y + 50, 48, 4); for (let k = 0; k <= 48; k += 8) g.fillRect(x + k, y, 3, 52); g.fillStyle = "#9aa3b4"; for (let k = 0; k <= 48; k += 8) g.fillRect(x + k, y, 1, 52); } }
    // boss
    const B = G.boss;
    if (B.state !== "wait" || Math.abs(B.x - G.x) < W) {
      const jig = B.jiggle > 0 ? Math.sin(G.time * 40) * 3 * Math.min(1, B.jiggle) : 0;
      g.save(); g.translate(Math.round(B.x + 64), Math.round(B.y + 128)); if (B.dead) { g.rotate(-Math.PI / 2 * Math.min(1, B.t * 2)); }
      g.scale(B.dir > 0 ? -1 : 1, 1 + jig / 128); if (B.flash > 0) g.filter = "brightness(2.2)"; g.drawImage(kingdd, -64, -128); g.filter = "none";
      if (jig) { g.fillStyle = "rgba(255,150,200,.0)"; } g.restore();
    }
    // snacks (knocked out, dizzy stars) + their EAT label
    G.snacks.forEach(s => { const blink = s.life - s.t < 2 && Math.floor(s.t * 8) % 2; if (blink) return; g.save(); g.translate(Math.round(s.x + 16), Math.round(s.y + 16)); g.rotate(Math.PI); g.drawImage(ESP[s.type], -16, -16); g.restore();
      for (let k = 0; k < 3; k++) { const a = G.time * 5 + k * 2.1; g.fillStyle = "#fff07a"; g.fillRect(Math.round(s.x + 16 + Math.cos(a) * 12) - 1, Math.round(s.y - 2 + Math.sin(a) * 4) - 1, 3, 3); } });
    // enemies
    G.enemies.forEach(e => { if (e.dead) return; const cv = ESP[e.type]; let y = e.y; if (e.type === "gumgoon" || e.type === "sparkplug" || e.type === "flambe") y += Math.abs(Math.sin(e.t * 8)) * -2;
      if (e.flash > 0) g.filter = "brightness(2.5)"; spr(g, cv, e.x, y, -e.dir); g.filter = "none";
      if (e.frozen > 0) { g.fillStyle = "rgba(150,220,255,.55)"; g.fillRect(Math.round(e.x + 4), Math.round(e.y + 1), 24, 30); g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(Math.round(e.x + 6), Math.round(e.y + 3), 3, 10); }
      if (e.wind > 0) { g.strokeStyle = "#fff07a"; g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28; g.moveTo(e.x + 16, e.y + 14); g.lineTo(e.x + 16 + Math.cos(a) * 20, e.y + 14 + Math.sin(a) * 14); } g.stroke(); } });
    // player
    if (!(G.inv > 0 && Math.floor(G.inv * 14) % 2)) {
      const f = !G.ground ? 2 : Math.abs(G.vx) > 10 ? Math.floor(G.walkT * 3) % 2 : 0;
      const px = Math.round(G.x + PW / 2 - 16), py = Math.round(G.y + PH - 31); spr(g, hero[f], px, py, G.dir);
      if (G.power) { g.fillStyle = POWERS[G.power].col; const vx = G.dir > 0 ? px + 14 : px + 32 - 14 - 11; g.globalAlpha = .55; g.fillRect(vx, py + 5, 11, 5); g.globalAlpha = 1; g.fillRect(G.dir > 0 ? px + 29 : px + 2, py + 16, 2, 4); }
      if (G.eat) { g.fillStyle = "rgba(255,255,255,.6)"; const mx = G.dir > 0 ? px + 26 : px + 6; for (let k = 0; k < 3; k++) { g.fillRect(mx + G.dir * (6 + k * 7) - (Math.floor(G.time * 30) + k * 4) % 6 * G.dir, py + 8 + k * 4, 5, 1); } }
    }
    // player shots
    G.shots.forEach(s => {
      if (s.k === "pellet") { g.fillStyle = "#5df2ff"; g.fillRect(Math.round(s.x) - 3, Math.round(s.y) - 1, 6, 3); g.fillStyle = "#ffffff"; g.fillRect(Math.round(s.x) - 1, Math.round(s.y), 3, 1); }
      else if (s.k === "flame") { const k = s.t / s.life; g.fillStyle = k < .3 ? "#fff07a" : k < .65 ? "#ff8a2a" : "rgba(200,60,30,.6)"; const r = 2 + k * 5; g.beginPath(); g.arc(s.x, s.y, r, 0, 7); g.fill(); }
      else if (s.k === "ice") { g.fillStyle = "#c8f0ff"; g.beginPath(); g.moveTo(s.x + 6 * Math.sign(s.vx), s.y); g.lineTo(s.x, s.y - 4); g.lineTo(s.x - 6 * Math.sign(s.vx), s.y); g.lineTo(s.x, s.y + 4); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(s.x - 1, s.y - 1, 2, 2); }
      else if (s.k === "bomb") { g.fillStyle = "#4a5ad8"; g.beginPath(); g.arc(s.x, s.y, 5, 0, 7); g.fill(); g.fillStyle = "#ffb02a"; g.fillRect(s.x + 2, s.y - 7, 2, 3); }
      else if (s.k === "saw") { g.save(); g.translate(s.x, s.y); g.rotate(s.t * 30); g.fillStyle = "#c8ccd8"; for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.fillRect(-1, -9, 3, 4); } g.fillStyle = "#e8e8f0"; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.fillStyle = "#8a8ea0"; g.fillRect(-1, -1, 3, 3); g.restore(); }
    });
    // enemy shots
    G.eshots.forEach(s => {
      if (s.k === "fireball") { g.fillStyle = "#ff8a2a"; g.beginPath(); g.arc(s.x, s.y, 5, 0, 7); g.fill(); g.fillStyle = "#fff07a"; g.beginPath(); g.arc(s.x, s.y, 2.5, 0, 7); g.fill(); }
      else if (s.k === "bomb") { g.fillStyle = "#2a3a9a"; g.beginPath(); g.arc(s.x, s.y, 5, 0, 7); g.fill(); g.fillStyle = Math.floor(G.time * 10) % 2 ? "#ff4d4d" : "#ffe04a"; g.fillRect(s.x + 1, s.y - 7, 2, 3); }
      else if (s.k === "hammer") g.drawImage(hammer[Math.floor(G.time * 12) % 4], Math.round(s.x) - 12, Math.round(s.y) - 12);
      else if (s.k === "wave") { g.fillStyle = "#ffe8b0"; g.beginPath(); g.moveTo(s.x - 10, 13 * T); g.quadraticCurveTo(s.x, 13 * T - 26, s.x + 10, 13 * T); g.fill(); g.fillStyle = "#c8a060"; g.fillRect(s.x - 6, 13 * T - 3, 12, 3); }
    });
    // effects
    G.fx.forEach(f => { const k = f.t / f.life;
      if (f.k === "bolt") { g.strokeStyle = "#fff07a"; g.lineWidth = 2; g.beginPath(); for (let b = 0; b < 3; b++) { g.moveTo(f.x, f.y); let x = f.x, y = f.y; for (let i = 0; i < 6; i++) { x += f.d * 16; y = f.y + (Math.random() - .5) * 40; g.lineTo(x, y); } } g.stroke(); g.strokeStyle = "#ffffff"; g.lineWidth = 1; g.stroke(); }
      else if (f.k === "boom") { g.fillStyle = k < .4 ? "#fff6b0" : k < .7 ? "#ff8a2a" : "rgba(80,70,90,.6)"; g.beginPath(); g.arc(f.x, f.y, (f.r || 36) * (.4 + k * .7), 0, 7); g.fill(); }
      else if (f.k === "pop") { g.fillStyle = "#ffffff"; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; g.fillRect(f.x + Math.cos(a) * k * 22, f.y + Math.sin(a) * k * 22, 3, 3); } }
      else if (f.k === "puff") { g.fillStyle = "rgba(255,255,255," + (1 - k) + ")"; g.beginPath(); g.arc(f.x - 6 - k * 6, f.y, 4 + k * 4, 0, 7); g.arc(f.x + 6 + k * 6, f.y, 4 + k * 4, 0, 7); g.fill(); }
      else if (f.k === "spark") { g.strokeStyle = "#fff07a"; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; g.moveTo(f.x, f.y); g.lineTo(f.x + Math.cos(a) * 44, f.y + Math.sin(a) * 30); } g.stroke(); }
    });
    // labels in the world: EAT prompts over snacks, sign text, cage prompt
    const pcx = G.x + PW / 2;
    G.snacks.forEach(s => { if (G.eat && G.eat.s === s) return; const p = ETYPES[s.type].power, near = Math.abs(s.x + 16 - pcx) < 44;
      outlined(g, near ? "Press E: EAT!" : "EAT ME (E)", s.x + 16, s.y - 24, near ? 13 : 11, near ? "#ffffff" : "#ffe680");
      outlined(g, p ? "for " + POWERS[p].name + " power" : "for +15 HP", s.x + 16, s.y - 10, 11, p ? POWERS[p].col : "#5df2a4"); });
    SIGNS.forEach(([tx, lines]) => { if (Math.abs(tx * T + 8 - pcx) < 80) { const sx = clamp(tx * T + 8, cam + 150, cam + W - 150); lines.forEach((l, i) => outlined(g, l, sx, 13 * T - 118 + i * 17, 13, "#ffffff")); } });
    if (G.boss.dead && !G.freed && G.gateOpen && Math.abs(CAGE_X * T + 16 - pcx) < 90) outlined(g, "Press E to free Sirby!", CAGE_X * T + 16, 13 * T - 70, 13, "#5df2a4");
    g.restore();
    hud(g);
    g.restore();
  }
  function hud(g) {
    // health
    g.fillStyle = "rgba(20,10,40,.7)"; g.fillRect(6, 6, 132, 22); g.fillStyle = "#4a2a4a"; g.fillRect(34, 12, 98, 10); g.fillStyle = G.hp > 35 ? "#5df2a4" : "#ff4d6d"; g.fillRect(34, 12, 98 * clamp(G.hp / 100, 0, 1), 10);
    outlined(g, "HP", 20, 17, 11, "#ffffff");
    // power
    const p = G.power ? POWERS[G.power] : null; g.fillStyle = "rgba(20,10,40,.7)"; g.fillRect(144, 6, 170, 22);
    g.fillStyle = p ? p.col : "#5df2ff"; g.fillRect(150, 11, 12, 12); outlined(g, p ? "POWER: " + p.name : "BLASTER", 168, 17, 11, p ? p.col : "#9ff0ff", "left");
    if (p) outlined(g, "Q = spit", 310, 17, 9, "#c8d2ea", "right");
    // boss bar
    const B = G.boss; if (G.arena && !B.dead && B.state !== "wait") { g.fillStyle = "rgba(20,10,40,.8)"; g.fillRect(90, H - 24, 300, 18); g.fillStyle = "#4a2a4a"; g.fillRect(96, H - 19, 288, 8); g.fillStyle = "#ff6aa8"; g.fillRect(96, H - 19, 288 * B.hp / B.max, 8); outlined(g, "KING DOUBLE DEE", 240, H - 30, 11, "#ffb8e0"); }
    // toasts (big, at least 4 s)
    G.toasts.forEach((t, i) => { const a = Math.min(1, (t.life - t.t) * 2, t.t * 6); g.globalAlpha = a; outlined(g, t.txt, W / 2, 50 + i * 20, 14, t.col); g.globalAlpha = 1; });
    // dialog box with the speaker's face, words typed out
    const D = G.dialog; if (D) { const bh = 74, by = H - bh - 6; g.fillStyle = "rgba(20,10,40,.94)"; g.fillRect(8, by, W - 16, bh); g.strokeStyle = "#ffb8e0"; g.lineWidth = 2; g.strokeRect(8, by, W - 16, bh);
      const bob = Math.floor(D.t * CPS) < D.lines[D.i].length ? Math.abs(Math.sin(D.t * 18)) * 2 : 0;
      g.fillStyle = "#2a1a50"; g.fillRect(16, by + 8, 58, 58); g.imageSmoothingEnabled = false; const fw = 54, fh = Math.min(54, fw * D.face.height / D.face.width); g.drawImage(D.face, 18, by + 10 + (54 - fh) / 2 - bob, fw, fh);
      outlined(g, D.who, 84, by + 14, 11, "#ffb8e0", "left");
      const shown = D.lines[D.i].slice(0, Math.floor(D.t * CPS)); g.font = "700 13px system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = "#ffffff";
      const words = shown.split(" "), lines = []; let line = ""; words.forEach(w => { const tt = line ? line + " " + w : w; if (g.measureText(tt).width > W - 110 && line) { lines.push(line); line = w; } else line = tt; }); if (line) lines.push(line);
      lines.forEach((l, i) => g.fillText(l, 84, by + 34 + i * 17));
      if (Math.floor(D.t * CPS) >= D.lines[D.i].length && Math.floor(G.time * 2) % 2) outlined(g, "E / click", W - 18, by + bh - 10, 10, "#ffe680", "right"); }
  }

  function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.033, (now - last) / 1000 || 0); last = now; if (started && G && !G.over) update(dt); render(); }
  $("start").addEventListener("click", begin); $("again").addEventListener("click", begin); $("restart").addEventListener("click", begin); $("retry").addEventListener("click", fromCheckpoint);
  reset(); requestAnimationFrame(loop);
  window.__plat = {get G() { return G; }, keys, begin, fire, tryEat, spit, get M() { return M; }, T, POWERS, ETYPES};   // for automated tests
})();
