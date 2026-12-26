import { createUnifySceneEngine, paintAliasPath } from './unify-scene.js?v=101';
import { WINTER_EDITION } from '../services/season.js?v=97';

/**
 * Live 2D Pixel Winter World & Unify 3-World Transition Canvas:
 * - Crisp `imageSmoothingEnabled = false` virtual pixel canvas
 * - Seamless horizontal world camera between Alias (-1), Unify Hub (0), and Truth or Dare Hearth (+1)
 * - Dynamic game reactivity: active team particle bursts, urgent blizzard (<10s), time freeze frost
 * - Interactive tap surprises with Stardew pixel emote bubbles (heart / note / star)
 */
export function createWinterCanvas(canvas, fxCanvas = null) {
  const noop = {
    setScene() {},
    settleStartupScene() {},
    setStaticBackdrop() {},
    setSceneRoute() {},
    setWorldPos() {},
    getWorldPos() { return { x: 0, y: 0 }; },
    setHeatMood() {},
    setTodState() {},
    triggerRoomAnim() {},
    setTeamColor() {},
    setUrgent() {},
    burstAt() {},
    triggerTimeFreeze() {},
    burstCelebration() {},
    interactAt() { return null; },
    destroy() {}
  };
  if (!canvas) return noop;
  let ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return noop;
  const fxCtx = fxCanvas ? fxCanvas.getContext('2d', { alpha: true }) : null;

  const systemMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduceMotion = () => systemMotion?.matches || document.documentElement.dataset.calmMotion === 'true';
  const isLightTheme = () => document.documentElement.dataset.theme === 'light';

  let vW = 240;
  let vH = 520;
  let screenW = 360;
  let screenH = 800;
  let staticBackdrop = false;
  let sceneRoute = null;
  let frameDt=0,frameLight=false;
  let rafId = 0;
  let running = false;
  let scene = 'home';
  let teamColorHex = '#ffe16b';
  let isUrgent = false;
  let lastTime = performance.now();
  let elapsed = 0;
  let celebrationEnd = 0;
  let freezeFlash = 0;
  let treeFlashTimer = 0;
  let snowmanHopVel = 0;
  let snowmanHopY = 0;
  let roofBounce = 0;
  let owlFlutter = 0;
  let catJumpVel = 0;
  let catJumpY = 0;

  // Scripted 2D camera spring state
  const cam = { x: 0, y: 0, zoom: 1.0, tx: 0, ty: 0, tzoom: 1.0 };

  const CLOUD_PRESETS = [
    { x: 18, y: 112, w: 54, speed: 3.2 },
    { x: 146, y: 84, w: 68, speed: 2.3 },
    { x: 82, y: 150, w: 46, speed: 4.1 },
    { x: 210, y: 126, w: 42, speed: 2.8 }
  ];

  const BIRDS = [
    { x: -12, y: 156, speed: 14, phase: 0 },
    { x: -24, y: 163, speed: 14, phase: 0.7 },
    { x: -32, y: 154, speed: 14, phase: 1.3 }
  ];

  const STARS = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 47 + 19) % 256,
    y: (i * 31 + 11) % 175,
    phase: i * 0.9,
    bright: i % 3 === 0
  }));

  const SNOW = Array.from({ length: 76 }, (_, i) => ({
    x: ((i * 73) % 280) / 280,
    y: ((i * 137) % 600) / 600,
    depth: i % 3 === 0 ? 2 : 1,
    vy: 0.032 + (i % 5) * 0.011,
    phase: i * 0.7
  }));

  const FIREFLIES = Array.from({ length: 12 }, (_, i) => ({
    bx: 0.56 + (i % 6) * 0.06,
    by: 0.56 + Math.floor(i / 6) * 0.08,
    phase: i * 1.15,
    speed: 0.7 + (i % 3) * 0.35
  }));

  const smokePuffs = [];
  let smokeTimer = 0;
  const particles = [];
  const fireworks = [];
  const bubbles = [];
  let fwCooldown = 0.25;
  let meteorCooldown = 4.5;
  let meteor = null;

  // Hitboxes updated in virtual coords on draw for interactive taps
  const hitZones = {
    cabin: { x: 0, y: 0, w: 0, h: 0 },
    tree: { x: 0, y: 0, w: 0, h: 0 },
    snowman: { x: 0, y: 0, w: 0, h: 0 },
    cat: { x: 0, y: 0, w: 0, h: 0 },
    owl: { x: 0, y: 0, w: 0, h: 0 }
  };

  function pxRect(x, y, w, h, color, target = ctx) {
    target.fillStyle = color;
    target.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  let hitFrame = null;
  function resize() {
    hitFrame = null;
    bubbles.length = 0;
    particles.length = 0;
    screenW = Math.max(1, window.innerWidth);
    const pinnedHeight = Number.parseFloat(window.document?.documentElement?.style.getPropertyValue('--roster-frame'));
    screenH = Math.max(1, pinnedHeight || window.innerHeight);
    const scale = Math.max(1.5, Math.min(screenW, screenH) / 192);
    vW = Math.max(170, Math.min(340, Math.round(screenW / scale)));
    const rawVH = Math.round((vW * screenH) / screenW);
    if (rawVH < 320) {
      // Avoid horizontal stretch on wide/compact viewports where minimum height kicks in
      vH = 320;
      vW = Math.max(170, Math.min(420, Math.round((vH * screenW) / screenH)));
    } else {
      vH = rawVH;
    }
    canvas.width = vW;
    canvas.height = vH;
    ctx.imageSmoothingEnabled = false;
    if (fxCanvas && fxCtx) {
      fxCanvas.width = vW;
      fxCanvas.height = vH;
      fxCtx.imageSmoothingEnabled = false;
    }
  }

  function updateCameraTargets() {
    switch (scene) {
      case 'home':
        cam.tx = 0; cam.ty = 0; cam.tzoom = 1.0;
        break;
      case 'setup':
        cam.tx = 6; cam.ty = -14; cam.tzoom = 1.04;
        break;
      case 'stats':
        cam.tx = -6; cam.ty = -10; cam.tzoom = 1.04;
        break;
      case 'words':
        cam.tx = 8; cam.ty = -12; cam.tzoom = 1.04;
        break;
      case 'handoff':
      case 'suddenHandoff':
        cam.tx = -8; cam.ty = -16; cam.tzoom = 1.07;
        break;
      case 'countdown':
        cam.tx = 0; cam.ty = -22; cam.tzoom = 1.15;
        break;
      case 'playing':
      case 'suddenWord':
        cam.tx = 0; cam.ty = -26; cam.tzoom = isUrgent ? 1.16 : 1.12;
        break;
      case 'finished':
      case 'roundFinished':
      case 'roundResult':
      case 'drawFinished':
        cam.tx = 0; cam.ty = 48; cam.tzoom = 0.96;
        break;
      default:
        cam.tx = 0; cam.ty = -8; cam.tzoom = 1.02;
    }
  }

  function spawnPixelParticles(vx, vy, tone = 'gold', count = 16) {
    if (reduceMotion()) return;
    const palettes = {
      gold: ['#ffe16b', '#fff5b8', '#eba84c', '#ffffff'],
      frost: ['#aee4ff', '#ffffff', '#7bc4eb', '#dceeff'],
      coral: ['#ff7a70', '#ffb86c', '#ffd6a5', '#ffffff'],
      win: ['#ffe16b', '#ff6b72', '#7ce8d0', '#9ef08a', '#ffffff'],
      team: [teamColorHex || '#ffe16b', '#ffe16b', '#ffffff', '#fff2b2']
    };
    const pal = palettes[tone] || palettes.gold;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 68;
      particles.push({
        x: vx + (Math.random() - 0.5) * 8,
        y: vy + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 16,
        size: Math.random() < 0.45 ? 2 : 1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        color: pal[i % pal.length]
      });
    }
  }

  function spawnBubble(vx, vy, kind = 'heart') {
    if (reduceMotion()) return;
    bubbles.push({
      x: Math.round(vx),
      y: Math.round(vy),
      kind,
      life: 0,
      maxLife: 1.35
    });
  }

  const unify = createUnifySceneEngine({
    spawnParticles: spawnPixelParticles,
    spawnBubble
  });

  function launchFirework(xFrac = null) {
    if (reduceMotion()) return;
    const pal = ['#ffe16b', '#ff6b72', '#7ce8d0', '#8ef58a', teamColorHex][Math.floor(Math.random() * 5)];
    fireworks.push({
      x: (xFrac ?? (0.12 + Math.random() * 0.76)) * vW,
      y: vH * 0.76,
      targetY: vH * (0.10 + Math.random() * 0.28),
      vy: -(115 + Math.random() * 45),
      color: pal
    });
  }

  function drawSkyAndAurora(dt, light,paintBands=true,starsOnly=false) {
    const skyBands = light
      ? ['#4d7cc4', '#6393d4', '#7eace6', '#9fc4ef', '#bfdcf7', '#ddecfb']
      : ['#162142', '#1f2f59', '#2b4073', '#3c558d', '#5772a9', '#81a2d2'];
    const bandH = Math.ceil((vH * 0.72) / skyBands.length);
    if(paintBands)for (let i = 0; i < skyBands.length; i++) {
      const by = i * bandH;
      pxRect(0, by, vW, bandH + 2, skyBands[i]);
      if (i > 0) {
        for (let dx = 0; dx < vW; dx += 2) {
          pxRect(dx + (i % 2), by, 1, 2, skyBands[i - 1]);
        }
      }
    }

    const homeNight = scene === 'home' && !light;
    const celestialX = Math.round(vW * (homeNight ? 0.86 : 0.80) + cam.x * 0.08);
    const celestialY = Math.round(vH * (homeNight ? 0.30 : scene === 'home' ? 0.27 : 0.13) + cam.y * 0.08);

    if (light) {
      if(starsOnly)return;
      // Bright winter pixel sun in morning sky
      pxRect(celestialX - 10, celestialY - 10, 20, 20, 'rgba(255, 240, 148, 0.25)');
      pxRect(celestialX - 7, celestialY - 7, 14, 14, 'rgba(255, 232, 118, 0.45)');
      pxRect(celestialX - 5, celestialY - 5, 10, 10, '#ffe066');
      pxRect(celestialX - 3, celestialY - 4, 6, 8, '#fff4b2');
      pxRect(celestialX - 2, celestialY - 2, 4, 4, '#fffbe6');
    } else {
      // Twinkling night stars
      for (const s of STARS) {
        const sx = (s.x / 256) * vW;
        const sy = (s.y / 520) * vH + cam.y * 0.12;
        // Leave the plaque and the ribbon a quieter pocket of sky.
        if (homeNight && sy > vH * 0.105 && sy < vH * 0.25 && s.phase % 2 < 1) continue;
        const pulse = Math.sin(elapsed * 2.1 + s.phase);
        if (pulse < -0.55) continue;
        pxRect(sx, sy, s.bright ? 2 : 1, s.bright ? 2 : 1, s.bright ? '#fff6bd' : '#e6f2ff');
        if (s.bright && pulse > 0.45) {
          pxRect(sx - 2, sy, 6, 1, 'rgba(255,246,189,0.4)');
          pxRect(sx, sy - 2, 1, 5, 'rgba(255,246,189,0.4)');
        }
      }

      if(starsOnly)return;
      // Pixel crescent moon with warm aura
      pxRect(celestialX - 8, celestialY - 8, 16, 16, 'rgba(255, 244, 184, 0.14)');
      pxRect(celestialX - 5, celestialY - 5, 10, 10, '#ffe88a');
      pxRect(celestialX - 4, celestialY - 6, 8, 12, '#fff5b8');
      pxRect(celestialX - 6, celestialY - 4, 12, 8, '#fff5b8');
      // Cutout shadow circle shifted up-right in upper sky band shade to form crescent
      pxRect(celestialX - 1, celestialY - 6, 8, 8, skyBands[0]);
      pxRect(celestialX + 1, celestialY - 7, 6, 9, skyBands[1]);

      // Waving pixel aurora curtain
      const ribbonStart = Math.round(vW * (homeNight ? 0.08 : 0.12) + cam.x * 0.14);
      const cols = homeNight ? Math.max(24, Math.round(vW * .64 / 3)) : 24;
      const colW = homeNight ? 3 : Math.max(3, Math.round((vW * 0.76) / cols));
      // On Alias home, show the aurora BELOW the wooden plaque, not behind it.
      const baseY = Math.round(vH * (homeNight ? 0.265 : 0.15) + cam.y * 0.16);
      for (let i = 0; i < cols; i++) {
        const wave = Math.sin(elapsed * 0.85 + i * 0.42);
        const cx = ribbonStart + i * colW;
        const cy = baseY + Math.round(wave * (homeNight ? 8 : 6));
        const ch = 8 + Math.round((Math.cos(elapsed * 1.1 + i * 0.55) + 1) * 4);
        const fade = homeNight ? Math.sin(Math.PI * (i + 1) / (cols + 1)) : 1;
        const alpha = (homeNight ? 0.12 + fade * .24 : 0.08 + ((Math.sin(elapsed * 1.4 + i * 0.35) + 1) * 0.055)) * fade;
        const width = homeNight ? colW : colW - 1;
        pxRect(cx, cy, width, ch, `rgba(116, 236, 206, ${alpha.toFixed(2)})`);
        pxRect(cx, cy + 2, width, Math.max(3, ch - 4), `rgba(156, 248, 224, ${(alpha * 0.85).toFixed(2)})`);
      }

      // Occasional pixel shooting star across the night sky
      if (!reduceMotion()) {
        if (!meteor) {
          meteorCooldown -= dt;
          if (meteorCooldown <= 0) {
            meteor = {
              x: vW * (0.2 + Math.random() * 0.35),
              y: vH * (0.06 + Math.random() * 0.12),
              vx: 115 + Math.random() * 45,
              vy: 42 + Math.random() * 18,
              life: 0,
              maxLife: 0.72
            };
            meteorCooldown = 7 + Math.random() * 6;
          }
        } else {
          meteor.life += dt;
          meteor.x += meteor.vx * dt;
          meteor.y += meteor.vy * dt;
          const fade = Math.max(0, 1 - meteor.life / meteor.maxLife);
          pxRect(meteor.x, meteor.y, 2, 2, `rgba(255, 247, 194, ${fade.toFixed(2)})`);
          pxRect(meteor.x - 3, meteor.y - 1, 2, 1, `rgba(218, 242, 255, ${(fade * 0.7).toFixed(2)})`);
          pxRect(meteor.x - 6, meteor.y - 2, 2, 1, `rgba(182, 224, 255, ${(fade * 0.4).toFixed(2)})`);
          if (meteor.life >= meteor.maxLife) meteor = null;
        }
      }
    }
  }

  function drawCloudsAndBirds(dt, light) {
    const cMain = light ? '#f8fbff' : '#cfe3f6';
    const cTop = light ? '#ffffff' : '#eef6fd';
    const cShade = light ? '#bed5f0' : '#9ab8dc';
    for (const [index, cl] of CLOUD_PRESETS.entries()) {
      if (!reduceMotion()) cl.x += cl.speed * dt;
      if (cl.x > vW + 24) cl.x = -cl.w - 14;
      const cx = cl.x + cam.x * 0.22;
      const quietHome = scene === 'home' && !light;
      if (quietHome && index % 2) continue;
      const cy = (quietHome ? 0.325 + index * 0.012 : cl.y / 520) * vH + cam.y * 0.22;
      pxRect(cx, cy + 4, cl.w, 7, quietHome ? '#7183a5' : cShade);
      pxRect(cx + 3, cy + 2, cl.w - 6, 8, quietHome ? '#94aec8' : cMain);
      pxRect(cx + 8, cy - 1, cl.w - 16, 5, quietHome ? '#b5cbe0' : cTop);
    }

    const birdCol = light ? '#344c7a' : '#202d50';
    for (const b of BIRDS) {
      if (!reduceMotion()) b.x += b.speed * dt;
      if (b.x > vW + 40) b.x = -40;
      const bx = b.x + cam.x * 0.3;
      const by = (b.y / 520) * vH + Math.sin(elapsed * 2 + b.phase) * 2.5 + cam.y * 0.3;
      const wingUp = Math.sin(elapsed * 8 + b.phase) > 0;
      pxRect(bx, by, 3, 1, birdCol);
      pxRect(bx + 3, wingUp ? by - 1 : by + 1, 2, 1, birdCol);
      pxRect(bx - 2, wingUp ? by - 1 : by + 1, 2, 1, birdCol);
    }
  }

  function drawMountains(groundY, light) {
    const peaks = [
      [0.14, 0.40, 0.26],
      [0.42, 0.36, 0.30],
      [0.72, 0.39, 0.27],
      [0.95, 0.37, 0.25]
    ];
    const shade = light ? '#6b85b3' : '#36476d';
    const lit = light ? '#88a4d2' : '#4d618c';
    const snowA = light ? '#edf6fe' : '#dce9f7';
    const snowB = '#ffffff';
    for (const [fx, fy, fw] of peaks) {
      const px = fx * vW + cam.x * 0.42;
      const py = fy * vH + cam.y * 0.45;
      const ph = Math.max(40, groundY - py + 12);
      const halfW = Math.round(fw * vW);
      const snowCut = Math.round(ph * 0.28);
      for (let dy = 0; dy < ph; dy++) {
        const w = Math.floor((dy / ph) * halfW);
        pxRect(px - w, py + dy, w, 1, dy < snowCut ? snowA : shade);
        pxRect(px, py + dy, Math.max(1, Math.floor(w * 0.9)), 1, dy < snowCut ? snowB : lit);
      }
    }
  }

  function drawPine(px, py, sc = 1, festive = false, light = false) {
    pxRect(px - 2 * sc, py - 4 * sc, 5 * sc, 7 * sc, '#4a2611');
    for (let t = 0; t < 5; t++) {
      const half = (10 - t * 2) * sc;
      const ty = py - (10 + t * 6.5) * sc;
      pxRect(px - half, ty, half * 2, 6.5 * sc, '#184426');
      pxRect(px - half + sc, ty, half * 2 - 2 * sc, 4.5 * sc, '#296b3b');
      pxRect(px - half + sc, ty, Math.max(3, Math.floor(half * 0.85)), 2 * sc, '#eef5fc');
      pxRect(px + sc, ty + sc, Math.max(2, Math.floor(half * 0.5)), 2 * sc, '#cee0f2');
    }
    if (!festive) return;

    const palette = ['#ff595e', '#ffe16b', '#62d67c', '#5bc0eb', '#ff9a52'];
    const blinkRate = treeFlashTimer > 0 ? 7 : isUrgent ? 4.2 : 1.6;
    const phaseShift = Math.floor(elapsed * blinkRate);
    const bulbs = [
      [-9, -12], [6, -14], [-3, -20], [5, -22], [-6, -28], [3, -29], [0, -35], [-4, -16]
    ];
    for (let i = 0; i < bulbs.length; i++) {
      const [lx, ly] = bulbs[i];
      const col = palette[(i + phaseShift) % palette.length];
      const on = ((i + phaseShift) % 3) !== 0 || treeFlashTimer > 0;
      pxRect(px + lx * sc, py + ly * sc, 2.5 * sc, 2.5 * sc, on ? col : '#1d4f2b');
      if (on) pxRect(px + lx * sc + sc * 0.4, py + ly * sc + sc * 0.4, sc, sc, '#ffffff');
    }

    const starJitter = isUrgent ? Math.sin(elapsed * 26) * 1.2 : 0;
    const aura = (light ? 0.16 : 0.25) + Math.sin(elapsed * 3) * 0.08 + (treeFlashTimer > 0 ? 0.22 : 0);
    pxRect(px - 6 * sc + starJitter, py - 47 * sc, 12 * sc, 12 * sc, `rgba(255,225,107,${aura.toFixed(2)})`);
    pxRect(px - 2.5 * sc + starJitter, py - 43 * sc, 5 * sc, 5 * sc, '#ffe16b');
    pxRect(px - 1 * sc + starJitter, py - 46 * sc, 2 * sc, 11 * sc, '#fff9d6');
    pxRect(px - 4.5 * sc + starJitter, py - 41.5 * sc, 9 * sc, 2 * sc, '#fff9d6');
  }

  function drawFenceRow(startX, y, count, gap = 14) {
    pxRect(startX, y + 3, (count - 1) * gap + 5, 2, '#6d3917');
    pxRect(startX, y + 7, (count - 1) * gap + 5, 2, '#5a2d10');
    for (let i = 0; i < count; i++) {
      const fx = startX + i * gap;
      pxRect(fx, y, 4, 12, '#8b4d24');
      pxRect(fx + 1, y + 1, 2, 10, '#a86434');
      pxRect(fx - 1, y - 1, 6, 3, '#eef6fd');
    }
  }

  function drawLantern(lx, y, light) {
    pxRect(lx, y, 3, 27, '#4a2611');
    pxRect(lx - 2, y - 1, 7, 2, '#2d1508');
    pxRect(lx - 3, y - 6, 9, 6, isUrgent ? '#ffd384' : '#fff2b2');
    pxRect(lx - 2, y - 7, 7, 2, '#3d1c0a');
    if (!light) {
      const glow = isUrgent ? 'rgba(255,148,108,0.28)' : 'rgba(255,232,130,0.22)';
      pxRect(lx - 8, y - 9, 19, 15, glow);
    }
  }

  function morphPine(x,y,sc,light,m,festive=false){
    const l=(a,b)=>a+(b-a)*m;
    pxRect(x-2*sc,y-l(6,4)*sc,l(4,5)*sc,7*sc,'#4a2611');
    const old=[[12,-14,10],[8,-22,10],[4,-28,9],[0,-30,0],[0,-34,0]];
    for(let i=0;i<5;i++){
      const [ow,oy,oh]=old[i],half=l(ow,10-i*2)*sc,top=y+l(oy,-10-i*6.5)*sc,hh=l(oh,6.5)*sc;if(half<.5||hh<.6)continue;
      pxRect(x-half,top,half*2,hh,'#184426');pxRect(x-half+sc,top,Math.max(1,half*2-2*sc),Math.max(1,hh-2*sc),'#296b3b');
      pxRect(x-half+sc,top,Math.max(l(1,3),Math.floor(half*.85)),Math.max(1,2*sc),'#eef5fc');
      ctx.save();ctx.globalAlpha=m;pxRect(x+sc,top+sc,Math.max(2,Math.floor(half*.5)),2*sc,'#cee0f2');ctx.restore();
    }
    if(!festive)return;
    ctx.save();ctx.globalAlpha=m;
    const palette=['#ff595e','#ffe16b','#62d67c','#5bc0eb','#ff9a52'],blinkRate=treeFlashTimer>0?7:isUrgent?4.2:1.6,phaseShift=Math.floor(elapsed*blinkRate),bulbs=[[-9,-12],[6,-14],[-3,-20],[5,-22],[-6,-28],[3,-29],[0,-35],[-4,-16]];
    for(let i=0;i<bulbs.length;i++){const [lx,ly]=bulbs[i],on=((i+phaseShift)%3)!==0||treeFlashTimer>0;pxRect(x+lx*sc,y+ly*sc,2.5*sc,2.5*sc,on?palette[(i+phaseShift)%palette.length]:'#1d4f2b');if(on)pxRect(x+lx*sc+sc*.4,y+ly*sc+sc*.4,sc,sc,'#ffffff');}
    const jitter=isUrgent?Math.sin(elapsed*26)*1.2:0,aura=(light?.16:.25)+Math.sin(elapsed*3)*.08+(treeFlashTimer>0?.22:0);
    pxRect(x-6*sc+jitter,y-47*sc,12*sc,12*sc,`rgba(255,225,107,${aura.toFixed(2)})`);pxRect(x-2.5*sc+jitter,y-43*sc,5*sc,5*sc,'#ffe16b');pxRect(x-sc+jitter,y-46*sc,2*sc,11*sc,'#fff9d6');pxRect(x-4.5*sc+jitter,y-41.5*sc,9*sc,2*sc,'#fff9d6');ctx.restore();
  }
  function endpointForeground(m,groundY,pan,dt,light){
    const l=(a,b)=>a+(b-a)*m,detail=fn=>{ctx.save();ctx.globalAlpha=m;fn();ctx.restore();};
    const pX=vW*.5,hx=Math.round(l(14-pan*.8,vW*.06)),hy=Math.round(groundY+l(-36,-4)),hw=Math.round(l(56,68)),hh=Math.round(l(38,44));
    pxRect(0,groundY,vW,vH-groundY+40,'#d7e4f2');pxRect(0,groundY,vW,Math.round(l(7,8)),'#eef5fc');pxRect(0,groundY+l(24,26),vW,vH-groundY+40,'#c5d7ea');
    paintAliasPath(ctx,vW,vH,Math.round(vH*.56));
    detail(()=>{pxRect(pX-48,groundY+42,26,6,'#eef6fe');pxRect(pX-44,groundY+39,16,4,'#ffffff');pxRect(pX+24,groundY+46,28,6,'#eef6fe');pxRect(pX+30,groundY+43,16,4,'#ffffff');});
    // Same left tree and right tree acquire final positions and detail.
    morphPine(l(vW*.34-pan*.5,vW*.18),groundY+l(6,16),.95,light,m,false);
    detail(()=>{drawPine(vW*.08,groundY+12,1,false,light);drawPine(vW*.87,groundY+10,1.05,false,light);drawPine(vW*.95,groundY+18,.9,false,light);drawFenceRow(vW*.04,groundY+40,4,15);drawFenceRow(vW*.62,groundY+42,4,15);});
    detail(()=>{const sx=Math.round(pX+20),sy=Math.round(groundY+16);pxRect(sx,sy,3,14,'#5a2d10');pxRect(sx-5,sy+2,14,5,'#a86434');pxRect(sx-4,sy+3,11,3,'#c8834a');pxRect(sx-5,sy+1,14,2,'#ffffff');});
    pxRect(hx,hy,hw,hh,'#824620');pxRect(hx+3,hy+3,hw-6,hh-6,'#a45d2e');
    detail(()=>{for(let y=hy+8;y<hy+hh-4;y+=6)pxRect(hx+3,y,hw-6,1,'#6a3415');pxRect(hx+48,hy-25,10,20,'#6d4745');pxRect(hx+47,hy-27,12,3,'#eef6fd');});
    pxRect(hx-l(3,5),hy-l(12,15),hw+l(6,10),l(13,17),'#b53c34');pxRect(hx-l(0,2),hy-l(14,19),hw+l(0,4),l(8,12),'#eef5fc');detail(()=>pxRect(hx+5,hy-23,hw-10,6,'#ffffff'));
    const wx=hx+l(9,10),wy=hy+l(12,15),ww=l(12,15),w1=l(8,11);pxRect(wx,wy,ww,ww,'#4a210c');const flicker=.9+Math.sin(elapsed*5.2)*.1;pxRect(wx+2,wy+2,w1,w1,light?'#f4d987':`rgba(255,${Math.round(l(220,218))},${Math.round(l(117,115))},${l(1,flicker).toFixed(3)})`);
    const dx=hx+l(32,36),dy=hy+l(14,17);pxRect(dx,dy,l(12,15),l(24,27),'#4a210c');pxRect(dx+2,dy+2,l(8,11),l(20,23),'#854a23');
    detail(()=>{pxRect(hx+17,hy+17,1.5,11,'#6a3415');pxRect(hx+12,hy+22,11,1.5,'#6a3415');pxRect(hx+46,hy+29,2,2,'#ffe16b');if(!light)pxRect(hx+5,hy+hh,28,10,'rgba(255,214,104,.34)');const shift=Math.floor(elapsed*(isUrgent?4.2:1.8));for(let bx=hx;bx<hx+hw;bx+=8)pxRect(bx,hy+1,2,2,((Math.floor(bx/8)+shift)%2)?'#ffe16b':'#ff595e');drawLantern(Math.round(pX-24),groundY+11,light);drawLantern(Math.round(pX+26),groundY+12,light);});
    const tx=l(vW*.86+pan*.6,vW*.75),ty=groundY+l(9,38),scale=l(1.1,1.9);morphPine(tx,ty,scale,light,m,true);
    detail(()=>{pxRect(tx-24,ty-2,10,8,'#c93434');pxRect(tx-20,ty-2,2,8,'#ffe16b');pxRect(tx+16,ty,9,7,'#2e7d44');pxRect(tx+19,ty,2,7,'#ff6464');});
    const sx=l(vW*.68+pan*.4,pX-5),sy=groundY+l(12,32),sw=l(10,12),hh1=l(9,12),head=l(7,9),breathe=Math.sin(elapsed*2.2)>.6?-m:0,hatY=sy-l(18,24)+breathe+m*snowmanHopY;
    pxRect(sx-5,sy-hh1,sw,hh1,'#f2f7fc');pxRect(sx-3,sy-l(16,21)+breathe,head,head,'#ffffff');pxRect(sx-4,sy-l(10,13),l(8,10),2,'#d13434');pxRect(sx+1,sy-l(13,16)+breathe,l(2,3),1,'#f28b30');pxRect(sx-l(3,4),hatY,l(7,11),2,'#2d3142');detail(()=>{pxRect(sx-2,hatY-5,7,5,'#2d3142');if((elapsed%4.5)<=4.35){pxRect(sx-1,sy-18+breathe,1,1,'#222');pxRect(sx+2,sy-18+breathe,1,1,'#222');}});
    // The small native decorative details become visible at their final geometry.
    detail(()=>{const cx=hx+55,cy=hy+hh+catJumpY;pxRect(cx,cy-6,7,6,'#e27f32');pxRect(cx+1,cy-10,5,4,'#ea9146');pxRect(cx+1,cy-12,1,2,'#e27f32');pxRect(cx+5,cy-12,1,2,'#e27f32');if((elapsed%5.2)<4.95){pxRect(cx+2,cy-9,1,1,'#2b1305');pxRect(cx+4,cy-9,1,1,'#2b1305');}pxRect(cx+7,cy-3+(Math.sin(elapsed*3.4)>0?-1:1),3,2,'#d16a24');const ox=Math.round(vW*.62+1),oy=Math.round(groundY+41);pxRect(ox-2,oy-8,6,7,'#f5f9ff');pxRect(ox-1,oy-11,5,4,'#ffffff');pxRect(ox-1,oy-12,1,1,'#c8d6e8');pxRect(ox+3,oy-12,1,1,'#c8d6e8');pxRect(ox+1,oy-9,1,1,'#f29e2e');if((elapsed%3.8)<3.6){pxRect(ox,oy-10,1,1,'#1d2740');pxRect(ox+2,oy-10,1,1,'#1d2740');}});
    if(!light)detail(()=>{for(const f of FIREFLIES){const x=f.bx*vW+Math.sin(elapsed*f.speed+f.phase)*9,y=f.by*vH+Math.cos(elapsed*(f.speed*.8)+f.phase)*6,a=(Math.sin(elapsed*2.5+f.phase)+1)*.5;pxRect(x,y,2,2,`rgba(255,232,120,${(a*.85).toFixed(2)})`);}});
    detail(()=>{for(const flake of SNOW){if(!reduceMotion()){flake.y+=flake.vy*dt;flake.x+=Math.sin(elapsed*1.4+flake.phase)*.012*dt;if(flake.y>1.02){flake.y=-.02;flake.x=Math.random();}if(flake.x<-.02)flake.x=1.02;if(flake.x>1.02)flake.x=-.02;}pxRect(flake.x*vW,flake.y*vH,flake.depth,flake.depth,`rgba(255,255,255,${flake.depth===2?.92:.62})`);}});

  }
  let endpointPlane=null;
  function paintEndpointGroup(m,groundY,pan,weight){
    if(!endpointPlane){const canvas=document.createElement('canvas'),context=canvas.getContext('2d');endpointPlane={canvas,context};}
    const p=endpointPlane;if(!p.context){endpointForeground(m,groundY,pan,frameDt,frameLight);return;}
    if(p.canvas.width!==vW||p.canvas.height!==vH){p.canvas.width=vW;p.canvas.height=vH;}
    p.context.setTransform(1,0,0,1,0,0);p.context.globalAlpha=1;p.context.imageSmoothingEnabled=false;p.context.clearRect(0,0,vW,vH);
    const previous=ctx;ctx=p.context;try{endpointForeground(m,groundY,pan,frameDt,frameLight)}finally{ctx=previous;}
    ctx.save();ctx.globalAlpha=weight;ctx.drawImage(p.canvas,0,0);ctx.restore();
  }
  let aliasJourneyPlane=null;
  function aliasJourneyGroup(alpha,fn){
    if(alpha<=0)return;
    if(!aliasJourneyPlane){const canvas=document.createElement('canvas');aliasJourneyPlane={canvas,ctx:canvas.getContext('2d')};}
    const p=aliasJourneyPlane;
    if(!p.ctx)return;
    if(p.canvas.width!==vW||p.canvas.height!==vH){p.canvas.width=vW;p.canvas.height=vH;}
    p.ctx.setTransform(1,0,0,1,0,0);p.ctx.globalAlpha=1;p.ctx.imageSmoothingEnabled=false;p.ctx.clearRect(0,0,vW,vH);
    const previous=ctx;ctx=p.ctx;try{fn()}finally{ctx=previous;}
    ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(p.canvas,0,0);ctx.restore();
  }
  function drawAliasJourney(phase,origin,returning,hubScene){
    withHomeRender(()=>{
      const groundY=Math.round(vH*.56),light=frameLight,dt=frameDt,pX=vW*.5;
      drawSkyAndAurora(dt,light);drawCloudsAndBirds(dt,light);drawMountains(groundY,light);
      // The path and horizon never move, even as the forest opens to the village.
      pxRect(0,groundY,vW,vH-groundY+40,'#d7e4f2');
      pxRect(0,groundY,vW,8,'#eef5fc');pxRect(0,groundY+26,vW,vH-groundY+40,'#c5d7ea');
      paintAliasPath(ctx,vW,vH,groundY,pX);
      // Keep just the outermost native pine (outside the cabin and
      // Christmas tree silhouettes). Never put a persistent tree beneath
      // an arriving translucent house; the temporary forest clears first.
      drawPine(vW*.95,groundY+18,.9,false,light);
      pxRect(pX-48,groundY+42,26,6,'#eef6fe');pxRect(pX-44,groundY+39,16,4,'#ffffff');
      pxRect(pX+24,groundY+46,28,6,'#eef6fe');pxRect(pX+30,groundY+43,16,4,'#ffffff');
      aliasJourneyGroup(phase.forest,()=>{
        const walk=phase.walk,unit=Math.max(.65,Math.min(1.3,vW/196));
        // Silhouettes in the distance, then real snowy pines on opposite
        // sides at several depths. Near trees grow and pass the edges
        // subtly; the screen and central path stay stationary.
        const far=[[.055,-9,.82],[.14,-7,.9],[.25,-2,1.05],[.34,1,.65],[.66,1,.78],[.75,-1,.95],[.85,-5,.9],[.96,-8,.85]];
        for(const [x,y,sc] of far){
          const cx=vW*x+(x<.5?-1:1)*walk*2*unit,foot=groundY+y*unit;
          for(let t=0;t<5;t++){const half=(10-t*2)*sc*unit,ty=foot-(10+t*6.5)*sc*unit;pxRect(cx-half,ty,half*2,6.6*sc*unit,light?'#658c88':'#35555e');}
        }
        const trees=[
          [.055,19,1.35],[.21,17,1.20],[.34,9,.78],
          [.66,9,.82],[.81,17,1.28],[.95,21,1.42],
          [.05,61,2.4],[.23,48,1.55],[.78,54,1.7],[.95,63,2.45],
          [.015,121,3.35],[.985,127,3.55]
        ];
        for(const [x,y,scale] of trees){
          const side=x<.5?-1:1,depth=Math.min(1,y/120);
          const cx=vW*x+side*walk*(3+11*depth)*unit;
          const foot=groundY+(y+walk*(3+9*depth))*unit,sc=scale*unit*(1+walk*.16*depth);
          pxRect(cx-10*sc,foot-2,20*sc,4*sc,light?'#b8cce0':'#b1c4d7');
          drawPine(cx,foot,sc,false,light);
        }
        // Small irregular snowdrifts amplify depth without another path.
        for(const [x,y,w] of [[.28,30,7],[.73,34,8],[.16,84,12],[.85,92,10],[.20,138,12],[.79,155,14]]){
          const dx=vW*x+(x<.5?-1:1)*walk*3*unit,dy=groundY+y*unit;
          pxRect(dx-w*unit*.5,dy,w*unit,3*unit,'#eef6fe');pxRect(dx-w*unit*.3,dy-1,Math.max(3,w*.55)*unit,2*unit,'#ffffff');
        }
      });
      // Only after every temporary forest tree is gone do the native village
      // objects become visible, already at their actual settled coordinates.
      aliasJourneyGroup(phase.village,()=>drawSceneObjects(dt,groundY,light));
      for(const s of SNOW){
        if(!reduceMotion()){s.y+=s.vy*dt;s.x+=Math.sin(elapsed*1.4+s.phase)*.012*dt;if(s.y>1.02){s.y=-.02;s.x=Math.random();}if(s.x<-.02)s.x=1.02;if(s.x>1.02)s.x=-.02;}
        pxRect(s.x*vW,s.y*vH,s.depth,s.depth,`rgba(255,255,255,${s.depth===2?.92:.62})`);
      }
      // The exact selected art owns the endpoint. On the way home, give
      // the approach a soft light-led reveal: the center resolves a little
      // before the edges with broad feathering, not an iris, wipe or camera.
      // No flash; the light falls to zero before the actual hub is shown.
      if(phase.source>=1){ctx.drawImage(origin,0,0,vW,vH);}
      else if(phase.source>0&&returning){
        const q=phase.source,soft=Math.sin(Math.PI*q),cy=vH*.58;
        const radius=Math.hypot(vW*.5,Math.max(cy,vH-cy));
        if(hubScene==='cabin'||hubScene==='cafe'||hubScene==='campfire'){
          const glow=ctx.createRadialGradient(pX,cy,0,pX,cy,radius);
          glow.addColorStop(0,`rgba(255,217,152,${(.11*soft).toFixed(4)})`);
          glow.addColorStop(1,'rgba(255,217,152,0)');
          ctx.fillStyle=glow;ctx.fillRect(0,0,vW,vH);
        }
        aliasJourneyGroup(1,()=>{
          ctx.drawImage(origin,0,0,vW,vH);
          const mask=ctx.createRadialGradient(pX,cy,0,pX,cy,radius);
          const mid=Math.min(1,q+.24*soft),edge=Math.max(0,q-.22*soft);
          mask.addColorStop(0,`rgba(0,0,0,${mid})`);
          mask.addColorStop(.52,`rgba(0,0,0,${q})`);
          mask.addColorStop(1,`rgba(0,0,0,${edge})`);
          ctx.globalCompositeOperation='destination-in';ctx.fillStyle=mask;ctx.fillRect(0,0,vW,vH);
          ctx.globalCompositeOperation='source-over';
        });
      }else if(phase.source>0){ctx.save();ctx.globalAlpha=phase.source;ctx.drawImage(origin,0,0,vW,vH);ctx.restore();}
    });
  }
  function withHomeRender(fn){const saved={scene,x:cam.x,y:cam.y,zoom:cam.zoom};scene='home';cam.x=cam.y=0;cam.zoom=1;try{fn()}finally{scene=saved.scene;cam.x=saved.x;cam.y=saved.y;cam.zoom=saved.zoom;}}
  function drawBubbles(dt) {
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        bubbles.splice(i, 1);
        continue;
      }
      const progress = b.life / b.maxLife;
      const by = b.y - Math.min(14, b.life * 22);
      const bx = b.x;
      ctx.save();
      ctx.globalAlpha = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;
      pxRect(bx - 7, by - 13, 14, 11, '#3f1b08');
      pxRect(bx - 6, by - 12, 12, 9, '#fff9ea');
      pxRect(bx - 1, by - 2, 3, 2, '#fff9ea');
      pxRect(bx, by, 1, 1, '#3f1b08');
      if (b.kind === 'heart') {
        pxRect(bx - 3, by - 10, 2, 2, '#d93838');
        pxRect(bx + 1, by - 10, 2, 2, '#d93838');
        pxRect(bx - 4, by - 8, 8, 2, '#d93838');
        pxRect(bx - 2, by - 6, 4, 1, '#d93838');
        pxRect(bx - 1, by - 5, 2, 1, '#d93838');
      } else if (b.kind === 'note') {
        pxRect(bx - 2, by - 10, 5, 2, '#2e6b3e');
        pxRect(bx - 2, by - 9, 1, 4, '#2e6b3e');
        pxRect(bx + 2, by - 9, 1, 4, '#2e6b3e');
        pxRect(bx - 4, by - 6, 3, 2, '#2e6b3e');
        pxRect(bx + 0, by - 6, 3, 2, '#2e6b3e');
      } else {
        pxRect(bx, by - 11, 1, 7, '#eba84c');
        pxRect(bx - 3, by - 8, 7, 1, '#eba84c');
        pxRect(bx - 1, by - 9, 3, 3, '#ffe16b');
      }
      ctx.restore();
    }
  }

  function drawSceneObjects(dt, groundY, light) {
    const pX = vW * 0.5 + cam.x;
    pxRect(0, groundY, vW, vH - groundY + 40, '#d7e4f2');
    pxRect(0, groundY, vW, 8, '#eef5fc');
    pxRect(0, groundY + 26, vW, vH - groundY + 40, '#c5d7ea');

    paintAliasPath(ctx,vW,vH,groundY,pX);

    // Soft pixel snowbanks beside path
    pxRect(pX - 48, groundY + 42, 26, 6, '#eef6fe');
    pxRect(pX - 44, groundY + 39, 16, 4, '#ffffff');
    pxRect(pX + 24, groundY + 46, 28, 6, '#eef6fe');
    pxRect(pX + 30, groundY + 43, 16, 4, '#ffffff');

    // Background flank pines
    drawPine(vW * 0.08 + cam.x, groundY + 12, 1.0, false, light);
    drawPine(vW * 0.18 + cam.x, groundY + 16, 0.95, false, light);
    drawPine(vW * 0.87 + cam.x, groundY + 10, 1.05, false, light);
    drawPine(vW * 0.95 + cam.x, groundY + 18, 0.9, false, light);

    const isVictory = ['finished', 'roundFinished', 'roundResult', 'drawFinished'].includes(scene);
    function pineZone(x,y,sc) {
      const parts = [{x:x-2*sc,y:y-4*sc,w:5*sc,h:7*sc}, {x:x-4.5*sc,y:y-46*sc,w:9*sc,h:11*sc}];
      for(let t=0;t<5;t++){const half=(10-t*2)*sc; parts.push({x:x-half,y:y-(10+t*6.5)*sc,w:half*2,h:6.5*sc});}
      return {parts, ax:x, ay:y-41*sc};
    }
    if (isVictory) {
      drawPine(vW * 0.5 + cam.x, groundY + 26, 1.9, true, light);
      hitZones.cabin = { x: 0, y: 0, w: 0, h: 0 };
      hitZones.snowman = { x: 0, y: 0, w: 0, h: 0 };
      hitZones.cat = { x: 0, y: 0, w: 0, h: 0 };
      hitZones.owl = { x: 0, y: 0, w: 0, h: 0 };
      hitZones.tree = pineZone(vW*0.5+cam.x,groundY+26,1.9);
      return;
    }

    // Wooden Stardew fences bordering the plaza
    drawFenceRow(vW * 0.04 + cam.x, groundY + 40, 4, 15);
    drawFenceRow(vW * 0.62 + cam.x, groundY + 42, 4, 15);

    // Little wooden village signpost near bend
    const sx = Math.round(pX + 20);
    const sy = Math.round(groundY + 16);
    pxRect(sx, sy, 3, 14, '#5a2d10');
    pxRect(sx - 5, sy + 2, 14, 5, '#a86434');
    pxRect(sx - 4, sy + 3, 11, 3, '#c8834a');
    pxRect(sx - 5, sy + 1, 14, 2, '#ffffff');

    // Cozy Stardew Cabin (left courtyard)
    const hx = Math.round(vW * 0.06 + cam.x);
    const hy = Math.round(groundY - 4 + roofBounce);
    const hw = 68;
    const hh = 44;
    pxRect(hx, hy, hw, hh, '#824620');
    pxRect(hx + 3, hy + 3, hw - 6, hh - 6, '#a45d2e');
    for (let ly = hy + 8; ly < hy + hh - 4; ly += 6) pxRect(hx + 3, ly, hw - 6, 1, '#6a3415');
    // Chimney + rising smoke puffs
    const chimX = hx + 48;
    const chimY = hy - 25;
    pxRect(chimX, chimY, 10, 20, '#6d4745');
    pxRect(chimX - 1, chimY - 2, 12, 3, '#eef6fd');

    if (!reduceMotion()) {
      smokeTimer += dt;
      if (smokeTimer >= 0.42) {
        smokeTimer = 0;
        smokePuffs.push({ x: chimX + 3 + (Math.random() - 0.5) * 2, y: chimY - 5, vx: 4 + Math.random() * 4, vy: -14 - Math.random() * 6, size: 4, life: 0 });
      }
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const p = smokePuffs[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.size = 4 + Math.floor(p.life * 3);
        const a = Math.max(0, 0.72 - p.life * 0.34);
        if (a <= 0.02) {
          smokePuffs.splice(i, 1);
          continue;
        }
        pxRect(p.x, p.y, p.size, p.size - 1, `rgba(236,245,255,${a.toFixed(2)})`);
      }
    }

    // Cabin snow gable roof
    pxRect(hx - 5, hy - 15, hw + 10, 17, '#b53c34');
    pxRect(hx - 2, hy - 19, hw + 4, 12, '#eef5fc');
    pxRect(hx + 5, hy - 23, hw - 10, 6, '#ffffff');
    // Glowing window + flicker
    const flicker = 0.9 + Math.sin(elapsed * 5.2) * 0.1;
    pxRect(hx + 10, hy + 15, 15, 15, '#4a210c');
    pxRect(hx + 12, hy + 17, 11, 11, light ? '#f4d987' : `rgba(255,218,115,${flicker.toFixed(2)})`);
    pxRect(hx + 17, hy + 17, 1.5, 11, '#6a3415');
    pxRect(hx + 12, hy + 22, 11, 1.5, '#6a3415');
    pxRect(hx + 36, hy + 17, 15, 27, '#4a210c');
    pxRect(hx + 38, hy + 19, 11, 23, '#854a23');
    pxRect(hx + 46, hy + 29, 2, 2, '#ffe16b');
    if (!light) pxRect(hx + 5, hy + hh, 28, 10, 'rgba(255, 214, 104, 0.34)');

    // Blinking cabin eaves bulbs
    const eaveShift = Math.floor(elapsed * (isUrgent ? 4.2 : 1.8));
    for (let bx = hx; bx < hx + hw; bx += 8) {
      const col = ((Math.floor(bx / 8) + eaveShift) % 2 === 0) ? '#ff595e' : '#ffe16b';
      pxRect(bx, hy + 1, 2, 2, col);
    }
    hitZones.cabin = { parts:[{x:hx,y:hy,w:hw,h:hh},{x:hx-5,y:hy-15,w:hw+10,h:17},{x:hx+5,y:hy-23,w:hw-10,h:6},{x:chimX,y:chimY-2,w:12,h:20}], ax:hx+hw/2, ay:hy-23 };

    // Ginger pixel cat curled up by cabin doorway
    const cx = hx + 55;
    const cy = Math.round(hy + hh + catJumpY);
    pxRect(cx, cy - 6, 7, 6, '#e27f32'); // body
    pxRect(cx + 1, cy - 10, 5, 4, '#ea9146'); // head
    pxRect(cx + 1, cy - 12, 1, 2, '#e27f32'); // left ear
    pxRect(cx + 5, cy - 12, 1, 2, '#e27f32'); // right ear
    if ((elapsed % 5.2) < 4.95) {
      pxRect(cx + 2, cy - 9, 1, 1, '#2b1305');
      pxRect(cx + 4, cy - 9, 1, 1, '#2b1305');
    }
    const tailWag = Math.sin(elapsed * 3.4) > 0 ? -1 : 1;
    pxRect(cx + 7, cy - 3 + tailWag, 3, 2, '#d16a24');
    hitZones.cat = { x:cx, y:cy-12,w:10,h:12,ax:cx+3,ay:cy-12 };

    // Symmetrical warm lanterns framing the village courtyard
    drawLantern(Math.round(pX - 24), groundY + 11, light);
    drawLantern(Math.round(pX + 26), groundY + 12, light);

    // Giant Winter Star Tree on right courtyard
    const tx = Math.round(vW * 0.75 + cam.x);
    const ty = Math.round(groundY + 38);
    drawPine(tx, ty, 1.9, true, light);
    if (!light) pxRect(tx - 26, ty - 2, 52, 12, 'rgba(255, 224, 112, 0.2)');
    pxRect(tx - 24, ty - 2, 10, 8, '#c93434');
    pxRect(tx - 20, ty - 2, 2, 8, '#ffe16b');
    pxRect(tx - 24, ty + 1, 10, 2, '#ffe16b');
    pxRect(tx + 16, ty, 9, 7, '#2e7d44');
    pxRect(tx + 19, ty, 2, 7, '#ff6464');
    hitZones.tree = pineZone(tx,ty,1.9);

    // Snowy owl perched on right fence post
    const ox = Math.round(vW * 0.62 + cam.x + 1);
    const oy = Math.round(groundY + 41 - (owlFlutter > 0 ? Math.abs(Math.sin(elapsed * 22)) * 3 : 0));
    pxRect(ox - 2, oy - 8, 6, 7, '#f5f9ff');
    pxRect(ox - 1, oy - 11, 5, 4, '#ffffff');
    pxRect(ox - 1, oy - 12, 1, 1, '#c8d6e8');
    pxRect(ox + 3, oy - 12, 1, 1, '#c8d6e8');
    pxRect(ox + 1, oy - 9, 1, 1, '#f29e2e'); // beak
    if ((elapsed % 3.8) < 3.6) {
      pxRect(ox, oy - 10, 1, 1, '#1d2740');
      pxRect(ox + 2, oy - 10, 1, 1, '#1d2740');
    }
    if (owlFlutter > 0 || Math.sin(elapsed * 1.1) > 0.94) {
      pxRect(ox - 4, oy - 7, 2, 4, '#dbe7f5');
      pxRect(ox + 4, oy - 7, 2, 4, '#dbe7f5');
    }
    hitZones.owl = {x:ox-4,y:oy-12,w:10,h:11,ax:ox+1,ay:oy-12};

    // Pixel Snowman with interactive bounce top hat!
    const smX = Math.round(pX - 5);
    const smY = Math.round(groundY + 32);
    const breathe = Math.sin(elapsed * 2.2) > 0.6 ? -1 : 0;
    pxRect(smX - 5, smY - 12, 12, 12, '#f2f7fc');
    pxRect(smX - 3, smY - 21 + breathe, 9, 9, '#ffffff');
    pxRect(smX - 4, smY - 13, 10, 2, '#d13434');
    const blink = (elapsed % 4.5) > 4.35;
    if (!blink) {
      pxRect(smX - 1, smY - 18 + breathe, 1, 1, '#222');
      pxRect(smX + 2, smY - 18 + breathe, 1, 1, '#222');
    }
    pxRect(smX + 1, smY - 16 + breathe, 3, 1, '#f28b30');
    const hatY = smY - 24 + breathe + snowmanHopY;
    pxRect(smX - 4, hatY, 11, 2, '#2d3142');
    pxRect(smX - 2, hatY - 5, 7, 5, '#2d3142');
    hitZones.snowman = {parts:[{x:smX-5,y:smY-12,w:12,h:12},{x:smX-3,y:smY-21+breathe,w:9,h:9},{x:smX-4,y:hatY,w:11,h:2},{x:smX-2,y:hatY-5,w:7,h:5}],ax:smX+1,ay:hatY-5};

    // Floating golden fireflies near the Winter Star tree
    if (!light) {
      for (const f of FIREFLIES) {
        const fx = f.bx * vW + Math.sin(elapsed * f.speed + f.phase) * 9 + cam.x;
        const fy = (f.by * vH) + Math.cos(elapsed * (f.speed * 0.8) + f.phase) * 6 + cam.y * 0.8;
        const a = (Math.sin(elapsed * 2.5 + f.phase) + 1) * 0.5;
        pxRect(fx, fy, 2, 2, `rgba(255,232,120,${(a * 0.85).toFixed(2)})`);
      }
    }
  }

  function captureHub(route){
    const layer=route.hubLayer,img=layer?.querySelector('img');
    const c=document.createElement('canvas');c.width=vW;c.height=vH;const g=c.getContext('2d',{alpha:false});g.imageSmoothingEnabled=false;
    if(!img?.naturalWidth||img.hidden){
      const fill=g.createLinearGradient(0,0,0,vH);fill.addColorStop(0,'#282237');fill.addColorStop(.56,'#4a3940');fill.addColorStop(1,'#28202d');g.fillStyle=fill;g.fillRect(0,0,vW,vH);return c;
    }
    const pos=getComputedStyle(img).objectPosition.split(' ').map(value=>Number.parseFloat(value)/100);
    const x=Number.isFinite(pos[0])?pos[0]:.5,y=Number.isFinite(pos[1])?pos[1]:.12;
    const paint=(el,iw,ih)=>{const k=Math.max(vW/iw,vH/ih),w=iw*k,h=ih*k;g.drawImage(el,(vW-w)*x,(vH-h)*y,w,h);};
    paint(img,img.naturalWidth,img.naturalHeight);
    for(const ambient of layer.querySelectorAll('canvas:not([hidden])'))paint(ambient,ambient.width,ambient.height);
    return c;
  }
  function drawOfficeRoute(target,route,q){
    const office=route.office;
    const g=target.createLinearGradient(0,0,0,vH);g.addColorStop(0,'#1b3032');g.addColorStop(.42,'#203a37');g.addColorStop(.80,'#1b2c29');g.addColorStop(1,'#172222');target.fillStyle=g;target.fillRect(0,0,vW,vH);
    const stripe=48*vW/screenW;for(let x=stripe-1;x<vW;x+=stripe)pxRect(x,0,1,vH,'rgba(255,255,255,.012)',target);
    const r=office?.rect,img=office?.image;
    if(r&&img?.naturalWidth){
      const x=r.x*vW,y=r.y*vH-(1-q)*10*vH/screenH,w=r.w*vW,h=r.h*vH;
      pxRect(x,y+3,w,h,'#111c1a',target);
      // Match the live SVG's centre crop on short screens, never squash it.
      // The plate contains no live weather or steam: those move below.
      const scale=Math.max(w/248,h/112),ww=248*scale,hh=112*scale,ox=x+(w-ww)/2,oy=y+(h-hh)/2;
      target.save();target.beginPath();target.rect(x,y,w,h);target.clip();
      target.imageSmoothingEnabled=true;target.drawImage(img,ox,oy,ww,hh);target.imageSmoothingEnabled=false;
      if(!reduceMotion()){
        // Weather is confined to the actual little window. In the winter
        // edition use slow, drifting square snowflakes rather than rain.
        for(let i=0;i<5;i++){
          const rx=ox+(10+i*12+(WINTER_EDITION?Math.sin(elapsed*.9+i)*2:0))*scale;
          const ry=oy+(14+(i*11+elapsed*(WINTER_EDITION?5:11))%48)*scale;
          pxRect(rx,ry,1,WINTER_EDITION?1:2,WINTER_EDITION?'rgba(234,245,255,.72)':'rgba(151,175,175,.42)',target);
        }
        const sx=ox+58*scale,sy=oy+(65-Math.floor((elapsed*3)%6))*scale;pxRect(sx,sy,1,2,'rgba(210,205,175,.32)',target);
      }
      target.restore();
    }
  }
  function step(now) {
    if (!running) return;
    // Clear effects already in flight if the preference changes mid-motion.
    if(reduceMotion()){
      particles.length=fireworks.length=bubbles.length=0;
      celebrationEnd=freezeFlash=treeFlashTimer=snowmanHopVel=snowmanHopY=roofBounce=owlFlutter=catJumpVel=catJumpY=0;
    }
    if (staticBackdrop && !particles.length && !fireworks.length && now >= celebrationEnd && freezeFlash <= 0) {
      fxCtx?.clearRect(0, 0, vW, vH);
      stop();
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    if (!reduceMotion()) elapsed += dt; // Decorative time only. Game clocks are independent.

    updateCameraTargets();
    const spring = reduceMotion() ? 1 : Math.min(1, dt * 4.5);
    cam.x += (cam.tx - cam.x) * spring;
    cam.y += (cam.ty - cam.y) * spring;
    cam.zoom += (cam.tzoom - cam.zoom) * spring;

    if (treeFlashTimer > 0) treeFlashTimer = Math.max(0, treeFlashTimer - dt);
    if (freezeFlash > 0) freezeFlash = Math.max(0, freezeFlash - dt * 1.5);
    if (roofBounce > 0) roofBounce = Math.max(0, roofBounce - dt * 12);
    if (owlFlutter > 0) owlFlutter = Math.max(0, owlFlutter - dt);

    if (snowmanHopY < 0 || snowmanHopVel !== 0) {
      snowmanHopVel += 120 * dt;
      snowmanHopY += snowmanHopVel * dt;
      if (snowmanHopY >= 0) {
        snowmanHopY = 0;
        snowmanHopVel = 0;
      }
    }
    if (catJumpY < 0 || catJumpVel !== 0) {
      catJumpVel += 130 * dt;
      catJumpY += catJumpVel * dt;
      if (catJumpY >= 0) {
        catJumpY = 0;
        catJumpVel = 0;
      }
    }

    unify.advanceTimers(dt, reduceMotion());

    const light = isLightTheme();frameDt=dt;frameLight=light;
    // Zooming out on results exposes the canvas edges. Paint the entire backing
    // store before applying camera transforms so previous frames cannot smear.
    if (!staticBackdrop) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = light ? '#4d7cc4' : '#162142';
      ctx.fillRect(0, 0, vW, vH);
      const isVictory = ['finished', 'roundFinished', 'roundResult', 'drawFinished'].includes(scene);
      if (!unify.isAliasSettled()) {
        unify.drawWorld(ctx, vW, vH, dt, elapsed, reduceMotion(), light);
        hitFrame = sceneRoute ? null : { alias: false, zoom: 1 };
        drawBubbles(dt);
      } else {
        ctx.save();
        if (cam.zoom !== 1) {
          ctx.translate(vW * 0.5, vH * 0.5);
          ctx.scale(cam.zoom, cam.zoom);
          ctx.translate(-vW * 0.5, -vH * 0.5);
        }

        drawSkyAndAurora(dt, light);
        drawCloudsAndBirds(dt, light);

        const groundRatio = isVictory ? 0.72 : scene === 'home' ? 0.56 : 0.60;
        const groundY = Math.round(vH * groundRatio + cam.y * 0.7);
        drawMountains(groundY, light);
        drawSceneObjects(dt, groundY, light);
        hitFrame = sceneRoute?null:{ alias: true, zoom: cam.zoom };

        // Two-depth pixel snow drift (accelerates smoothly during countdown or urgent final 10s)
        const stormBoost = scene === 'countdown' ? 3.2 : isUrgent ? 2.4 : 1.0;
        const windShift = scene === 'countdown' || isUrgent ? 0.045 : 0;
        for (const s of SNOW) {
          if (!reduceMotion()) {
            s.y += s.vy * stormBoost * dt;
            s.x += (Math.sin(elapsed * 1.4 + s.phase) * 0.012 + windShift) * dt;
            if (s.y > 1.02) { s.y = -0.02; s.x = Math.random(); }
            if (s.x < -0.02) s.x = 1.02;
            if (s.x > 1.02) s.x = -0.02;
          }
          const alpha = s.depth === 2 ? 0.92 : 0.62;
          pxRect(s.x * vW, s.y * vH, s.depth, s.depth, `rgba(255,255,255,${alpha})`);
        }

        drawBubbles(dt);

        ctx.restore();
      }

    }
    // Foreground pixel overlay: fireworks & answer/tap particle bursts appear ABOVE UI panels
    const overlayCtx = fxCtx || ctx;
    if (fxCtx) {
      fxCtx.clearRect(0, 0, vW, vH);
    }

    if (!reduceMotion() && now < celebrationEnd) {
      fwCooldown -= dt;
      if (fwCooldown <= 0) {
        launchFirework();
        fwCooldown = 0.45 + Math.random() * 0.55;
      }
    }
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      fw.y += fw.vy * dt;
      pxRect(fw.x, fw.y, 2, 5, '#fff8d4', overlayCtx);
      pxRect(fw.x, fw.y + 4, 1, 3, fw.color, overlayCtx);
      if (fw.y <= fw.targetY) {
        spawnPixelParticles(fw.x, fw.y, 'win', 26);
        fireworks.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 85 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      overlayCtx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      pxRect(p.x, p.y, p.size, p.size, p.color, overlayCtx);
      overlayCtx.globalAlpha = 1;
    }

    if (freezeFlash > 0) {
      overlayCtx.fillStyle = `rgba(175, 224, 255, ${(freezeFlash * 0.28).toFixed(2)})`;
      overlayCtx.fillRect(0, 0, vW, vH);
    }

    // Reduced-motion canvas is still interactive, but its picture is
    // static and needs a new frame only after an actual scene/state change.
    if(reduceMotion()){stop();return;}
    rafId = requestAnimationFrame(step);
  }

  function start() {
    if (running||document.hidden) return;
    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(step);
  }

  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  const onResize = () => {resize();start();};
  const onVisualPreference=()=>start();
  const visualObserver=typeof MutationObserver==='function'?new MutationObserver(onVisualPreference):null;
  visualObserver?.observe(document.documentElement,{attributes:true,attributeFilter:['data-calm-motion','data-theme']});
  systemMotion?.addEventListener?.('change',onVisualPreference);
  const onVis = () => (document.hidden ? stop() : start());
  window.addEventListener('resize', onResize);
  window.addEventListener('roster-frame-end',onResize);
  document.addEventListener('visibilitychange', onVis);

  resize();
  start();

  const inside = (z, x, y) => z.parts ? z.parts.some(p=>inside(p,x,y)) : z.w>0 && z.h>0 && x>=z.x && x<z.x+z.w && y>=z.y && y<z.y+z.h;
  const clearHitFrame = () => { hitFrame=null; bubbles.length=0; particles.length=0; };

  return {
    setSceneRoute(route) {
      sceneRoute=route;
      unify.setRouteContext(route?{origin:captureHub(route),anchor:route.anchor,returning:route.returning,paintAliasJourney:route.kind==='alias'?(phase,origin)=>drawAliasJourney(phase,origin,route.returning,route.hubLayer?.dataset.scene):null,paintOffice:route.office?(g,q)=>drawOfficeRoute(g,route,q):null,paintAliasSky:route.kind==='alias'?(alpha)=>withHomeRender(()=>{ctx.save();ctx.globalAlpha=alpha;drawSkyAndAurora(frameDt,frameLight,false,true);drawCloudsAndBirds(frameDt,frameLight);ctx.restore();}):null,paintAliasFinish:route.kind==='alias'?(m,groundY,pan,weight)=>withHomeRender(()=>paintEndpointGroup(m,groundY,pan,weight)):null}:null);
      clearHitFrame();start();
    },
    setStaticBackdrop(next) {
      if (staticBackdrop === next) return;
      staticBackdrop = next;
      clearHitFrame();
      if (!document.hidden) start();
    },
    settleStartupScene() {
      clearHitFrame();
      updateCameraTargets();
      cam.x = cam.tx; cam.y = cam.ty; cam.zoom = cam.tzoom;start();
    },
    setScene(nextScene) {
      const next = nextScene || 'home';
      if (next !== scene) clearHitFrame();
      if (next !== scene && !['finished', 'roundFinished', 'roundResult', 'drawFinished'].includes(next)) { fireworks.length = 0; particles.length = 0; celebrationEnd = 0; }
      if (next !== scene && ['finished', 'roundFinished', 'roundResult'].includes(next)) {
        celebrationEnd = performance.now() + 2600;
        launchFirework(0.28);
        launchFirework(0.72);
      }
      const changed=scene!==next;scene=next;if(changed)start();
    },
    setWorldPos(targetPos, durationMs = 0, onArrive = null) {
      clearHitFrame();
      unify.transitionTo(targetPos, durationMs, onArrive);start();
    },
    getWorldPos() {
      return unify.getWorldPos();
    },
    setHeatMood(heat) {
      unify.setHeatMood(heat);start();
    },
    setTodState(next) {
      unify.setTodState(next);start();
    },
    triggerRoomAnim(name, amount = 1) {
      if(!reduceMotion()){unify.triggerAnim(name, amount);start();}
    },
    setTeamColor(color) {
      if (color&&color!==teamColorHex){teamColorHex=color;start();}
    },
    setUrgent(urgent) {
      if(isUrgent!==Boolean(urgent)){isUrgent=Boolean(urgent);start();}
    },
    burstAt(normX = 0.5, normY = 0.5, tone = 'gold', count = 20) {
      if (reduceMotion()) return;
      if (!document.hidden) start();
      spawnPixelParticles(normX * vW, normY * vH, tone, count);
    },
    triggerTimeFreeze() {
      if(reduceMotion())return;
      start();freezeFlash = 1;
      spawnPixelParticles(vW * 0.5, vH * 0.36, 'frost', 28);
      spawnBubble(vW * 0.5, vH * 0.34, 'star');
    },
    burstCelebration(count = 50) {
      if (reduceMotion()) return;
      if (!document.hidden) start();
      celebrationEnd = performance.now() + 3000;
      launchFirework(0.25);
      launchFirework(0.5);
      launchFirework(0.75);
      spawnPixelParticles(vW * 0.5, vH * 0.35, 'win', Math.min(40, count));
    },
    interactAt(clientX, clientY, onToast = null) {
      if (!hitFrame || staticBackdrop || document.hidden) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height || clientX<rect.left || clientX>=rect.right || clientY<rect.top || clientY>=rect.bottom) return null;
      let vx = ((clientX - rect.left) / rect.width) * vW;
      let vy = ((clientY - rect.top) / rect.height) * vH;
      if (!hitFrame.alias) {
        if (unify.isAliasSettled()) return null;
        return unify.interactAtVirtual(vx, vy, vW, vH, onToast,reduceMotion());
      }
      if (!unify.isAliasSettled()) return null;
      const z=hitFrame.zoom, mx=vW/2, my=vH/2;
      vx=mx+(vx-mx)/z; vy=my+(vy-my)/z;
      // The foreground particle canvas is not camera-transformed; project its
      // origin back to the same visible point. Bubble canvas already has zoom.
      const activate = (id, tone, n, kind, animate) => {
        const h=hitZones[id]; if(!inside(h,vx,vy)) return null;
        if(!reduceMotion()){
          animate();start();
          spawnPixelParticles(mx+(h.ax-mx)*z,my+(h.ay-my)*z,tone,n);
          spawnBubble(h.ax,h.ay,kind);
        }
        return id;
      };
      return activate('snowman','frost',18,'heart',()=>{snowmanHopVel=-56;snowmanHopY=-1;})
        || activate('owl','frost',14,'note',()=>{owlFlutter=1.2;})
        || activate('cat','coral',12,'heart',()=>{catJumpVel=-54;catJumpY=-1;})
        || activate('tree','gold',24,'star',()=>{treeFlashTimer=1.6;})
        || activate('cabin','gold',14,'note',()=>{roofBounce=1.5;})
        || null;
    },
    destroy() {
      stop();
      visualObserver?.disconnect();
      systemMotion?.removeEventListener?.('change',onVisualPreference);
      window.removeEventListener('resize', onResize);
    window.removeEventListener('roster-frame-end',onResize);
      document.removeEventListener('visibilitychange', onVis);
    }
  };
}
