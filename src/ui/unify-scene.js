/**
 * Three-World Unify Scene Renderer (-1 = Alias Winter Village <-> 0 = Unify Twilight Hub <-> +1 = Hearth Cabin Room).
 * Renders smoothly on the shared winter canvas during Hub, Truth or Dare, and world rewind transitions,
 * while handing back seamlessly to Alias's native village when settled at -1.
 */

const clamp01 = v => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / Math.max(0.0001, b - a));
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function parseColorRgb(color) {
  if (Array.isArray(color)) return color;
  if (typeof color === 'string') {
    const rgbMatch = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbMatch) return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
    const hex = color.replace('#', '');
    if (/^[0-9a-f]{3}$/i.test(hex)) {
      const full = hex.replace(/(.)/g, '$1$1');
      const n = parseInt(full, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    if (/^[0-9a-f]{6}$/i.test(hex)) {
      const n = parseInt(hex, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }
  return [255, 255, 255];
}

function mixColor(a, b, t, alpha = 1) {
  const u = clamp01(t);
  const [r1, g1, b1] = parseColorRgb(a);
  const [r2, g2, b2] = parseColorRgb(b);
  const r = Math.round(r1 + (r2 - r1) * u);
  const g = Math.round(g1 + (g2 - g1) * u);
  const bl = Math.round(b1 + (b2 - b1) * u);
  return alpha < 1 ? `rgba(${r},${g},${bl},${alpha.toFixed(2)})` : `rgb(${r},${g},${bl})`;
}

function mixMultiStop(stops, u) {
  const t = clamp01(u);
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [p0, c0] = stops[i - 1];
      const [p1, c1] = stops[i];
      return mixColor(c0, c1, (t - p0) / Math.max(0.0001, p1 - p0));
    }
  }
  return stops[stops.length - 1][1];
}

const CRESCENT_ROWS = [
  '  000011  ',
  ' 0001110  ',
  '0001100   ',
  '001100    ',
  '001100    ',
  '001100    ',
  '0001100   ',
  ' 0001110  ',
  '  000011  '
];

const STARS = Array.from({ length: 30 }, (_, i) => ({
  baseAngle: (i / 30) * Math.PI * 2 + (i % 3) * 0.21,
  radius: 18 + ((i * 23) % 92),
  phase: i * 0.85,
  bright: i % 3 === 0
}));

const MOTES = Array.from({ length: 64 }, (_, i) => ({
  x: ((i * 73) % 260) / 260,
  y: ((i * 137) % 520) / 520,
  size: i % 3 === 0 ? 2 : 1,
  speed: 0.036 + (i % 5) * 0.011,
  phase: i * 0.7
}));

const GIFT_QUIPS = [
  'В подарке: +100 к смелости на следующий фант!',
  'Секретный приз: право выбрать следующую песню вечера',
  'Новогодний бонус: кто первый рассмеётся — говорит тост',
  'Тёплый тост: за вечер без неловких пауз!'
];

export function createUnifySceneEngine({ spawnParticles, spawnBubble }) {
  let giftQuipIdx = 0;
  let clockHandAngle = 0;

  const world = {
    pos: 0, // -1 Alias | 0 Unify Hub | +1 Truth or Dare Hearth
    y: 0,   // 0 Skyline Horizon | +1 Never Have I Ever Lakeside Dock
    from: 0,
    fromY: 0,
    target: 0,
    targetY: 0,
    active: false,
    elapsedMs: 0,
    durationMs: 1800,
    onArrive: null
  };

  const mood = {
    heatMood: 0.5,
    heatTarget: 0.5
  };

  const tod = {
    screen: 'unify',
    players: [],
    chosenIdx: 0,
    spinning: false,
    promptKind: null
  };

  const never = {
    handsCount: 0,
    victimId: '',
    vibe: 'company'
  };

  const roomAnim = {
    treeShake: 0,
    catMood: 0,
    cuckooPop: 0,
    fireBoost: 0,
    windowMeteor: 0,
    celebrate: 0,
    giftsBounce: 0,
    playerJump: 0,
    fishJump: 0,
    lakeMeteor: 0,
    radioBounce: 0,
    lakeSparks: 0
  };

  const hitboxes = [];
  let jumpedPlayer = null;
  // Hit regions follow the painted entity, not its surrounding glow or scenery.
  function hit(id, x, y, w, h, ax = x + w / 2, ay = y, parts = null) {
    hitboxes.push({ id, x, y, w, h, ax, ay, parts });
  }
  function contains(hb, x, y) {
    const inside = r => r.w > 0 && r.h > 0 && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    return hb.parts ? hb.parts.some(inside) : inside(hb);
  }

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawCrescent(ctx, x, y, scale, color) {
    for (let r = 0; r < CRESCENT_ROWS.length; r++) {
      const row = CRESCENT_ROWS[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] === '0' || row[c] === '1') {
          px(ctx, x + c * scale, y + r * scale, scale, scale, row[c] === '1' ? mixColor(color, '#ffffff', 0.35) : color);
        }
      }
    }
  }

  function drawPineTree(ctx, cx, baseY, scale, dim = 0) {
    const darkG = mixColor('#23543a', '#171f36', dim);
    const midG = mixColor('#31724d', '#222d4c', dim);
    const snowCol = mixColor('#eef6ff', '#8b8fb8', dim);
    px(ctx, cx - 2 * scale, baseY - 6 * scale, 4 * scale, 7 * scale, mixColor('#5b2e13', '#2d1c2e', dim));
    const tiers = [[0, -28, 8, 9], [-4, -22, 16, 10], [-8, -14, 24, 10]];
    for (const [ox, oy, w, h] of tiers) {
      const x = cx - (w / 2) * scale;
      const y = baseY + oy * scale;
      px(ctx, x, y, w * scale, h * scale, darkG);
      px(ctx, x + 2 * scale, y + 1 * scale, (w - 4) * scale, (h - 2) * scale, midG);
      px(ctx, x + 2 * scale, y, (w - 4) * scale, 2 * scale, snowCol);
    }
  }

  function drawLantern(ctx, x, y, swing, glowAlpha = 0.24) {
    const lx = Math.round(x + swing);
    px(ctx, x, y - 10, 2, 10, '#2a1829');
    px(ctx, lx - 4, y, 10, 12, '#3d2224');
    px(ctx, lx - 2, y + 2, 6, 8, '#ffe078');
    px(ctx, lx - 1, y + 3, 4, 6, '#fff7cf');
    px(ctx, lx - 10, y - 4, 22, 22, `rgba(255, 206, 104, ${glowAlpha.toFixed(2)})`);
  }

  function drawRoomTree(ctx, tx, baseY, scale, heatMood, elapsed) {
    const s = scale;
    const shake = Math.round(Math.sin(elapsed * 36) * roomAnim.treeShake * 3);
    const cx = tx + shake;

    const rugW = Math.round(134 * s);
    const rugH = Math.round(22 * s);
    const rx = Math.round(tx - rugW / 2);
    const ry = Math.round(baseY - 4 * s);
    px(ctx, rx, ry, rugW, rugH, mixMultiStop([[0, '#1d4d3e'], [0.5, '#6e1d26'], [1, '#541122']], heatMood));
    px(ctx, rx + 3, ry + 2, rugW - 6, rugH - 4, mixMultiStop([[0, '#286452'], [0.5, '#8f2632'], [1, '#751830']], heatMood));
    px(ctx, rx + 6, ry + 4, rugW - 12, rugH - 8, mixMultiStop([[0, '#b58d3d'], [0.5, '#c98838'], [1, '#d66949']], heatMood));
    px(ctx, rx + 9, ry + 6, rugW - 18, rugH - 12, mixMultiStop([[0, '#234f44'], [0.5, '#7a1f2b'], [1, '#611428']], heatMood));

    px(ctx, cx - 10 * s, baseY - 12 * s, 20 * s, 11 * s, '#633315');
    px(ctx, cx - 8 * s, baseY - 10 * s, 16 * s, 7 * s, '#85461e');
    px(ctx, cx - 5 * s, baseY - 22 * s, 10 * s, 12 * s, '#47210c');

    const deepG = mixMultiStop([[0, '#13382b'], [0.5, '#174029'], [1, '#1f3626']], heatMood);
    const midG = mixMultiStop([[0, '#1f5440'], [0.5, '#25613d'], [1, '#2b5038']], heatMood);
    const hiG = mixMultiStop([[0, '#347d62'], [0.5, '#3b8753'], [1, '#44744f']], heatMood);
    const tiers = [[-20, 82, 22], [-40, 68, 20], [-58, 54, 18], [-74, 40, 16], [-89, 24, 14]];
    const treeParts = [];
    for (const [oy, tw, th] of tiers) {
      const x = Math.round(cx - (tw / 2) * s);
      const y = Math.round(baseY + (oy - th) * s);
      const w = Math.round(tw * s);
      const h = Math.round(th * s);
      treeParts.push({ x, y, w, h });
      px(ctx, x, y + 2, w, h - 2, deepG);
      px(ctx, x + 3, y + 1, Math.max(2, w - 6), Math.max(2, h - 3), midG);
      px(ctx, x + 5, y, Math.max(2, w - 10), Math.max(2, Math.round(h * 0.42)), hiG);
      for (let sx = x + 2; sx < x + w - 3; sx += Math.max(4, Math.round(6 * s))) {
        px(ctx, sx, y + h - 2, 3, 2, deepG);
      }
    }

    const flashSpeed = roomAnim.celebrate > 0 || roomAnim.treeShake > 0 ? 11 : 3.2;
    const baubleColors = heatMood < 0.3
      ? ['#fff4b8', '#8ad6ff', '#e0f4ff', '#ffd66b']
      : heatMood < 0.75
        ? ['#ffe275', '#ff5449', '#67d4ff', '#ffb84d']
        : ['#ff476c', '#ffe275', '#ff903b', '#ff70a6'];

    const garlands = [[-30, 58], [-50, 44], [-68, 32], [-83, 18]];
    garlands.forEach(([gy, gw], idx) => {
      const yBase = Math.round(baseY + gy * s);
      const span = Math.round(gw * s);
      for (let gx = -span / 2; gx <= span / 2; gx += 3) {
        const sag = Math.round(Math.sin(((gx + span / 2) / Math.max(1, span)) * Math.PI) * 5 * s);
        px(ctx, cx + gx, yBase + sag, 2, 2, idx % 2 ? '#f3cb6c' : '#ffe6a3');
      }
      [-0.42, -0.14, 0.16, 0.42].forEach((frac, oi) => {
        if (idx === 3 && Math.abs(frac) > 0.3) return;
        const ox = Math.round(cx + frac * span);
        const oy = yBase + Math.round(Math.sin((frac + 0.5) * Math.PI) * 5 * s) - 2;
        const col = baubleColors[(idx + oi) % baubleColors.length];
        const lit = Math.sin(elapsed * flashSpeed + idx * 1.3 + oi * 1.9) > -0.25 || roomAnim.celebrate > 0;
        px(ctx, ox - 1, oy, 3, 3, lit ? col : '#4a2b1d');
        if (lit) px(ctx, ox - 3, oy - 2, 7, 7, mixColor(col, '#ffffff', 0.25, 0.22));
      });
    });

    const starY = Math.round(baseY - 108 * s);
    const starPulse = 0.22 + 0.14 * Math.sin(elapsed * 4.5) + roomAnim.celebrate * 0.25 + roomAnim.treeShake * 0.2;
    px(ctx, cx - 8, starY - 8, 16, 16, `rgba(255, 224, 118, ${Math.min(0.65, starPulse).toFixed(2)})`);
    px(ctx, cx - 2, starY - 5, 4, 10, '#ffe978');
    px(ctx, cx - 5, starY - 2, 10, 4, '#ffe978');
    px(ctx, cx - 2, starY - 2, 4, 4, '#fffbe0');

    treeParts.push({ x: cx-5, y: starY-5, w: 10, h: 10 }, { x: cx-10*s, y: baseY-12*s, w:20*s,h:11*s });
    hit('tree', 0, 0, 0, 0, cx, starY, treeParts);
    const gifts = [
      { ox: -28, oy: -4, w: 14, h: 11, box: '#c4313c', ribbon: '#ffe278', phase: 0 },
      { ox: 15, oy: -3, w: 15, h: 12, box: '#2e7d63', ribbon: '#fff1c9', phase: 1.4 },
      { ox: -13, oy: 1, w: 12, h: 9, box: '#d98a2b', ribbon: '#a81e2c', phase: 2.6 }
    ];
    for (const g of gifts) {
      const hop = Math.round(Math.abs(Math.sin(elapsed * 16 + g.phase)) * roomAnim.giftsBounce * 6);
      const gx = Math.round(cx + g.ox * s);
      const gy = Math.round(baseY + g.oy * s - hop);
      const gw = Math.max(6, Math.round(g.w * s));
      const gh = Math.max(5, Math.round(g.h * s));
      hit('gifts', gx, gy, gw, gh);
      px(ctx, gx, gy, gw, gh, g.box);
      px(ctx, gx + Math.floor(gw / 2) - 1, gy, 2, gh, g.ribbon);
      px(ctx, gx, gy + Math.floor(gh / 2) - 1, gw, 2, g.ribbon);
    }


  }

  function drawRoomCat(ctx, cx, cy, heatMood, elapsed) {
    const awake = roomAnim.catMood > 0 || roomAnim.celebrate > 0 || tod.promptKind === 'dare';
    const tailFreq = awake ? 10 : 2.2;
    const tailWag = Math.round(Math.sin(elapsed * tailFreq) * (awake ? 2.5 : 1.2));

    px(ctx, cx - 10, cy + 1, 20, 7, mixMultiStop([[0, '#3a4a63'], [0.5, '#6e2c26'], [1, '#5e1424']], heatMood));
    px(ctx, cx - 7, cy + 3, 14, 4, '#b87642');

    px(ctx, cx + 5, cy - Math.abs(tailWag), 5, 2, '#d97b29');
    px(ctx, cx + 8 + tailWag * 0.4, cy - 3 - Math.abs(tailWag), 2, 3, '#f0a64d');
    px(ctx, cx - 7, cy - 3, 13, 7, '#d97b29');
    px(ctx, cx - 5, cy - 2, 9, 4, '#f09e48');
    const headY = awake ? cy - 9 : cy - 7;
    px(ctx, cx - 8, headY, 8, 6, '#e88b35');
    px(ctx, cx - 8, headY - 2, 2, 2, '#c4631e');
    px(ctx, cx - 2, headY - 2, 2, 2, '#c4631e');
    if (awake) {
      px(ctx, cx - 6, headY + 2, 2, 2, '#9bf58a');
      px(ctx, cx - 3, headY + 2, 2, 2, '#9bf58a');
    } else {
      px(ctx, cx - 6, headY + 3, 2, 1, '#4f200d');
      px(ctx, cx - 3, headY + 3, 2, 1, '#4f200d');
      if (Math.sin(elapsed * 2.1) > 0.35) {
        const zy = headY - 4 - Math.round(((elapsed * 6) % 6));
        px(ctx, cx - 4, zy, 2, 1, '#dbeeff');
      }
    }
    if (roomAnim.catMood > 0) {
      const hy = headY - 7 - Math.round((1 - roomAnim.catMood) * 5);
      px(ctx, cx - 5, hy, 2, 2, '#ff4d79');
      px(ctx, cx - 2, hy, 2, 2, '#ff4d79');
      px(ctx, cx - 4, hy + 1, 3, 2, '#ff4d79');
    }
    hit('cat', cx - 8, headY-2, 18, cy+4-(headY-2), cx-4, headY-2);
  }

  // The card participates in document layout; follow its reserved scene space
  // while scrolling instead of keeping responders behind the question.
  function partySceneY(game, vH, fallback) {
    const rect = globalThis.document?.querySelector?.(`[data-party-scene="${game}"]`)?.getBoundingClientRect?.();
    const screenHeight = globalThis.innerHeight || globalThis.document?.documentElement?.clientHeight;
    return rect && screenHeight ? Math.round((rect.top + rect.height * 0.65) / screenHeight * vH) : fallback;
  }

  function drawRoomPlayers(ctx, treeX, fx, groundY, wTod, elapsed) {
    if (!['tod-play', 'never-play'].includes(tod.screen) || wTod < 0.7 || !tod.players.length) return;
    const players = tod.players;
    const total = players.length;
    const activeIdx = tod.chosenIdx % total;
    const hasPrompt = Boolean(tod.promptKind);

    let visibleIndices = players.map((_, i) => i);
    if (total > 6) {
      const picked = new Set([activeIdx]);
      for (let step = 1; picked.size < 6; step++) {
        picked.add((activeIdx + step) % total);
        if (picked.size < 6) picked.add((activeIdx - step + total) % total);
      }
      visibleIndices = Array.from(picked).sort((a, b) => a - b);
    }

    const leftMin = Math.max(16, treeX - 88);
    const leftMax = Math.max(leftMin, treeX - 30);
    const rightMin = treeX + 30;
    const rightMax = fx - 26;
    const hasRightRoom = rightMax >= rightMin;
    const bystanderCoords = [];
    const onlookers = visibleIndices.filter(i => !hasPrompt || i !== activeIdx);
    const leftHalf = hasRightRoom ? Math.ceil(onlookers.length / 2) : onlookers.length;
    onlookers.forEach((pIdx, slot) => {
      const isLeft = slot < leftHalf;
      const localIdx = isLeft ? slot : slot - leftHalf;
      const localLen = isLeft ? leftHalf : onlookers.length - leftHalf;
      const minX = isLeft ? leftMin : rightMin;
      const maxX = isLeft ? leftMax : rightMax;
      const t = localLen <= 1 ? 0.5 : localIdx / (localLen - 1);
      const sx = Math.round(minX + (maxX - minX) * t);
      const sy = groundY + (localIdx % 2 === 0 ? 1 : 4);
      bystanderCoords.push({ pIdx, sx, sy });
    });

    if (hasPrompt) {
      bystanderCoords.push({ pIdx: activeIdx, sx: Math.round(treeX - 18), sy: groundY + 2, spotlight: true });
    }

    const hairColors = ['#3b2114', '#d49a45', '#201828', '#963b2b', '#523426', '#c26033'];
    const skinTones = ['#f6cba8', '#f0bc96', '#e0a278', '#fbd6b8'];

    for (const item of bystanderCoords) {
      const { pIdx, sx, sy, spotlight } = item;
      const p = players[pIdx];
      const isActive = pIdx === activeIdx;
      const shirt = p.sliceHi || p.color || '#f0b840';
      const hair = hairColors[(p.slot ?? pIdx) % hairColors.length];
      const skin = skinTones[(p.slot ?? pIdx) % skinTones.length];
      const facing = sx < treeX ? 1 : -1;

      if (spotlight) {
        const coneCol = tod.promptKind === 'truth'
          ? 'rgba(130, 198, 255, 0.16)'
          : tod.promptKind === 'fant'
            ? 'rgba(255, 92, 130, 0.18)'
            : 'rgba(255, 188, 86, 0.18)';
        px(ctx, sx - 15, sy - 76, 30, 78, coneCol);
        px(ctx, sx - 9, sy - 76, 18, 76, coneCol);
      }

      let bobY = Math.round(Math.sin(elapsed * 3.1 + pIdx * 1.4) * 0.8);
      let danceX = 0;
      let armUp = 0;
      if (isActive && tod.promptKind === 'dare') {
        bobY = -Math.round(Math.abs(Math.sin(elapsed * 8.5)) * 3.5);
        danceX = Math.round(Math.sin(elapsed * 4.5) * 2.5);
        armUp = Math.sin(elapsed * 9) > 0 ? 1 : -1;
      } else if (isActive && tod.promptKind === 'fant') {
        bobY = -Math.round(Math.abs(Math.sin(elapsed * 11)) * 3);
        danceX = Math.round(Math.sin(elapsed * 18) * 1.5);
      } else if (isActive && roomAnim.celebrate > 0) {
        bobY = -Math.round(Math.abs(Math.sin(elapsed * 14)) * roomAnim.celebrate * 8);
        armUp = 1;
      } else if ((jumpedPlayer === null ? isActive : jumpedPlayer === pIdx) && roomAnim.playerJump > 0) {
        bobY = -Math.round(Math.abs(Math.sin(elapsed * 13)) * roomAnim.playerJump * 6);
        armUp = 1;
      } else if (tod.spinning || roomAnim.celebrate > 0) {
        bobY = -Math.round(Math.abs(Math.sin(elapsed * 9 + pIdx)) * 2);
      }

      const cx = sx + danceX;
      const cy = sy + bobY;

      px(ctx, sx - 5, sy + 2, 10, 2, 'rgba(10, 4, 6, 0.48)');
      px(ctx, cx - 3, cy - 3, 2, 4, '#272c40');
      px(ctx, cx + 1, cy - 3, 2, 4, '#272c40');
      px(ctx, cx - 4, cy - 9, 8, 6, shirt);
      px(ctx, cx - 3, cy - 8, 6, 4, mixColor(shirt, '#ffffff', 0.16));

      if (armUp > 0) {
        px(ctx, cx - 6, cy - 12, 2, 4, shirt);
        px(ctx, cx + 4, cy - 12, 2, 4, shirt);
      } else if (armUp < 0) {
        px(ctx, cx - 6, cy - 9, 2, 4, shirt);
        px(ctx, cx + 4, cy - 12, 2, 4, shirt);
      } else {
        px(ctx, cx - 6, cy - 8, 2, 5, mixColor(shirt, '#000000', 0.14));
        px(ctx, cx + 4, cy - 8, 2, 5, mixColor(shirt, '#000000', 0.14));
      }

      px(ctx, cx - 4, cy - 16, 8, 7, skin);
      px(ctx, cx - 5, cy - 18, 10, 3, pIdx % 2 === 0 ? shirt : hair);
      if (pIdx % 2 === 0) px(ctx, cx - 2, cy - 20, 4, 2, '#fff5de');
      px(ctx, cx + (facing > 0 ? 1 : -2), cy - 13, 1, 2, '#24140e');

      if (isActive && hasPrompt) {
        const by = cy - 29 + Math.round(Math.sin(elapsed * 5) * 1.2);
        px(ctx, cx - 7, by, 14, 9, '#fff6df');
        px(ctx, cx - 6, by + 1, 12, 7, '#24131c');
        if (tod.promptKind === 'truth') {
          if (Math.sin(elapsed * 2.2) > 0) {
            px(ctx, cx - 1, by + 2, 2, 2, '#8ed2ff');
            px(ctx, cx + 1, by + 4, 2, 1, '#8ed2ff');
            px(ctx, cx - 1, by + 6, 2, 1, '#8ed2ff');
          } else {
            const step = Math.floor(elapsed * 4) % 3;
            for (let d = 0; d < 3; d++) {
              px(ctx, cx - 4 + d * 3, by + (d === step ? 3 : 4), 2, 2, d === step ? '#ffe280' : '#8ed2ff');
            }
          }
        } else if (tod.promptKind === 'dare') {
          px(ctx, cx - 3, by + 2, 2, 4, '#ffbe55');
          px(ctx, cx - 3, by + 7, 2, 1, '#ffbe55');
          px(ctx, cx + 1, by + 3, 3, 2, '#ff7369');
          px(ctx, cx + 1, by + 5, 2, 3, '#ff7369');
        } else {
          px(ctx, cx - 1, by + 2, 2, 5, '#ff688b');
          px(ctx, cx - 3, by + 4, 6, 1, '#ff688b');
        }
      } else if (isActive) {
        const ay = cy - 24 + Math.round(Math.sin(elapsed * 5.2) * 1.5);
        px(ctx, cx - 3, ay, 6, 2, '#ffe37c');
        px(ctx, cx - 2, ay + 2, 4, 1, '#ffe37c');
        px(ctx, cx - 1, ay + 3, 2, 1, '#ffe37c');
      }

      hit(`player-${pIdx}`, cx-6, cy-20, 12, 21, cx, cy-20);
    }
  }

  function advanceTimers(dt, reduceMotion) {
    roomAnim.treeShake = Math.max(0, roomAnim.treeShake - dt * 1.4);
    roomAnim.catMood = Math.max(0, roomAnim.catMood - dt * 0.55);
    roomAnim.cuckooPop = Math.max(0, roomAnim.cuckooPop - dt * 0.7);
    roomAnim.fireBoost = Math.max(0, roomAnim.fireBoost - dt * 0.85);
    roomAnim.windowMeteor = Math.max(0, roomAnim.windowMeteor - dt * 0.95);
    roomAnim.celebrate = Math.max(0, roomAnim.celebrate - dt * 0.55);
    roomAnim.giftsBounce = Math.max(0, roomAnim.giftsBounce - dt * 1.15);
    roomAnim.playerJump = Math.max(0, roomAnim.playerJump - dt * 1.1);
    roomAnim.fishJump = Math.max(0, roomAnim.fishJump - dt * 0.85);
    roomAnim.lakeMeteor = Math.max(0, roomAnim.lakeMeteor - dt * 0.9);
    roomAnim.radioBounce = Math.max(0, roomAnim.radioBounce - dt * 1.3);
    roomAnim.lakeSparks = Math.max(0, roomAnim.lakeSparks - dt * 1.0);

    if (Math.abs(mood.heatTarget - mood.heatMood) > 0.001) {
      mood.heatMood += (mood.heatTarget - mood.heatMood) * (reduceMotion ? 1 : Math.min(1, dt * 4.5));
    }

    if (world.active) {
      world.elapsedMs += dt * 1000;
      const rawProgress = reduceMotion ? 1 : clamp01(world.elapsedMs / Math.max(1, world.durationMs));
      const eased = easeInOutCubic(rawProgress);
      world.pos = world.from + (world.target - world.from) * eased;
      world.y = world.fromY + (world.targetY - world.fromY) * eased;
      if (rawProgress >= 1) {
        world.pos = world.target;
        world.y = world.targetY;
        world.active = false;
        const cb = world.onArrive;
        world.onArrive = null;
        if (typeof cb === 'function') cb();
      }
    }
  }

  function drawDockPlayers(ctx, pierEnd, fireX, pierY, wLake, elapsed) {
    if (tod.screen !== 'never-play' || wLake < 0.7 || !tod.players.length) return;
    const players = tod.players.slice(0, 6);
    // Keep the selected person visible even in a ten-person company.
    const narrator = tod.players.find(p => p.id === never.victimId);
    if (narrator && !players.includes(narrator)) players[players.length - 1] = narrator;
    const total = players.length;
    const startX = Math.max(36, Math.round(fireX * 0.25));
    const endX = Math.max(startX + 20, fireX - 24);
    const hairColors = ['#3b2114', '#d49a45', '#201828', '#963b2b', '#523426', '#c26033'];
    const skinTones = ['#f6cba8', '#f0bc96', '#e0a278', '#fbd6b8'];

    players.forEach((p, idx) => {
      const frac = total <= 1 ? 0.5 : idx / (total - 1);
      const cx = Math.round(startX + (endX - startX) * frac);
      const cy = pierY - (idx % 2 === 0 ? 1 : 3);
      const isVictim = Boolean(never.victimId && p.id === never.victimId);
      const armRaised = idx < never.handsCount;
      const shirt = p.sliceHi || p.color || '#6bc49c';
      const hair = hairColors[(p.slot ?? idx) % hairColors.length];
      const skin = skinTones[(p.slot ?? idx) % skinTones.length];
      const hop = ((roomAnim.playerJump > 0 && (jumpedPlayer === null || jumpedPlayer === idx)) || armRaised || isVictim)
        ? Math.round(Math.abs(Math.sin(elapsed * (isVictim ? 7.5 : 4.8) + idx)) * (isVictim ? 3 : 2))
        : 0;
      const by = cy - hop;

      // Wooden log bench under seated group
      px(ctx, cx - 5, cy - 2, 10, 4, '#5e3116');
      px(ctx, cx - 4, cy - 1, 8, 2, '#854924');

      if (isVictim) {
        px(ctx, cx - 10, by - 48, 20, 48, 'rgba(255, 224, 128, 0.14)');
      }

      // Shadow & feet/legs
      px(ctx, cx - 3, cy + 1, 6, 2, 'rgba(0, 0, 0, 0.28)');
      px(ctx, cx - 2, by - 4, 2, 4, '#24304a');
      px(ctx, cx + 1, by - 4, 2, 4, '#24304a');

      // Shirt torso
      px(ctx, cx - 3, by - 11, 6, 7, shirt);
      px(ctx, cx - 2, by - 10, 4, 2, mixColor(shirt, '#ffffff', 0.28));

      // Raised hands for «Было у гостей: +» or waving narrator
      if (armRaised || isVictim) {
        px(ctx, cx - 5, by - 16, 2, 6, shirt);
        px(ctx, cx + 3, by - 16, 2, 6, shirt);
        px(ctx, cx - 5, by - 18, 2, 2, skin);
        px(ctx, cx + 3, by - 18, 2, 2, skin);
      } else {
        px(ctx, cx - 4, by - 10, 1, 4, shirt);
        px(ctx, cx + 3, by - 10, 1, 4, shirt);
      }

      // Head & hair
      px(ctx, cx - 3, by - 16, 6, 5, skin);
      px(ctx, cx - 3, by - 18, 6, 3, hair);
      px(ctx, cx - 1, by - 14, 1, 1, '#26140c');
      px(ctx, cx + 1, by - 14, 1, 1, '#26140c');

      if (isVictim) {
        const ay = by - 25 + Math.round(Math.sin(elapsed * 5.2) * 1.5);
        px(ctx, cx - 3, ay, 6, 2, '#ffe37c');
        px(ctx, cx - 2, ay + 2, 4, 1, '#ffe37c');
        px(ctx, cx - 1, ay + 3, 2, 1, '#ffe37c');
      }
      hit(`player-${idx}`, cx-5, by-18, 10, 18, cx, by-18);
    });
  }

  function drawLakesideWorld(ctx, vW, vH, dt, elapsed, reduceMotion, heatMood, wLake) {
    if (wLake <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = wLake;

    const descendShift = (1 - wLake) * 28;
    const horizonY = Math.round(vH * 0.27 + descendShift * 0.5);
    const pierY = partySceneY('never', vH, Math.round(vH * 0.455 + descendShift));

    // 1. Starry Night Sky over Mountain Lake (adapts mood to Company / Life / Spicy)
    const skyTop = mixMultiStop([[0, '#09142b'], [0.5, '#13122c'], [1, '#16071b']], heatMood);
    const skyMid = mixMultiStop([[0, '#132a4f'], [0.5, '#2b1e48'], [1, '#390d31']], heatMood);
    const skyLow = mixMultiStop([[0, '#214d69'], [0.5, '#623656'], [1, '#681a3d']], heatMood);
    const bands = 8;
    const bandH = Math.ceil(horizonY / bands);
    for (let i = 0; i < bands; i++) {
      const k = i / (bands - 1);
      const col = k < 0.5 ? mixColor(skyTop, skyMid, k * 2) : mixColor(skyMid, skyLow, (k - 0.5) * 2);
      px(ctx, 0, i * bandH, vW, bandH + 1, col);
    }

    // Gentle aurora ribbon on Company mode
    if (heatMood < 0.45) {
      const aAlpha = (1 - heatMood / 0.45) * 0.17;
      for (let x = 0; x < vW; x += 6) {
        const wave = Math.sin(x * 0.05 + elapsed * 0.85) * 3;
        px(ctx, x, Math.round(horizonY * 0.34 + wave), 5, 7, `rgba(116, 240, 198, ${aAlpha.toFixed(2)})`);
      }
    }

    // Crisp Milky Way Stars
    for (let i = 0; i < STARS.length; i++) {
      const st = STARS[i];
      const sx = Math.round(((i * 41 + 17) % Math.max(40, vW)));
      const sy = Math.round(((i * 23 + 7) % Math.max(20, horizonY - 10)));
      const tw = 0.42 + 0.55 * Math.sin(elapsed * 2.3 + st.phase);
      px(ctx, sx, sy, st.bright ? 2 : 1, st.bright ? 2 : 1, `rgba(255,248,220,${tw.toFixed(2)})`);
    }

    // Periodic & interactive shooting star meteor
    const autoCycle = !reduceMotion ? (elapsed % 11) : 99;
    const meteorProg = roomAnim.lakeMeteor > 0
      ? 1 - roomAnim.lakeMeteor
      : autoCycle < 0.85
        ? autoCycle / 0.85
        : -1;
    if (meteorProg >= 0 && meteorProg <= 1) {
      const mx = Math.round(vW * (0.34 + meteorProg * 0.46));
      const my = Math.round(horizonY * (0.14 + meteorProg * 0.45));
      px(ctx, mx, my, 3, 2, '#fffbe0');
      px(ctx, mx - 5, my - 2, 5, 1, 'rgba(255, 244, 185, 0.72)');
      px(ctx, mx - 10, my - 4, 5, 1, 'rgba(180, 232, 255, 0.42)');
    }

    // Full Glowing Lake Moon + Reflection Pivot
    const moonX = Math.round(vW * 0.24);
    const moonY = Math.round(horizonY * 0.42);
    const moonGlowCol = mixMultiStop([[0, 'rgba(184,244,230,0.18)'], [0.5, 'rgba(255,226,148,0.22)'], [1, 'rgba(255,148,180,0.22)']], heatMood);
    px(ctx, moonX - 8, moonY - 8, 16, 16, moonGlowCol);
    px(ctx, moonX - 4, moonY - 4, 8, 8, '#fff5cf');
    px(ctx, moonX - 3, moonY - 5, 6, 10, '#fff9df');
    px(ctx, moonX - 5, moonY - 3, 10, 6, '#fff9df');
    px(ctx, moonX - 2, moonY - 3, 4, 4, '#ffffff');
    hit('sky', moonX-5, moonY-5, 10, 10, moonX, moonY-5);

    // 2. Distant Spruce Ridge & Warm Across-Lake Cabin Pinpoints
    const ridgeCol = mixMultiStop([[0, '#102433'], [0.5, '#1c1833'], [1, '#260b22']], heatMood);
    const treeCol = mixMultiStop([[0, '#0a1924'], [0.5, '#131024'], [1, '#180617']], heatMood);
    const lakePeaks = [[0.14, 0.08], [0.44, 0.11], [0.76, 0.09]];
    for (const [fx, hr] of lakePeaks) {
      const mcx = Math.round(fx * vW);
      const mh = Math.round(vH * hr);
      for (let row = 0; row < mh; row += 2) {
        const span = Math.round(row * 1.4);
        px(ctx, mcx - span, horizonY - mh + row, span * 2, 2, ridgeCol);
      }
    }
    for (let tx = 0; tx < vW; tx += 8) {
      const h = 4 + ((tx * 7) % 7);
      px(ctx, tx, horizonY - h, 6, h + 2, treeCol);
      px(ctx, tx + 2, horizonY - h - 2, 2, 3, treeCol);
    }
    px(ctx, Math.round(vW * 0.62), horizonY - 3, 2, 2, '#ffcf6e');
    px(ctx, Math.round(vW * 0.85), horizonY - 4, 2, 2, '#ff9c54');

    // 3. Lake Water Surface + Moon Shimmer Reflection + Jumping Fish Easter Egg
    const waterH = Math.max(40, vH - horizonY);
    const waterTop = mixMultiStop([[0, '#112f47'], [0.5, '#251e42'], [1, '#2e102e']], heatMood);
    const waterDeep = mixMultiStop([[0, '#091a2a'], [0.5, '#130e24'], [1, '#19061a']], heatMood);
    const wBands = 6;
    const wbH = Math.ceil(waterH / wBands);
    for (let i = 0; i < wBands; i++) {
      px(ctx, 0, horizonY + i * wbH, vW, wbH + 1, mixColor(waterTop, waterDeep, i / (wBands - 1)));
    }
    // Broken shimmering moon reflection column
    for (let ry = horizonY + 3; ry < vH - 40; ry += 4) {
      const t = (ry - horizonY) / Math.max(1, vH - horizonY);
      const sway = Math.round(Math.sin(elapsed * 2.5 + ry * 0.45) * 2.5);
      const wSpan = Math.round(8 - t * 4);
      if (wSpan > 1) {
        px(ctx, moonX - wSpan * 0.5 + sway, ry, wSpan, 2, `rgba(255, 246, 198, ${(0.46 - t * 0.34).toFixed(2)})`);
      }
    }
    // Ambient water ripples
    for (let r = 0; r < 9; r++) {
      const rx = ((r * 37 + Math.round(elapsed * (4 + (r % 3)))) % Math.max(20, vW - 16));
      const ry = horizonY + 6 + r * 5;
      if (ry < pierY + 28) px(ctx, rx, ry, 10 + (r % 4) * 3, 1, 'rgba(180, 232, 255, 0.22)');
    }

    // Interactive Jumping Fish & Water Ripple Ring
    if (roomAnim.fishJump > 0) {
      const prog = 1 - roomAnim.fishJump;
      const fx = Math.round(vW * 0.54 + prog * 18);
      const arc = Math.sin(prog * Math.PI);
      const fy = Math.round(horizonY + (pierY - horizonY) * 0.48 - arc * 22);
      const splashY = Math.round(horizonY + (pierY - horizonY) * 0.48);
      const ringW = Math.round(8 + prog * 26);
      px(ctx, fx - ringW * 0.5, splashY, ringW, 1, 'rgba(186, 242, 255, 0.65)');
      px(ctx, fx - 3, fy, 6, 3, '#7ae0d8');
      px(ctx, fx - 4, fy + 1, 2, 2, '#54b8c9');
      px(ctx, fx + 2, fy + 1, 1, 1, '#142430');
    }
    // Tap the visible fish ripple, not arbitrary sky/water.
    const fishY = Math.round(horizonY + (pierY-horizonY)*0.48);
    if (pierY-horizonY > 24) {
      const splashX = Math.round(vW*.54);
      // A deliberately visible ripple marks the fish's home.
      px(ctx,splashX-5,fishY,10,1,'rgba(186,242,255,0.65)');
      px(ctx,splashX-3,fishY+2,6,1,'rgba(186,242,255,0.42)');
      const waterParts = [{x:splashX-5,y:fishY-1,w:10,h:4}];
      if (roomAnim.fishJump>0) { const prog=1-roomAnim.fishJump; waterParts.push({x:Math.round(vW*.54+prog*18)-4,y:fishY-Math.round(Math.sin(prog*Math.PI)*22),w:8,h:4}); }
      hit('water',0,0,0,0,splashX,fishY,waterParts);
    }

    // 4. Foreground Wooden Pier Deck, Pilings & Cozy String Lights
    const pierEnd = Math.round(vW * 0.84);
    const waterEdgeFoamY = pierY + 14;
    for (let pxPost = 16; pxPost <= pierEnd - 12; pxPost += 42) {
      px(ctx, pxPost, pierY + 4, 6, 22, '#3d1e0e');
      px(ctx, pxPost + 1, pierY + 4, 2, 20, '#592e18');
      px(ctx, pxPost - 3, waterEdgeFoamY + 9, 12, 1, 'rgba(180, 232, 255, 0.35)');
    }
    px(ctx, 0, pierY, pierEnd, 14, '#592c14');
    px(ctx, 0, pierY, pierEnd, 3, '#9a5a2d');
    for (let bx = 6; bx < pierEnd - 6; bx += 12) {
      px(ctx, bx, pierY + 3, 2, 10, '#3e1d0d');
    }
    px(ctx, 0, pierY + 12, pierEnd, 4, '#2a1207');

    // Left & Right Pier Lantern Posts + Draping String Lights
    const postLeft = Math.round(vW * 0.08);
    const postRight = Math.round(vW * 0.82);
    px(ctx, postLeft, 20, 4, pierY - 14, '#4e2712');
    px(ctx, postRight, 20, 4, pierY - 14, '#4e2712');
    for (let sx = postLeft + 2; sx <= postRight; sx += 3) {
      const spanFrac = (sx - postLeft) / Math.max(1, postRight - postLeft);
      const sag = Math.round(Math.sin(spanFrac * Math.PI) * 10);
      px(ctx, sx, 22 + sag, 3, 1, '#2d202e');
    }
    for (let b = 1; b <= 7; b++) {
      const spanFrac = b / 8;
      const bx = Math.round(postLeft + spanFrac * (postRight - postLeft));
      const sag = Math.round(Math.sin(spanFrac * Math.PI) * 10);
      const col = heatMood < 0.35
        ? (b % 2 ? '#ffe682' : '#96f2d7')
        : heatMood < 0.75
          ? (b % 2 ? '#ffe27c' : '#ff9848')
          : (b % 2 ? '#ff6488' : '#ffd06e');
      px(ctx, bx, 23 + sag, 2, 3, col);
      px(ctx, bx - 2, 22 + sag, 6, 6, mixColor(col, '#ffffff', 0.2, 0.24));
    }

    // Cozy Retro Radio + Lantern on Left Pier Edge
    const radioX = Math.round(vW * 0.14);
    const rBounce = Math.round(Math.abs(Math.sin(elapsed * 20)) * roomAnim.radioBounce * 3);
    const radioY = pierY - 8 - rBounce;
    px(ctx, radioX - 6, radioY, 12, 8, '#4a2614');
    px(ctx, radioX - 5, radioY + 1, 10, 6, '#7a4424');
    px(ctx, radioX - 4, radioY + 2, 5, 4, '#2b150c');
    px(ctx, radioX + 2, radioY + 2, 2, 2, '#ffe078');
    px(ctx, radioX + 3, radioY - 5, 1, 5, '#c4d2e0');
    hit('radio', radioX-6, radioY, 12, 8, radioX, radioY-3, [{x:radioX-6,y:radioY,w:12,h:8},{x:radioX+3,y:radioY-5,w:1,h:5}]);

    // 5. Stone-Ringed Pier Campfire + Radial Firelight
    const fireX = Math.round(vW * 0.67);
    const fireY = pierY - 2;
    const fScale = 0.78 + heatMood * 0.28 + roomAnim.fireBoost * 0.35 + roomAnim.lakeSparks * 0.3;
    const glowCx = fireX;
    const glowCy = fireY - 8;
    const fGrad = ctx.createRadialGradient(glowCx, glowCy, 4, glowCx, glowCy, 86);
    const glowMain = mixMultiStop([[0, '#ffb452'], [0.5, '#ff8e36'], [1, '#ff3c66']], heatMood);
    const [gr, gg, gb] = parseColorRgb(glowMain);
    fGrad.addColorStop(0, `rgba(255, 232, 148, ${(0.34 + roomAnim.fireBoost * 0.22).toFixed(2)})`);
    fGrad.addColorStop(0.45, `rgba(${gr}, ${gg}, ${gb}, 0.22)`);
    fGrad.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);
    ctx.fillStyle = fGrad;
    ctx.fillRect(0, glowCy - 86, vW, 172);

    // Logs & Stones
    px(ctx, fireX - 10, fireY - 1, 20, 4, '#3d2a30');
    px(ctx, fireX - 8, fireY - 4, 16, 4, '#592e14');
    px(ctx, fireX - 6, fireY - 2, 12, 2, '#ff6828');
    const flkA = Math.sin(elapsed * 12) * 2;
    const flkB = Math.cos(elapsed * 16) * 2;
    const fOuter = mixMultiStop([[0, '#f07c26'], [0.5, '#e84826'], [1, '#e6225a']], heatMood);
    const fInner = mixMultiStop([[0, '#ffd452'], [0.5, '#ffb43b'], [1, '#ff736b']], heatMood);
    px(ctx, fireX - 6, fireY - Math.round(18 * fScale - flkA), 12, Math.round(16 * fScale), fOuter);
    px(ctx, fireX - 4, fireY - Math.round(13 * fScale - flkB), 8, Math.round(11 * fScale), fInner);
    px(ctx, fireX - 2, fireY - Math.round(8 * fScale - flkA * 0.5), 4, Math.round(6 * fScale), '#fff59c');
    hit('campfire', fireX-10, fireY-2,20,6,fireX,fireY-10,[{x:fireX-6,y:fireY-Math.round(18*fScale-flkA),w:12,h:Math.round(16*fScale)},{x:fireX-10,y:fireY-4,w:20,h:8}]);

    // 6. Friends Sitting on Pier Logs (raising hands & lighting up for narrator!)
    drawDockPlayers(ctx, pierEnd, fireX, pierY, wLake, elapsed);

    ctx.restore();
  }

  function drawWorld(ctx, vW, vH, dt, elapsed, reduceMotion, isLight, cinematicKind = null) {
    hitboxes.length = 0;
    const pos = world.pos;
    const wLake = clamp01(world.y);
    const heatMood = mood.heatMood;
    const sNorm = (pos + 1) * 0.5;
    const wAlias = clamp01(-pos) * (1 - wLake);
    const wTod = clamp01(pos) * (1 - wLake);
    const wHub = clamp01(1 - Math.abs(pos)) * (1 - wLake);
    const transitVel = world.active ? Math.sin(clamp01(world.elapsedMs / Math.max(1, world.durationMs)) * Math.PI) : 0;

    if (wLake > 0.995 || cinematicKind==='never') {
      ctx.save();
      drawLakesideWorld(ctx, vW, vH, dt, elapsed, reduceMotion, heatMood, 1);
      if (!reduceMotion) for (const m of MOTES) {
        if (!reduceMotion) {
          m.y -= m.speed * 0.85 * dt;
          m.x += Math.sin(elapsed * 1.6 + m.phase) * 0.018 * dt;
          if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
        }
        const col = m.y > 0.45
          ? `rgba(255, 198, 96, ${(0.35 + 0.4 * Math.sin(elapsed * 3 + m.phase)).toFixed(2)})`
          : `rgba(170, 245, 222, ${(0.32 + 0.36 * Math.sin(elapsed * 2 + m.phase)).toFixed(2)})`;
        px(ctx, m.x * vW, m.y * vH, m.size, m.size, col);
      }
      ctx.restore();
      return;
    }

    const skyH = Math.round(vH * 0.62);
    const roomTopCol = mixMultiStop([[0, '#141e33'], [0.5, '#190a10'], [1, '#140309']], heatMood);
    const roomMidCol = mixMultiStop([[0, '#222f47'], [0.5, '#2b1216'], [1, '#2f0815']], heatMood);
    const roomLowCol = mixMultiStop([[0, '#363b4c'], [0.5, '#421a19'], [1, '#4c0d1c']], heatMood);

    const topStops = [
      [0, isLight && wAlias > 0.4 ? '#4d7cc4' : '#162142'],
      [0.25, '#19224a'],
      [0.50, isLight && wHub > 0.5 ? '#263869' : '#18143b'],
      [0.74, '#4c1b3b'],
      [1, roomTopCol]
    ];
    const midStops = [
      [0, isLight && wAlias > 0.4 ? '#7eace6' : '#2b4073'],
      [0.25, '#2e366e'],
      [0.50, '#352766'],
      [0.74, '#ad3a47'],
      [1, roomMidCol]
    ];
    const lowStops = [
      [0, isLight && wAlias > 0.4 ? '#bfdcf7' : '#6180b6'],
      [0.25, '#525791'],
      [0.50, '#6a4072'],
      [0.74, '#ea8242'],
      [1, roomLowCol]
    ];

    const topC = mixMultiStop(topStops, sNorm);
    const midC = mixMultiStop(midStops, sNorm);
    const lowC = mixMultiStop(lowStops, sNorm);
    const skyBands = 10;
    const bandH = Math.ceil(skyH / skyBands);
    for (let i = 0; i < skyBands; i++) {
      const k = i / (skyBands - 1);
      const col = k < 0.5 ? mixColor(topC, midC, k * 2) : mixColor(midC, lowC, (k - 0.5) * 2);
      px(ctx, 0, i * bandH, vW, bandH + 1, col);
    }

    const starPivotX = vW * 0.5;
    const starPivotY = Math.round(vH * 0.16);
    const rewindSpin = sNorm * Math.PI * 2.8;
    const starVis = clamp01(1 - smoothstep(0.65, 0.96, wTod) * 0.75);
    for (const st of STARS) {
      const ang = st.baseAngle + rewindSpin;
      const sx = starPivotX + Math.cos(ang) * st.radius * 1.15;
      const sy = starPivotY + Math.sin(ang) * st.radius * 0.5;
      if (sy > skyH - 12) continue;
      const tw = (0.45 + 0.55 * Math.sin(elapsed * 2.4 + st.phase)) * starVis;
      px(ctx, sx, sy, st.bright ? 2 : 1, st.bright ? 2 : 1, `rgba(255,248,214,${tw.toFixed(2)})`);
      if (!reduceMotion && transitVel > 0.06) {
        for (let tr = 1; tr <= 3; tr++) {
          const ta = ang - tr * 0.075 * transitVel;
          const tx = starPivotX + Math.cos(ta) * st.radius * 1.15;
          const ty = starPivotY + Math.sin(ta) * st.radius * 0.5;
          px(ctx, tx, ty, 1, 1, `rgba(255,222,140,${(tw * (0.45 - tr * 0.1)).toFixed(2)})`);
        }
      }
    }

    const moonX = Math.round(vW * (0.76 - wAlias * 0.02 - wTod * 0.50));
    const moonY = Math.round(vH * 0.09 + smoothstep(0.1, 0.75, wTod) * (vH * 0.16));
    if (moonY < skyH + 10) {
      drawCrescent(ctx, moonX, moonY, 1.3, mixColor('#ffe8a6', '#ff9968', wTod));
    }

    const sunsetGlow = Math.sin(clamp01((wTod - 0.14) / 0.58) * Math.PI);
    if (sunsetGlow > 0.04) {
      const sunY = skyH - Math.round(sunsetGlow * 22) + 4;
      px(ctx, vW * 0.5 - 16, sunY - 10, 32, 20, `rgba(255, 198, 92, ${(sunsetGlow * 0.36).toFixed(2)})`);
      px(ctx, vW * 0.5 - 8, sunY - 5, 16, 12, `rgba(255, 232, 145, ${(sunsetGlow * 0.85).toFixed(2)})`);
    }

    const auroraAlpha = smoothstep(0.18, 0.72, wAlias) * 0.22;
    if (auroraAlpha > 0.01) {
      for (let x = 0; x < vW; x += 6) {
        const wave = Math.sin(x * 0.05 + elapsed * 0.9) * 4;
        px(ctx, x, Math.round(vH * 0.08 + wave), 5, 9, `rgba(110, 242, 198, ${auroraAlpha.toFixed(2)})`);
      }
    }

    const groundY = partySceneY('tod', vH, Math.round(vH * 0.54 - wTod * (vH * 0.08)));
    const mtnDark = mixColor('#221f42', '#2b416c', wAlias);
    const mtnDarkTod = mixColor(mtnDark, '#18101c', wTod);
    const mtnPeak = mixColor('#706594', '#dbe7f8', wAlias);
    const mtnPeakTod = mixColor(mtnPeak, '#523447', wTod);
    const peaks = [[0.10, 0.11], [0.36, 0.145], [0.64, 0.12], [0.90, 0.135]];
    for (const [fx, fhRatio] of peaks) {
      const mcx = Math.round(fx * vW);
      const mh = Math.round(vH * fhRatio);
      for (let row = 0; row < mh; row += 2) {
        const span = Math.round(row * 1.15);
        px(ctx, mcx - span, groundY - mh + row, span * 2, 2, row < mh * 0.34 ? mtnPeakTod : mtnDarkTod);
      }
    }

    const woodFloorBase = mixMultiStop([[0, '#2a221c'], [0.5, '#2b120b'], [1, '#24080c']], heatMood);
    let floorBase = mixColor('#292440', '#d7e4f2', wAlias);
    floorBase = mixColor(floorBase, woodFloorBase, wTod);
    px(ctx, 0, groundY, vW, vH - groundY + 12, floorBase);
    if (wTod > 0.1) {
      for (let fy = groundY + 10; fy < vH; fy += 16) {
        px(ctx, 0, fy, vW, 2, `rgba(14, 5, 4, ${(wTod * 0.65).toFixed(2)})`);
      }
    }

    const wPorchRail = clamp01(1 - Math.abs(pos) * 2.3);
    if (wHub > 0.02 && cinematicKind!=='tod') {
      ctx.save();
      ctx.globalAlpha = wHub;
      const shiftOut = pos * 70;
      const treeSc = Math.max(0.75, Math.min(1.05, vW / 240));
      drawPineTree(ctx, vW * 0.16 - shiftOut * 0.4, groundY + 5, treeSc, 0.75);
      drawPineTree(ctx, vW * 0.84 - shiftOut * 0.4, groundY + 6, treeSc * 1.05, 0.75);

      px(ctx, 0, 0, vW, 6, '#1b142c');
      px(ctx, 0, 5, vW, 2, '#4c324a');
      const swingA = Math.sin(elapsed * 1.4) * 2;
      const swingB = Math.sin(elapsed * 1.4 + 1.1) * 2;
      drawLantern(ctx, Math.round(vW * 0.13) - shiftOut * 0.5, 18, swingA, 0.22);
      drawLantern(ctx, vW - Math.round(vW * 0.13) - shiftOut * 0.5, 18, swingB, 0.22);

      if (wPorchRail > 0.02) {
        ctx.globalAlpha = wHub * wPorchRail;
        const railY = groundY + 8;
        px(ctx, 0, railY, vW, 3, '#4b3352');
        px(ctx, 0, railY + 10, vW, 2, '#36233d');
        for (let bx = 12; bx < vW; bx += 20) {
          px(ctx, bx, railY + 3, 3, 8, '#3d2845');
        }
      }
      ctx.restore();
    }

    if (wAlias > 0.02) {
      ctx.save();
      ctx.globalAlpha = wAlias;
      const pan = (1 - wAlias) * 58;
      px(ctx, 0, groundY, vW, 7, '#eef5fc');
      px(ctx, 0, groundY + 24, vW, vH - groundY, '#c5d7ea');
      for (let dx = 0; dx < vW; dx += 16) {
        const driftH = 2 + Math.round(Math.sin(dx * 0.04) * 2);
        px(ctx, dx, groundY - driftH + 2, 16, driftH, '#eef5fc');
      }

      const hx = Math.round(14 - pan * 0.8);
      const hy = Math.round(groundY - 36);
      const doorX = hx + 38;
      const pathSpan = Math.max(40, vH - groundY);
      for (let dy = 2; dy < pathSpan; dy += 5) {
        const t = dy / Math.max(1, pathSpan);
        const center = doorX + (vW * 0.5 - doorX) * Math.pow(t, 0.75) + Math.sin(t * Math.PI * 1.4) * 6;
        const halfW = Math.round(6 + t * 12);
        px(ctx, center - halfW, groundY + dy, halfW * 2, 6, '#b5c6da');
        px(ctx, center - halfW + 2, groundY + dy, halfW * 2 - 4, 6, '#c6d5e6');
      }

      drawPineTree(ctx, vW * 0.34 - pan * 0.5, groundY + 6, 0.95, 0);
      drawPineTree(ctx, vW * 0.86 + pan * 0.6, groundY + 9, 1.1, 0);

      px(ctx, hx, hy, 56, 38, '#824620');
      px(ctx, hx + 3, hy + 3, 50, 32, '#a45d2e');
      px(ctx, hx - 3, hy - 12, 62, 13, '#b53c34');
      px(ctx, hx, hy - 14, 56, 8, '#eef5fc');
      px(ctx, hx + 9, hy + 12, 12, 12, '#4a210c');
      px(ctx, hx + 11, hy + 14, 8, 8, '#ffdc75');
      px(ctx, hx + 32, hy + 14, 12, 24, '#4a210c');
      px(ctx, hx + 34, hy + 16, 8, 20, '#854a23');

      const sx = Math.round(vW * 0.68 + pan * 0.4);
      const sy = groundY + 12;
      px(ctx, sx - 5, sy - 9, 10, 9, '#eef5fd');
      px(ctx, sx - 3, sy - 16, 7, 7, '#ffffff');
      px(ctx, sx - 4, sy - 10, 8, 2, '#d13434');
      px(ctx, sx + 1, sy - 13, 2, 1, '#f28b30');
      px(ctx, sx - 3, sy - 18, 7, 2, '#2d3142');
      ctx.restore();
    }

    const roomIn = smoothstep(0.24, 0.86, wTod);
    if (roomIn > 0.01) {
      const wallW = Math.round((vW * 0.54) * roomIn);
      const wallDark = mixMultiStop([[0, '#362720'], [0.5, '#2b130e'], [1, '#24070e']], heatMood);
      const wallMid = mixMultiStop([[0, '#573d2c'], [0.5, '#4c2419'], [1, '#47101c']], heatMood);

      px(ctx, 0, 0, wallW, groundY, wallDark);
      px(ctx, vW - wallW, 0, wallW, groundY, wallDark);
      for (let py = 14; py < groundY; py += 16) {
        px(ctx, 0, py, wallW, 2, wallMid);
        px(ctx, vW - wallW, py, wallW, 2, wallMid);
      }

      const beamH = Math.round(Math.max(16, vH * 0.055) * roomIn);
      px(ctx, 0, 0, vW, beamH, '#251009');
      px(ctx, 0, beamH - 2, vW, 2, '#5c2d16');

      const ww = Math.round(vW * 0.22);
      const wh = Math.round(vH * 0.145);
      const wx = Math.round(vW * 0.06);
      const wy = Math.round(vH * 0.145);
      const cx = wx + ww + Math.max(10, Math.round(vW * 0.07));
      const cy = wy + Math.round(wh * 0.34);

      const hearthIn = smoothstep(0.44, 0.96, wTod);
      const fw = Math.round(vW * 0.33);
      const fh = Math.round(Math.min(66, vH * 0.165));
      const fx = Math.round(vW - fw - Math.max(8, vW * 0.045) + (1 - hearthIn) * 45);
      const fy = groundY - fh;
      const treeX = Math.round(vW * 0.49);
      const treeScale = Math.max(0.56, Math.min(0.82, Math.min(vW / 320, vH / 480) * 1.0));

      const winFade = smoothstep(0.55, 0.9, wTod);
      if (winFade > 0.02) {
        ctx.save();
        ctx.globalAlpha = winFade;
        const winSky = mixMultiStop([[0, '#182b57'], [0.5, '#171732'], [1, '#26081a']], heatMood);
        px(ctx, wx - 3, wy - 3, ww + 6, wh + 6, '#38190d');
        px(ctx, wx, wy, ww, wh, winSky);
        px(ctx, wx + 8, wy + 10, 2, 2, '#fff4bd');
        px(ctx, wx + ww - 14, wy + 14, 1, 1, '#fff4bd');
        drawCrescent(ctx, wx + ww - 17, wy + Math.round(wh * 0.46), 0.9, mixMultiStop([[0, '#d8f0ff'], [0.5, '#ffda88'], [1, '#ff737d']], heatMood));
        for (let sn = 0; sn < 5; sn++) {
          const sx = wx + 4 + ((sn * 13 + Math.floor(elapsed * 7)) % Math.max(8, ww - 8));
          const sy = wy + 4 + ((sn * 17 + Math.floor(elapsed * 14)) % Math.max(8, wh - 16));
          px(ctx, sx, sy, 2, 2, 'rgba(235, 246, 255, 0.7)');
        }
        if (roomAnim.windowMeteor > 0) {
          const mp = 1 - roomAnim.windowMeteor;
          px(ctx, wx + 6 + mp * (ww - 14), wy + 6 + mp * (wh - 22), 3, 2, '#fff7cf');
        }
        px(ctx, wx, wy + wh - 12, ww, 12, '#26233c');
        px(ctx, wx + Math.floor(ww / 2) - 1, wy, 2, wh, '#4a2210');
        px(ctx, wx, wy + Math.round(wh * 0.48), ww, 2, '#4a2210');
        px(ctx, wx - 4, wy + wh, ww + 8, 4, '#6e3819');

        const moonBeamAlpha = (1 - smoothstep(0, 0.6, heatMood)) * 0.14;
        if (moonBeamAlpha > 0.01) {
          const beamCol = `rgba(154, 214, 255, ${moonBeamAlpha.toFixed(2)})`;
          px(ctx, wx + 4, groundY + 4, Math.round(ww * 0.4), 9, beamCol);
          px(ctx, wx + Math.round(ww * 0.52), groundY + 4, Math.round(ww * 0.4), 9, beamCol);
        }
        ctx.restore();
        hit('window', wx, wy, ww, wh, wx+ww/2, wy+wh/2);

        ctx.save();
        ctx.globalAlpha = winFade;
        drawRoomTree(ctx, treeX, groundY + 3, treeScale, heatMood, elapsed);
        ctx.restore();
      }

      const clockIn = smoothstep(0.40, 0.92, wTod);
      if (clockIn > 0.02) {
        ctx.save();
        ctx.globalAlpha = clockIn;
        px(ctx, cx - 8, cy - 10, 16, 20, '#4e2510');
        px(ctx, cx - 6, cy - 8, 12, 16, '#6e3818');
        px(ctx, cx - 5, cy - 6, 10, 10, '#f9ebca');
        const pendSwing = Math.sin(elapsed * (roomAnim.cuckooPop > 0 ? 11 : 3.1)) * 2.5;
        px(ctx, cx - 1 + pendSwing * 0.5, cy + 4, 2, 9, '#80451b');
        px(ctx, cx - 2 + pendSwing, cy + 12, 3, 3, '#ffd45e');
        clockHandAngle += dt * (1.2 + transitVel * 24);
        px(ctx, cx, cy - 1, 1, 1, '#3b1908');
        px(ctx, cx + Math.round(Math.cos(clockHandAngle) * 3), cy - 1 + Math.round(Math.sin(clockHandAngle) * 3), 2, 2, '#3b1908');
        if (roomAnim.cuckooPop > 0) {
          const peek = Math.round(Math.sin(roomAnim.cuckooPop * Math.PI) * 4);
          px(ctx, cx - 2, cy - 14 - peek * 0.4, 5, 4, '#54b7ff');
          px(ctx, cx + 3, cy - 13 - peek * 0.4, 2, 2, '#ffd659');
        }
        ctx.restore();
        hit('clock', cx-8, cy-10, 16, 25, cx, cy-10);
      }

      if (hearthIn > 0.02) {
        ctx.save();
        ctx.globalAlpha = hearthIn;
        px(ctx, fx + 10, beamH, fw - 20, fy - beamH, mixMultiStop([[0, '#3e353d'], [0.5, '#382a31'], [1, '#2b161f']], heatMood));
        px(ctx, fx, fy, fw, fh + 2, '#4a3a41');
        px(ctx, fx + 3, fy + 3, fw - 6, fh - 4, '#5c4950');
        px(ctx, fx - 3, fy + 12, fw + 6, 5, '#6b3818');
        px(ctx, fx - 2, fy + 12, fw + 4, 2, '#9e5d2e');
        px(ctx, fx + 8, fy + 4, 3, 8, '#f8eccf');
        px(ctx, fx + 9, fy + 2 + Math.round(Math.sin(elapsed * 9) * 0.5), 2, 2, heatMood > 0.75 ? '#ff7a7a' : '#ffcf5c');
        px(ctx, fx + fw - 14, fy + 5, 3, 7, '#f8eccf');
        px(ctx, fx + fw - 13, fy + 3, 2, 2, heatMood > 0.75 ? '#ff7a7a' : '#ffcf5c');

        const openX = fx + 12;
        const openW = fw - 24;
        const openY = fy + Math.round(fh * 0.38);
        const openH = fh - Math.round(fh * 0.38) + 2;
        px(ctx, openX, openY, openW, openH, '#14090c');

        const glowPulse = (0.18 + heatMood * 0.28 + roomAnim.fireBoost * 0.18) + Math.sin(elapsed * 6.5) * 0.04;
        const roomLightWash = mixMultiStop([[0, '#ffe394'], [0.5, '#ff9842'], [1, '#ff2e58']], heatMood);
        const roomCoreWash = mixMultiStop([[0, '#fff4be'], [0.5, '#ffd466'], [1, '#ff737d']], heatMood);
        const [wr, wg, wb] = parseColorRgb(roomLightWash);
        const [cr, cg, cb] = parseColorRgb(roomCoreWash);

        const glowCx = fx + fw * 0.5;
        const glowCy = groundY - 8;
        const grad = ctx.createRadialGradient(glowCx, glowCy, 6, glowCx, glowCy, 98);
        grad.addColorStop(0, `rgba(${cr},${cg},${cb},${(glowPulse * 0.72).toFixed(2)})`);
        grad.addColorStop(0.45, `rgba(${wr},${wg},${wb},${(glowPulse * 0.44).toFixed(2)})`);
        grad.addColorStop(1, `rgba(${wr},${wg},${wb},0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, glowCy - 98, vW, 196);

        const fireScale = 0.72 + heatMood * 0.6 + roomAnim.fireBoost * 0.32;
        const flickerA = Math.sin(elapsed * 11.2) * (2 + heatMood * 1.5);
        const flickerB = Math.cos(elapsed * 15.1) * 2;
        const outerFlameCol = mixMultiStop([[0, '#e87c2c'], [0.5, '#d93829'], [1, '#d91644']], heatMood);
        const midFlameCol = mixMultiStop([[0, '#ffc845'], [0.5, '#ff902b'], [1, '#ff4d4d']], heatMood);
        const baseY = fy + fh - 5;
        px(ctx, openX + 4, baseY, openW - 8, 5, '#4c2212');
        px(ctx, openX + 8, baseY + 1, Math.max(8, openW - 16), 2, heatMood > 0.7 ? '#ff3b5c' : '#ff6e26');
        px(ctx, openX + 6, baseY - Math.round(22 * fireScale - flickerA), Math.max(10, openW - 12), Math.round(22 * fireScale), outerFlameCol);
        px(ctx, openX + 10, baseY - Math.round(16 * fireScale - flickerB), Math.max(6, openW - 20), Math.round(16 * fireScale), midFlameCol);
        px(ctx, openX + 14, baseY - Math.round(10 * fireScale - flickerA * 0.5), Math.max(4, openW - 28), Math.round(10 * fireScale), '#fff08a');

        hit('hearth', openX, openY, openW, baseY-openY, openX+openW/2, baseY-12);
        drawRoomCat(ctx, fx - 12, groundY + 4, heatMood, elapsed);
        ctx.restore();
      }

      // Full-width ceiling pine garland swags & glowing bulbs across the top of the room
      const bulbProg = smoothstep(0.45, 0.88, wTod);
      if (bulbProg > 0.02) {
        const garlandCol = mixMultiStop([[0, '#1f4e3d'], [0.5, '#275939'], [1, '#3b2429']], heatMood);
        for (let x = 10; x < vW - 10; x += 3) {
          const sag = Math.round(Math.abs(Math.sin((x / 54) * Math.PI)) * 5);
          px(ctx, x, beamH + sag, 3, 2, garlandCol);
        }
        const step = 20;
        const totalBulbs = Math.floor((vW - 26) / step);
        for (let i = 0; i <= totalBulbs; i++) {
          const bx = 14 + i * step;
          const by = beamH + 2 + Math.round(Math.abs(Math.sin((bx / 54) * Math.PI)) * 5);
          const lit = bulbProg > i / Math.max(1, totalBulbs + 1);
          const twinkle = roomAnim.celebrate > 0 ? ((Math.floor(elapsed * 8) + i) % 2 === 0) : true;
          const bulbCol = heatMood < 0.3
            ? (i % 2 ? '#fff4b8' : '#b3e8ff')
            : heatMood < 0.75
              ? (i % 2 ? '#ffe37c' : '#ff9848')
              : (i % 2 ? '#ff4a68' : '#ffbe58');
          const haloCol = heatMood < 0.3
            ? 'rgba(255, 240, 175, 0.22)'
            : heatMood < 0.75
              ? 'rgba(255, 194, 92, 0.26)'
              : 'rgba(255, 64, 96, 0.34)';
          px(ctx, bx, by, 2, 3, lit && twinkle ? bulbCol : '#4a3022');
          if (lit && twinkle) px(ctx, bx - 2, by - 2, 6, 7, haloCol);
        }
      }

      if (winFade > 0.1) {
        ctx.save();
        ctx.globalAlpha = winFade;
        drawRoomPlayers(ctx, treeX, fx, groundY, wTod, elapsed);
        ctx.restore();
      }

      const upperMoodWash = mixMultiStop([[0, '#8ecaff'], [0.5, '#ff9842'], [1, '#ff1f52']], heatMood);
      const [ur, ug, ub] = parseColorRgb(upperMoodWash);
      const wallGlowAlpha = (0.08 + heatMood * 0.18) * hearthIn;
      px(ctx, 0, beamH, vW, groundY - beamH, `rgba(${ur},${ug},${ub},${wallGlowAlpha.toFixed(2)})`);
    }

    if (wLake > 0.01) {
      drawLakesideWorld(ctx, vW, vH, dt, elapsed, reduceMotion, heatMood, smoothstep(0.05, 0.92, wLake));
    }

    const emberDir = 1 - smoothstep(0.15, 0.75, sNorm) * 2;
    const speedScale = Math.max(0.25, Math.abs(emberDir) * (1 + transitVel * 1.4));
    if (!reduceMotion) for (const m of MOTES) {
      if (!reduceMotion) {
        m.y += m.speed * emberDir * speedScale * dt;
        m.x += Math.sin(elapsed * 1.6 + m.phase) * 0.018 * dt;
        if (m.y > 1.02) { m.y = -0.02; m.x = Math.random(); }
        if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      }
      const col = wAlias > 0.35
        ? mixColor('#ffd468', '#ffffff', smoothstep(0.35, 0.9, wAlias), 0.84)
        : wTod > 0.35
          ? mixColor('#ffd468', mixMultiStop([[0, '#ffd470'], [0.5, '#ff8a38'], [1, '#ff3b68']], heatMood), smoothstep(0.35, 0.9, wTod), 0.9)
          : `rgba(255, 224, 134, ${(0.38 + 0.45 * Math.sin(elapsed * 2.2 + m.phase)).toFixed(2)})`;
      px(ctx, m.x * vW, m.y * vH, m.size, m.size, col);
    }
  }

  function normalizeTarget(input) {
    if (input && typeof input === 'object') {
      return {
        x: Math.max(-1, Math.min(1, Number(input.x) || 0)),
        y: Math.max(0, Math.min(1, Number(input.y) || 0))
      };
    }
    const n = Number(input) || 0;
    if (n >= 1.5) return { x: 0, y: 1 };
    return { x: Math.max(-1, Math.min(1, n)), y: 0 };
  }

  return {
    isAliasSettled() {
      return !world.active && world.pos <= -0.999 && world.y <= 0.001;
    },
    getWorldPos() {
      return { x: world.pos, y: world.y };
    },
    transitionTo(targetInput, durationMs = 0, onArrive = null) {
      const next = normalizeTarget(targetInput);
      hitboxes.length=0;
      jumpedPlayer=null;
      const dist = Math.hypot(world.pos - next.x, world.y - next.y);
      if (!durationMs || dist < 0.01) {
        world.pos = next.x;
        world.y = next.y;
        world.from = next.x;
        world.fromY = next.y;
        world.target = next.x;
        world.targetY = next.y;
        world.active = false;
        world.onArrive = null;
        if (typeof onArrive === 'function') onArrive();
        return;
      }
      world.from = world.pos;
      world.fromY = world.y;
      world.target = next.x;
      world.targetY = next.y;
      world.elapsedMs = 0;
      world.durationMs = durationMs;
      world.active = true;
      world.onArrive = onArrive;
    },
    setHeatMood(heat) {
      mood.heatTarget = heat === 'chill' ? 0 : heat === 'hot' ? 1 : 0.5;
    },
    setTodState(next = {}) {
      if (next.screen !== undefined) tod.screen = next.screen;
      if (Array.isArray(next.players)) tod.players = next.players;
      if (Number.isInteger(next.chosenIdx)) tod.chosenIdx = next.chosenIdx;
      if (next.spinning !== undefined) tod.spinning = Boolean(next.spinning);
      if (next.promptKind !== undefined) tod.promptKind = next.promptKind;
      if (Number.isInteger(next.handsCount)) never.handsCount = Math.max(0, next.handsCount);
      if (next.victimId !== undefined) never.victimId = String(next.victimId || '');
      if (next.neverVibe !== undefined) never.vibe = next.neverVibe;
    },
    triggerAnim(name, amount = 1) {
      if (name === 'playerJump') jumpedPlayer = null;
      if (name in roomAnim) roomAnim[name] = Math.max(roomAnim[name], amount);
    },
    advanceTimers,
    drawWorld,
    interactAtVirtual(vx, vy, vW, vH, onToast) {
      if (world.active || (world.pos < 0.5 && world.y < 0.5)) return null;
      for (let i = hitboxes.length - 1; i >= 0; i--) {
        const hb = hitboxes[i];
        if (contains(hb, vx, vy)) {
          const ax = hb.ax, ay = hb.ay;
          if (hb.id === 'water') {
            roomAnim.fishJump = 1;
            spawnParticles?.(ax, ay, 'frost', 16);
            spawnBubble?.(ax, ay, 'note');
          } else if (hb.id === 'campfire') {
            roomAnim.fireBoost = 1;
            spawnParticles?.(ax, ay, 'gold', 22);
          } else if (hb.id === 'sky') {
            roomAnim.lakeMeteor = 1;
            spawnParticles?.(ax, ay, 'gold', 12);
            spawnBubble?.(ax, ay, 'star');
          } else if (hb.id === 'radio') {
            roomAnim.radioBounce = 1;
            spawnParticles?.(ax, ay, 'gold', 12);
            spawnBubble?.(ax, ay, 'note');
          } else if (hb.id === 'tree') {
            roomAnim.treeShake = 1;
            spawnParticles?.(ax, ay, 'gold', 20);
            spawnBubble?.(ax, ay, 'star');
          } else if (hb.id === 'gifts') {
            roomAnim.giftsBounce = 1;
            spawnParticles?.(ax, ay, 'frost', 18);
            spawnBubble?.(ax, ay, 'star');
            onToast?.(GIFT_QUIPS[giftQuipIdx % GIFT_QUIPS.length]);
            giftQuipIdx++;
          } else if (hb.id === 'cat') {
            roomAnim.catMood = 1;
            spawnParticles?.(ax, ay, 'coral', 12);
            spawnBubble?.(ax, ay, 'heart');
          } else if (hb.id === 'clock') {
            roomAnim.cuckooPop = 1;
            spawnParticles?.(ax, ay, 'gold', 10);
            spawnBubble?.(ax, ay, 'note');
          } else if (hb.id === 'window') {
            roomAnim.windowMeteor = 1;
            spawnParticles?.(ax, ay, 'frost', 14);
          } else if (hb.id === 'hearth') {
            roomAnim.fireBoost = 1;
            spawnParticles?.(ax, ay, mood.heatMood > 0.75 ? 'coral' : 'gold', 20);
          } else if (hb.id.startsWith('player-')) {
            roomAnim.playerJump = 1;
            jumpedPlayer = Number(hb.id.slice(7));
            spawnParticles?.(ax, ay, 'gold', 12);
            spawnBubble?.(ax, ay, 'heart');
          }
          return hb.id;
        }
      }
      return null;
    }
  };
}
