/* Story Mode level 2, "Sweet Dream Castle" (v2, 2026-12-02): a side-scrolling platformer with a shooting-star shooter section.
   - Most enemies just POP (stomp them or shoot them). A few GLOW: they carry a power. Knock one out, walk up, press E to EAT it.
     Powers: FIRE (flamethrower, burns cracked walls), ICE (freeze breath: frozen enemies are blocks you can stand on),
     BOMB (big lobbed bombs, blow up cracked walls), SPARK (electric burst all around you).
   - After the cave you hop on a SHOOTING STAR: an auto-scrolling shooter through candy-cloud terrain, mini-boss GUMBALL BLIMP,
     then the star drops you at the castle.
   - Boss KING DOUBLE DEE: hammers, ground-pound shockwaves, belly slide (jump over it), and you can stomp his head.
   - 3 hidden gold gumdrops, score, stomp combos.
   All art, sound and the level are made in code; music is the game's mp3s. Enemies and layout are original;
   King Double Dee and Sirby are this game's own characters. */
(function () {
  "use strict";
  const W = 480, H = 270, T = 16;
  const screen = document.getElementById("screen"), ctx = screen.getContext("2d");
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (() => { let s = 777; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  let SC = 2;

  /* ---------------- sound effects (generated) ---------------- */
  const SFX = (() => { let ac = null, on = true; try { on = localStorage.getItem("bot-blaster-sfx") !== "off"; } catch (e) {}
    const ac0 = () => { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } if (ac.state === "suspended") ac.resume(); return ac; };
    const tone = (a, f0, f1, d, type, v, dl) => { const t = a.currentTime + (dl || 0), o = a.createOscillator(), gn = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + d + .02); };
    const noise = (a, d, v, f, k, dl) => { const t = a.currentTime + (dl || 0), n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
      const s = a.createBufferSource(), fl = a.createBiquadFilter(), gn = a.createGain(); s.buffer = b; fl.type = k || "lowpass"; fl.frequency.value = f; gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl); fl.connect(gn); gn.connect(a.destination); s.start(t); };
    const DEF = {
      shoot: a => tone(a, 900, 300, .07, "square", .05), star: a => tone(a, 1400, 700, .06, "square", .035),
      spark: a => { tone(a, 1900, 300, .25, "sawtooth", .08); noise(a, .2, .1, 5000, "highpass"); },
      fire: a => noise(a, .07, .05, 1200), ice: a => tone(a, 2600, 1800, .06, "triangle", .03), bomb: a => tone(a, 300, 160, .12, "triangle", .06),
      boom: a => { noise(a, .5, .3, 900); tone(a, 140, 40, .45, "sine", .25); }, crumble: a => { noise(a, .4, .22, 600); tone(a, 200, 60, .3, "square", .06); },
      hit: a => tone(a, 300, 120, .05, "square", .06),
      pop: a => { tone(a, 500, 1400, .09, "square", .07); noise(a, .08, .06, 3000, "highpass", .02); [988, 1319].forEach((f, i) => tone(a, f, f, .06, "triangle", .05, .05 + i * .05)); },
      stomp: (a, n) => { tone(a, 200, 80, .08, "square", .1); const f = 660 * Math.pow(1.19, Math.min(8, n || 0)); tone(a, f, f * 1.5, .12, "square", .07, .04); },
      ko: a => tone(a, 500, 120, .3, "square", .08), hurt: a => { tone(a, 380, 70, .3, "sawtooth", .15); noise(a, .15, .1, 600); },
      jump: a => tone(a, 260, 620, .14, "square", .05), land: a => noise(a, .05, .05, 500),
      boing: a => { tone(a, 180, 900, .35, "sine", .14); tone(a, 360, 1400, .25, "triangle", .05); },
      chomp: a => { tone(a, 160, 60, .12, "square", .12); noise(a, .1, .12, 900, "bandpass", .05); [523, 784, 1047].forEach((f, i) => tone(a, f, f, .1, "square", .06, .15 + i * .08)); },
      spit: a => { noise(a, .2, .1, 1500, "bandpass"); tone(a, 500, 200, .15, "triangle", .05); },
      pick: a => { tone(a, 880, 880, .07, "square", .06); tone(a, 1320, 1320, .1, "square", .06, .07); },
      gold: a => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(a, f, f, .12, "square", .06, i * .07)),
      check: a => { tone(a, 660, 660, .1, "triangle", .08); tone(a, 990, 990, .16, "triangle", .08, .1); },
      roar: a => { tone(a, 110, 55, 1.1, "sawtooth", .22); tone(a, 160, 70, 1, "square", .08); noise(a, 1, .18, 700); }, throw: a => noise(a, .2, .12, 1800, "bandpass"),
      thud: a => { noise(a, .3, .25, 300); tone(a, 90, 40, .35, "sine", .25); }, fall: a => tone(a, 700, 60, .7, "triangle", .1),
      whoosh: a => { noise(a, .8, .2, 1200, "bandpass"); tone(a, 300, 1500, .7, "triangle", .06); },
      free: a => [784, 988, 1175, 1568].forEach((f, i) => tone(a, f, f, .1, "triangle", .07, i * .07)), win: a => [523, 659, 784, 1047].forEach((f, i) => tone(a, f, f, .18, "square", .08, i * .14)),
      blip: (a, f) => tone(a, f, f * .97, .05, "square", .05)
    };
    return { play(n, arg) { if (!on) return; const a = ac0(); if (a && DEF[n]) try { DEF[n](a, arg); } catch (e) {} }, toggle() { on = !on; try { localStorage.setItem("bot-blaster-sfx", on ? "on" : "off"); } catch (e) {} return on; } }; })();

  /* ---------------- music: the game's own mp3s ---------------- */
  const MUS = (() => { const a = new Audio(); a.volume = .4; let on = true, cur = null; try { on = localStorage.getItem("bot-blaster-music") !== "off"; } catch (e) {}
    return { play(song, loop) { if (cur === song && !a.paused) return; cur = song; a.loop = !!loop; a.src = "../music/" + encodeURIComponent(song) + ".mp3"; if (on) a.play().catch(() => {}); },
      toggle() { on = !on; try { localStorage.setItem("bot-blaster-music", on ? "on" : "off"); } catch (e) {} if (on && cur) a.play().catch(() => {}); else a.pause(); return on; }, stop() { a.pause(); cur = null; } }; })();
  const SONGS = {level: "Brisk Platform Groove", star: "Pixel Dash", boss: "Pixelated Fury", after: "Happy to Be Wrong", win: "Pixel Victory"};

  /* ---------------- sprites (16-bit engine from ../art16) ---------------- */
  const mk = (w, h, body, det) => SPRITE16.make(w, h, body, det);
  const flipCache = new Map();
  const flipped = cv => { let f = flipCache.get(cv); if (!f) { f = document.createElement("canvas"); f.width = cv.width; f.height = cv.height; const g = f.getContext("2d"); g.translate(cv.width, 0); g.scale(-1, 1); g.drawImage(cv, 0, 0); flipCache.set(cv, f); } return f; };

  const hero = [0, 1, 2].map(k => mk(32, 32, S => {
    const lg = k === 0 ? [0, 0] : k === 1 ? [2, -2] : [-2, 1];
    S.R(10 + lg[0], 22, 5, 8, "#3a3f48"); S.R(17 + lg[1], 22, 5, 8, "#3a3f48");
    S.RR(8 + lg[0], 27, 9, 4, 2, "#2b2f38"); S.RR(16 + lg[1], 27, 9, 4, 2, "#2b2f38");
    S.RR(8, 13, 16, 11, 3, "#8a94a8", {R: 5}); S.RR(6, 2, 20, 13, 3, "#ffc857", {R: 6}); S.R(15, 0, 2, 3, "#3a3f48"); S.RR(18, 16, 12, 5, 2, "#4a5470", {R: 3});
  }, (D) => { D(14, 5, 11, 5, "#14161c"); D(21, 6, 3, 3, "#eaf2ff"); D(15, 0, 2, 1, "#ff4d6d"); D(29, 17, 1, 3, "#5df2ff"); D(10, 16, 4, 1, "#c8d0e0"); }));
  const heroFace = (() => { const c = document.createElement("canvas"); c.width = 34; c.height = 30; const g = c.getContext("2d"); const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    R(3, 5, 28, 22, "#ffc857"); R(3, 23, 28, 4, "#b8862b"); R(15, 2, 4, 4, "#3a3f48"); R(6, 10, 22, 8, "#14161c"); R(9, 12, 4, 4, "#eaf2ff"); R(21, 12, 4, 4, "#eaf2ff"); R(13, 21, 8, 1, "#3a2a10"); return c; })();

  const POWERS = {
    fire: {name: "FIRE", col: "#ff8a2a", tip: "Hold J: flamethrower. Burns cracked walls!"},
    ice: {name: "ICE", col: "#7ad8ff", tip: "Hold J: freeze breath. Frozen enemies are blocks you can stand on!"},
    bomb: {name: "BOMB", col: "#9aa8ff", tip: "J: lob a big bomb. Blows up cracked walls!"},
    spark: {name: "SPARK", col: "#fff07a", tip: "J: electric burst that zaps everything around you!"}
  };
  const ESP = {
    gumgoon: mk(32, 32, S => { S.E(9, 10, 4, 4, "#4ac85a", {g: "b"}); S.E(23, 10, 4, 4, "#4ac85a", {g: "b"}); S.E(16, 14, 9, 8, "#4ac85a", {g: "b", R: 6}); S.E(16, 23, 10, 8, "#4ac85a", {g: "b", R: 6}); S.E(10, 30, 4, 2, "#2e9a3e"); S.E(22, 30, 4, 2, "#2e9a3e"); },
      (D) => { D(11, 12, 3, 3, "#14161c"); D(18, 12, 3, 3, "#14161c"); D(12, 12, 1, 1, "#fff"); D(19, 12, 1, 1, "#fff"); D(14, 17, 4, 1, "#1a5a24"); D(8, 22, 2, 4, "#a8f0b0"); }),
    jellybean: mk(32, 32, S => { S.E(16, 19, 11, 10, "#ff5a7a", {R: 7, rot: -.3}); S.E(10, 30, 3, 2, "#c82a4a"); S.E(22, 30, 3, 2, "#c82a4a"); },
      (D) => { D(11, 15, 3, 4, "#14161c"); D(18, 14, 3, 4, "#14161c"); D(11, 15, 1, 1, "#fff"); D(18, 14, 1, 1, "#fff"); D(13, 22, 6, 2, "#8a1a2a"); D(20, 11, 4, 2, "#ffc0cc"); }),
    thistle: mk(32, 32, S => { for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; S.P([[16 + Math.cos(a - .25) * 9, 18 + Math.sin(a - .25) * 9], [16 + Math.cos(a) * 16, 18 + Math.sin(a) * 15], [16 + Math.cos(a + .25) * 9, 18 + Math.sin(a + .25) * 9]], "#f0f0f8", {flat: true, g: "s"}); }
      S.E(16, 18, 10, 10, "#a8582a", {R: 6}); },
      (D) => { D(11, 15, 3, 3, "#14161c"); D(18, 15, 3, 3, "#14161c"); D(10, 13, 4, 1, "#3a1a0a"); D(18, 13, 4, 1, "#3a1a0a"); D(13, 22, 6, 1, "#3a1a0a"); D(12, 10, 4, 2, "#d8884a"); }),
    chomp: mk(32, 32, S => { S.RR(5, 6, 22, 22, 4, "#6a3a1a", {R: 6}); S.R(5, 6, 22, 5, "#8a5a2a", {flat: true}); S.R(9, 28, 4, 3, "#3a1a0a"); S.R(19, 28, 4, 3, "#3a1a0a"); },
      (D) => { D(9, 13, 4, 4, "#ffffff"); D(19, 13, 4, 4, "#ffffff"); D(11, 14, 2, 3, "#14161c"); D(21, 14, 2, 3, "#14161c"); D(8, 11, 6, 1, "#2a0a00"); D(18, 11, 6, 1, "#2a0a00"); D(8, 20, 16, 5, "#2a0a00"); for (let x = 9; x < 24; x += 3) D(x, 20, 2, 2, "#ffffff"); D(7, 8, 3, 2, "#b88a5a"); }),
    cottonbat: mk(32, 32, S => { S.P([[10, 14], [1, 7], [3, 13], [0, 18], [9, 19]], "#ff7ac8", {flat: true}); S.P([[22, 14], [31, 7], [29, 13], [32, 18], [23, 19]], "#ff7ac8", {flat: true}); S.E(16, 16, 8, 8, "#ffb8e8", {fur: true, tex: .5, R: 5}); S.E(12, 8, 2, 3, "#ffb8e8"); S.E(20, 8, 2, 3, "#ffb8e8"); },
      (D) => { D(12, 14, 3, 3, "#14161c"); D(17, 14, 3, 3, "#14161c"); D(13, 14, 1, 1, "#fff"); D(18, 14, 1, 1, "#fff"); D(14, 19, 1, 2, "#fff"); D(17, 19, 1, 2, "#fff"); }),
    flambe: mk(32, 32, S => { S.RR(9, 11, 14, 18, 3, "#fff0dc", {R: 6}); S.E(16, 11, 7, 3, "#f8e0c0"); S.E(16, 6, 4, 6, "#ff8a2a", {flat: true}); S.E(11, 30, 4, 2, "#c8a080"); S.E(21, 30, 4, 2, "#c8a080"); },
      (D) => { D(15, 5, 2, 4, "#fff07a"); D(11, 16, 3, 3, "#14161c"); D(18, 16, 3, 3, "#14161c"); D(10, 14, 4, 1, "#7a3a1a"); D(18, 14, 4, 1, "#7a3a1a"); D(13, 22, 6, 2, "#c8401a"); D(9, 20, 2, 5, "#f0d0b0"); }),
    frostypop: mk(32, 32, S => { S.R(14, 23, 4, 8, "#d8b070"); S.RR(8, 2, 16, 23, 7, "#7ad8ff", {R: 7}); S.RR(8, 2, 16, 8, 7, "#c8f0ff", {R: 4}); },
      (D) => { D(11, 12, 3, 4, "#14161c"); D(18, 12, 3, 4, "#14161c"); D(11, 12, 1, 1, "#fff"); D(18, 12, 1, 1, "#fff"); D(13, 18, 6, 1, "#2a6a9a"); D(21, 3, 3, 3, "#ffffff"); D(10, 6, 1, 8, "#e8fbff"); }),
    boomberry: mk(32, 32, S => { S.E(16, 19, 11, 11, "#4a5ad8", {R: 7}); S.E(13, 7, 5, 3, "#4ac85a", {rot: -.4}); S.L([[19, 9], [22, 4], [25, 3]], 2, "#6a4a2a"); },
      (D) => { D(10, 16, 4, 4, "#14161c"); D(18, 16, 4, 4, "#14161c"); D(10, 16, 1, 1, "#fff"); D(18, 16, 1, 1, "#fff"); D(12, 24, 8, 2, "#1a1a6a"); D(25, 1, 2, 2, "#ffb02a"); D(8, 12, 3, 3, "#8a9aff"); }),
    sparkplug: mk(32, 32, S => { S.R(10, 2, 3, 9, "#e8c040"); S.R(19, 2, 3, 9, "#e8c040"); S.RR(7, 9, 18, 15, 4, "#d8dce8", {R: 6}); S.R(10, 23, 3, 7, "#3a3f48"); S.R(19, 23, 3, 7, "#3a3f48"); S.RR(8, 28, 6, 3, 1, "#2b2f38"); S.RR(18, 28, 6, 3, 1, "#2b2f38"); },
      (D) => { D(10, 13, 4, 4, "#14161c"); D(18, 13, 4, 4, "#14161c"); D(11, 14, 1, 1, "#ffe04a"); D(19, 14, 1, 1, "#ffe04a"); D(9, 11, 5, 1, "#3a3f48"); D(18, 11, 5, 1, "#3a3f48"); D(12, 19, 8, 2, "#3a3f48"); D(11, 1, 1, 2, "#fff6a0"); D(20, 1, 1, 2, "#fff6a0"); })
  };
  // hp, walk speed, power, stompable, behaviour
  const ETYPES = {
    gumgoon: {hp: 2, speed: 36, stomp: true}, jellybean: {hp: 2, speed: 0, stomp: true, hopper: true}, thistle: {hp: 3, speed: 22, stomp: false},
    chomp: {hp: 3, speed: 30, stomp: true, charger: true}, cottonbat: {hp: 1, speed: 0, stomp: true, flyer: true},
    flambe: {hp: 4, speed: 24, stomp: true, power: "fire"}, frostypop: {hp: 4, speed: 0, stomp: true, power: "ice", hopper: true},
    boomberry: {hp: 4, speed: 0, stomp: true, power: "bomb"}, sparkplug: {hp: 4, speed: 26, stomp: true, power: "spark"}
  };

  // shooting-star section sprites
  const starRide = mk(48, 32, S => { S.P([[26, 4], [30, 13], [40, 14], [32, 20], [35, 30], [26, 24], [17, 30], [20, 20], [12, 14], [22, 13]], "#ffe04a", {R: 6}); },
    (D) => { D(22, 15, 2, 3, "#3a2a10"); D(28, 15, 2, 3, "#3a2a10"); D(24, 20, 4, 1, "#c8601a"); D(24, 9, 3, 2, "#fffbe0"); });
  const SSP = {
    bird: mk(32, 32, S => { S.P([[14, 14], [6, 4], [10, 16]], "#5ac8ff", {flat: true}); S.E(16, 18, 9, 7, "#ff9ad8", {R: 5}); S.P([[6, 18], [0, 16], [2, 22]], "#ff7ac8", {flat: true}); S.P([[24, 17], [30, 19], [24, 21]], "#ffb02a", {flat: true}); },
      (D) => { D(18, 15, 3, 3, "#14161c"); D(19, 15, 1, 1, "#fff"); D(10, 20, 4, 1, "#c84a8a"); }),
    jet: mk(40, 32, S => { S.E(22, 16, 14, 10, "#b88aee", {R: 7}); S.E(22, 12, 9, 5, "#e8d0ff", {R: 4}); S.R(32, 12, 7, 8, "#5a3a8a"); S.E(4, 16, 4, 3, "#ff8a2a", {flat: true}); },
      (D) => { D(14, 14, 4, 4, "#14161c"); D(22, 14, 4, 4, "#14161c"); D(15, 15, 1, 1, "#ff4d6d"); D(23, 15, 1, 1, "#ff4d6d"); D(16, 21, 8, 1, "#3a1a5a"); D(1, 15, 3, 2, "#fff07a"); }),
    turret: mk(32, 32, S => { S.RR(6, 14, 20, 16, 5, "#ff7ab8", {R: 6}); S.R(14, 4, 5, 13, "#8a5ac8"); S.E(16, 14, 7, 5, "#ffd0e8"); },
      (D) => { D(11, 20, 3, 3, "#14161c"); D(18, 20, 3, 3, "#14161c"); D(13, 26, 6, 1, "#8a1a4a"); D(15, 3, 3, 2, "#fff07a"); }),
    blimp: mk(128, 96, S => { S.E(64, 40, 56, 30, "#ff6aa8", {R: 14}); S.E(64, 30, 46, 14, "#ffa8d0", {R: 8}); S.P([[112, 30], [126, 14], [126, 62], [112, 50]], "#c84a8a", {R: 5}); S.RR(42, 68, 44, 18, 6, "#8a5ac8", {R: 6}); [30, 50, 70, 90].forEach((x, i) => S.E(x, 46, 6, 6, ["#ffe04a", "#5ac8ff", "#5af08a", "#ff8a2a"][i], {R: 3})); },
      (D) => { D(48, 72, 8, 6, "#14161c"); D(70, 72, 8, 6, "#14161c"); D(50, 73, 2, 2, "#ff4d6d"); D(72, 73, 2, 2, "#ff4d6d"); D(56, 82, 14, 2, "#2a0a3a"); D(30, 22, 16, 3, "#ffe0f0"); })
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
  // belly-slide pose: rotated so his head leads (faces right), drawn squashed flat
  const kingSlide = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.translate(64, 64); g.rotate(Math.PI / 2); g.drawImage(kingdd, -64, -64); return c; })();
  const kingFace = (() => { const c = document.createElement("canvas"); c.width = 64; c.height = 56; c.getContext("2d").drawImage(kingdd, 32, 0, 64, 56, 0, 0, 64, 56); return c; })();
  const sirby = HELPERS16.build("sirby");
  const hammer = [0, 1, 2, 3].map(k => { const c = document.createElement("canvas"); c.width = c.height = 24; const g = c.getContext("2d"); g.translate(12, 12); g.rotate(k * Math.PI / 2);
    g.fillStyle = "#8a5a2a"; g.fillRect(-1, -1, 3, 11); g.fillStyle = "#3a2410"; g.fillRect(-9, -8, 18, 8); g.fillStyle = "#c8964a"; g.fillRect(-8, -7, 16, 6); g.fillStyle = "#ffd23a"; g.fillRect(-2, -7, 4, 6); return c; });

  /* ---------------- tiles ---------------- */
  const tileCv = draw => { const c = document.createElement("canvas"); c.width = c.height = T; draw(c.getContext("2d")); return c; };
  const TILE = {
    top: [0, 1, 2].map(v => tileCv(g => { g.fillStyle = "#c88a5a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#e8b080"; g.fillRect(0, 9, 16, 2); g.fillStyle = "#a8683a"; g.fillRect(0, 13, 16, 1);
      g.fillStyle = "#8ef0c8"; g.fillRect(0, 0, 16, 6); g.fillStyle = "#c8fff0"; g.fillRect(0, 0, 16, 2); for (let x = 0; x < 16; x += 4) { g.fillStyle = "#8ef0c8"; g.fillRect(x + v, 6, 3, 2 + ((x + v) % 3)); }
      ["#ff5a8a", "#ffe04a", "#5ac8ff"].forEach((col, i) => { g.fillStyle = col; g.fillRect((i * 5 + v * 3) % 15, 2 + i, 2, 1); }); })),
    dirt: [0, 1].map(v => tileCv(g => { g.fillStyle = "#c88a5a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#e8b080"; g.fillRect(0, 5, 16, 2); g.fillStyle = "#fff0e0"; g.fillRect(0, 11, 16, 1); g.fillStyle = "#a8683a"; g.fillRect(v * 7 + 2, 2, 2, 1); g.fillRect(9 - v * 5, 14, 3, 1); })),
    ctop: tileCv(g => { g.fillStyle = "#3a1a4a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#c83a6a"; g.fillRect(0, 0, 16, 4); g.fillStyle = "#ff7aa8"; g.fillRect(0, 0, 16, 1); g.fillStyle = "#5a2a6a"; g.fillRect(2, 8, 5, 2); g.fillRect(9, 12, 5, 2); }),
    cdirt: tileCv(g => { g.fillStyle = "#3a1a4a"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#5a2a6a"; g.fillRect(1, 3, 6, 2); g.fillRect(8, 10, 6, 2); g.fillStyle = "#2a1038"; g.fillRect(0, 15, 16, 1); }),
    block: tileCv(g => { g.fillStyle = "#8a5ac8"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#b88aee"; g.fillRect(0, 0, 16, 2); g.fillRect(0, 0, 2, 16); g.fillStyle = "#5a2a8a"; g.fillRect(0, 14, 16, 2); g.fillRect(14, 0, 2, 16); g.fillStyle = "#6a3aa0"; g.fillRect(0, 7, 16, 1); g.fillRect(7, 0, 1, 7); g.fillRect(11, 8, 1, 6); }),
    cracked: tileCv(g => { g.fillStyle = "#d8a060"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#f0c890"; g.fillRect(0, 0, 16, 2); g.fillStyle = "#a86a30"; g.fillRect(0, 14, 16, 2); g.fillStyle = "#5a3010"; [[3, 2, 1, 5], [4, 6, 3, 1], [7, 6, 1, 5], [8, 10, 4, 1], [11, 3, 1, 4], [12, 3, 2, 1]].forEach(([x, y, w, h]) => g.fillRect(x, y, w, h)); g.fillStyle = "#6a3a1a"; g.fillRect(2, 11, 2, 2); g.fillRect(12, 12, 2, 2); }),
    cloud: tileCv(g => { g.fillStyle = "#f0b8d8"; g.beginPath(); g.arc(4, 9, 5, 0, 7); g.arc(12, 9, 5, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(4, 6, 5, 0, 7); g.arc(12, 6, 5, 0, 7); g.arc(8, 4, 4, 0, 7); g.fill(); g.fillStyle = "#fff4fa"; g.fillRect(2, 2, 4, 2); g.fillRect(10, 3, 3, 1); }),
    spike: tileCv(g => { for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? "#ffffff" : "#ff3a5a"; g.beginPath(); g.moveTo(k * 4, 16); g.lineTo(k * 4 + 2, 4); g.lineTo(k * 4 + 4, 16); g.fill(); } g.fillStyle = "#c82a4a"; g.fillRect(0, 14, 16, 2); }),
    jelly: tileCv(g => { g.fillStyle = "#3ac86a"; g.beginPath(); g.ellipse(8, 11, 8, 6, 0, 0, 7); g.fill(); g.fillStyle = "#8af0a8"; g.fillRect(3, 7, 4, 2); g.fillStyle = "#ffffff"; g.fillRect(4, 7, 2, 1); g.fillStyle = "#1a8a4a"; g.fillRect(0, 15, 16, 1); }),
    gate: tileCv(g => { g.fillStyle = "rgba(40,20,60,.6)"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#ffd23a"; g.fillRect(2, 0, 3, 16); g.fillRect(10, 0, 3, 16); g.fillStyle = "#fff0a0"; g.fillRect(2, 0, 1, 16); g.fillRect(10, 0, 1, 16); g.fillStyle = "#c8962a"; g.fillRect(0, 7, 16, 2); })
  };

  /* ---------------- the level ----------------
     # cake ground   B castle/licorice block   X cracked cookie block (FIRE or BOMB breaks it)   = cloud (stand on top, jump up through)
     ^ candy thorns   J jelly bounce pad   G boss gate.   Normal jump: ~6.5 tiles high and ~7 across. */
  const LW = 232, LH = 17;
  let M;
  const CAVE = [113, 150];
  function buildLevel() {
    M = [...Array(LH)].map(() => Array(LW).fill("."));
    const fill = (x0, x1, y0, y1, c) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) M[y][x] = c; };
    const ground = (x0, x1, top) => fill(x0, x1, top || 13, LH - 1, "#");
    // A: candy meadow (tutorial)
    ground(0, 45); fill(26, 29, 11, 12, "#");
    // B: cloud hops over a pit
    fill(48, 53, 11, 11, "="); fill(57, 62, 10, 10, "="); fill(66, 70, 11, 11, "=");
    // C: hills. Jelly pad up to a gold gumdrop ledge; thorns on the low road; a cookie vault (cracked wall) with gold inside
    ground(73, 112); M[12][82] = "J"; fill(85, 95, 6, 6, "="); fill(88, 90, 12, 12, "^");
    fill(105, 110, 8, 8, "B"); fill(110, 110, 9, 12, "X"); fill(105, 105, 9, 12, "X");
    // D: licorice cave: two pits, a little ledge
    ground(113, 150); fill(113, 150, 0, 4, "B"); fill(121, 124, 13, 16, "."); fill(134, 137, 13, 16, "."); fill(128, 130, 10, 10, "B");
    // E: the launch pad (a shooting star waits at the edge), then a big pit you can only cross by star
    ground(151, 158);
    // F: castle yard. Jelly pad to a gold gumdrop cloud.
    ground(179, 195); M[12][184] = "J"; fill(186, 190, 6, 6, "=");
    // G: King Double Dee's throne room (two clouds to dodge on)
    ground(196, 231); fill(231, 231, 0, 12, "B"); fill(224, 224, 7, 12, "G"); fill(224, 231, 6, 6, "B"); fill(202, 206, 8, 8, "="); fill(215, 219, 8, 8, "=");
  }
  // [tile x, type, row (walkers: the row they stand on; flyers: their height)]
  const ENEMY_LIST = [
    [13, "gumgoon"], [20, "gumgoon"], [24, "jellybean"], [34, "flambe"], [40, "cottonbat", 8], [43, "gumgoon"],
    [55, "cottonbat", 6], [68, "cottonbat", 7],
    [77, "gumgoon"], [80, "jellybean"], [92, "jellybean", 6], [97, "chomp"], [100, "boomberry"], [102, "gumgoon"],
    [117, "thistle"], [126, "frostypop"], [130, "jellybean"], [140, "cottonbat", 8], [145, "chomp"], [148, "gumgoon"],
    [182, "sparkplug"], [188, "gumgoon"], [192, "thistle"]
  ];
  const SIGNS = [
    [3, ["A / D move, SPACE jump, J (or click) shoot."]],
    [9, ["JUMP on enemies to POP them!", "Chain stomps without landing for a combo."]],
    [30, ["GLOWING enemies carry a POWER.", "Knock one out, then press E to EAT it!"]],
    [98, ["Cracked cookie walls break", "with FIRE or BOMB. Something's inside..."]],
    [153, ["A shooting star! Jump on it!"]],
    [194, ["KING DOUBLE DEE's throne room.", "Sirby is in there somewhere..."]]
  ];
  const CHECKS = [3, 43, 75, 115, 152, 181];
  const HEALTH = [[38, 12], [111, 12], [146, 12], [193, 12]];
  const GOLD = [[93, 5], [107, 11], [188, 5]];
  const STAR_X = 156, ARENA = 199, GATE_X = 224, CAGE_X = 227, STAR_CHECK = 4, YARD_CHECK = 5;

  const tileAt = (tx, ty) => (tx < 0 || tx >= LW) ? "B" : (ty < 0 || ty >= LH ? "." : M[ty][tx]);
  const solidCh = c => c === "#" || c === "B" || c === "G" || c === "^" || c === "J" || c === "X";

  /* ---------------- state ---------------- */
  let G = null, started = false, last = 0;
  const keys = {};
  function freshEnemies() {
    return ENEMY_LIST.map(([tx, type, ty], i) => { const d = ETYPES[type]; const y = d.flyer ? ty * T : (ty || 13) * T - 30;
      return {id: i, type, x: tx * T, y, hx: tx * T, hy: y, vx: 0, vy: 0, hp: d.hp, dir: -1, t: rnd() * 6, cd: 1 + rnd() * 2, frozen: 0, chill: 0, flash: 0, wind: 0, charge: 0, dead: false}; });
  }
  function reset() {
    buildLevel();
    G = {mode: "plat", x: CHECKS[0] * T, y: 13 * T - 26, vx: 0, vy: 0, dir: 1, ground: false, coyote: 0, buf: 0, hp: 100, inv: 0, cool: 0, power: null, eat: null, walkT: 0, combo: 0, hitstop: 0,
      enemies: freshEnemies(), snacks: [], shots: [], eshots: [], fx: [], toasts: [], items: HEALTH.map(([tx, ty]) => ({x: tx * T + 3, y: ty * T + 4, taken: false})),
      gold: GOLD.map(([tx, ty]) => ({x: tx * T + 3, y: ty * T + 2, taken: false})), golds: 0, score: 0,
      check: 0, cam: 0, dialog: null, boss: null, arena: false, gateOpen: false, freed: false, over: false, time: 0, kills: 0, eaten: 0, shake: 0, flashT: 0, star: null, starDone: false};
    G.boss = {x: 212 * T, y: 13 * T - 126, vx: 0, vy: 0, hp: 150, max: 150, state: "wait", t: 0, dir: -1, flash: 0, ground: true, act: 0, jiggle: 0, dead: false};
  }
  function say(txt, s, col) { if (!G) return; G.toasts = G.toasts.filter(t => t.txt !== txt); G.toasts.push({txt, t: 0, life: Math.max(4, s || 4), col: col || "#ffe680"}); if (G.toasts.length > 3) G.toasts.shift(); }
  function popup(x, y, txt, col) { G.fx.push({k: "txt", x, y, txt, col: col || "#ffffff", t: 0, life: .9}); }
  function addScore(n, x, y, col) { G.score += n; if (x !== undefined) popup(x, y, "+" + n, col); }
  function talk(who, face, lines, done) { G.dialog = {who, face, lines, done, i: 0, t: 0}; }
  const CPS = 38;
  function nextLine() { const D = G.dialog; if (!D) return; const n = D.lines[D.i].length; if (D.t * CPS < n) { D.t = n / CPS + .01; return; } if (D.t < .2) return;
    D.i++; D.t = 0; if (D.i >= D.lines.length) { const done = D.done; G.dialog = null; if (done) done(); } }

  /* ---------------- physics ---------------- */
  const PW = 16, PH = 26;
  function hitsSolid(x, y, w, h) { const x0 = Math.floor(x / T), x1 = Math.floor((x + w - .01) / T), y0 = Math.floor(y / T), y1 = Math.floor((y + h - .01) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { const c = tileAt(tx, ty); if (c === "G" && G.gateOpen) continue; if (solidCh(c)) return {tx, ty, c}; } return null; }
  // tile collisions; clouds (and frozen enemies, for the player) only from above
  function moveBox(o, w, h, dt, plats) {
    const out = {ground: false, wallL: false, wallR: false, ceil: false, tile: null, plat: null};
    o.x += o.vx * dt; let s = hitsSolid(o.x, o.y, w, h);
    if (s) { if (o.vx > 0) { o.x = s.tx * T - w; out.wallR = true; } else if (o.vx < 0) { o.x = (s.tx + 1) * T; out.wallL = true; } o.vx = 0; }
    const prevBottom = o.y + h; o.y += o.vy * dt; s = hitsSolid(o.x, o.y, w, h);
    if (s) { if (o.vy > 0) { o.y = s.ty * T - h; out.ground = true; out.tile = s.c; } else if (o.vy < 0) { o.y = (s.ty + 1) * T; out.ceil = true; } o.vy = 0; }
    else if (o.vy >= 0) {
      const bottom = o.y + h;
      // check every tile row crossed this frame, so a fast fall (or a slow PC) can't skip through a cloud
      for (let ty = Math.floor(prevBottom / T); ty <= Math.floor(bottom / T) && !out.ground; ty++) { const top = ty * T;
        if (prevBottom <= top + .5 && bottom >= top) for (let tx = Math.floor(o.x / T); tx <= Math.floor((o.x + w - .01) / T); tx++) if (tileAt(tx, ty) === "=") { o.y = top - h; o.vy = 0; out.ground = true; out.tile = "="; break; } }
      if (!out.ground && plats) for (const p of plats) { const b = p.box; if (o.x + w > b.x && o.x < b.x + b.w && prevBottom <= b.y + 1 && bottom >= b.y) { o.y = b.y - h; o.vy = 0; out.ground = true; out.plat = p; break; } }
    }
    return out;
  }
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const pbox = () => ({x: G.x, y: G.y, w: PW, h: PH});
  const ebox = e => e.type === "cottonbat" ? {x: e.x + 6, y: e.y + 8, w: 20, h: 14} : {x: e.x + 7, y: e.y + 4, w: 18, h: 26};
  const bbox = () => { const B = G.boss; return B.state === "slide" ? {x: B.x + 16, y: B.y + 128 - 38, w: 96, h: 38} : {x: B.x + 26, y: B.y + 42, w: 76, h: 84}; };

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
  addEventListener("keyup", e => { const k = e.key.toLowerCase(); keys[k] = false; if ((k === " " || k === "w" || k === "arrowup") && G && G.mode === "plat" && G.vy < -200) G.vy *= .5; });
  let mouse = false;
  screen.addEventListener("mousedown", () => { mouse = true; if (G && G.dialog) nextLine(); });
  addEventListener("mouseup", () => { mouse = false; });
  addEventListener("blur", () => { for (const k in keys) keys[k] = false; mouse = false; });

  /* ---------------- eating powers ---------------- */
  function tryEat() {
    if (G.eat || G.mode !== "plat") return;
    const cx = G.x + PW / 2, cy = G.y + PH / 2;
    const s = G.snacks.filter(s => Math.abs(s.x + 16 - cx) < 46 && Math.abs(s.y + 16 - cy) < 40).sort((a, b) => Math.abs(a.x - G.x) - Math.abs(b.x - G.x))[0];
    if (s) { G.eat = {s, t: 0}; return; }
    if (G.boss.dead && !G.freed && G.gateOpen && Math.abs(cx - (CAGE_X * T + 16)) < 60) freeSirby();
  }
  function finishEat(s) {
    G.snacks = G.snacks.filter(x => x !== s); G.eaten++; SFX.play("chomp");
    const p = ETYPES[s.type].power; G.power = p;
    say("CHOMP! You got " + POWERS[p].name + "!", 4.5, POWERS[p].col); say(POWERS[p].tip, 5.5, "#eaf2ff");
  }
  function spit() { if (!G.power || G.mode !== "plat") return; say("Spat out " + POWERS[G.power].name + ". Back to the blaster.", 4, "#c8d2ea"); SFX.play("spit"); G.power = null; }

  /* ---------------- shooting (platform mode) ---------------- */
  function fire() {
    if (G.cool > 0 || G.eat) return;
    const d = G.dir, mx = G.x + PW / 2 + d * 14, my = G.y + 12, p = G.power;
    if (p === "spark") { G.cool = .5; SFX.play("spark"); G.shake = .12; const cx = G.x + PW / 2, cy = G.y + PH / 2; G.fx.push({k: "ring", x: cx, y: cy, t: 0, life: .3, r: 64});
      G.enemies.forEach(e => { if (!e.dead) { const b = ebox(e); if (Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy) < 72) damage(e, 3, "spark"); } });
      if (bossLive()) { const b = bbox(); if (Math.abs(b.x + b.w / 2 - cx) < b.w / 2 + 50 && Math.abs(b.y + b.h / 2 - cy) < b.h / 2 + 40) bossHit(3); } return; }
    if (p === "fire") { G.cool = .045; if (Math.random() < .3) SFX.play("fire"); G.shots.push({k: "flame", x: mx, y: my + (Math.random() * 6 - 3), vx: d * (270 + Math.random() * 70) + G.vx * .5, vy: -25 + Math.random() * 40, life: .5, t: 0, dmg: .55, r: 4, hit: new Set()}); return; }
    if (p === "ice") { G.cool = .06; if (Math.random() < .4) SFX.play("ice"); G.shots.push({k: "frost", x: mx, y: my + (Math.random() * 8 - 4), vx: d * (210 + Math.random() * 50), vy: -15 + Math.random() * 30, life: .45, t: 0, dmg: .25, r: 5, hit: new Set()}); return; }
    if (p === "bomb") { G.cool = .6; SFX.play("bomb"); G.shots.push({k: "bomb", x: mx, y: my - 4, vx: d * 270 + G.vx * .4, vy: -220, life: 3, t: 0, dmg: 6, r: 6, grav: true}); return; }
    G.cool = .18; SFX.play("shoot"); G.shots.push({k: "pellet", x: mx, y: my, vx: d * 420, vy: 0, life: .9, t: 0, dmg: 1, r: 3});
  }
  const bossLive = () => !G.boss.dead && G.boss.state !== "wait" && G.boss.state !== "intro";
  function confetti(x, y, n, cols) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = 60 + Math.random() * 140; G.fx.push({k: "bit", x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, col: cols[i % cols.length], t: 0, life: .6 + Math.random() * .4}); } }
  function damage(e, n, kind) {
    if (e.dead) return; const d = ETYPES[e.type];
    if (kind === "frost") { e.chill += n * 2.2; if (e.chill >= 1.6 && e.frozen <= 0) { e.frozen = 5; e.chill = 0; SFX.play("ice"); popup(e.x + 16, e.y - 4, "FROZEN!", "#c8f0ff"); } return; }
    e.hp -= e.frozen > 0 ? n * 2 : n; e.flash = .1; SFX.play("hit");
    if (e.hp <= 0) kill(e);
  }
  function kill(e) {
    e.dead = true; G.kills++; const d = ETYPES[e.type], cx = e.x + 16, cy = e.y + 16; G.hitstop = .05;
    if (d.power) { SFX.play("ko"); addScore(250, cx, cy - 10, POWERS[d.power].col); G.snacks.push({type: e.type, x: e.x, y: e.y, vy: -150, t: 0, life: 9}); confetti(cx, cy, 10, [POWERS[d.power].col, "#ffffff"]); }
    else { SFX.play("pop"); addScore(100, cx, cy - 10); confetti(cx, cy, 16, ["#ff5a8a", "#ffe04a", "#5ac8ff", "#5af08a", "#ffffff"]); G.fx.push({k: "pop", x: cx, y: cy, t: 0, life: .35}); }
  }
  function bossHit(n) { const B = G.boss; if (B.dead) return; B.hp -= n; B.flash = .1; SFX.play("hit");
    if (B.hp <= B.max / 2 && !B.half) { B.half = true; say("KING DOUBLE DEE is MAD! Faster slides, more hammers!", 4.5, "#ffb8e0"); }
    if (B.hp <= 0) { B.hp = 0; B.dead = true; B.state = "down"; B.t = 0; G.eshots = []; SFX.play("roar"); MUS.play(SONGS.after, true); addScore(5000, B.x + 64, B.y + 20, "#ffb8e0"); confetti(B.x + 64, B.y + 70, 40, ["#ff6aa8", "#ffd23a", "#4a8ae0", "#ffffff"]);
      talk("KING DOUBLE DEE", kingFace, ["OW OW OW! Not the tube top! It's all stretched out!", "Fine! Take the puffball! I'm going to go lie down..."], () => { G.gateOpen = true; SFX.play("free"); say("The gate is open! Walk to Sirby's cage and press E.", 6, "#5df2a4"); }); } }

  /* ---------------- update (platform mode) ---------------- */
  function update(dt) {
    G.time += dt; G.toasts.forEach(t => t.t += dt); G.toasts = G.toasts.filter(t => t.t < t.life); G.shake = Math.max(0, G.shake - dt); G.flashT = Math.max(0, G.flashT - dt);
    G.fx.forEach(f => { f.t += dt; if (f.k === "bit") { f.vy += 500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; } if (f.k === "txt") f.y -= 30 * dt; }); G.fx = G.fx.filter(f => f.t < f.life);
    if (G.dialog) { const D = G.dialog, before = Math.floor(D.t * CPS); D.t += dt; const now = Math.floor(D.t * CPS), line = D.lines[D.i];
      if (now > before && now <= line.length && line[now - 1] !== " " && now % 2 === 0) SFX.play("blip", D.who === "KING DOUBLE DEE" ? 140 : D.who === "SIRBY" ? 760 : 420);
      if (G.boss.state === "intro") G.boss.jiggle = .6; return; }
    if (G.hitstop > 0) { G.hitstop -= dt; return; }
    if (G.mode === "star") { updateStar(dt); return; }
    const left = down("a") || down("arrowleft"), right = down("d") || down("arrowright");
    const target = (right ? 1 : 0) - (left ? 1 : 0), spd = 165;
    if (G.eat) G.vx *= .8; else { G.vx += (target * spd - G.vx) * Math.min(1, dt * (G.ground ? 16 : 8)); if (target) G.dir = target; }
    G.vy = Math.min(720, G.vy + 1500 * dt);
    G.coyote = G.ground ? .1 : Math.max(0, G.coyote - dt); G.buf = Math.max(0, G.buf - dt);
    if (G.buf > 0 && G.coyote > 0 && !G.eat) { G.vy = -560; G.buf = 0; G.coyote = 0; G.ground = false; SFX.play("jump"); }
    // frozen enemies are ice blocks you can stand on
    const plats = G.enemies.filter(e => !e.dead && e.frozen > 0).map(e => ({e, box: {x: e.x + 4, y: e.y + 2, w: 24, h: 28}}));
    const prevBottom = G.y + PH, wasGround = G.ground, r = moveBox(G, PW, PH, dt, plats);
    G.ground = r.ground;
    if (G.ground) { G.combo = 0; if (!wasGround) SFX.play("land"); }
    if (r.ground && r.tile === "J") { G.vy = down(" ") || down("w") || down("arrowup") ? -700 : -620; G.ground = false; SFX.play("boing"); G.fx.push({k: "puff", x: G.x + PW / 2, y: G.y + PH, t: 0, life: .35}); }
    if (r.ground && r.tile === "^") { hurt(15); G.vy = -380; G.ground = false; }
    G.x = clamp(G.x, 0, LW * T - PW);
    if (Math.abs(G.vx) > 5) G.walkT += dt * Math.abs(G.vx) / 40;
    if (G.y > LH * T + 30) { fellIn(); return; }
    G.inv = Math.max(0, G.inv - dt); G.cool = Math.max(0, G.cool - dt);
    if (down("j") || down("f") || mouse) fire();
    if (G.eat) { G.eat.t += dt; const s = G.eat.s; s.x += (G.x - 8 - s.x) * Math.min(1, dt * 12); s.y += (G.y - 4 - s.y) * Math.min(1, dt * 12); if (G.eat.t > .35) { finishEat(s); G.eat = null; } }
    CHECKS.forEach((cx, i) => { if (i > G.check && i !== YARD_CHECK && G.x > cx * T - 8) { G.check = i; SFX.play("check"); say("Checkpoint!", 4, "#5df2a4"); } });
    G.items.forEach(it => { if (!it.taken && overlap(pbox(), {x: it.x, y: it.y, w: 11, h: 11})) { it.taken = true; G.hp = Math.min(100, G.hp + 30); SFX.play("pick"); say("Candy heart: +30 HP", 4, "#ff8ab8"); } });
    G.gold.forEach(it => { if (!it.taken && overlap(pbox(), {x: it.x, y: it.y, w: 12, h: 14})) { it.taken = true; G.golds++; SFX.play("gold"); addScore(1000, it.x + 6, it.y - 6, "#ffd23a"); say("GOLD GUMDROP! (" + G.golds + " of 3)", 4.5, "#ffd23a"); confetti(it.x + 6, it.y + 6, 18, ["#ffd23a", "#fff6b0", "#ffffff"]); } });
    G.snacks.forEach(s => { s.t += dt; if (G.eat && s === G.eat.s) return; s.vy = Math.min(600, s.vy + 1200 * dt); const o = {x: s.x + 6, y: s.y + 4, vx: 0, vy: s.vy}; moveBox(o, 20, 26, dt); s.x = o.x - 6; s.y = o.y - 4; s.vy = o.vy; });
    G.snacks = G.snacks.filter(s => s.t < s.life && s.y < LH * T + 40);
    // the shooting star
    if (!G.starDone && G.x + PW > STAR_X * T && G.x < STAR_X * T + 40 && G.y + PH > 13 * T - 40) enterStar();
    updateEnemies(dt, prevBottom); updateShots(dt); updateBoss(dt, prevBottom);
    const want = G.x + PW / 2 - W * .42; G.cam += (want - G.cam) * Math.min(1, dt * 6); G.cam = clamp(G.cam, 0, LW * T - W);
    if (G.arena && !G.boss.dead) G.cam = clamp(G.cam, ARENA * T - 40, LW * T - W);
  }
  function hurt(n, srcX) { if (G.over || G.inv > 0) return; G.hp -= n; G.inv = 1.2; G.shake = .25; SFX.play("hurt"); G.combo = 0;
    if (G.mode === "plat") { const away = srcX === undefined ? -G.dir : (G.x + PW / 2 < srcX ? -1 : 1); G.vx = away * 200; if (G.vy > -100) G.vy = -300; }
    if (G.hp <= 0) { G.hp = 0; die(); } }
  function fellIn() { G.hp -= 20; SFX.play("fall"); if (G.hp <= 0) { G.hp = 0; die(); return; } toCheck(); say("Oops! Fell in. -20 HP", 4, "#ff8a9a"); }
  function toCheck() { const cx = CHECKS[G.check]; G.mode = "plat"; G.star = null; G.x = cx * T; G.y = 13 * T - PH - 2; G.vx = G.vy = 0; G.inv = 1.2; G.shots = []; G.eshots = []; G.eat = null; G.cam = clamp(G.x - W * .42, 0, LW * T - W); }

  function updateEnemies(dt, prevBottom) {
    const px = G.x + PW / 2, py = G.y + PH / 2, pb = pbox();
    G.enemies.forEach(e => {
      if (e.dead) return; const d = ETYPES[e.type]; e.t += dt; e.flash = Math.max(0, e.flash - dt); e.chill = Math.max(0, e.chill - dt * .5);
      if (Math.abs(e.x - G.x) > W * 1.1) return;  // asleep off screen
      if (e.frozen > 0) { e.frozen -= dt; if (!d.flyer) { e.vy = Math.min(600, e.vy + 1500 * dt); const o = {x: e.x + 7, y: e.y + 4, vx: 0, vy: e.vy}; moveBox(o, 18, 26, dt); e.x = o.x - 7; e.y = o.y - 4; e.vy = o.vy; } else { e.y += 120 * dt; if (e.y > LH * T) e.dead = true; }
        if (e.frozen <= 0) popup(e.x + 16, e.y - 4, "thawed!", "#c8f0ff"); return; }
      if (d.flyer) {
        const near = Math.abs(px - (e.x + 16)) < 140 && Math.abs(py - e.y) < 150;
        if (near) { e.x += clamp(px - 16 - e.x, -70, 70) * dt * 1.1; e.y += clamp(py - 22 - e.y, -55, 55) * dt * .9; } else { e.x += (e.hx - e.x) * dt * .8; e.y += (e.hy + Math.sin(e.t * 2.4) * 14 - e.y) * dt * 3; }
        e.dir = px < e.x + 16 ? -1 : 1;
      } else {
        if (d.hopper) { if (e.ground && e.vy === 0) { e.cd -= dt; e.vx = 0; if (e.cd <= 0 && Math.abs(px - e.x) < 260) { e.vy = -400; e.vx = (px < e.x + 16 ? -1 : 1) * 75; e.cd = 1 + Math.random() * .6; } } }
        else if (d.charger) { const see = Math.abs(py - (e.y + 16)) < 30 && Math.abs(px - (e.x + 16)) < 150; if (e.charge > 0) { e.charge -= dt; e.vx = e.dir * 170; } else { if (see && e.cd <= 0) { e.dir = px < e.x + 16 ? -1 : 1; e.charge = .9; e.cd = 2.2; popup(e.x + 16, e.y - 6, "!", "#ff4d6d"); } e.vx = e.dir * d.speed; } }
        else if (d.speed) e.vx = e.dir * d.speed; else e.vx = 0;
        e.vy = Math.min(600, e.vy + 1500 * dt);
        const o = {x: e.x + 7, y: e.y + 4, vx: e.vx, vy: e.vy}; const rr = moveBox(o, 18, 26, dt); e.x = o.x - 7; e.y = o.y - 4; e.vy = o.vy; e.ground = rr.ground;
        if (rr.ground && !d.hopper) { if (rr.wallL || rr.wallR) { e.dir *= -1; e.charge = 0; }
          else { const ahead = Math.floor((e.x + 16 + e.dir * 12) / T), below = Math.floor((e.y + 31) / T), c = tileAt(ahead, below); if (!solidCh(c) && c !== "=") { e.dir *= -1; e.charge = 0; } } }
        if (!d.speed && !d.hopper) e.dir = px < e.x + 16 ? -1 : 1;
        if (e.y > LH * T + 20) e.dead = true;
        e.cd -= dt;
        if (e.type === "flambe" && e.cd <= 0 && Math.abs(px - e.x) < 200 && Math.abs(py - e.y) < 40) { e.cd = 2.4; const dir = px < e.x + 16 ? -1 : 1; e.dir = dir; G.eshots.push({k: "fireball", x: e.x + 16 + dir * 8, y: e.y + 10, vx: dir * 150, vy: 0, life: 2.5, dmg: 10}); SFX.play("fire"); }
        if (e.type === "boomberry" && e.cd <= 0 && Math.abs(px - e.x) < 230) { e.cd = 2.8; const dx = px - (e.x + 16); G.eshots.push({k: "bomb", x: e.x + 16, y: e.y + 4, vx: clamp(dx / 1, -170, 170), vy: -380, life: 4, dmg: 14, grav: true}); SFX.play("bomb"); }
        if (e.type === "sparkplug") { if (e.wind > 0) { e.wind -= dt; if (e.wind <= 0) { G.fx.push({k: "ring", x: e.x + 16, y: e.y + 14, t: 0, life: .3, r: 44}); SFX.play("spark"); if (Math.abs(px - (e.x + 16)) < 48 && Math.abs(py - (e.y + 16)) < 36) hurt(12); e.cd = 2; } }
          else if (e.cd <= 0 && Math.abs(px - (e.x + 16)) < 54 && Math.abs(py - (e.y + 16)) < 36) e.wind = .6; }
      }
      // stomp or get hurt
      const eb = ebox(e);
      if (overlap(pb, eb)) {
        if (G.vy > 0 && prevBottom <= eb.y + 8) {
          if (d.stomp) { G.combo++; SFX.play("stomp", G.combo); G.vy = (down(" ") || down("w") || down("arrowup")) ? -540 : -380; G.y = eb.y - PH; e.hp = 0; kill(e);
            if (G.combo > 1) { const bonus = 100 * G.combo; addScore(bonus, e.x + 16, e.y - 22, "#ffe04a"); popup(e.x + 16, e.y - 36, "COMBO x" + G.combo + "!", "#ff7ab8"); } }
          else { hurt(12, e.x + 16); G.vy = -420; popup(e.x + 16, e.y - 6, "OUCH! Spiky! Shoot it!", "#ff8a9a"); }
        } else hurt(10, e.x + 16);
      }
    });
  }
  function breakAt(x, y, r) { let n = 0; for (let ty = Math.floor((y - r) / T); ty <= Math.floor((y + r) / T); ty++) for (let tx = Math.floor((x - r) / T); tx <= Math.floor((x + r) / T); tx++) if (tileAt(tx, ty) === "X") { M[ty][tx] = "."; n++; confetti(tx * T + 8, ty * T + 8, 8, ["#d8a060", "#a86a30", "#f0c890"]); }
    if (n) { SFX.play("crumble"); G.shake = .2; } }
  function updateShots(dt) {
    const solidAt = (x, y) => { const c = tileAt(Math.floor(x / T), Math.floor(y / T)); return c === "G" ? !G.gateOpen : solidCh(c); };
    G.shots.forEach(s => {
      s.t += dt; if (s.grav) s.vy += 900 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (solidAt(s.x, s.y)) { if (s.k === "bomb") explode(s); if (s.k === "flame") breakAt(s.x, s.y, 2); s.dead = true; return; }
      const br = s.k === "bomb" ? 16 : s.r, box = {x: s.x - br, y: s.y - br, w: br * 2, h: br * 2};
      for (const e of G.enemies) { if (e.dead || !overlap(box, ebox(e))) continue;
        if (s.k === "flame" || s.k === "frost") { if (s.hit.has(e)) continue; s.hit.add(e); damage(e, s.dmg, s.k); continue; }
        if (s.k === "bomb") { explode(s); s.dead = true; break; }
        damage(e, s.dmg); s.dead = true; break; }
      if (!s.dead && bossLive() && overlap(box, bbox())) {
        if (s.k === "flame" || s.k === "frost") { if (!s.hit.has("B")) { s.hit.add("B"); bossHit(s.k === "frost" ? .3 : s.dmg); } }
        else { if (s.k === "bomb") explode(s); else bossHit(s.dmg); s.dead = true; } }
      if (s.t > s.life) { if (s.k === "bomb") explode(s); s.dead = true; }
    });
    G.shots = G.shots.filter(s => !s.dead);
    G.eshots.forEach(s => {
      s.life -= dt; if (s.grav) s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.k === "wave") { if (s.x < ARENA * T - 40 || s.x > GATE_X * T) s.dead = true; if (overlap(pbox(), {x: s.x - 8, y: 13 * T - 16, w: 16, h: 16})) { hurt(s.dmg); s.dead = true; } return; }
      const c = tileAt(Math.floor(s.x / T), Math.floor((s.y + 4) / T));
      if (solidCh(c) && !(c === "G" && G.gateOpen)) { if (s.k === "bomb") boomAt(s.x, s.y, 36, s.dmg); s.dead = true; return; }
      const r = s.k === "hammer" ? 9 : 6;
      if (overlap(pbox(), {x: s.x - r, y: s.y - r, w: r * 2, h: r * 2})) { if (s.k === "bomb") boomAt(s.x, s.y, 36, s.dmg); else { hurt(s.dmg); if (s.k === "hammer") say("BONK! Hammer to the head!", 4, "#ffd08a"); } s.dead = true; }
      if (s.life <= 0) s.dead = true;
    });
    G.eshots = G.eshots.filter(s => !s.dead);
  }
  function explode(s) { SFX.play("boom"); G.shake = .3; G.fx.push({k: "boom", x: s.x, y: s.y, t: 0, life: .45, r: 60}); breakAt(s.x, s.y, 40);
    G.enemies.forEach(e => { if (!e.dead) { const b = ebox(e); if (Math.hypot(b.x + b.w / 2 - s.x, b.y + b.h / 2 - s.y) < 72) damage(e, s.dmg); } });
    if (bossLive()) { const b = bbox(); if (Math.abs(b.x + b.w / 2 - s.x) < b.w / 2 + 30 && Math.abs(b.y + b.h / 2 - s.y) < b.h / 2 + 30) bossHit(s.dmg); } }
  function boomAt(x, y, r, dmg) { SFX.play("boom"); G.fx.push({k: "boom", x, y, t: 0, life: .4, r}); if (Math.hypot(G.x + PW / 2 - x, G.y + PH / 2 - y) < r + 6) hurt(dmg); }

  /* KING DOUBLE DEE: walks at you, throws hammers in arcs, jumps and ground-pounds (shockwaves along the floor: jump them, or stand on a cloud),
     and flops onto his belly and SLIDES across the room (low: jump over him). Stomp his head for big damage. Half health: faster, 3 hammers. */
  function updateBoss(dt, prevBottom) {
    const B = G.boss; B.flash = Math.max(0, B.flash - dt); B.jiggle = Math.max(0, B.jiggle - dt);
    if (B.state === "wait") { if (G.x > ARENA * T) { G.arena = true; B.state = "intro"; MUS.play(SONGS.boss, true); SFX.play("roar");
        for (let y = 6; y <= 12; y++) M[y][ARENA - 2] = "B";
        talk("KING DOUBLE DEE", kingFace, ["HOHOHO! So YOU'RE the little robot who wants my puffball back!", "Nobody gets past the KING... or THESE!", "Get ready to get BONKED!"], () => { B.state = "walk"; B.t = 0; say("Tip: jump on his head!", 4.5, "#5df2a4"); }); }
      return; }
    if (B.state === "intro") return;
    const cx = B.x + 64, px = G.x + PW / 2, fast = B.half ? 1.3 : 1;
    B.vy = Math.min(900, B.vy + 1500 * dt);
    const o = {x: B.x + 26, y: B.y + 16, vx: B.vx, vy: B.vy}; const r = moveBox(o, 76, 110, dt); const landed = r.ground && !B.ground; B.ground = r.ground; B.x = o.x - 26; B.y = o.y - 16; B.vy = o.vy;
    B.x = clamp(B.x, ARENA * T - 30, GATE_X * T - 112);
    if (B.state === "down") { B.vx = 0; B.t += dt; return; }
    B.t += dt; B.stompCd = Math.max(0, (B.stompCd || 0) - dt);
    if (B.state === "walk") { B.dir = px < cx ? -1 : 1; B.vx = B.dir * 38 * fast;
      if (B.t > 1.5 / fast) { B.vx = 0; B.t = 0; const pick = B.act++ % 4; B.state = pick === 0 || pick === 2 ? "throw" : pick === 1 ? "pound" : "windup"; if (B.state === "windup") say("BELLY SLIDE! Jump over him!", 4, "#ffb8e0"); } }
    else if (B.state === "throw") { B.vx = 0;
      if (B.t > .6 && !B.thrown) { B.thrown = true; SFX.play("throw"); const n = B.half ? 3 : 1; for (let i = 0; i < n; i++) { const dx = px - (cx + B.dir * 30); G.eshots.push({k: "hammer", x: cx + B.dir * 40, y: B.y + 30, vx: clamp(dx / 1.1, -240, 240) + (i - (n - 1) / 2) * 70, vy: -430 - i * 30, life: 4, dmg: 12, grav: true}); } }
      if (B.t > 1.3) { B.thrown = false; B.state = "walk"; B.t = 0; } }
    else if (B.state === "pound") {
      if (!B.jumped) { B.jumped = true; B.vy = -700; B.vx = clamp((px - cx) * 1.1, -160, 160); SFX.play("jump"); }
      if (landed && B.t > .2) { B.vx = 0; SFX.play("thud"); G.shake = .45; B.jiggle = .8; [-1, 1].forEach(d => G.eshots.push({k: "wave", x: cx, y: 13 * T - 10, vx: d * 190 * fast, vy: 0, life: 3, dmg: 12})); B.state = "rest"; B.t = 0; B.jumped = false; } }
    else if (B.state === "windup") { B.vx = 0; B.jiggle = .5; B.dir = px < cx ? -1 : 1; if (B.t > .9) { B.state = "slide"; B.t = 0; SFX.play("whoosh"); } }
    else if (B.state === "slide") { B.vx = B.dir * 230 * fast; if (r.wallL || r.wallR || B.x <= ARENA * T - 30 || B.x >= GATE_X * T - 112 || B.t > 3) { B.vx = 0; SFX.play("thud"); G.shake = .3; B.state = "rest"; B.t = 0; } }
    else if (B.state === "rest") { B.vx = 0; if (B.t > .8 / fast) { B.state = "walk"; B.t = 0; } }
    // stomp his head (not while he slides), or bump into him
    const bb = bbox();
    if (overlap(pbox(), bb)) {
      if (B.state !== "slide" && G.vy > 0 && prevBottom <= bb.y + 12) { if (B.stompCd <= 0) { B.stompCd = .4; bossHit(6); SFX.play("stomp", 3); popup(px, bb.y - 10, "BOINK!", "#ff7ab8"); B.jiggle = .6; } G.vy = -520; G.y = bb.y - PH; }
      else { const had = G.inv <= 0; hurt(12, B.x + 64); if (had && B.state === "walk") { B.state = "rest"; B.t = 0; } }
    }
  }
  function freeSirby() { G.freed = true; SFX.play("free");
    talk("SIRBY", sirby, ["Hiyo! Hiyo! You came for me!", "King Double Dee locked me up for eating his cake.", "...Okay, I ate ALL the cakes. Let's go suck up some bots!"], () => win()); }

  /* ---------------- the SHOOTING STAR: an auto-scrolling shooter ----------------
     The screen scrolls by itself. Move in all 4 directions (WASD / arrows), J or click to shoot. Don't touch the candy clouds.
     Star-world x = scroll + screen x. Terrain: a ceiling and a floor height at every x (blended between sections). */
  const STAR_LEN = 3500;
  const TSEG = [
    [0, x => [0, H - 16 - 8 * Math.sin(x / 60)]],
    [700, x => [0, H - 34 - 78 * Math.max(0, Math.sin((x - 700) / 110))]],
    [1500, x => { const c = 132 + 52 * Math.sin((x - 1500) / 170); return [c - 62, c + 62]; }],
    [2500, x => [26 + 46 * Math.max(0, Math.sin((x - 2500) / 85)), H - 26 - 30 * Math.max(0, Math.sin((x - 2540) / 120))]],
    [3300, x => [0, H - 16]]
  ];
  function terr(x) { let i = 0; while (i + 1 < TSEG.length && TSEG[i + 1][0] <= x) i++; const a = TSEG[i][1](x);
    if (i + 1 < TSEG.length && x > TSEG[i + 1][0] - 160) { const b = TSEG[i + 1][1](x), k = (x - (TSEG[i + 1][0] - 160)) / 160; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; } return a; }
  const WAVES = [
    [150, "line", 70, 5], [420, "line", 190, 5], [650, "jet", 90], [800, "turret", 940], [900, "turret", 1080], [1000, "sine", 120, 6], [1250, "jet", 70], [1300, "jet", 170],
    [1380, "orb", 135], [1600, "sine", 130, 5], [1700, "turret", 1840], [1900, "turret", 2040], [2000, "jet", 120], [2200, "sine", 140, 6], [2350, "turret", 2480],
    [2600, "line", 170, 6], [2750, "jet", 200], [2900, "orb", 200], [2950, "sine", 120, 7], [3150, "jet", 90], [3200, "jet", 190], [3350, "boss"]
  ];
  function enterStar() {
    G.starDone = true; G.mode = "star"; G.shots = []; G.eshots = []; G.snacks = []; G.eat = null; SFX.play("whoosh"); MUS.play(SONGS.star, true); G.flashT = .4;
    G.star = {scroll: 0, speed: 85, x: 70, y: 120, cool: 0, dbl: 0, wave: 0, foes: [], shots: [], eshots: [], boss: null, phase: "fly", t: 0};
    say("SHOOTING STAR! It flies by itself.", 4.5, "#ffe04a"); say("WASD / arrows to steer, J to shoot. Don't touch the clouds!", 5.5, "#ffffff");
  }
  function spawnWave(w) { const S = G.star, [, kind, a, n] = w, X = S.scroll + W + 20;
    if (kind === "line") for (let i = 0; i < n; i++) S.foes.push({k: "bird", x: X + i * 26, y: a, y0: a, hp: 1, t: i * .3, vx: -60});
    if (kind === "sine") for (let i = 0; i < n; i++) S.foes.push({k: "bird", x: X + i * 30, y: a, y0: a, hp: 1, t: i * .4, vx: -50, amp: 45});
    if (kind === "jet") S.foes.push({k: "jet", x: X, y: a, hp: 3, t: 0, cd: 1, shots: 0});
    if (kind === "turret") { const tx = a, b = terr(tx)[1]; S.foes.push({k: "turret", x: tx, y: b - 28, hp: 3, t: 0, cd: 1.2}); }
    if (kind === "orb") S.foes.push({k: "orb", x: X, y: a, hp: 999, t: 0});
    if (kind === "boss") { S.boss = {x: S.scroll + W + 40, y: 80, hp: 70, max: 70, t: 0, cd: 1.5, cd2: 4, flash: 0}; S.phase = "boss"; say("GUMBALL BLIMP!", 4, "#ff6aa8"); SFX.play("roar"); } }
  function updateStar(dt) {
    const S = G.star; S.t += dt; S.cool = Math.max(0, S.cool - dt); S.dbl = Math.max(0, S.dbl - dt); G.inv = Math.max(0, G.inv - dt);
    if (S.phase === "fly") { S.scroll += S.speed * dt; while (S.wave < WAVES.length && WAVES[S.wave][0] <= S.scroll) spawnWave(WAVES[S.wave++]); }
    if (S.phase === "exit") { S.x += 260 * dt; S.y += (120 - S.y) * dt * 2; if (S.x > W + 40) leaveStar(); return; }
    const ix = (down("d") || down("arrowright") ? 1 : 0) - (down("a") || down("arrowleft") ? 1 : 0), iy = (down("s") || down("arrowdown") ? 1 : 0) - (down("w") || down("arrowup") || down(" ") ? 1 : 0);
    S.x = clamp(S.x + ix * 175 * dt, 8, W - 60); S.y = clamp(S.y + iy * 165 * dt, 6, H - 26);
    // terrain hits: push back toward the open middle
    const box = {x: S.scroll + S.x + 4, y: S.y + 6, w: 34, h: 16};
    for (const sx of [box.x, box.x + box.w / 2, box.x + box.w]) { const [tp, bt] = terr(sx);
      if (box.y < tp) { S.y = tp - 6 + 3; hurt(8); popup(S.x + 20, S.y, "BONK!", "#ff8a9a"); break; }
      if (box.y + box.h > bt) { S.y = bt - 22 - 3; hurt(8); popup(S.x + 20, S.y, "BONK!", "#ff8a9a"); break; } }
    if (G.over) return;
    if ((down("j") || down("f") || mouse) && S.cool <= 0) { S.cool = .11; SFX.play("star"); const bx = S.scroll + S.x + 46, by = S.y + 16;
      if (S.dbl > 0) { S.shots.push({x: bx, y: by - 6, vy: -40}); S.shots.push({x: bx, y: by + 6, vy: 40}); S.shots.push({x: bx, y: by, vy: 0}); } else S.shots.push({x: bx, y: by, vy: 0}); }
    S.shots.forEach(s => { s.x += 520 * dt; s.y += s.vy * dt; const [tp, bt] = terr(s.x); if (s.x > S.scroll + W + 20 || s.y < tp || s.y > bt) s.dead = true; });
    const me = {x: S.scroll + S.x + 6, y: S.y + 8, w: 30, h: 14};
    S.foes.forEach(f => { f.t += dt;
      if (f.k === "bird") { f.x += f.vx * dt; f.y = f.y0 + (f.amp || 14) * Math.sin(f.t * 3); }
      else if (f.k === "jet") { const sx = f.x - S.scroll; if (sx > W - 110 && f.shots < 3) f.x -= 90 * dt; else if (f.shots < 3) { f.x += S.speed * dt; f.cd -= dt; if (f.cd <= 0) { f.cd = .9; f.shots++; const dx = S.scroll + S.x + 20 - f.x, dy = S.y + 14 - (f.y + 16), d = Math.hypot(dx, dy) || 1; S.eshots.push({x: f.x, y: f.y + 16, vx: dx / d * 150, vy: dy / d * 150}); SFX.play("bomb"); } } else { f.x += S.speed * dt; f.y -= 120 * dt; } }
      else if (f.k === "turret") { f.cd -= dt; const sx = f.x - S.scroll; if (f.cd <= 0 && sx < W - 20 && sx > 0) { f.cd = 1.6; const dx = S.scroll + S.x + 20 - f.x - 16, dy = S.y + 14 - f.y, d = Math.hypot(dx, dy) || 1; S.eshots.push({x: f.x + 16, y: f.y + 4, vx: dx / d * 140, vy: dy / d * 140}); SFX.play("bomb"); } }
      else if (f.k === "orb") { f.x -= 30 * dt; f.y += Math.sin(f.t * 3) * 20 * dt; }
      const fb = f.k === "jet" ? {x: f.x + 6, y: f.y + 6, w: 30, h: 20} : f.k === "orb" ? {x: f.x, y: f.y, w: 16, h: 16} : {x: f.x + 6, y: f.y + 8, w: 22, h: 16};
      if (f.k === "orb") { if (overlap(me, fb)) { f.dead = true; S.dbl = 12; SFX.play("gold"); say("TRIPLE SHOT! (12 seconds)", 4, "#5df2ff"); } }
      else { S.shots.forEach(s => { if (!s.dead && overlap({x: s.x - 4, y: s.y - 2, w: 8, h: 4}, fb)) { s.dead = true; f.hp--; f.flash = .08; SFX.play("hit"); if (f.hp <= 0 && !f.dead) { f.dead = true; SFX.play("pop"); addScore(f.k === "bird" ? 50 : 150); confettiStar(f.x + 16, f.y + 16); } } });
        if (!f.dead && overlap(me, fb)) { hurt(10); if (f.k === "bird") { f.dead = true; confettiStar(f.x + 16, f.y + 16); } } }
      if (f.x < S.scroll - 60 || f.y < -60) f.dead = true; f.flash = Math.max(0, (f.flash || 0) - dt); });
    S.foes = S.foes.filter(f => !f.dead);
    S.eshots.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; if (overlap(me, {x: s.x - 4, y: s.y - 4, w: 8, h: 8})) { s.dead = true; hurt(10); } if (s.x < S.scroll - 20 || s.x > S.scroll + W + 20 || s.y < -20 || s.y > H + 20) s.dead = true; });
    S.eshots = S.eshots.filter(s => !s.dead);
    // GUMBALL BLIMP: bobs up and down, sprays gumballs, lets out birds
    const B = S.boss;
    if (B && S.phase === "boss") { B.t += dt; B.flash = Math.max(0, B.flash - dt); const tx = S.scroll + W - 140; B.x += (tx - B.x) * dt * 1.5; B.y = 90 + 60 * Math.sin(B.t * .9);
      B.cd -= dt; B.cd2 -= dt;
      if (B.cd <= 0) { B.cd = B.hp < B.max / 2 ? 1.2 : 1.7; SFX.play("throw"); const n = B.hp < B.max / 2 ? 7 : 5; for (let i = 0; i < n; i++) { const a = Math.PI + (i - (n - 1) / 2) * .22; S.eshots.push({x: B.x + 20, y: B.y + 46, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, gum: i % 4}); } }
      if (B.cd2 <= 0) { B.cd2 = 4.5; for (let i = 0; i < 3; i++) S.foes.push({k: "bird", x: B.x + 10 + i * 20, y: B.y + 30 + i * 18, y0: B.y + 30 + i * 18, hp: 1, t: i, vx: -110}); }
      const bb = {x: B.x + 10, y: B.y + 12, w: 108, h: 70};
      S.shots.forEach(s => { if (!s.dead && overlap({x: s.x - 4, y: s.y - 2, w: 8, h: 4}, bb)) { s.dead = true; B.hp--; B.flash = .06; SFX.play("hit"); } });
      if (overlap(me, bb)) hurt(12);
      if (B.hp <= 0) { S.phase = "exit"; S.eshots = []; S.foes = []; SFX.play("boom"); G.shake = .5; addScore(3000); for (let i = 0; i < 5; i++) confettiStar(B.x + 20 + i * 20, B.y + 30 + (i % 2) * 20); S.boss = null; say("BLIMP POPPED! Hang on, the star is diving!", 4.5, "#5df2a4"); } }
    S.shots = S.shots.filter(s => !s.dead);
    G.fx.forEach(f => { if (f.star) {} });
  }
  function confettiStar(x, y) { const S = G.star; for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, sp = 50 + Math.random() * 120; G.fx.push({k: "bit", star: true, x: x - S.scroll, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, col: ["#ff5a8a", "#ffe04a", "#5ac8ff", "#ffffff"][i % 4], t: 0, life: .6}); } }
  function leaveStar() { G.mode = "plat"; G.star = null; G.check = YARD_CHECK; G.x = CHECKS[YARD_CHECK] * T; G.y = 2 * T; G.vx = 0; G.vy = 100; G.dir = 1; G.flashT = .4; G.shots = []; G.eshots = [];
    G.cam = clamp(G.x - W * .42, 0, LW * T - W); MUS.play(SONGS.level, true); SFX.play("check"); say("Checkpoint! The castle is just ahead.", 4.5, "#5df2a4"); }

  /* ---------------- win / lose ---------------- */
  const PROG_KEY = "bot-blaster-story";
  function markDone(n) { let p; try { p = JSON.parse(localStorage.getItem(PROG_KEY)) || {done: {}}; } catch (e) { p = {done: {}}; } p.done = p.done || {}; p.done[n] = true; try { localStorage.setItem(PROG_KEY, JSON.stringify(p)); } catch (e) {} }
  const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  function win() { G.over = true; markDone(2); MUS.play(SONGS.win, false); SFX.play("win");
    $("won-stats").textContent = "Score " + G.score + " · Gold gumdrops " + G.golds + "/3 · Time " + mmss(G.time) + " · Enemies popped: " + G.kills; $("won").hidden = false; }
  function die() { G.over = true; MUS.stop(); $("dead-stats").textContent = "Score " + G.score + " · Time " + mmss(G.time); $("dead").hidden = false; }
  function fromCheckpoint() { $("dead").hidden = true; G.over = false; G.hp = 100; G.snacks = [];
    if (G.mode === "star") { G.starDone = false; G.check = STAR_CHECK; }
    toCheck();
    const B = G.boss; if (!B.dead && G.arena) { B.hp = B.max; B.half = false; B.x = 212 * T; B.y = 13 * T - 126; B.state = "wait"; B.vx = 0; G.arena = false; for (let y = 6; y <= 12; y++) M[y][ARENA - 2] = "."; }
    MUS.play(B.dead ? SONGS.after : SONGS.level, true); say("Back at the checkpoint. You got this!", 4, "#5df2a4"); }
  function begin() { ["title", "dead", "won"].forEach(id => $(id).hidden = true); reset(); started = true; SFX.play("pick"); MUS.play(SONGS.level, true);
    talk("YOU", heroFace, ["KING DOUBLE DEE snatched Sirby and took him to his candy castle!", "Stomp or shoot enemies to pop them. The GLOWING ones carry powers: knock one out and press E to eat it.", "Let's go get Sirby back!"]); }

  /* ---------------- render ---------------- */
  function fit() { const dpr = Math.min(2, window.devicePixelRatio || 1); screen.width = Math.floor(innerWidth * dpr); screen.height = Math.floor(innerHeight * dpr); screen.style.width = innerWidth + "px"; screen.style.height = innerHeight + "px";
    SC = Math.min(screen.width / W, screen.height / H); }
  addEventListener("resize", fit); fit();
  const BGCL = Array.from({length: 26}, (_, i) => ({x: i * 170 + rnd() * 80, y: 20 + rnd() * 70, s: .6 + rnd() * .8}));
  const STARS = Array.from({length: 90}, () => ({x: rnd() * W, y: rnd() * H, s: rnd() < .2 ? 2 : 1, p: .2 + rnd() * .6, tw: rnd() * 6}));
  function cloudShape(g, x, y, s, col) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, 26 * s, 10 * s, 0, 0, 7); g.ellipse(x - 16 * s, y + 3 * s, 14 * s, 8 * s, 0, 0, 7); g.ellipse(x + 15 * s, y + 2 * s, 16 * s, 9 * s, 0, 0, 7); g.ellipse(x + 2 * s, y - 7 * s, 13 * s, 9 * s, 0, 0, 7); g.fill(); }
  function drawBG(g, cam) {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#9ad8ff"); sky.addColorStop(.6, "#ffd0ec"); sky.addColorStop(1, "#fff0d8"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fff8c8"; g.beginPath(); g.arc(390 - cam * .02, 52, 22, 0, 7); g.fill();
    BGCL.forEach(c => { const x = ((c.x - cam * .15) % (26 * 170) + 26 * 170) % (26 * 170) - 80; if (x < W + 80) cloudShape(g, x, c.y, c.s, "rgba(255,255,255,.85)"); });
    const cx = 3000 - cam * .25; g.fillStyle = "#e8a8d8"; g.beginPath(); g.ellipse(cx + 40, 230, 220, 70, 0, 0, 7); g.fill();
    g.fillStyle = "#c88ad8"; g.fillRect(cx, 120, 80, 80); [[-14, 100], [32, 84], [78, 100]].forEach(([dx, y]) => { g.fillRect(cx + dx, y, 18, 200 - y); g.fillStyle = "#ff7ab8"; g.beginPath(); g.moveTo(cx + dx - 4, y); g.lineTo(cx + dx + 9, y - 22); g.lineTo(cx + dx + 22, y); g.fill(); g.fillStyle = "#c88ad8"; });
    g.fillStyle = "#6a3aa0"; g.fillRect(cx + 30, 160, 20, 40);
    [[.3, "#b8f0c8", 196, 22], [.5, "#8ee0b0", 214, 16]].forEach(([p, col, base, amp]) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) { const wx = x + cam * p; g.lineTo(x, base - amp * Math.sin(wx / 90) - amp * .5 * Math.sin(wx / 37)); } g.lineTo(W, H); g.fill(); });
  }
  function drawTiles(g, cam) {
    const x0 = Math.max(0, Math.floor(cam / T)), x1 = Math.min(LW - 1, x0 + Math.ceil(W / T) + 1);
    const cl = CAVE[0] * T - cam, cr = (CAVE[1] + 1) * T - cam; if (cr > 0 && cl < W) { g.fillStyle = "#2a1440"; g.fillRect(Math.max(0, cl), 0, Math.min(W, cr) - Math.max(0, cl), H);
      g.fillStyle = "#3a1a54"; for (let x = CAVE[0]; x <= CAVE[1]; x += 3) { const sx = x * T - cam; g.fillRect(sx + 4, 80 + (x * 37) % 70, 3, 20); } }
    const al = (ARENA - 3) * T - cam; if (al < W) { const l = Math.max(0, al); g.fillStyle = "#b080d8"; g.fillRect(l, 0, W - l, H); g.fillStyle = "#9a68c8";
      for (let y = 0; y < H; y += 16) { g.fillRect(l, y + 15, W - l, 1); for (let wx = (ARENA - 3) * T + ((y / 16) % 2) * 16; wx < LW * T; wx += 32) { const sx = wx - cam; if (sx >= l && sx < W) g.fillRect(sx, y, 1, 15); } }
      [205, 214].forEach(tx => { const sx = tx * T - cam; g.fillStyle = "#ffd23a"; g.fillRect(sx, 40, 20, 4); g.fillStyle = "#ff7ab8"; g.fillRect(sx + 2, 44, 16, 40); g.beginPath(); g.moveTo(sx + 2, 84); g.lineTo(sx + 10, 76); g.lineTo(sx + 18, 84); g.fillStyle = "#b080d8"; g.fill(); }); }
    for (let tx = x0; tx <= x1; tx++) for (let ty = 0; ty < LH; ty++) {
      const c = M[ty][tx]; if (c === ".") continue; const sx = Math.round(tx * T - cam), sy = ty * T - 2, cave = tx >= CAVE[0] && tx <= CAVE[1];
      let im;
      if (c === "#") { const above = ty > 0 ? M[ty - 1][tx] : "."; const top = !(solidCh(above) && above !== "^" && above !== "J"); im = cave ? (top ? TILE.ctop : TILE.cdirt) : top ? TILE.top[tx % 3] : TILE.dirt[(tx + ty) % 2]; }
      else if (c === "B") im = cave ? TILE.cdirt : TILE.block; else if (c === "X") im = TILE.cracked; else if (c === "=") im = TILE.cloud; else if (c === "^") im = TILE.spike; else if (c === "J") im = TILE.jelly; else if (c === "G") { if (G.gateOpen) continue; im = TILE.gate; }
      if (im) g.drawImage(im, sx, sy);
    }
  }
  function spr(g, cv, x, y, dir) { g.drawImage(dir < 0 ? flipped(cv) : cv, Math.round(x), Math.round(y)); }
  function outlined(g, txt, x, y, size, col, align) { g.font = "800 " + size + "px system-ui, sans-serif"; g.textAlign = align || "center"; g.textBaseline = "middle"; g.lineWidth = Math.max(2, size / 4); g.strokeStyle = "#1a0a28"; g.lineJoin = "round"; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y); }
  function gumdrop(g, x, y, t) { const b = Math.sin(t * 3) * 2; g.fillStyle = "#c8962a"; g.beginPath(); g.moveTo(x, y + 14 + b); g.quadraticCurveTo(x + 6, y - 4 + b, x + 12, y + 14 + b); g.fill(); g.fillStyle = "#ffd23a"; g.beginPath(); g.moveTo(x + 1, y + 13 + b); g.quadraticCurveTo(x + 6, y - 2 + b, x + 11, y + 13 + b); g.fill(); g.fillStyle = "#fff6b0"; g.fillRect(x + 4, y + 4 + b, 2, 4); if (Math.floor(t * 4) % 3 === 0) { g.fillStyle = "#ffffff"; g.fillRect(x + 9, y + 1 + b, 2, 2); } }
  function render() {
    const g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#1a1030"; g.fillRect(0, 0, screen.width, screen.height);
    const ox = (screen.width - W * SC) / 2, oy = (screen.height - H * SC) / 2; g.setTransform(SC, 0, 0, SC, ox, oy); g.imageSmoothingEnabled = false;
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    if (!G) reset();
    if (G.mode === "star") renderStar(g); else renderPlat(g);
    G.fx.forEach(f => { if (f.k === "bit" && f.star && G.mode === "star") { g.fillStyle = f.col; g.fillRect(Math.round(f.x), Math.round(f.y), 3, 3); } });
    hud(g);
    if (G.flashT > 0) { g.fillStyle = "rgba(255,255,255," + (G.flashT / .4) + ")"; g.fillRect(0, 0, W, H); }
    g.restore();
  }
  function renderPlat(g) {
    const shake = G.shake > 0 ? (Math.random() - .5) * 6 * Math.min(1, G.shake / .25) : 0, cam = Math.round(G.cam + shake);
    drawBG(g, G.cam); drawTiles(g, cam);
    g.save(); g.translate(-cam, -2);
    SIGNS.forEach(([tx]) => { const x = tx * T; g.fillStyle = "#8a5a2a"; g.fillRect(x + 7, 13 * T - 22, 3, 22); g.fillStyle = "#fff0dc"; g.fillRect(x - 4, 13 * T - 36, 26, 16); g.fillStyle = "#c88a5a"; g.fillRect(x - 4, 13 * T - 22, 26, 2); g.fillStyle = "#3a2a10"; g.fillRect(x, 13 * T - 31, 16, 2); g.fillRect(x, 13 * T - 27, 12, 2); });
    CHECKS.forEach((tx, i) => { if (i === 0) return; const x = tx * T; g.fillStyle = "#eaeaf0"; g.fillRect(x, 13 * T - 40, 2, 40); g.fillStyle = i <= G.check ? "#5df2a4" : "#ff7ab8"; g.beginPath(); g.moveTo(x + 2, 13 * T - 40); g.lineTo(x + 18, 13 * T - 34); g.lineTo(x + 2, 13 * T - 28); g.fill(); });
    G.items.forEach(it => { if (it.taken) return; const b = Math.sin(G.time * 4) * 2; g.fillStyle = "#ff4d8a"; g.beginPath(); g.arc(it.x + 3, it.y + 3 + b, 3.5, 0, 7); g.arc(it.x + 8, it.y + 3 + b, 3.5, 0, 7); g.moveTo(it.x - .5, it.y + 4 + b); g.lineTo(it.x + 5.5, it.y + 11 + b); g.lineTo(it.x + 11.5, it.y + 4 + b); g.fill(); g.fillStyle = "#ffc0d8"; g.fillRect(it.x + 1, it.y + 1 + b, 2, 2); });
    G.gold.forEach(it => { if (!it.taken) gumdrop(g, it.x, it.y, G.time); });
    // the shooting star waiting at the launch edge
    if (!G.starDone) { const x = STAR_X * T, y = 13 * T - 34 + Math.sin(G.time * 3) * 3; g.fillStyle = "rgba(255,240,120,.35)"; g.beginPath(); g.arc(x + 24, y + 16, 26 + Math.sin(G.time * 6) * 3, 0, 7); g.fill(); g.drawImage(starRide, x, y); }
    { const x = CAGE_X * T - 8, y = 13 * T - 52; g.drawImage(sirby, 0, 0, 128, 128, x + 4, y + 10 + Math.sin(G.time * 3) * 1.5, 40, 40);
      if (!G.freed) { g.fillStyle = "#5c6372"; g.fillRect(x, y, 48, 4); g.fillRect(x, y + 50, 48, 4); for (let k = 0; k <= 48; k += 8) g.fillRect(x + k, y, 3, 52); g.fillStyle = "#9aa3b4"; for (let k = 0; k <= 48; k += 8) g.fillRect(x + k, y, 1, 52); } }
    // boss
    const B = G.boss;
    if (B.state !== "wait" || Math.abs(B.x - G.x) < W) {
      const jig = B.jiggle > 0 ? Math.sin(G.time * 40) * 3 * Math.min(1, B.jiggle) : 0;
      g.save(); g.translate(Math.round(B.x + 64), Math.round(B.y + 128));
      if (B.flash > 0) g.filter = "brightness(2.2)";
      if (B.dead) { g.rotate(-Math.PI / 2 * Math.min(1, B.t * 2)); g.drawImage(kingdd, -64, -128); }
      else if (B.state === "slide") { g.scale(B.dir > 0 ? 1 : -1, 1); g.drawImage(kingSlide, 0, 22, 128, 96, -64, -42, 128, 42); }
      else { g.scale(B.dir > 0 ? -1 : 1, 1 + jig / 128); g.drawImage(kingdd, -64, -128); }
      g.filter = "none"; g.restore();
      if (B.state === "slide") { const sx = B.x + 64 - B.dir * 60; for (let k = 0; k < 3; k++) { g.fillStyle = "rgba(255,240,220,.7)"; g.beginPath(); g.arc(sx - B.dir * k * 10, 13 * T - 4 - k * 3, 6 - k, 0, 7); g.fill(); } }
    }
    G.snacks.forEach(s => { const blink = s.life - s.t < 2 && Math.floor(s.t * 8) % 2; if (blink) return; g.save(); g.translate(Math.round(s.x + 16), Math.round(s.y + 16)); g.rotate(Math.PI); g.drawImage(ESP[s.type], -16, -16); g.restore();
      for (let k = 0; k < 3; k++) { const a = G.time * 5 + k * 2.1; g.fillStyle = "#fff07a"; g.fillRect(Math.round(s.x + 16 + Math.cos(a) * 12) - 1, Math.round(s.y - 2 + Math.sin(a) * 4) - 1, 3, 3); } });
    G.enemies.forEach(e => { if (e.dead) return; const d = ETYPES[e.type], cv = ESP[e.type]; let y = e.y; if (!d.flyer && !d.hopper && e.frozen <= 0) y += Math.abs(Math.sin(e.t * (e.charge > 0 ? 18 : 8))) * -2;
      if (d.power && e.frozen <= 0) { const col = POWERS[d.power].col; g.globalAlpha = .35 + .2 * Math.sin(G.time * 6); g.fillStyle = col; g.beginPath(); g.ellipse(e.x + 16, e.y + 17, 18, 18, 0, 0, 7); g.fill(); g.globalAlpha = 1;
        for (let k = 0; k < 2; k++) { const a = G.time * 3 + k * 3.1; g.fillStyle = "#ffffff"; g.fillRect(Math.round(e.x + 16 + Math.cos(a) * 16), Math.round(e.y + 16 + Math.sin(a) * 16), 2, 2); } }
      if (e.flash > 0) g.filter = "brightness(2.5)"; spr(g, cv, e.x, y, -e.dir); g.filter = "none";
      if (e.chill > 0 && e.frozen <= 0) { g.fillStyle = "rgba(170,230,255," + Math.min(.5, e.chill / 3) + ")"; g.fillRect(Math.round(e.x + 6), Math.round(e.y + 4), 20, 26); }
      if (e.frozen > 0) { const blink = e.frozen < 1.2 && Math.floor(e.frozen * 10) % 2; g.fillStyle = blink ? "rgba(200,240,255,.5)" : "rgba(150,220,255,.75)"; g.fillRect(Math.round(e.x + 4), Math.round(e.y + 2), 24, 28); g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(Math.round(e.x + 4), Math.round(e.y + 2), 24, 2); g.fillRect(Math.round(e.x + 6), Math.round(e.y + 5), 3, 10); }
      if (e.wind > 0) { g.strokeStyle = "#fff07a"; g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28; g.moveTo(e.x + 16, e.y + 14); g.lineTo(e.x + 16 + Math.cos(a) * 20, e.y + 14 + Math.sin(a) * 14); } g.stroke(); }
      if (d.power && e.frozen <= 0 && Math.abs(e.x - G.x) < 200) outlined(g, POWERS[d.power].name, e.x + 16, e.y - 8, 9, POWERS[d.power].col); });
    if (!(G.inv > 0 && Math.floor(G.inv * 14) % 2)) {
      const f = !G.ground ? 2 : Math.abs(G.vx) > 10 ? Math.floor(G.walkT * 3) % 2 : 0;
      const px = Math.round(G.x + PW / 2 - 16), py = Math.round(G.y + PH - 31); spr(g, hero[f], px, py, G.dir);
      if (G.power) { g.fillStyle = POWERS[G.power].col; const vx = G.dir > 0 ? px + 14 : px + 32 - 14 - 11; g.globalAlpha = .6; g.fillRect(vx, py + 5, 11, 5); g.globalAlpha = 1; g.fillRect(G.dir > 0 ? px + 29 : px + 1, py + 15, 3, 6); }
      if (G.eat) { g.fillStyle = "rgba(255,255,255,.6)"; const mx = G.dir > 0 ? px + 26 : px + 6; for (let k = 0; k < 3; k++) g.fillRect(mx + G.dir * (6 + k * 7) - (Math.floor(G.time * 30) + k * 4) % 6 * G.dir, py + 8 + k * 4, 5, 1); }
    }
    G.shots.forEach(s => {
      if (s.k === "pellet") { g.fillStyle = "#5df2ff"; g.fillRect(Math.round(s.x) - 3, Math.round(s.y) - 1, 6, 3); g.fillStyle = "#ffffff"; g.fillRect(Math.round(s.x) - 1, Math.round(s.y), 3, 1); }
      else if (s.k === "flame") { const k = s.t / s.life; g.fillStyle = k < .3 ? "#fff07a" : k < .65 ? "#ff8a2a" : "rgba(200,60,30,.6)"; g.beginPath(); g.arc(s.x, s.y, 2 + k * 7, 0, 7); g.fill(); }
      else if (s.k === "frost") { const k = s.t / s.life; g.fillStyle = "rgba(200,240,255," + (1 - k * .7) + ")"; g.beginPath(); g.arc(s.x, s.y, 2 + k * 6, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(s.x - 1, s.y - 1, 2, 2); }
      else if (s.k === "bomb") { g.fillStyle = "#4a5ad8"; g.beginPath(); g.arc(s.x, s.y, 6, 0, 7); g.fill(); g.fillStyle = "#8a9aff"; g.fillRect(s.x - 3, s.y - 3, 2, 2); g.fillStyle = Math.floor(G.time * 12) % 2 ? "#ff4d4d" : "#ffe04a"; g.fillRect(s.x + 2, s.y - 9, 2, 3); }
    });
    G.eshots.forEach(s => {
      if (s.k === "fireball") { g.fillStyle = "#ff8a2a"; g.beginPath(); g.arc(s.x, s.y, 5, 0, 7); g.fill(); g.fillStyle = "#fff07a"; g.beginPath(); g.arc(s.x, s.y, 2.5, 0, 7); g.fill(); }
      else if (s.k === "bomb") { g.fillStyle = "#2a3a9a"; g.beginPath(); g.arc(s.x, s.y, 5, 0, 7); g.fill(); g.fillStyle = Math.floor(G.time * 10) % 2 ? "#ff4d4d" : "#ffe04a"; g.fillRect(s.x + 1, s.y - 7, 2, 3); }
      else if (s.k === "hammer") g.drawImage(hammer[Math.floor(G.time * 12) % 4], Math.round(s.x) - 12, Math.round(s.y) - 12);
      else if (s.k === "wave") { g.fillStyle = "#ffe8b0"; g.beginPath(); g.moveTo(s.x - 10, 13 * T); g.quadraticCurveTo(s.x, 13 * T - 24, s.x + 10, 13 * T); g.fill(); g.fillStyle = "#c8a060"; g.fillRect(s.x - 6, 13 * T - 3, 12, 3); }
    });
    G.fx.forEach(f => { const k = f.t / f.life;
      if (f.k === "boom") { g.fillStyle = k < .4 ? "#fff6b0" : k < .7 ? "#ff8a2a" : "rgba(80,70,90,.6)"; g.beginPath(); g.arc(f.x, f.y, (f.r || 36) * (.4 + k * .7), 0, 7); g.fill(); }
      else if (f.k === "pop") { g.strokeStyle = "#ffffff"; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, 6 + k * 18, 0, 7); g.stroke(); }
      else if (f.k === "bit" && !f.star) { g.fillStyle = f.col; g.fillRect(Math.round(f.x), Math.round(f.y), 3, 3); }
      else if (f.k === "puff") { g.fillStyle = "rgba(255,255,255," + (1 - k) + ")"; g.beginPath(); g.arc(f.x - 6 - k * 6, f.y, 4 + k * 4, 0, 7); g.arc(f.x + 6 + k * 6, f.y, 4 + k * 4, 0, 7); g.fill(); }
      else if (f.k === "ring") { g.strokeStyle = "#fff07a"; g.lineWidth = 3 * (1 - k) + 1; g.beginPath(); g.arc(f.x, f.y, f.r * (.3 + k * .8), 0, 7); g.stroke(); g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28 + k * 3; g.moveTo(f.x, f.y); g.lineTo(f.x + Math.cos(a) * f.r * (.5 + k * .6), f.y + Math.sin(a) * f.r * (.5 + k * .6)); } g.stroke(); }
      else if (f.k === "txt") { g.globalAlpha = 1 - k * k; outlined(g, f.txt, f.x, f.y, 11, f.col); g.globalAlpha = 1; }
    });
    const pcx = G.x + PW / 2;
    G.snacks.forEach(s => { if (G.eat && G.eat.s === s) return; const p = ETYPES[s.type].power, near = Math.abs(s.x + 16 - pcx) < 46;
      outlined(g, near ? "Press E: EAT!" : "EAT ME (E)", s.x + 16, s.y - 24, near ? 13 : 11, near ? "#ffffff" : "#ffe680");
      outlined(g, "for " + POWERS[p].name + " power", s.x + 16, s.y - 10, 11, POWERS[p].col); });
    SIGNS.forEach(([tx, lines]) => { if (Math.abs(tx * T + 8 - pcx) < 80) { const sx = clamp(tx * T + 8, cam + 150, cam + W - 150); lines.forEach((l, i) => outlined(g, l, sx, 13 * T - 118 + i * 17, 13, "#ffffff")); } });
    if (G.boss.dead && !G.freed && G.gateOpen && Math.abs(CAGE_X * T + 16 - pcx) < 90) outlined(g, "Press E to free Sirby!", CAGE_X * T + 16, 13 * T - 70, 13, "#5df2a4");
    g.restore();
  }
  function renderStar(g) {
    const S = G.star, sc = S.scroll, shake = G.shake > 0 ? (Math.random() - .5) * 5 : 0;
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#1a0a40"); sky.addColorStop(.55, "#5a2a8a"); sky.addColorStop(1, "#ff7ab8"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    STARS.forEach(s => { const x = ((s.x - sc * s.p) % W + W) % W; g.globalAlpha = .5 + .5 * Math.sin(G.time * 3 + s.tw); g.fillStyle = "#ffffff"; g.fillRect(Math.round(x), Math.round(s.y), s.s, s.s); }); g.globalAlpha = 1;
    BGCL.forEach(c => { const x = ((c.x - sc * .3) % (26 * 170) + 26 * 170) % (26 * 170) - 80; if (x < W + 80) cloudShape(g, x, c.y + 120, c.s * .8, "rgba(255,180,230,.25)"); });
    g.save(); g.translate(shake, 0);
    // candy-cloud terrain: ceiling and floor
    const step = 6; g.fillStyle = "#ffa8d8"; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W + step; x += step) g.lineTo(x, terr(sc + x)[0]); g.lineTo(W + step, 0); g.fill();
    g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + step; x += step) g.lineTo(x, terr(sc + x)[1]); g.lineTo(W + step, H); g.fill();
    g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= W + step; x += step) { const v = terr(sc + x)[0]; if (v > 1) g.lineTo(x, v); else g.moveTo(x, v); } g.stroke();
    g.beginPath(); for (let x = 0; x <= W + step; x += step) g.lineTo(x, terr(sc + x)[1]); g.stroke();
    g.fillStyle = "#e878b8"; for (let x = -((sc * 1) % 40); x < W; x += 40) { const b = terr(sc + x)[1]; g.beginPath(); g.arc(x + 10, b + 14, 5, 0, 7); g.fill(); const tp = terr(sc + x + 20)[0]; if (tp > 8) { g.beginPath(); g.arc(x + 30, tp - 12, 4, 0, 7); g.fill(); } }
    // foes
    S.foes.forEach(f => { const x = f.x - sc;
      if (f.k === "orb") { g.fillStyle = "rgba(93,242,255,.35)"; g.beginPath(); g.arc(x + 8, f.y + 8, 12 + Math.sin(G.time * 8) * 2, 0, 7); g.fill(); g.fillStyle = "#5df2ff"; g.beginPath(); g.arc(x + 8, f.y + 8, 7, 0, 7); g.fill(); outlined(g, "x3", x + 8, f.y + 8, 9, "#ffffff"); return; }
      if (f.flash > 0) g.filter = "brightness(2.5)"; g.drawImage(f.k === "bird" ? flipped(SSP.bird) : SSP[f.k], Math.round(x), Math.round(f.y)); g.filter = "none"; });
    if (S.boss) { const B = S.boss, x = B.x - sc; if (B.flash > 0) g.filter = "brightness(2)"; g.drawImage(SSP.blimp, Math.round(x), Math.round(B.y)); g.filter = "none";
      g.fillStyle = "rgba(20,10,40,.8)"; g.fillRect(90, H - 24, 300, 18); g.fillStyle = "#4a2a4a"; g.fillRect(96, H - 19, 288, 8); g.fillStyle = "#ff6aa8"; g.fillRect(96, H - 19, 288 * B.hp / B.max, 8); outlined(g, "GUMBALL BLIMP", 240, H - 30, 11, "#ffb8e0"); }
    S.shots.forEach(s => { const x = s.x - sc; g.fillStyle = "#fff07a"; g.fillRect(Math.round(x) - 5, Math.round(s.y) - 1, 10, 3); g.fillStyle = "#ffffff"; g.fillRect(Math.round(x) - 1, Math.round(s.y), 4, 1); });
    const GUM = ["#ff5a8a", "#ffe04a", "#5ac8ff", "#5af08a"];
    S.eshots.forEach(s => { const x = s.x - sc; g.fillStyle = s.gum !== undefined ? GUM[s.gum] : "#ff8a2a"; g.beginPath(); g.arc(x, s.y, 5, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(Math.round(x) - 2, Math.round(s.y) - 3, 2, 2); });
    // you on the star, with a sparkly trail
    if (!(G.inv > 0 && Math.floor(G.inv * 14) % 2)) { for (let k = 0; k < 6; k++) { g.fillStyle = ["#fff07a", "#ffb8e0", "#5df2ff"][k % 3]; g.globalAlpha = .7 - k * .1; g.fillRect(Math.round(S.x + 6 - k * 9 - (G.time * 60 % 9)), Math.round(S.y + 16 + Math.sin(G.time * 10 + k) * 3), 4, 3); } g.globalAlpha = 1;
      g.drawImage(starRide, Math.round(S.x), Math.round(S.y + 4)); g.drawImage(hero[2], 0, 0, 32, 24, Math.round(S.x + 10), Math.round(S.y - 12), 32, 24); }
    g.restore();
  }
  function hud(g) {
    g.fillStyle = "rgba(20,10,40,.7)"; g.fillRect(6, 6, 132, 22); g.fillStyle = "#4a2a4a"; g.fillRect(34, 12, 98, 10); g.fillStyle = G.hp > 35 ? "#5df2a4" : "#ff4d6d"; g.fillRect(34, 12, 98 * clamp(G.hp / 100, 0, 1), 10);
    outlined(g, "HP", 20, 17, 11, "#ffffff");
    if (G.mode === "star") { const S = G.star; g.fillStyle = "rgba(20,10,40,.7)"; g.fillRect(144, 6, 170, 22); outlined(g, S.dbl > 0 ? "STAR: TRIPLE SHOT " + Math.ceil(S.dbl) : "STAR BLASTER", 152, 17, 11, "#fff07a", "left"); }
    else { const p = G.power ? POWERS[G.power] : null; g.fillStyle = "rgba(20,10,40,.7)"; g.fillRect(144, 6, 170, 22);
      g.fillStyle = p ? p.col : "#5df2ff"; g.fillRect(150, 11, 12, 12); outlined(g, p ? "POWER: " + p.name : "BLASTER", 168, 17, 11, p ? p.col : "#9ff0ff", "left"); if (p) outlined(g, "Q = spit", 310, 17, 9, "#c8d2ea", "right"); }
    g.fillStyle = "rgba(20,10,40,.7)"; g.fillRect(W - 128, 6, 122, 22); outlined(g, String(G.score).padStart(6, "0"), W - 12, 17, 11, "#ffffff", "right");
    for (let i = 0; i < 3; i++) { g.fillStyle = i < G.golds ? "#ffd23a" : "#4a3a5a"; g.beginPath(); g.moveTo(W - 120 + i * 13, 24); g.quadraticCurveTo(W - 115 + i * 13, 8, W - 110 + i * 13, 24); g.fill(); }
    const B = G.boss; if (G.mode === "plat" && G.arena && !B.dead && B.state !== "wait") { g.fillStyle = "rgba(20,10,40,.8)"; g.fillRect(90, H - 24, 300, 18); g.fillStyle = "#4a2a4a"; g.fillRect(96, H - 19, 288, 8); g.fillStyle = "#ff6aa8"; g.fillRect(96, H - 19, 288 * B.hp / B.max, 8); outlined(g, "KING DOUBLE DEE", 240, H - 30, 11, "#ffb8e0"); }
    G.toasts.forEach((t, i) => { const a = Math.min(1, (t.life - t.t) * 2, t.t * 6); g.globalAlpha = a; outlined(g, t.txt, W / 2, 50 + i * 20, 14, t.col); g.globalAlpha = 1; });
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
  window.__plat = {get G() { return G; }, keys, begin, fire, tryEat, spit, enterStar, get M() { return M; }, T, POWERS, ETYPES, terr};   // for automated tests
})();
