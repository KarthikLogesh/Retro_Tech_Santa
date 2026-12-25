(() => {
  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d");

  const WIDTH = 1200;
  const HEIGHT = 720;
  const WATER_Y = HEIGHT - 76;
  const REF_H = HEIGHT - WATER_Y;

  // --- Retro-Tech Christmas Color Palette ---
  const COL = {
    SKY_TOP:    "#0a0f1a",
    SKY_MID:    "#131e30",
    SKY_LOW:    "#223044",
    CORAL:      "#e0523e",
    CORAL_DARK: "#9a2e24",
    TEAL:       "#5caeb2",
    TEAL_DARK:  "#2e5c62",
    MINT:       "#6ef5c8",
    CREAM:      "#f4f0e8",
    TAN:        "#b2926c",
    GOLD:       "#fccc58",
    AMBER:      "#ff9442",
    PEACH:      "#f2caaa",
    DARK_INK:   "#0e121a",
    PANEL:      "#1e2836",
    VIOLET:     "#845ed2",
  };

  // --- Pure Web Audio API Procedural Music-Box Synth ---
  const NOTE_FREQ = {
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46,
    G5: 783.99, A5: 880.00, B5: 987.77, C6: 1046.50,
  };
  const PIANO_KEYS = ["C5", "D5", "E5", "F5", "G5", "A5", "B5"];
  const MELODY = [
    ["E5", 1], ["E5", 1], ["E5", 2],
    ["E5", 1], ["E5", 1], ["E5", 2],
    ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
    ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5],
    ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
    ["E5", 1], ["D5", 1], ["D5", 1], ["E5", 1], ["D5", 2], ["G5", 2],
    ["E5", 1], ["E5", 1], ["E5", 2],
    ["E5", 1], ["E5", 1], ["E5", 2],
    ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
    ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5],
    ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
    ["G5", 1], ["G5", 1], ["F5", 1], ["D5", 1], ["C5", 4],
  ];

  let audioCtx = null;
  let audioUnlocked = false;
  let muted = false;
  const btnAudio = document.getElementById("btnAudio");

  function updateAudioButton() {
    btnAudio.classList.remove("pulse");
    if (!audioUnlocked) {
      btnAudio.textContent = "🔇 AUDIO: CLICK TO START [M]";
      btnAudio.classList.add("pulse");
    } else if (muted) {
      btnAudio.textContent = "🔇 AUDIO: OFF [M]";
    } else {
      btnAudio.textContent = "🔊 AUDIO: ON [M]";
    }
  }

  function unlockAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    if (audioCtx) {
      audioUnlocked = true;
      updateAudioButton();
    }
  }

  function playTone(freq, dur = 0.4, vol = 0.14) {
    if (!audioCtx || !audioUnlocked || muted) return;
    const now = audioCtx.currentTime;
    const master = audioCtx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(vol, now + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    master.connect(audioCtx.destination);

    // Music-box harmonics (1x, 2x, 3x)
    const harmonics = [[1.0, 0.70], [2.0, 0.22], [3.0, 0.08]];
    for (const [mult, weight] of harmonics) {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * mult, now);
      g.gain.setValueAtTime(weight, now);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  // --- Offscreen Reusable Canvases (Performance Optimized) ---
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = WIDTH;
  skyCanvas.height = WATER_Y;
  const skyCtx = skyCanvas.getContext("2d");
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, WATER_Y);
  skyGrad.addColorStop(0, COL.SKY_TOP);
  skyGrad.addColorStop(0.55, COL.SKY_MID);
  skyGrad.addColorStop(1, COL.SKY_LOW);
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, WIDTH, WATER_Y);

  const scanCanvas = document.createElement("canvas");
  scanCanvas.width = WIDTH;
  scanCanvas.height = HEIGHT;
  const scanCtx = scanCanvas.getContext("2d");
  scanCtx.fillStyle = "rgba(0, 0, 0, 0.08)";
  for (let y = 0; y < HEIGHT; y += 3) {
    scanCtx.fillRect(0, y, WIDTH, 1);
  }

  const reflectCanvas = document.createElement("canvas");
  reflectCanvas.width = WIDTH;
  reflectCanvas.height = REF_H;
  const reflectCtx = reflectCanvas.getContext("2d");

  const glitchCanvas = document.createElement("canvas");
  glitchCanvas.width = WIDTH;
  glitchCanvas.height = HEIGHT;
  const glitchCtx = glitchCanvas.getContext("2d");

  // --- Cached Additive Glow Sprites ---
  const glowCache = new Map();
  function hexToRgb(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }

  function drawGlow(cx, cy, radius, hexColor, alpha = 0.5) {
    const rInt = Math.max(4, Math.round(radius));
    const key = `${rInt}_${hexColor}`;
    let sprite = glowCache.get(key);
    if (!sprite) {
      sprite = document.createElement("canvas");
      sprite.width = rInt * 2;
      sprite.height = rInt * 2;
      const gctx = sprite.getContext("2d");
      const [r, g, b] = hexToRgb(hexColor);
      const grad = gctx.createRadialGradient(rInt, rInt, 0, rInt, rInt, rInt);
      grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
      grad.addColorStop(0.4, `rgba(${r},${g},${b},0.42)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, rInt * 2, rInt * 2);
      glowCache.set(key, sprite);
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(sprite, cx - rInt, cy - rInt);
    ctx.restore();
  }

  // --- Geometry Helpers ---
  function fillRoundRect(x, y, w, h, r, fill, stroke = null, lineW = 1) {
    const rad = Array.isArray(r) ? r : [r, r, r, r];
    const [tl, tr, br, bl] = rad;
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineW; ctx.stroke(); }
  }

  function fillCircle(cx, cy, r, fill, stroke = null, lineW = 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineW; ctx.stroke(); }
  }

  function strokeLine(x1, y1, x2, y2, color, width = 2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function strokePolyline(pts, color, width = 2, close = false, fill = null) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close) ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (color) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); }
  }

  // --- Scene Entities ---
  const stars = Array.from({ length: 95 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * 320,
    ph: Math.random() * Math.PI * 2,
    r: Math.random() < 0.7 ? 1 : 2,
  }));

  const snowColors = [COL.CREAM, COL.TEAL, COL.MINT, COL.GOLD];
  const snow = Array.from({ length: 140 }, () => {
    const depth = 0.45 + Math.random() * 0.9;
    return {
      x: Math.random() * WIDTH,
      y: Math.random() * WATER_Y,
      vy: 0.45 * depth + 0.25,
      vx: (Math.random() - 0.5) * 0.5,
      r: Math.max(1, Math.round(2.2 * depth)),
      binary: Math.random() < 0.24,
      char: Math.random() < 0.5 ? "0" : "1",
      phase: Math.random() * Math.PI * 2,
      col: snowColors[Math.floor(Math.random() * snowColors.length)],
    };
  });

  const bgSkyline = [
    [15, 290, 95], [130, 240, 110], [265, 315, 85], [380, 225, 125],
    [530, 275, 100], [660, 215, 115], [805, 285, 95], [925, 235, 120], [1070, 270, 115],
  ];

  const BUILDING_ZONES = [
    [22, 152], [170, 280], [296, 466], [482, 626], [642, 828], [844, 944], [960, 1178],
  ];
  const BOOST_MESSAGES = [
    "200 OK: JOY!", "git push xmas", "++SPIRIT", "♪ HARMONY ♪",
    "SANTA_FOUND=1", "sudo cheer", "DEPLOYED GIFT",
  ];

  const gifts = [];
  const sparks = [];
  const floatingTexts = [];
  const shockwaves = [];
  const buildingBoost = new Array(7).fill(0);

  // --- Render Functions ---
  function drawAurora(t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const ribbons = [
      [COL.MINT,   0.0045,  0.60,  95, 34, 0.10],
      [COL.TEAL,   0.0062, -0.45, 128, 28, 0.09],
      [COL.VIOLET, 0.0038,  0.35,  78, 24, 0.07],
    ];
    for (const [col, freq, spd, baseY, amp, alpha] of ribbons) {
      const top = [];
      const bot = [];
      for (let x = 0; x <= WIDTH + 24; x += 24) {
        const y = baseY + Math.sin(x * freq + t * spd) * amp + Math.cos(x * freq * 1.9 - t * spd * 0.7) * 14;
        const h = 48 + Math.sin(x * 0.008 + t) * 16;
        top.push([x, y]);
        bot.push([x, y + h]);
      }
      ctx.beginPath();
      ctx.moveTo(top[0][0], top[0][1]);
      for (let i = 1; i < top.length; i++) ctx.lineTo(top[i][0], top[i][1]);
      for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.globalAlpha = alpha;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawVinylMoon(cx, cy, r, t) {
    drawGlow(cx, cy, r * 2.2, COL.TEAL, 0.36);
    fillCircle(cx, cy, r, COL.CREAM);
    for (let gr = r - 5; gr > r * 0.42; gr -= 6) {
      fillCircle(cx, cy, gr, null, "#d6d2ca", 1);
    }
    const a = t * 0.45;
    for (const off of [0, Math.PI]) {
      const ang = a + off;
      strokeLine(
        cx + Math.cos(ang) * (r * 0.42), cy + Math.sin(ang) * (r * 0.42),
        cx + Math.cos(ang) * (r - 3), cy + Math.sin(ang) * (r - 3),
        COL.TEAL, 3
      );
    }
    fillCircle(cx, cy, r * 0.34, COL.CORAL, COL.GOLD, 2);
    fillCircle(cx, cy, 4, COL.SKY_TOP);
  }

  function drawBgCircuitSkyline(t) {
    bgSkyline.forEach(([bx, by, bw], idx) => {
      const bh = WATER_Y - by;
      fillRoundRect(bx, by, bw, bh, [4, 4, 0, 0], "#141d2c", "#1e2c40", 1);
      for (let lane = 0; lane < 2; lane++) {
        const lx = bx + 22 + lane * (bw - 44);
        strokeLine(lx, by + 18, lx, WATER_Y, "#22344a", 1);
        const span = Math.max(40, bh - 20);
        const py = WATER_Y - ((t * (38 + idx * 5) + lane * 90 + idx * 40) % span);
        fillCircle(lx, py, 2.2, COL.TEAL);
      }
    });
  }

  function drawSnowCap(x, y, w) {
    fillRoundRect(x - 2, y - 5, w + 4, 8, 4, COL.CREAM);
    for (let sx = x + 7; sx < x + w - 5; sx += 14) {
      fillCircle(sx, y + 3, 5, COL.CREAM);
    }
  }

  function drawWreath(cx, cy, r) {
    fillCircle(cx, cy, r, null, COL.TEAL_DARK, 5);
    fillCircle(cx, cy, r, null, COL.MINT, 1);
    fillCircle(cx, cy + r - 1, 4, COL.CORAL);
    fillCircle(cx - r + 2, cy - 2, 2, COL.GOLD);
    fillCircle(cx + r - 2, cy - 2, 2, COL.GOLD);
  }

  function drawTapeReel(cx, cy, r, ang) {
    fillCircle(cx, cy, r, COL.CREAM);
    fillCircle(cx, cy, r - 2, null, COL.DARK_INK, 2);
    fillCircle(cx, cy, r * 0.72, COL.TEAL);
    for (let i = 0; i < 3; i++) {
      const a = ang + i * ((2 * Math.PI) / 3);
      fillCircle(
        cx + Math.cos(a) * (r * 0.42),
        cy + Math.sin(a) * (r * 0.42),
        Math.max(3, r * 0.19),
        COL.DARK_INK
      );
    }
    fillCircle(cx, cy, 5, COL.CORAL);
  }

  function drawStringLights(p1, p2, t, offset = 0) {
    const steps = 14;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = p1[0] + (p2[0] - p1[0]) * u;
      const y = p1[1] + (p2[1] - p1[1]) * u + Math.sin(u * Math.PI) * 24;
      pts.push([x, y]);
    }
    strokePolyline(pts, COL.DARK_INK, 2);
    const cols = [COL.CORAL, COL.GOLD, COL.MINT, COL.TEAL, COL.AMBER];
    for (let i = 1; i < steps; i++) {
      const bx = pts[i][0];
      const by = pts[i][1] + 3;
      const c = cols[(i + offset + Math.floor(t * 3.5)) % cols.length];
      fillCircle(bx, by, 3, c);
      if ((i + Math.floor(t * 4)) % 2 === 0) {
        drawGlow(bx, by, 11, c, 0.35);
      }
    }
  }

  function drawCity(t, beatPulse, activeNote, santaPos) {
    const gy = WATER_Y;
    const boostGlow = (idx, cx, cy, r) => {
      if (buildingBoost[idx] > 0.02) {
        drawGlow(cx, cy, r, COL.GOLD, 0.72 * buildingBoost[idx]);
      }
    };

    // 1. MAINFRAME TAPE TOWER + PCB CHRISTMAS TREE SPIRE
    {
      const bx = 22, by = 375, bw = 130, bh = gy - 375;
      const tcx = bx + bw / 2;
      strokePolyline([[tcx, by - 95], [tcx - 38, by], [tcx + 38, by]], COL.MINT, 1, true, COL.TEAL_DARK);
      for (let ty = by - 72; ty < by - 8; ty += 18) {
        const hw = (ty - (by - 95)) * 0.34;
        strokeLine(tcx - hw, ty, tcx + hw, ty, COL.GOLD, 1);
        fillCircle(tcx - hw + 5, ty, 3, Math.floor(ty / 18) % 2 === 0 ? COL.CORAL : COL.MINT);
        fillCircle(tcx + hw - 5, ty, 3, COL.GOLD);
      }
      fillCircle(tcx, by - 98, 6, COL.GOLD);
      drawGlow(tcx, by - 98, 22, COL.GOLD, 0.65);

      fillRoundRect(bx, by, bw, bh, [6, 6, 0, 0], COL.CORAL);
      fillRoundRect(bx + bw - 14, by, 14, bh, [0, 6, 0, 0], COL.CORAL_DARK);
      fillRoundRect(bx + 10, by + 16, bw - 24, 92, 5, COL.DARK_INK);
      const spin = 2.4 + buildingBoost[0] * 5.0;
      drawTapeReel(bx + 40, by + 62, 24, t * spin);
      drawTapeReel(bx + 88, by + 62, 24, -t * spin);
      strokeLine(bx + 40, by + 86, bx + 88, by + 86, COL.CREAM, 2);

      for (let row = 0; row < 5; row++) {
        const ry = by + 120 + row * 28;
        fillRoundRect(bx + 10, ry, bw - 24, 20, 3, COL.PANEL);
        for (let col = 0; col < 5; col++) {
          const on = ((row + col + Math.floor(t * 5)) % 3 === 0) || buildingBoost[0] > 0.3;
          const lx = bx + 20 + col * 16, ly = ry + 10;
          fillCircle(lx, ly, 3, on ? COL.MINT : COL.TEAL_DARK);
          if (on && col === 0) drawGlow(lx, ly, 10, COL.MINT, 0.3);
        }
      }
      drawSnowCap(bx, by, bw);
      boostGlow(0, bx + bw / 2, by + 70, 95);
    }

    // 2. ELECTRIC GUITAR SKYSCRAPER
    {
      const gx = 174, gyB = 480, gw = 102, gh = gy - 480;
      const nx = 205, ny = 270, nw = 40, nh = 210;
      fillRoundRect(nx - 6, ny - 44, nw + 12, 46, 6, COL.TAN);
      for (let peg = 0; peg < 3; peg++) {
        const py = ny - 35 + peg * 13;
        fillCircle(nx - 11, py, 4, COL.CREAM);
        fillCircle(nx + nw + 11, py, 4, COL.CREAM);
      }
      ctx.fillStyle = COL.PANEL;
      ctx.fillRect(nx, ny, nw, nh);
      for (let fy = ny + 14; fy < ny + nh; fy += 18) {
        strokeLine(nx, fy, nx + nw, fy, COL.TAN, 2);
      }
      fillRoundRect(gx, gyB, gw, gh, [32, 32, 0, 0], COL.TEAL);
      fillRoundRect(gx + gw - 16, gyB + 8, 16, gh - 8, [0, 24, 0, 0], COL.TEAL_DARK);
      fillRoundRect(gx + 16, gyB + 24, gw - 36, 94, 12, COL.CREAM);
      fillRoundRect(gx + 24, gyB + 42, gw - 52, 16, 4, COL.DARK_INK);
      fillRoundRect(gx + 24, gyB + 74, gw - 52, 16, 4, COL.DARK_INK);

      const ampVib = 0.6 + beatPulse * 2.5 + buildingBoost[1] * 3.0;
      for (let s = 0; s < 6; s++) {
        const sx = nx + 5 + s * 6;
        const vib = Math.sin(t * 28 + s * 1.3) * ampVib;
        const col = (beatPulse > 0.55 && s % 2 === 0) ? COL.GOLD : COL.CREAM;
        strokeLine(sx + vib, ny - 36, sx, gyB + 135, col, 1.2);
      }
      drawWreath(gx + gw / 2 - 2, gyB + 142, 14);
      boostGlow(1, gx + gw / 2, gyB + 60, 95);
    }

    // 3. VACUUM TUBE AMP & GIANT VINYL TURNTABLE DOME
    {
      const ax = 296, ay = 382, aw = 170, ah = gy - 382;
      for (let i = 0; i < 4; i++) {
        const tx = ax + 28 + i * 36;
        fillRoundRect(tx - 9, ay - 28, 18, 28, [9, 9, 0, 0], COL.PANEL, COL.CREAM, 1);
        const glowH = 10 + beatPulse * 6;
        fillRoundRect(tx - 4, ay - 6 - glowH, 8, glowH, 3, COL.AMBER);
        drawGlow(tx, ay - 14, 19, COL.AMBER, 0.42 + beatPulse * 0.25);
      }
      fillRoundRect(ax, ay, aw, ah, [10, 10, 0, 0], COL.CORAL);
      fillRoundRect(ax + aw - 16, ay, 16, ah, [0, 10, 0, 0], COL.CORAL_DARK);
      fillRoundRect(ax + 12, ay + 12, aw - 28, 30, 5, COL.DARK_INK);
      for (let k = 0; k < 6; k++) {
        fillCircle(ax + 28 + k * 22, ay + 27, 6, COL.CREAM);
        fillCircle(ax + 28 + k * 22, ay + 25, 2, COL.CORAL);
      }
      fillRoundRect(ax + 12, ay + 50, aw - 28, ah - 62, 8, COL.TAN);
      const vcx = ax + aw / 2 - 4, vcy = ay + 148, vr = 62;
      fillCircle(vcx, vcy, vr, COL.DARK_INK);
      for (let gr = vr - 6; gr > 22; gr -= 7) {
        fillCircle(vcx, vcy, gr, null, COL.PANEL, 1);
      }
      const vAng = t * (2.0 + buildingBoost[2] * 4.0);
      for (const off of [0, Math.PI]) {
        const ang = vAng + off;
        strokeLine(
          vcx + Math.cos(ang) * 24, vcy + Math.sin(ang) * 24,
          vcx + Math.cos(ang) * (vr - 4), vcy + Math.sin(ang) * (vr - 4),
          COL.TEAL, 4
        );
      }
      fillCircle(vcx, vcy, 20, COL.CORAL, COL.GOLD, 2);
      fillCircle(vcx, vcy, 4, COL.CREAM);
      // Turntable Tonearm
      const apx = ax + aw - 28, apy = ay + 84;
      fillCircle(apx, apy, 8, COL.CREAM);
      strokeLine(apx, apy, vcx + 42, vcy + 14, COL.CREAM, 3);
      fillRoundRect(vcx + 36, vcy + 10, 10, 8, 2, COL.GOLD);
      drawSnowCap(ax, ay, aw);
      boostGlow(2, vcx, vcy, 110);
    }

    // 4. BROADCAST RADIO TOWER & SYNTH STATION (RADAR LOCK)
    let locked = false;
    {
      const sx = 482, sy = 438, sw = 144, sh = gy - 438;
      const topX = sx + sw / 2, topY = 220;
      const bl = sx + 28, br = sx + sw - 28;

      locked = santaPos.x > 140 && santaPos.x < WIDTH - 140;
      const targetAng = Math.atan2(santaPos.y - topY, santaPos.x - topX);
      const beamAng = locked ? targetAng : (-Math.PI / 2 + Math.sin(t * 0.9) * 0.85);
      const beamLen = 470;
      const spread = locked ? 0.14 : 0.19;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = locked ? "rgba(110, 245, 200, 0.14)" : "rgba(92, 174, 178, 0.10)";
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.lineTo(topX + Math.cos(beamAng - spread) * beamLen, topY + Math.sin(beamAng - spread) * beamLen);
      ctx.lineTo(topX + Math.cos(beamAng + spread) * beamLen, topY + Math.sin(beamAng + spread) * beamLen);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      strokeLine(topX, topY, bl, sy, COL.CREAM, 3);
      strokeLine(topX, topY, br, sy, COL.CREAM, 3);
      const levels = 7;
      for (let i = 0; i < levels; i++) {
        const u1 = i / levels, u2 = (i + 1) / levels;
        const y1 = topY + (sy - topY) * u1, y2 = topY + (sy - topY) * u2;
        const xl1 = topX + (bl - topX) * u1, xr1 = topX + (br - topX) * u1;
        const xl2 = topX + (bl - topX) * u2, xr2 = topX + (br - topX) * u2;
        strokeLine(xl1, y1, xr1, y1, COL.TEAL, 2);
        strokeLine(xl1, y1, xr2, y2, COL.TEAL_DARK, 1);
        strokeLine(xr1, y1, xl2, y2, COL.TEAL_DARK, 1);
      }

      fillCircle(topX, topY - 4, 6, COL.CORAL);
      drawGlow(topX, topY - 4, 24, COL.CORAL, 0.65);
      for (let w = 0; w < 3; w++) {
        const prog = (t * 1.25 + w * 0.33) % 1.0;
        const rad = 16 + prog * 54;
        ctx.strokeStyle = COL.CORAL;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(topX, topY - 4, rad, Math.PI * 140 / 180, Math.PI * 220 / 180);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(topX, topY - 4, rad, -Math.PI * 40 / 180, Math.PI * 40 / 180);
        ctx.stroke();
      }

      fillRoundRect(sx, sy, sw, sh, [8, 8, 0, 0], COL.TEAL);
      fillRoundRect(sx + sw - 14, sy, 14, sh, [0, 8, 0, 0], COL.TEAL_DARK);
      fillRoundRect(sx + 12, sy + 16, sw - 28, 66, 5, COL.DARK_INK);

      const wavePts = [];
      const ampW = 11 + beatPulse * 12;
      for (let wx = sx + 18; wx < sx + sw - 20; wx += 4) {
        wavePts.push([wx, sy + 49 + Math.sin(wx * 0.14 + t * 8.0) * ampW]);
      }
      strokePolyline(wavePts, COL.MINT, 2);
      drawGlow(sx + sw / 2 - 4, sy + 49, 44, COL.MINT, 0.24);

      for (let sl = 0; sl < 5; sl++) {
        const slx = sx + 24 + sl * 23;
        strokeLine(slx, sy + 98, slx, sy + 160, COL.DARK_INK, 3);
        const ky = sy + 122 + Math.sin(t * 3.4 + sl * 1.1) * 18;
        fillRoundRect(slx - 5, ky, 10, 8, 2, COL.CORAL);
      }
      drawSnowCap(sx, sy, sw);
      boostGlow(3, sx + sw / 2, sy + 60, 100);
    }

    // 5. RETRO CRT COMPUTER & FLOPPY DISK HQ
    {
      const cx = 642, cy = 348, cw = 128, ch = gy - 348;
      fillRoundRect(cx, cy, cw, 118, 12, COL.CREAM);
      fillRoundRect(cx + cw - 12, cy + 4, 12, 110, [0, 10, 10, 0], "#d2cdc4");
      fillRoundRect(cx + 12, cy + 12, cw - 28, 82, 7, COL.DARK_INK);
      drawGlow(cx + cw / 2 - 4, cy + 52, 62, COL.MINT, 0.26);

      const lines = [
        "import xmas",
        locked ? "200: FOUND!" : "404: SCAN..",
        `note=${activeNote || "--"}`,
        "joy += 2026" + (Math.floor(t * 3) % 2 === 0 ? "_" : ""),
      ];
      ctx.font = "700 12px Consolas, monospace";
      ctx.textBaseline = "top";
      lines.forEach((ln, i) => {
        ctx.fillStyle = i === 1 ? COL.GOLD : COL.MINT;
        ctx.fillText(ln, cx + 18, cy + 19 + i * 17);
      });

      ctx.fillStyle = COL.TAN;
      ctx.fillRect(cx + 6, cy + 120, cw - 16, ch - 120);
      fillRoundRect(cx + 18, cy + 136, cw - 40, 12, 3, COL.DARK_INK);
      fillRoundRect(cx + 18, cy + 156, cw - 40, 12, 3, COL.DARK_INK);
      for (let wy = cy + 184; wy < gy - 20; wy += 28) {
        fillRoundRect(cx + 22, wy, 26, 16, 2, COL.GOLD);
        fillRoundRect(cx + 62, wy, 26, 16, 2, COL.GOLD);
      }
      drawSnowCap(cx, cy, cw);

      const fx = 776, fy = 468, fw = 72, fh = gy - 468;
      fillRoundRect(fx, fy, fw, fh, [6, 6, 0, 0], COL.TEAL_DARK);
      ctx.fillStyle = COL.CREAM;
      ctx.fillRect(fx + 14, fy, fw - 28, 34);
      ctx.fillStyle = COL.TEAL_DARK;
      ctx.fillRect(fx + 36, fy + 6, 10, 22);
      fillRoundRect(fx + 10, fy + 52, fw - 20, fh - 66, 4, COL.CREAM);
      for (let ly = fy + 66; ly < gy - 22; ly += 16) {
        strokeLine(fx + 16, ly, fx + fw - 16, ly, COL.CORAL, 2);
      }
      boostGlow(4, cx + cw / 2, cy + 70, 105);
    }

    // 6. CONDENSER MICROPHONE SPIRE
    {
      const mx = 860, my = 315, mw = 82, mh = gy - 315;
      fillRoundRect(mx + 8, my, mw - 16, 126, 32, COL.TEAL);
      fillRoundRect(mx + mw - 18, my + 8, 10, 110, 5, COL.TEAL_DARK);
      for (let gl = my + 18; gl < my + 114; gl += 9) {
        strokeLine(mx + 14, gl, mx + mw - 14, gl, COL.DARK_INK, 2);
      }
      fillRoundRect(mx + 4, my + 60, mw - 8, 12, 3, COL.CREAM);
      ctx.fillStyle = COL.PANEL;
      ctx.fillRect(mx + 18, my + 126, mw - 36, mh - 126);
      let idxW = 0;
      for (let wy = my + 148; wy < gy - 22; wy += 28, idxW++) {
        const c = (idxW + Math.floor(t * 2)) % 2 === 0 ? COL.AMBER : COL.CORAL;
        fillRoundRect(mx + 28, wy, mw - 56, 15, 3, c);
        drawGlow(mx + mw / 2, wy + 7, 16, c, 0.22);
      }
      drawWreath(mx + mw / 2, my + 126, 14);
      boostGlow(5, mx + mw / 2, my + 60, 95);
    }

    // 7. PIANO KEYBOARD & LIVE-SYNCED EQUALIZER LOFT
    {
      const px = 958, py = 386, pw = 218, ph = gy - 386;
      fillRoundRect(px, py, pw, ph, [10, 10, 0, 0], COL.CORAL);
      fillRoundRect(px + pw - 16, py, 16, ph, [0, 10, 0, 0], COL.CORAL_DARK);
      fillRoundRect(px + 14, py + 16, pw - 34, 82, 6, COL.DARK_INK);

      for (let b = 0; b < 14; b++) {
        const wave = Math.abs(Math.sin(t * 5.2 + b * 0.55)) * 0.55 + beatPulse * 0.45;
        const bhBar = 12 + wave * 56;
        const bxBar = px + 22 + b * 12;
        const col = bhBar > 52 ? COL.GOLD : (bhBar > 32 ? COL.MINT : COL.TEAL);
        fillRoundRect(bxBar, py + 92 - bhBar, 8, bhBar, 2, col);
      }
      drawGlow(px + pw / 2 - 4, py + 56, 70, COL.MINT, 0.2 + beatPulse * 0.2);

      const ky = py + 112, kh = ph - 122;
      const kw = Math.floor((pw - 36) / PIANO_KEYS.length);
      PIANO_KEYS.forEach((noteName, i) => {
        const kx = px + 14 + i * kw;
        const pressed = activeNote === noteName;
        fillRoundRect(kx, ky, kw - 3, kh, 4, pressed ? COL.GOLD : COL.CREAM);
        if (pressed) drawGlow(kx + kw / 2, ky + kh / 2, 34, COL.GOLD, 0.52);
      });
      for (let i = 0; i < PIANO_KEYS.length - 1; i++) {
        if (i !== 2 && i !== 6) {
          const kx = px + 14 + (i + 1) * kw - 8;
          fillRoundRect(kx, ky, 14, kh * 0.55, 3, COL.DARK_INK);
        }
      }
      drawSnowCap(px, py, pw);
      boostGlow(6, px + pw / 2, py + 120, 120);
    }

    // Festive Catenary String Lights
    drawStringLights([150, 378], [204, 272], t, 0);
    drawStringLights([244, 272], [298, 384], t, 1);
    drawStringLights([464, 384], [526, 326], t, 2);
    drawStringLights([582, 326], [644, 350], t, 3);
    drawStringLights([768, 350], [866, 328], t, 1);
    drawStringLights([934, 328], [960, 388], t, 2);

    // Snowy Harbor Edge
    ctx.fillStyle = COL.CREAM;
    ctx.fillRect(0, WATER_Y - 6, WIDTH, 8);

    return locked;
  }

  function drawFlyingSanta(sx, sy, t, locked) {
    const x = sx;
    const y = sy + Math.sin(t * 4.2) * 8;

    // 1. Rocket Exhaust Glow & Plasma Trail
    drawGlow(x - 92, y + 14, 38, COL.MINT, 0.58);
    drawGlow(x - 86, y + 14, 20, COL.GOLD, 0.72);
    for (let i = 0; i < 16; i++) {
      const prog = i / 16;
      const tx = x - 92 - i * 12 + (Math.random() - 0.5) * 4;
      const ty = y + 14 + Math.sin(t * 14 + i * 0.7) * (3 + prog * 8);
      const rad = Math.max(2, (1 - prog) * 11);
      fillCircle(tx, ty, rad, i % 2 === 0 ? COL.MINT : COL.GOLD);
    }

    // 2. Gold Runners
    strokePolyline([[x - 90, y + 38], [x + 68, y + 38], [x + 86, y + 26], [x + 92, y + 14]], COL.GOLD, 4);
    strokeLine(x - 58, y + 22, x - 58, y + 38, COL.CREAM, 3);
    strokeLine(x + 36, y + 22, x + 36, y + 38, COL.CREAM, 3);

    // 3. Tech Gift Sack
    fillCircle(x - 50, y - 6, 28, COL.TAN);
    fillRoundRect(x - 70, y - 38, 20, 20, 3, COL.TEAL);
    strokeLine(x - 60, y - 38, x - 60, y - 18, COL.CORAL, 3);
    fillRoundRect(x - 48, y - 42, 18, 22, 3, COL.GOLD);

    // 4. Santa Claus
    fillRoundRect(x - 16, y - 24, 40, 36, 10, COL.CORAL);
    ctx.fillStyle = COL.CREAM;
    ctx.fillRect(x + 2, y - 22, 6, 32);

    // Waving Arm
    const wAng = Math.sin(t * 7.5) * 0.45 - 0.75;
    const hxw = x - 12 + Math.cos(wAng) * 28;
    const hyw = y - 14 + Math.sin(wAng) * 28;
    ctx.lineCap = "round";
    strokeLine(x - 10, y - 14, hxw, hyw, COL.CORAL, 8);
    ctx.lineCap = "butt";
    fillCircle(hxw, hyw, 5, COL.CREAM);

    // Head, Beard, Shades & Headphones
    const hx = x + 6, hy = y - 38;
    fillCircle(hx, hy, 16, COL.PEACH);
    fillCircle(hx + 4, hy + 9, 15, COL.CREAM);
    fillCircle(hx - 5, hy + 8, 11, COL.CREAM);
    fillRoundRect(hx - 2, hy - 6, 17, 7, 2, COL.DARK_INK);
    strokeLine(hx + 1, hy - 4, hx + 6, hy - 1, COL.MINT, 2);
    fillRoundRect(hx - 15, hy - 6, 7, 13, 3, COL.TEAL);

    // Swaying Hat
    const tipX = hx - 24 + Math.sin(t * 6.5) * 4;
    const tipY = hy - 22 + Math.cos(t * 6.5) * 3;
    strokePolyline([[hx - 15, hy - 10], [hx + 15, hy - 10], [tipX, tipY]], null, 0, true, COL.CORAL);
    fillRoundRect(hx - 16, hy - 15, 32, 6, 3, COL.CREAM);
    fillCircle(tipX, tipY, 5, COL.CREAM);

    // 5. Circuit-Board Sleigh Chassis
    const poly = [
      [x - 86, y - 6], [x - 76, y + 25], [x + 58, y + 25], [x + 78, y - 4],
      [x + 38, y - 4], [x + 24, y + 9], [x - 24, y + 9], [x - 38, y - 6],
    ];
    strokePolyline(poly, COL.CREAM, 2, true, COL.CORAL);
    strokePolyline([[x - 66, y + 14], [x - 22, y + 14], [x - 10, y + 19], [x + 44, y + 19]], COL.GOLD, 2);
    fillCircle(x + 46, y + 19, 3, COL.MINT);
    drawGlow(x + 46, y + 19, 12, COL.MINT, 0.55);

    // 6. Dual Cyber-Reindeer Team
    const team = [[142, -4, false], [218, -12, true]];
    let anchor = [x + 70, y + 2];
    team.forEach(([dx, dy, isRudolph], idxR) => {
      const rx = x + dx;
      const ry = y + dy + Math.sin(t * 4.2 + idxR * 1.1 + 0.6) * 7;
      strokeLine(anchor[0], anchor[1], rx - 14, ry - 4, COL.GOLD, 2);
      anchor = [rx + 18, ry - 4];

      ctx.fillStyle = COL.TAN;
      ctx.beginPath();
      ctx.ellipse(rx, ry + 2, 26, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      strokeLine(rx - 4, ry - 9, rx - 4, ry + 12, COL.MINT, 2);

      [-18, -10, 14, 20].forEach((lxOff, legI) => {
        const stride = Math.sin(t * 11 + legI * 1.4 + idxR) * 10;
        strokeLine(rx + lxOff, ry + 10, rx + lxOff + stride, ry + 28, COL.TAN, 4);
      });
      strokeLine(rx + 18, ry - 4, rx + 30, ry - 22, COL.TAN, 9);
      ctx.fillStyle = COL.TAN;
      ctx.beginPath();
      ctx.ellipse(rx + 33, ry - 25, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      strokePolyline([[rx + 26, ry - 31], [rx + 22, ry - 47], [rx + 15, ry - 53]], COL.CREAM, 2);
      strokeLine(rx + 22, ry - 43, rx + 30, ry - 50, COL.CREAM, 2);

      if (isRudolph) {
        fillCircle(rx + 46, ry - 25, 5, COL.CORAL);
        fillCircle(rx + 46, ry - 25, 2, COL.GOLD);
        drawGlow(rx + 46, ry - 25, 24, COL.CORAL, 0.78);
      }
    });

    // 7. Sci-Fi Radar Lock Reticle
    if (locked) {
      const rcx = x + 6, rcy = y - 10;
      const rr = 58 + Math.sin(t * 8) * 3;
      ctx.strokeStyle = COL.MINT;
      ctx.lineWidth = 2;
      for (const corner of [0, 90, 180, 270]) {
        ctx.beginPath();
        ctx.arc(rcx, rcy, rr, (corner + 18) * Math.PI / 180, (corner + 72) * Math.PI / 180);
        ctx.stroke();
      }
      const tag = "HTTP 200 // SANTA FOUND";
      ctx.font = "700 13px Consolas, monospace";
      const tw = ctx.measureText(tag).width;
      fillRoundRect(rcx + rr + 6, rcy - 36, tw + 14, 21, 4, "rgba(14, 24, 34, 0.9)", COL.MINT, 1);
      ctx.fillStyle = COL.MINT;
      ctx.textBaseline = "top";
      ctx.fillText(tag, rcx + rr + 13, rcy - 32);
    }
  }

  function drawWaterReflection(t) {
    reflectCtx.save();
    reflectCtx.clearRect(0, 0, WIDTH, REF_H);
    reflectCtx.translate(0, REF_H);
    reflectCtx.scale(1, -1);
    reflectCtx.drawImage(canvas, 0, WATER_Y - REF_H, WIDTH, REF_H, 0, 0, WIDTH, REF_H);
    reflectCtx.restore();

    reflectCtx.fillStyle = "rgba(10, 24, 42, 0.58)";
    reflectCtx.fillRect(0, 0, WIDTH, REF_H);

    const sliceH = 3;
    for (let ry = 0; ry < REF_H; ry += sliceH) {
      const dx = Math.sin(t * 3.2 + ry * 0.22) * (2.0 + ry * 0.06);
      ctx.drawImage(reflectCanvas, 0, ry, WIDTH, sliceH, dx, WATER_Y + ry, WIDTH, sliceH);
    }

    for (let wy = WATER_Y + 8; wy < HEIGHT - 4; wy += 12) {
      const wLen = 40 + Math.sin(t * 2.5 + wy) * 18;
      const wx = WIDTH - 145 + Math.cos(t * 1.8 + wy) * 14;
      strokeLine(wx - wLen / 2, wy, wx + wLen / 2, wy, COL.TEAL, 1);
    }
  }

  // --- Spawners ---
  function spawnGift(x, y) {
    const boxCols = [COL.CORAL, COL.TEAL, COL.GOLD];
    gifts.push({
      x, y, vy: 1.85,
      phase: Math.random() * Math.PI * 2,
      box: boxCols[Math.floor(Math.random() * boxCols.length)],
    });
  }

  function spawnFirework(x, y) {
    const palette = [COL.GOLD, COL.MINT, COL.CORAL, COL.TEAL, COL.CREAM];
    const col = palette[Math.floor(Math.random() * palette.length)];
    const chars = ["0", "1", "*", "+"];
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = 1.8 + Math.random() * 3.4;
      sparks.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1.0,
        col: i % 3 === 0 ? COL.CREAM : col,
        char: i % 4 === 0 ? chars[Math.floor(Math.random() * chars.length)] : null,
      });
    }
    shockwaves.push({ x, y, r: 6, col, life: 1.0 });
    playTone(1174.66, 0.45, 0.12);
  }

  // --- State & Controls ---
  let t = 0;
  let santaX = -180;
  let santaY = 148;
  let lastAutoDrop = 0;
  let glitchTimer = 0.8;
  let noteIdx = 0;
  let noteTimer = 0;
  let activeNote = null;
  let beatPulse = 0;
  const TEMPO_SEC = 0.29;
  const keys = {};

  window.addEventListener("keydown", (e) => {
    unlockAudio();
    keys[e.code] = true;
    if (e.code === "Space") {
      e.preventDefault();
      spawnGift(santaX - 30, santaY + 20);
    } else if (e.code === "KeyG") {
      glitchTimer = 0.65;
    } else if (e.code === "KeyM") {
      muted = !muted;
      updateAudioButton();
    }
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  canvas.addEventListener("pointerdown", (e) => {
    unlockAudio();
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const my = ((e.clientY - rect.top) / rect.height) * HEIGHT;
    if (my < WATER_Y - 30) spawnFirework(mx, my);
  });

  document.getElementById("btnGift").addEventListener("click", (e) => {
    e.stopPropagation();
    unlockAudio();
    spawnGift(santaX - 30, santaY + 20);
  });
  document.getElementById("btnGlitch").addEventListener("click", (e) => {
    e.stopPropagation();
    unlockAudio();
    glitchTimer = 0.65;
  });
  btnAudio.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!audioUnlocked) {
      unlockAudio();
      muted = false;
    } else {
      muted = !muted;
    }
    updateAudioButton();
  });

  // --- Main Animation Loop ---
  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    t += dt;

    if (keys["ArrowUp"]) santaY = Math.max(86, santaY - 170 * dt);
    if (keys["ArrowDown"]) santaY = Math.min(215, santaY + 170 * dt);

    // Beat-synced Melody Sequencer
    noteTimer -= dt;
    beatPulse = Math.max(0, beatPulse - dt * 3.0);
    if (noteTimer <= 0) {
      const [nName, beats] = MELODY[noteIdx];
      activeNote = nName;
      beatPulse = 1.0;
      noteTimer = beats * TEMPO_SEC;
      if (NOTE_FREQ[nName]) playTone(NOTE_FREQ[nName], 0.38, 0.12);
      noteIdx = (noteIdx + 1) % MELODY.length;
    }

    // Move Santa
    santaX += 140 * dt;
    if (santaX > WIDTH + 160) santaX = -260;

    if (t - lastAutoDrop > 2.8 && santaX > 110 && santaX < WIDTH - 140) {
      spawnGift(santaX - 30, santaY + 20);
      lastAutoDrop = t;
    }

    for (let i = 0; i < buildingBoost.length; i++) {
      buildingBoost[i] = Math.max(0, buildingBoost[i] - dt * 0.55);
    }

    // 1. Sky, Aurora, Stars, Moon & Distant Skyline
    ctx.drawImage(skyCanvas, 0, 0);
    drawAurora(t);

    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(t * 3.0 + s.ph);
      const v = Math.round(150 + 105 * tw);
      fillCircle(s.x, s.y, s.r, `rgb(${v},${v},${Math.min(255, v + 15)})`);
    }

    drawVinylMoon(WIDTH - 120, 96, 46, t);
    drawBgCircuitSkyline(t);

    // 2. Binary & Snow Particles
    ctx.font = "700 12px Consolas, monospace";
    ctx.textBaseline = "top";
    for (const p of snow) {
      p.y += p.vy * 60 * dt;
      p.x = (p.x + (p.vx + Math.sin(t + p.phase) * 0.25) * 60 * dt + WIDTH) % WIDTH;
      if (p.y > WATER_Y) p.y = -Math.random() * 20;
      if (p.binary) {
        ctx.fillStyle = COL.TEAL;
        ctx.fillText(p.char, p.x, p.y);
      } else {
        fillCircle(p.x, p.y, p.r, p.col);
      }
    }

    // 3. Tech & Music City
    const locked = drawCity(t, beatPulse, activeNote, { x: santaX, y: santaY });

    // 4. Parachute Gifts
    for (let i = gifts.length - 1; i >= 0; i--) {
      const g = gifts[i];
      g.y += g.vy * 60 * dt;
      g.x += Math.sin(t * 3.2 + g.phase) * 0.8 * 60 * dt;

      ctx.beginPath();
      ctx.arc(g.x, g.y - 18, 14, Math.PI, 0, false);
      ctx.strokeStyle = COL.CREAM;
      ctx.lineWidth = 3;
      ctx.stroke();
      strokeLine(g.x - 13, g.y - 18, g.x - 4, g.y - 4, COL.TEAL, 1);
      strokeLine(g.x + 13, g.y - 18, g.x + 4, g.y - 4, COL.TEAL, 1);

      fillRoundRect(g.x - 8, g.y - 4, 16, 16, 2, g.box);
      strokeLine(g.x, g.y - 4, g.x, g.y + 12, COL.CREAM, 2);
      strokeLine(g.x - 8, g.y + 4, g.x + 8, g.y + 4, COL.CREAM, 2);

      if (g.y > 410) {
        BUILDING_ZONES.forEach(([x1, x2], idxB) => {
          if (g.x >= x1 && g.x <= x2) buildingBoost[idxB] = 1.0;
        });
        shockwaves.push({ x: g.x, y: g.y, r: 5, col: COL.GOLD, life: 1.0 });
        const msgCols = [COL.GOLD, COL.MINT, COL.CREAM];
        floatingTexts.push({
          x: g.x, y: g.y - 10,
          text: BOOST_MESSAGES[Math.floor(Math.random() * BOOST_MESSAGES.length)],
          col: msgCols[Math.floor(Math.random() * msgCols.length)],
          life: 1.0,
        });
        playTone(1174.66, 0.45, 0.11);
        gifts.splice(i, 1);
      }
    }

    // 5. Shockwaves, Fireworks & Floating Code Popups
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += 120 * dt;
      sw.life -= dt * 1.4;
      if (sw.life <= 0) { shockwaves.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life);
      fillCircle(sw.x, sw.y, sw.r, null, sw.col, 2);
      ctx.restore();
    }

    ctx.font = "700 12px Consolas, monospace";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * 60 * dt;
      sp.y += sp.vy * 60 * dt;
      sp.vy += 0.06 * 60 * dt;
      sp.life -= dt * 1.15;
      if (sp.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life);
      if (sp.char) {
        ctx.fillStyle = sp.col;
        ctx.fillText(sp.char, sp.x, sp.y);
      } else {
        fillCircle(sp.x, sp.y, Math.max(1, 3 * sp.life), sp.col);
      }
      ctx.restore();
    }

    ctx.font = "700 15px Consolas, monospace";
    ctx.textAlign = "center";
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt * 0.85;
      if (ft.life <= 0) { floatingTexts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.col;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
    ctx.textAlign = "left";

    // 6. Flying Cyber-Santa
    drawFlyingSanta(santaX, santaY, t, locked);

    // 7. Real-Time Rippled Harbor Water Reflection
    drawWaterReflection(t);

    // 8. Header Typography
    const isGlitchText = glitchTimer > 0.25;
    const gxOff = glitchTimer > 0 ? (Math.random() - 0.5) * 12 : 0;
    ctx.font = "700 34px Consolas, monospace";
    ctx.fillStyle = isGlitchText ? COL.CORAL : COL.CREAM;
    ctx.fillText(isGlitchText ? "404: SANTA NOT FOUND..." : "404: SANTA FOUND", 26 + gxOff, 18);

    ctx.font = "700 15px Consolas, monospace";
    ctx.fillStyle = COL.GOLD;
    ctx.fillText("FOSS CLUB SSET  //  TECH & MUSIC CITY  //  CLICK SKY FOR BINARY FIREWORKS", 28, 58);

    // 9. Glitch Slice FX
    if (glitchTimer > 0) {
      glitchTimer = Math.max(0, glitchTimer - dt);
      glitchCtx.drawImage(canvas, 0, 0);
      for (let i = 0; i < 8; i++) {
        const syG = Math.floor(Math.random() * (HEIGHT - 20));
        const shG = 4 + Math.floor(Math.random() * 14);
        const shift = Math.floor((Math.random() - 0.5) * 56);
        ctx.drawImage(glitchCanvas, 0, syG, WIDTH, shG, shift, syG, WIDTH, shG);
      }
    }

    // 10. Subtle CRT Scanlines
    ctx.drawImage(scanCanvas, 0, 0);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();