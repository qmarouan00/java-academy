/* ==========================================================================
   Living Winter Scene — Reserved Matte Snow Floor, Small Grabbable Snowman
   with Detached/Grabbable Hat + Snow Tunneling + Speech Reactions, Organic
   Radial Click-to-Crack Frosted Blocks & Unified Splash Flourish.
   - Admin-only toggle via `winterDecor` (auto Dec-Jan + Force ON/OFF/Auto).
   - Strictly behind all real content (z-index: 0); snow floor stays strictly
     inside the reserved bottom strip (--winter-floor-h) beneath all cards.
   ========================================================================== */
(function () {
  'use strict';

  var CACHE_KEY = 'academy:winter-flag';
  var ASSET_BASE = 'assets/christmas-svg/';
  var CSS_HREF = 'css/winter.css';
  var FLAKE_FILES = ['snowflake-classic.svg', 'snowflake-dots.svg', 'snowflake-diamond.svg'];

  var FROST_BUTTON_SELECTOR = '.run-btn, .btn-primary, .rv-submit, #lp-continue, .lp-reviews-link, .lp-mark, .rv-seal';
  var FROST_BLOCK_SELECTOR = '.callout-exam, .callout-tip, .callout-astuce, .corr-gate';
  var FROST_ALL_SELECTOR = FROST_BUTTON_SELECTOR + ', ' + FROST_BLOCK_SELECTOR;
  var INTERACTIVE_GUARD = 'a, button, input, textarea, select, label, summary, [role="button"], .monaco-editor, .er-card, .uml-node';

  var LINES = {
    hatReturned: ['Merci ! J’avais frais au crâne.', 'Mon chapeau ! Merci !', 'Ah, bien mieux.'],
    hatDropped:  ['Oups…', 'Hé, reviens !', 'Mon chapeau !'],
    tunnelPop:   ['Raccourci.', 'Sous-terrain.', 'Me revoilà.'],
    thrownAir:   ['Whoa !', 'Doucement !', 'Je vole !'],
    thrownLand:  ['Ça réveille…', '10/10 l’atterrissage.', 'Pfiou…'],
    pickCourse:  ['Bon cours !', 'Bon courage !'],
    runCode:     ['On compile !', 'C’est parti.']
  };

  var reducedQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var bgCanvas = null; // Plane 1 (z-index: 0): ambient sky + distant back snow ridge
  var fgCanvas = null; // Plane 3 (z-index: 32): falling snowflakes + front physics floor + snowman + hat + shards + speech
  var bgCtx = null;
  var fgCtx = null;
  var rafId = 0;
  var mounted = false;
  var scheduled = false;
  var lastTime = 0;

  var vw = 0;
  var vh = 0;
  var dpr = 1;
  var isDark = false;

  // Offscreen snow pattern caches
  var snowPattern = null;
  var backSnowPattern = null;

  // Pointer & drag state
  var pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
  var dragTarget = null; // null | 'snowman' | 'hat'
  var dragSamples = [];
  var lastGrabEnd = 0;

  // Preloaded SVG crystal sprites
  var flakeSprites = [];
  var spritesLoaded = false;

  // Scene entities
  var flakes = [];
  var puffs = [];
  var shards = [];
  var cracks = [];
  var snowNodes = [];
  var SNOW_NODE_COUNT = 112;
  var snowBaseH = 14;
  var floorStripH = 28;

  // Small, alive, grabbable & throwable snowman (~42px tall)
  var snowman = {
    x: 160,
    y: 0,
    vx: 0,
    vy: 0,
    dir: 1,
    speed: 17,
    // 'walk' | 'idle_look' | 'idle_hat' | 'grabbed' | 'thrown' | 'recover'
    // | 'seek_hat' | 'tunnel_dig' | 'tunnel_travel' | 'tunnel_pop' | 'celebrate'
    state: 'walk',
    stateTimer: 5,
    walkPhase: 0,
    hopY: 0,
    hopVy: 0,
    hopCooldown: 0,
    rot: 0,
    vrot: 0,
    hatOffset: 0,
    hatVy: 0,
    wavePhase: 0,
    phaseTimer: 0,
    sinkY: 0,
    tunnelStartX: 0,
    tunnelTargetX: 0,
    tunnelDuration: 1,
    spinScaleX: 1,
    lookX: 0,
    lookY: 0,
    scarfLag: 0,
    scaleY: 1,
    hovering: false,
    grabOffsetX: 0,
    grabOffsetY: 0,
    hatDropCooldown: 24 + Math.random() * 20
  };

  // Detached, grabbable & throwable top hat
  var hat = {
    detached: false,
    grabbed: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    vrot: 0,
    landed: false,
    grabOffsetX: 0,
    grabOffsetY: 0
  };

  // Lightweight snowman speech bubble (no full dialogue system, restrained cooldown)
  var speech = {
    text: '',
    age: 0,
    duration: 0,
    lastSpokenAt: 0,
    runCommented: false
  };

  // Frosted blocks registry
  var frostedMap = new WeakMap();
  var frostedSet = new Set();
  var domObserver = null;
  var themeObserver = null;
  var frostScanTimer = 0;

  function pickLine(key) {
    var arr = LINES[key];
    if (!arr || !arr.length) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function say(text, duration, force) {
    if (!text || prefersReducedMotion()) return;
    var now = performance.now();
    if (!force && (now - speech.lastSpokenAt) < 4200) return;
    speech.text = text;
    speech.age = 0;
    speech.duration = duration || 2.5;
    speech.lastSpokenAt = now;
  }

  function isWinterWindow() {
    var m = new Date().getMonth();
    return m === 11 || m === 0;
  }

  function prefersReducedMotion() {
    return Boolean(reducedQuery && reducedQuery.matches);
  }

  function readCachedFlag() {
    try {
      var v = sessionStorage.getItem(CACHE_KEY);
      if (v === '1') return true;
      if (v === '0') return false;
    } catch (_) {}
    return null;
  }

  function writeCachedFlag(val) {
    try { sessionStorage.setItem(CACHE_KEY, val ? '1' : '0'); } catch (_) {}
  }

  function resolveInitialEnabled() {
    var env = window.JA && window.JA.env && window.JA.env.state;
    if (env && env.probed && env.flags && typeof env.flags.winterDecor === 'boolean') {
      return env.flags.winterDecor;
    }
    var cached = readCachedFlag();
    if (cached !== null) return cached;
    return isWinterWindow();
  }

  function detectDarkTheme() {
    return document.documentElement.dataset.theme === 'dark';
  }

  function ensureStylesheet() {
    if (document.querySelector('link[data-winter-css]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = CSS_HREF;
    link.setAttribute('data-winter-css', '1');
    document.head.appendChild(link);
  }

  function preloadSprites() {
    if (spritesLoaded) return;
    spritesLoaded = true;
    for (var i = 0; i < FLAKE_FILES.length; i++) {
      var img = new Image();
      img.decoding = 'async';
      img.src = ASSET_BASE + FLAKE_FILES[i];
      flakeSprites.push(img);
    }
  }

  /* ---------------- Matte Granular Snow Pattern (No Gloss) ---------------- */
  function buildSnowPatterns(backCtx, frontCtx) {
    function makeTile(targetCtx, baseColor, speckDark, speckLight) {
      if (!targetCtx) return null;
      var tile = document.createElement('canvas');
      tile.width = 96;
      tile.height = 96;
      var tctx = tile.getContext('2d');
      tctx.fillStyle = baseColor;
      tctx.fillRect(0, 0, 96, 96);

      for (var i = 0; i < 440; i++) {
        var gx = ((i * 2654435761) >>> 0) % 96;
        var gy = ((i * 2246822519) >>> 0) % 96;
        var gs = (i % 7 === 0) ? 2 : 1;
        tctx.fillStyle = (i % 3 === 0) ? speckLight : speckDark;
        tctx.fillRect(gx, gy, gs, gs);
      }
      return targetCtx.createPattern(tile, 'repeat');
    }

    if (isDark) {
      snowPattern = makeTile(frontCtx, '#96aec8', 'rgba(66, 86, 112, 0.36)', 'rgba(212, 228, 246, 0.26)');
      backSnowPattern = makeTile(backCtx, '#23344d', 'rgba(14, 24, 40, 0.38)', 'rgba(128, 156, 190, 0.16)');
    } else {
      snowPattern = makeTile(frontCtx, '#eaf0f6', 'rgba(164, 184, 206, 0.36)', 'rgba(255, 255, 255, 0.78)');
      backSnowPattern = makeTile(backCtx, '#d7e3ef', 'rgba(142, 166, 192, 0.3)', 'rgba(255, 255, 255, 0.45)');
    }
  }

  /* ---------------- Low Matte Snow Floor Strictly Inside Reserved Strip ---------------- */
  function computeRestY(t) {
    var drift =
      Math.sin(t * Math.PI * 2.3 + 0.5) * 2.6 +
      Math.cos(t * Math.PI * 4.9 + 1.2) * 1.2;
    return vh - snowBaseH - drift;
  }

  function initSnowFloor() {
    floorStripH = vw < 640 ? 22 : 28;
    snowBaseH = vw < 640 ? 10 : 14;
    snowNodes = [];
    for (var i = 0; i < SNOW_NODE_COUNT; i++) {
      var t = i / (SNOW_NODE_COUNT - 1);
      var ry = computeRestY(t);
      snowNodes.push({ restY: ry, y: ry, vy: 0 });
    }
  }

  function getFloorCeilingY() {
    // Hard upper ceiling strictly below the content container bottom edge (vh - floorStripH)
    return vh - floorStripH + 2;
  }

  function getSnowY(x) {
    if (!snowNodes.length || vw <= 0) return vh - snowBaseH;
    var clamped = Math.max(0, Math.min(vw, x));
    var f = (clamped / vw) * (SNOW_NODE_COUNT - 1);
    var idx = Math.floor(f);
    var frac = f - idx;
    var a = snowNodes[idx];
    var b = snowNodes[Math.min(SNOW_NODE_COUNT - 1, idx + 1)];
    return a.y + (b.y - a.y) * frac;
  }

  function getSnowSlope(x) {
    return Math.atan2(getSnowY(x + 12) - getSnowY(x - 12), 24);
  }

  // Packed-snow furrow physics: presses center down + pushes slight berms on sides (capped strictly below content)
  function carveSnow(x, depthPx, radiusPx, pushDirX) {
    if (!snowNodes.length || vw <= 0) return;
    var stepX = vw / (SNOW_NODE_COUNT - 1);
    var r = radiusPx || 30;
    var outerR = r * 1.7;
    var minI = Math.max(0, Math.floor((x - outerR) / stepX));
    var maxI = Math.min(SNOW_NODE_COUNT - 1, Math.ceil((x + outerR) / stepX));
    var maxDip = vh - 2;
    var minRise = getFloorCeilingY();
    var bias = Math.max(-1, Math.min(1, (pushDirX || 0) * 0.08));

    for (var i = minI; i <= maxI; i++) {
      var dx = i * stepX - x;
      var adx = Math.abs(dx);
      if (adx >= outerR) continue;
      var n = snowNodes[i];
      if (adx < r) {
        var k = Math.cos((adx / r) * Math.PI * 0.5);
        var impulse = depthPx * k * k;
        n.vy += impulse * 2.8;
        n.y = Math.min(maxDip, n.y + impulse * 0.36);
      } else {
        var bt = (adx - r) / (outerR - r);
        var mound = Math.sin(bt * Math.PI);
        var sideBoost = 1 + (dx > 0 ? bias : -bias) * 0.45;
        var lift = depthPx * 0.28 * mound * sideBoost;
        n.vy -= lift * 2.1;
        n.y = Math.max(minRise, n.y - lift * 0.22);
      }
    }
  }

  // Upward traveling snow-mole bump during underground tunneling (strictly capped inside reserved floor strip)
  function moundSnow(x, liftPx, radiusPx) {
    if (!snowNodes.length || vw <= 0) return;
    var stepX = vw / (SNOW_NODE_COUNT - 1);
    var r = radiusPx || 24;
    var minI = Math.max(0, Math.floor((x - r) / stepX));
    var maxI = Math.min(SNOW_NODE_COUNT - 1, Math.ceil((x + r) / stepX));
    var minRise = getFloorCeilingY();
    for (var i = minI; i <= maxI; i++) {
      var dist = Math.abs(i * stepX - x);
      if (dist >= r) continue;
      var k = Math.cos((dist / r) * Math.PI * 0.5);
      var target = Math.max(minRise, snowNodes[i].restY - liftPx * k * k);
      if (target < snowNodes[i].y) {
        snowNodes[i].y += (target - snowNodes[i].y) * 0.55;
      }
    }
  }

  function updateSnowFloor(dt) {
    var maxDip = vh - 2;
    var minRise = getFloorCeilingY();
    var stiffness = 2.6;
    var damping = Math.exp(-6.2 * dt);

    for (var i = 0; i < SNOW_NODE_COUNT; i++) {
      var n = snowNodes[i];
      n.vy += (n.restY - n.y) * stiffness * dt;
      n.vy *= damping;
      n.y += n.vy * dt;
      if (n.y > maxDip) { n.y = maxDip; n.vy = 0; }
      if (n.y < minRise) { n.y = minRise; n.vy = 0; }
    }

    var slump = Math.min(0.08, dt * 2.8);
    for (var j = 1; j < SNOW_NODE_COUNT - 1; j++) {
      var avg = (snowNodes[j - 1].y + snowNodes[j + 1].y) * 0.5;
      snowNodes[j].y += (avg - snowNodes[j].y) * slump;
    }
  }

  /* ---------------- Separated Back Floor (Plane 1) & Front Physics Floor (Plane 3) ---------------- */
  function drawBackSnowFloor(ctx) {
    if (!vw || !vh) return;
    var ceiling = getFloorCeilingY();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, ceiling - 1, vw, vh - ceiling + 2);
    ctx.clip();

    // Distant matte back snow ridge — rendered on .winter-bg strictly behind everything
    ctx.beginPath();
    ctx.moveTo(0, vh);
    for (var b = 0; b <= 32; b++) {
      var bt = b / 32;
      var bx = bt * vw;
      var by = Math.max(ceiling + 1, vh - snowBaseH - 4.5 - Math.cos(bt * Math.PI * 2.5 + 1.8) * 3.0 - Math.sin(bt * Math.PI * 5.1) * 1.1);
      ctx.lineTo(bx, by);
    }
    ctx.lineTo(vw, vh);
    ctx.closePath();
    ctx.fillStyle = backSnowPattern || (isDark ? '#23344d' : '#d7e3ef');
    ctx.fill();

    ctx.restore();
  }

  function drawBackLayer() {
    if (!bgCtx || !vw || !vh) return;
    bgCtx.clearRect(0, 0, vw, vh);
    drawBackSnowFloor(bgCtx);
  }

  function drawFrontSnowFloor(ctx) {
    if (!snowNodes.length) return;
    var stepX = vw / (SNOW_NODE_COUNT - 1);
    var ceiling = getFloorCeilingY();

    // Front interactive physics snowbank — rendered on .winter-fg on top of everything,
    // cleanly clipped inside the reserved bottom strip beneath content
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, ceiling - 1, vw, vh - ceiling + 2);
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(0, vh);
    ctx.lineTo(0, snowNodes[0].y);
    for (var i = 0; i < SNOW_NODE_COUNT - 1; i++) {
      var x1 = i * stepX;
      var y1 = snowNodes[i].y;
      var x2 = (i + 1) * stepX;
      var y2 = snowNodes[i + 1].y;
      ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
    }
    ctx.lineTo(vw, snowNodes[SNOW_NODE_COUNT - 1].y);
    ctx.lineTo(vw, vh);
    ctx.closePath();
    ctx.fillStyle = snowPattern || (isDark ? '#96aec8' : '#eaf0f6');
    ctx.fill();

    // Matte dry-snow ridge line
    ctx.beginPath();
    ctx.moveTo(0, snowNodes[0].y);
    for (var k = 0; k < SNOW_NODE_COUNT - 1; k++) {
      var rx1 = k * stepX;
      var ry1 = snowNodes[k].y;
      var rx2 = (k + 1) * stepX;
      var ry2 = snowNodes[k + 1].y;
      ctx.quadraticCurveTo(rx1, ry1, (rx1 + rx2) * 0.5, (ry1 + ry2) * 0.5);
    }
    ctx.lineTo(vw, snowNodes[SNOW_NODE_COUNT - 1].y);
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark ? 'rgba(188, 210, 232, 0.42)' : 'rgba(176, 196, 216, 0.58)';
    ctx.stroke();

    ctx.fillStyle = isDark ? 'rgba(205, 224, 242, 0.32)' : 'rgba(255, 255, 255, 0.78)';
    for (var g = 0; g < SNOW_NODE_COUNT; g += 2) {
      var gx = g * stepX + ((g * 17) % 5) - 2;
      var gy = snowNodes[g].y + 1.2 + ((g * 13) % 3);
      ctx.fillRect(gx, gy, 1.4, 1.4);
    }

    ctx.restore();
  }

  /* ---------------- Falling Snow, Powder Spray, Radial Cracks & Speech ---------------- */
  function makeFlake(randomY) {
    var depth = 0.25 + Math.random() * 0.75;
    var useSvg = depth > 0.78 && Math.random() < 0.3;
    return {
      x: Math.random() * vw,
      y: randomY ? Math.random() * Math.max(40, vh - snowBaseH) : -12 - Math.random() * 24,
      depth: depth,
      r: useSvg ? (4.5 + depth * 4.2) : (1.0 + depth * 2.0),
      vy: 15 + depth * 30,
      swayAmp: 7 + depth * 15,
      swayFreq: 0.35 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      spin: Math.random() * Math.PI * 2,
      spinRate: (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.5),
      useSvg: useSvg,
      spriteIdx: Math.floor(Math.random() * FLAKE_FILES.length),
      alpha: (isDark ? 0.3 : 0.42) + depth * 0.44
    };
  }

  function initFlakes() {
    var count = vw < 640 ? 28 : Math.min(68, Math.max(42, Math.round((vw * vh) / 26000)));
    flakes = [];
    for (var i = 0; i < count; i++) flakes.push(makeFlake(true));
  }

  function spawnSnowPuff(x, y, count, speedScale, dirVx) {
    var n = count || 4;
    var sc = speedScale || 1;
    var biasX = (dirVx || 0) * 1.4;
    for (var i = 0; i < n; i++) {
      if (puffs.length > 76) puffs.shift();
      puffs.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 3,
        vx: biasX + (Math.random() - 0.5) * 44 * sc,
        vy: (-22 - Math.random() * 44) * sc,
        r: 1.1 + Math.random() * 1.9,
        life: 0.42 + Math.random() * 0.36,
        maxLife: 0.78
      });
    }
  }

  function spawnRadialCrackAndShards(rect, clickX, clickY, radiusPx) {
    if (prefersReducedMotion()) return;

    var ox = Math.max(rect.left + 4, Math.min(rect.right - 4, clickX || (rect.left + rect.width * 0.5)));
    var oy = Math.max(rect.top + 4, Math.min(rect.bottom - 4, clickY || (rect.top + rect.height * 0.5)));
    var maxReach = Math.hypot(
      Math.max(ox - rect.left, rect.right - ox),
      Math.max(oy - rect.top, rect.bottom - oy)
    );

    var rays = [];
    var rayCount = 7 + Math.floor(Math.random() * 3);
    for (var r = 0; r < rayCount; r++) {
      var baseAngle = (r / rayCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
      var segs = 3 + Math.floor(Math.random() * 2);
      var pts = [{ x: ox, y: oy }];
      var curX = ox;
      var curY = oy;
      var angle = baseAngle;
      var reach = maxReach * (0.55 + Math.random() * 0.5);
      var branches = [];

      for (var s = 1; s <= segs; s++) {
        angle += (Math.random() - 0.5) * 0.45;
        var segLen = (reach / segs) * (0.75 + Math.random() * 0.45);
        curX += Math.cos(angle) * segLen;
        curY += Math.sin(angle) * segLen;
        pts.push({ x: curX, y: curY });

        if (s < segs && Math.random() < 0.65) {
          var bAngle = angle + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.45);
          var bLen = segLen * (0.45 + Math.random() * 0.45);
          branches.push({
            x1: curX,
            y1: curY,
            x2: curX + Math.cos(bAngle) * bLen,
            y2: curY + Math.sin(bAngle) * bLen,
            at: s / segs
          });
        }
      }
      rays.push({ pts: pts, branches: branches });
    }

    if (cracks.length > 8) cracks.shift();
    cracks.push({
      rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      radius: radiusPx || 4,
      ox: ox,
      oy: oy,
      rays: rays,
      age: 0,
      duration: 0.44
    });

    var shardCount = Math.min(20, Math.max(12, Math.round(maxReach / 7)));
    for (var i = 0; i < shardCount; i++) {
      if (shards.length > 110) shards.shift();
      var ang = Math.random() * Math.PI * 2;
      var dist = Math.random() * Math.min(maxReach * 0.72, 48);
      var sx = Math.max(rect.left, Math.min(rect.right, ox + Math.cos(ang) * dist));
      var sy = Math.max(rect.top, Math.min(rect.bottom, oy + Math.sin(ang) * dist));
      var speed = 28 + Math.random() * 78;
      var isDust = i % 3 === 0;
      shards.push({
        x: sx,
        y: sy,
        vx: Math.cos(ang) * speed + (Math.random() - 0.5) * 20,
        vy: Math.sin(ang) * speed * 0.65 - 26 - Math.random() * 52,
        len: isDust ? (1.6 + Math.random() * 1.4) : (4.2 + Math.random() * 5.6),
        wid: isDust ? (1.4 + Math.random() * 1.2) : (1.3 + Math.random() * 2.0),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        glintPhase: Math.random() * Math.PI * 2,
        dust: isDust,
        life: 0.62 + Math.random() * 0.44,
        maxLife: 1.06
      });
    }
  }

  function updateFlakesAndParticles(dt, timeSec) {
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt;
      f.x += Math.sin(timeSec * f.swayFreq + f.phase) * f.swayAmp * dt;
      f.spin += f.spinRate * dt;

      if (pointer.active) {
        var dx = f.x - pointer.x;
        var dy = f.y - pointer.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < 7200) {
          var force = (1 - Math.sqrt(d2) / 85) * f.depth;
          f.x += pointer.vx * force * 0.06;
          f.y += pointer.vy * force * 0.03;
        }
      }

      if (f.x < -16) f.x = vw + 14;
      else if (f.x > vw + 16) f.x = -14;

      if (f.y >= getSnowY(f.x)) {
        flakes[i] = makeFlake(false);
      }
    }

    for (var p = puffs.length - 1; p >= 0; p--) {
      var pf = puffs[p];
      pf.vy += 125 * dt;
      pf.vx *= Math.pow(0.92, dt * 60);
      pf.x += pf.vx * dt;
      pf.y += pf.vy * dt;
      pf.life -= dt;
      if (pf.life <= 0) puffs.splice(p, 1);
    }

    for (var c = cracks.length - 1; c >= 0; c--) {
      cracks[c].age += dt;
      if (cracks[c].age >= cracks[c].duration) cracks.splice(c, 1);
    }

    for (var s = shards.length - 1; s >= 0; s--) {
      var sh = shards[s];
      sh.vy += 310 * dt;
      sh.vx *= Math.pow(0.985, dt * 60);
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.vrot * dt;
      sh.life -= dt;
      if (sh.life <= 0 || sh.y > vh + 12) shards.splice(s, 1);
    }

    if (speech.text) {
      speech.age += dt;
      if (speech.age >= speech.duration) {
        speech.text = '';
      }
    }
  }

  function drawFlakes(ctx) {
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      ctx.save();
      ctx.globalAlpha = f.alpha;
      var sprite = f.useSvg ? flakeSprites[f.spriteIdx] : null;
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        ctx.translate(f.x, f.y);
        ctx.rotate(f.spin);
        ctx.drawImage(sprite, -f.r, -f.r, f.r * 2, f.r * 2);
      } else {
        ctx.fillStyle = isDark ? '#dcebfa' : '#ffffff';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        if (!isDark && f.r >= 1.7) {
          ctx.lineWidth = 0.65;
          ctx.strokeStyle = 'rgba(138, 170, 202, 0.55)';
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawPuffs(ctx) {
    for (var p = 0; p < puffs.length; p++) {
      var pf = puffs[p];
      var pa = Math.max(0, pf.life / pf.maxLife);
      ctx.fillStyle = isDark
        ? 'rgba(210, 228, 246, ' + (pa * 0.72).toFixed(2) + ')'
        : 'rgba(255, 255, 255, ' + (pa * 0.92).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function traceRoundedRect(ctx, x, y, w, h, rad) {
    var rr = Math.min(rad, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawSpeechBubble(ctx) {
    if (!speech.text || snowman.state === 'tunnel_travel') return;
    var fadeIn = Math.min(1, speech.age / 0.16);
    var fadeOut = Math.min(1, Math.max(0, (speech.duration - speech.age) / 0.35));
    var alpha = fadeIn * fadeOut;
    if (alpha <= 0.01) return;

    var scale = getSnowmanScale();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '500 11.5px "Google Sans Flex", system-ui, -apple-system, sans-serif';
    var metrics = ctx.measureText(speech.text);
    var padX = 9;
    var bw = Math.ceil(metrics.width) + padX * 2;
    var bh = 24;
    var anchorX = snowman.x;
    var anchorY = snowman.y + snowman.hopY - 56 * scale - (hat.detached ? 0 : 12 * scale);
    var lift = (1 - fadeIn) * 4;
    var bx = Math.max(10, Math.min(vw - bw - 10, anchorX - bw * 0.5));
    var by = Math.max(54, anchorY - bh - 10 + lift);
    var tailX = Math.max(bx + 8, Math.min(bx + bw - 8, anchorX));

    // Crisp architectural Swiss speech bubble matching site palette tokens
    traceRoundedRect(ctx, bx, by, bw, bh, 3);
    ctx.fillStyle = isDark ? 'rgba(20, 25, 36, 0.94)' : 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark ? 'rgba(200, 222, 248, 0.22)' : 'rgba(15, 23, 42, 0.14)';
    ctx.stroke();

    // Small tail pointing to snowman
    ctx.beginPath();
    ctx.moveTo(tailX - 4, by + bh - 0.5);
    ctx.lineTo(tailX, by + bh + 4.5);
    ctx.lineTo(tailX + 4, by + bh - 0.5);
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(20, 25, 36, 0.94)' : 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tailX - 4, by + bh);
    ctx.lineTo(tailX, by + bh + 4.5);
    ctx.lineTo(tailX + 4, by + bh);
    ctx.stroke();

    ctx.fillStyle = isDark ? '#eceff4' : '#141821';
    ctx.textBaseline = 'middle';
    ctx.fillText(speech.text, bx + padX, by + bh * 0.5 + 0.5);
    ctx.restore();
  }

  function drawCracksAndShards(ctx) {
    if (!cracks.length && !shards.length) return;

    for (var c = 0; c < cracks.length; c++) {
      var cr = cracks[c];
      var progress = Math.min(1, cr.age / 0.11);
      var fade = cr.age < 0.12 ? 1 : Math.max(0, 1 - (cr.age - 0.12) / (cr.duration - 0.12));

      ctx.save();
      traceRoundedRect(ctx, cr.rect.left, cr.rect.top, cr.rect.width, cr.rect.height, cr.radius);
      ctx.clip();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      var impactR = 16 * progress;
      var flash = ctx.createRadialGradient(cr.ox, cr.oy, 0, cr.ox, cr.oy, Math.max(1, impactR));
      flash.addColorStop(0, 'rgba(255, 255, 255, ' + (fade * 0.55).toFixed(2) + ')');
      flash.addColorStop(1, 'rgba(200, 232, 255, 0)');
      ctx.fillStyle = flash;
      ctx.fillRect(cr.rect.left, cr.rect.top, cr.rect.width, cr.rect.height);

      for (var pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0
          ? 'rgba(136, 198, 246, ' + (fade * 0.52).toFixed(2) + ')'
          : 'rgba(255, 255, 255, ' + (fade * 0.92).toFixed(2) + ')';
        ctx.lineWidth = pass === 0 ? 1.8 : 0.75;
        ctx.beginPath();

        for (var r = 0; r < cr.rays.length; r++) {
          var ray = cr.rays[r];
          var segCount = ray.pts.length - 1;
          var drawnSegs = progress * segCount;
          ctx.moveTo(ray.pts[0].x, ray.pts[0].y);
          for (var s = 0; s < segCount; s++) {
            var frac = Math.max(0, Math.min(1, drawnSegs - s));
            if (frac <= 0) break;
            var p0 = ray.pts[s];
            var p1 = ray.pts[s + 1];
            ctx.lineTo(p0.x + (p1.x - p0.x) * frac, p0.y + (p1.y - p0.y) * frac);
          }
          for (var b = 0; b < ray.branches.length; b++) {
            var br = ray.branches[b];
            if (progress < br.at) continue;
            var bFrac = Math.min(1, (progress - br.at) / 0.25);
            ctx.moveTo(br.x1, br.y1);
            ctx.lineTo(br.x1 + (br.x2 - br.x1) * bFrac, br.y1 + (br.y2 - br.y1) * bFrac);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    for (var s = 0; s < shards.length; s++) {
      var sh = shards[s];
      var sa = Math.max(0, Math.min(1, sh.life / (sh.maxLife * 0.55)));
      var glint = 0.65 + 0.35 * Math.abs(Math.sin(sh.rot * 1.8 + sh.glintPhase));
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.globalAlpha = sa * glint;
      if (sh.dust) {
        ctx.fillStyle = isDark ? '#d8eeff' : '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, sh.len * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -sh.len);
        ctx.lineTo(sh.wid, -sh.len * 0.15);
        ctx.lineTo(0, sh.len * 0.72);
        ctx.lineTo(-sh.wid * 0.75, 0);
        ctx.closePath();
        ctx.fillStyle = isDark ? 'rgba(196, 232, 255, 0.72)' : 'rgba(222, 243, 255, 0.85)';
        ctx.fill();
        ctx.lineWidth = 0.6;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ---------------- Detached & Grabbable Top Hat ---------------- */
  function getSnowmanScale() {
    return vw < 640 ? 0.52 : 0.62;
  }

  function getSnowmanHeadPos() {
    var sc = getSnowmanScale();
    return {
      x: snowman.x,
      y: snowman.y + snowman.hopY + snowman.sinkY - 46 * sc
    };
  }

  function drawTopHatShape(ctx) {
    ctx.fillStyle = '#1e2434';
    ctx.beginPath();
    ctx.ellipse(0, 1, 16, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f3647';
    ctx.beginPath();
    ctx.moveTo(-10.5, 0.5);
    ctx.lineTo(-9.5, -14.5);
    ctx.quadraticCurveTo(0, -17, 9.5, -14.5);
    ctx.lineTo(10.5, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e61c2a';
    ctx.fillRect(-10.2, -4.6, 20.4, 4.2);
  }

  function dropHat(vx, vy, vrot, announce) {
    if (hat.detached) return;
    var head = getSnowmanHeadPos();
    hat.detached = true;
    hat.grabbed = false;
    hat.landed = false;
    hat.x = head.x;
    hat.y = head.y - 4;
    hat.vx = vx;
    hat.vy = vy;
    hat.rot = 0.08;
    hat.vrot = vrot;
    snowman.hatDropCooldown = 28 + Math.random() * 24;
    if (announce) {
      say(pickLine('hatDropped'), 2.1, false);
    }
  }

  function equipHat(handedByUser) {
    hat.detached = false;
    hat.grabbed = false;
    hat.landed = false;
    if (dragTarget === 'hat') {
      dragTarget = null;
      lastGrabEnd = performance.now();
      setGrabCursors(false, false);
    }
    snowman.hatOffset = 0;
    snowman.hatVy = 0;
    snowman.hatDropCooldown = 30 + Math.random() * 25;

    if (handedByUser) {
      snowman.state = 'celebrate';
      snowman.stateTimer = 1.65;
      snowman.phaseTimer = 0;
      snowman.hopVy = -175;
      snowman.wavePhase = 0;
      spawnSnowPuff(snowman.x, snowman.y - 2, 7, 0.85);
      say(pickLine('hatReturned'), 2.8, true);
    }
  }

  function hitTestHat(x, y) {
    if (!hat.detached) return false;
    var r = 20;
    var dx = x - hat.x;
    var dy = y - (hat.y - 5);
    return (dx * dx + dy * dy) <= (r * r);
  }

  function grabHat(px, py) {
    dragTarget = 'hat';
    hat.grabbed = true;
    hat.landed = false;
    hat.vx = 0;
    hat.vy = 0;
    hat.grabOffsetX = hat.x - px;
    hat.grabOffsetY = hat.y - py;
    dragSamples = [{ x: px, y: py, t: performance.now() }];
    setGrabCursors(false, true);
  }

  function releaseHat() {
    if (!hat.grabbed) return;
    hat.grabbed = false;
    dragTarget = null;
    lastGrabEnd = performance.now();
    setGrabCursors(false, false);

    // Check if dropped right over snowman's head
    var head = getSnowmanHeadPos();
    if (snowman.state !== 'tunnel_travel' && snowman.state !== 'tunnel_dig' &&
        Math.hypot(hat.x - head.x, hat.y - head.y) < 34) {
      equipHat(true);
      return;
    }

    var vel = computeThrowVelocity(900);
    hat.vx = vel.vx;
    hat.vy = Math.min(vel.vy, 240);
    hat.vrot = Math.max(-10, Math.min(10, vel.vx * 0.016 + (Math.random() - 0.5) * 2));
    dragSamples = [];
  }

  function updateHat(dt) {
    if (!hat.detached) return;

    if (hat.grabbed) {
      var targetX = Math.max(18, Math.min(vw - 18, pointer.x + hat.grabOffsetX));
      var targetY = Math.max(24, Math.min(vh - 6, pointer.y + hat.grabOffsetY));
      var follow = Math.min(1, dt * 28);
      hat.vx = (targetX - hat.x) / Math.max(0.016, dt);
      hat.x += (targetX - hat.x) * follow;
      hat.y += (targetY - hat.y) * follow;
      hat.rot += (Math.max(-0.45, Math.min(0.45, -hat.vx * 0.0005)) - hat.rot) * Math.min(1, dt * 12);

      // Carrying the hat right onto the snowman's head hands it back immediately!
      var head = getSnowmanHeadPos();
      var canReceive = snowman.state !== 'grabbed' && snowman.state !== 'thrown' &&
                       snowman.state !== 'tunnel_travel' && snowman.state !== 'tunnel_dig';
      if (canReceive && Math.hypot(hat.x - head.x, hat.y - head.y) < 28) {
        equipHat(true);
      }
      return;
    }

    if (hat.landed) {
      hat.y = getSnowY(hat.x) + 1;
      return;
    }

    hat.vy += 820 * dt;
    hat.vx *= Math.pow(0.99, dt * 60);
    hat.x += hat.vx * dt;
    hat.y += hat.vy * dt;
    hat.rot += hat.vrot * dt;

    if (hat.x < 22) { hat.x = 22; hat.vx = Math.abs(hat.vx) * 0.5; hat.vrot *= -0.7; }
    else if (hat.x > vw - 22) { hat.x = vw - 22; hat.vx = -Math.abs(hat.vx) * 0.5; hat.vrot *= -0.7; }
    if (hat.y < 24) { hat.y = 24; hat.vy = Math.abs(hat.vy) * 0.3; }

    // If tossed cleanly onto snowman's head mid-air, catch it!
    var headPos = getSnowmanHeadPos();
    if (snowman.state !== 'thrown' && snowman.state !== 'tunnel_travel' &&
        Math.hypot(hat.x - headPos.x, hat.y - headPos.y) < 26 && hat.vy > 0) {
      equipHat(true);
      return;
    }

    var floorY = getSnowY(hat.x) + 1;
    if (hat.y >= floorY && hat.vy > 0) {
      hat.y = floorY;
      hat.vx = 0;
      hat.vy = 0;
      hat.vrot = 0;
      hat.landed = true;
      // Settle naturally tilted in the snow
      hat.rot = (Math.random() < 0.5 ? -1 : 1) * (0.18 + Math.random() * 0.32);
      carveSnow(hat.x, 2.6, 16, 0);
      spawnSnowPuff(hat.x, floorY - 1, 3, 0.55);
    }
  }

  function drawDetachedHat(ctx) {
    if (!hat.detached) return;
    var sc = getSnowmanScale();
    ctx.save();
    ctx.translate(hat.x, hat.y);
    ctx.rotate(hat.rot);
    ctx.scale(sc, sc);
    drawTopHatShape(ctx);
    ctx.restore();
  }

  /* ---------------- Small, Alive, Grabbable Snowman + Snow Tunneling ---------------- */
  function initSnowman() {
    snowman.x = Math.min(Math.max(84, vw * 0.22), Math.max(84, vw - 84));
    snowman.y = getSnowY(snowman.x) + 2;
    snowman.vx = 0;
    snowman.vy = 0;
    snowman.dir = 1;
    snowman.state = 'walk';
    snowman.stateTimer = 4.5 + Math.random() * 4;
    snowman.hopY = 0;
    snowman.hopVy = 0;
    snowman.hopCooldown = 0;
    snowman.rot = 0;
    snowman.vrot = 0;
    snowman.hatOffset = 0;
    snowman.hatVy = 0;
    snowman.sinkY = 0;
    snowman.spinScaleX = 1;
    snowman.scaleY = 1;
    hat.detached = false;
    hat.grabbed = false;
  }

  function hitTestSnowman(x, y) {
    if (snowman.state === 'tunnel_travel' || snowman.state === 'tunnel_dig') return false;
    var sc = getSnowmanScale();
    var cx = snowman.x;
    var cy = snowman.y - 28 * sc + snowman.hopY + snowman.sinkY;
    var r = Math.max(24, 34 * sc);
    var dx = x - cx;
    var dy = y - cy;
    return (dx * dx + dy * dy) <= (r * r);
  }

  function setGrabCursors(hovering, grabbing) {
    var root = document.documentElement;
    if (grabbing) {
      root.dataset.winterGrabbing = '1';
      delete root.dataset.winterGrabbable;
    } else {
      delete root.dataset.winterGrabbing;
      if (hovering) root.dataset.winterGrabbable = '1';
      else delete root.dataset.winterGrabbable;
    }
  }

  function computeThrowVelocity(maxLaunch) {
    var now = performance.now();
    var vx = 0;
    var vy = 0;
    var oldest = dragSamples[0];
    for (var i = dragSamples.length - 1; i >= 0; i--) {
      if (now - dragSamples[i].t <= 95) oldest = dragSamples[i];
      else break;
    }
    var latest = dragSamples[dragSamples.length - 1];
    if (oldest && latest && latest.t > oldest.t) {
      var dtSec = Math.max(0.014, (latest.t - oldest.t) / 1000);
      vx = (latest.x - oldest.x) / dtSec;
      vy = (latest.y - oldest.y) / dtSec;
    }
    var speed = Math.hypot(vx, vy);
    if (speed > maxLaunch) {
      vx = (vx / speed) * maxLaunch;
      vy = (vy / speed) * maxLaunch;
    }
    return { vx: vx, vy: vy, speed: speed };
  }

  function grabSnowman(px, py) {
    var sc = getSnowmanScale();
    dragTarget = 'snowman';
    snowman.state = 'grabbed';
    snowman.vx = 0;
    snowman.vy = 0;
    snowman.hopY = 0;
    snowman.hopVy = 0;
    snowman.sinkY = 0;
    snowman.vrot = 0;
    snowman.spinScaleX = 1;
    snowman.grabOffsetX = snowman.x - px;
    snowman.grabOffsetY = (snowman.y - 34 * sc) - py;
    dragSamples = [{ x: px, y: py, t: performance.now() }];
    setGrabCursors(false, true);
  }

  function releaseSnowman() {
    if (snowman.state !== 'grabbed') return;
    dragTarget = null;
    lastGrabEnd = performance.now();
    setGrabCursors(false, false);

    var vel = computeThrowVelocity(1150);
    snowman.vx = vel.vx;
    snowman.vy = Math.min(vel.vy, 280);
    if (vel.speed < 90 && snowman.y >= getSnowY(snowman.x) - 10) {
      snowman.vy = -210;
      spawnSnowPuff(snowman.x, snowman.y - 2, 5, 0.8);
    }
    snowman.vrot = Math.max(-11, Math.min(11, vel.vx * 0.014 + (Math.random() - 0.5) * 1.6));
    snowman.state = 'thrown';
    dragSamples = [];

    // Hat ALWAYS falls off when thrown, arcing separately!
    if (!hat.detached) {
      var hvx = vel.vx * 0.48 + (vel.vx >= 0 ? -1 : 1) * (45 + Math.random() * 65);
      var hvy = Math.min(-95, vel.vy * 0.45 - 110);
      dropHat(hvx, hvy, (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 4), false);
    }
    if (vel.speed > 260) {
      say(pickLine('thrownAir'), 1.8, false);
    }
  }

  function beginHatRetrieval() {
    if (!hat.detached || !hat.landed || hat.grabbed) return false;
    var dist = Math.abs(hat.x - snowman.x);
    if (dist <= 195) {
      snowman.state = 'seek_hat';
      snowman.dir = hat.x >= snowman.x ? 1 : -1;
      snowman.speed = 26;
      return true;
    }
    // Far away -> comical snow tunneling!
    snowman.state = 'tunnel_dig';
    snowman.phaseTimer = 0;
    snowman.tunnelStartX = snowman.x;
    snowman.tunnelTargetX = hat.x;
    snowman.tunnelDuration = Math.min(1.5, Math.max(0.75, dist / 360));
    return true;
  }

  function updateSnowman(dt) {
    var margin = Math.max(36, vw * 0.05);
    var minX = margin;
    var maxX = Math.max(margin + 20, vw - margin);

    if (snowman.hopCooldown > 0) snowman.hopCooldown -= dt;
    if (snowman.hatDropCooldown > 0 && !hat.detached) snowman.hatDropCooldown -= dt;
    snowman.scaleY += (1 - snowman.scaleY) * Math.min(1, dt * 9);

    if (snowman.hatOffset > 0 || snowman.hatVy !== 0) {
      snowman.hatVy += 460 * dt;
      snowman.hatOffset -= snowman.hatVy * dt;
      if (snowman.hatOffset <= 0) {
        snowman.hatOffset = 0;
        snowman.hatVy = 0;
      }
    }

    if (snowman.state === 'grabbed') {
      var sc = getSnowmanScale();
      var targetX = Math.max(24, Math.min(vw - 24, pointer.x + snowman.grabOffsetX));
      var targetY = Math.max(48, Math.min(vh - 4, pointer.y + snowman.grabOffsetY + 34 * sc));
      var follow = Math.min(1, dt * 26);
      snowman.vx = (targetX - snowman.x) / Math.max(0.016, dt);
      snowman.x += (targetX - snowman.x) * follow;
      snowman.y += (targetY - snowman.y) * follow;
      var targetRot = Math.max(-0.55, Math.min(0.55, -snowman.vx * 0.00055));
      snowman.rot += (targetRot - snowman.rot) * Math.min(1, dt * 12);
      snowman.wavePhase += dt * 15;
      snowman.scarfLag += (Math.max(-14, Math.min(14, -snowman.vx * 0.018)) - snowman.scarfLag) * Math.min(1, dt * 10);
      snowman.lookX += (0 - snowman.lookX) * Math.min(1, dt * 8);
      snowman.lookY += (-0.35 - snowman.lookY) * Math.min(1, dt * 8);
      return;
    }

    if (snowman.state === 'thrown') {
      snowman.vy += 980 * dt;
      snowman.vx *= Math.pow(0.992, dt * 60);
      snowman.x += snowman.vx * dt;
      snowman.y += snowman.vy * dt;
      snowman.rot += snowman.vrot * dt;
      snowman.wavePhase += dt * 14;
      snowman.scarfLag += (Math.max(-16, Math.min(16, -snowman.vx * 0.02)) - snowman.scarfLag) * Math.min(1, dt * 10);

      if (snowman.x < 24) {
        snowman.x = 24;
        snowman.vx = Math.abs(snowman.vx) * 0.55;
        snowman.vrot = -snowman.vrot * 0.7;
      } else if (snowman.x > vw - 24) {
        snowman.x = vw - 24;
        snowman.vx = -Math.abs(snowman.vx) * 0.55;
        snowman.vrot = -snowman.vrot * 0.7;
      }
      if (snowman.y < 42) {
        snowman.y = 42;
        snowman.vy = Math.abs(snowman.vy) * 0.35;
      }

      var floorY = getSnowY(snowman.x) + 3;
      if (snowman.y >= floorY && snowman.vy > 0) {
        var impact = Math.hypot(snowman.vx, snowman.vy);
        var impactVx = snowman.vx;
        snowman.y = floorY;
        snowman.vx = 0;
        snowman.vy = 0;
        snowman.vrot = 0;
        snowman.scaleY = Math.max(0.76, 1 - impact * 0.00028);
        snowman.rot = ((snowman.rot + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        if (Math.abs(snowman.rot) < 0.2) snowman.rot = (Math.random() < 0.5 ? -1 : 1) * 0.32;

        var crater = Math.min(11, 3.5 + impact * 0.011);
        carveSnow(snowman.x, crater, Math.min(36, 18 + impact * 0.02), impactVx * 0.05);
        spawnSnowPuff(snowman.x, floorY - 2, Math.min(14, 5 + Math.round(impact / 80)), Math.min(1.5, 0.7 + impact / 550), impactVx * 0.14);

        snowman.state = 'recover';
        snowman.stateTimer = 1.4;
        snowman.phaseTimer = 0;
        if (impact > 360) {
          say(pickLine('thrownLand'), 2.2, false);
        }
      }
      return;
    }

    if (snowman.state === 'recover') {
      snowman.stateTimer -= dt;
      snowman.phaseTimer += dt;
      snowman.y = getSnowY(snowman.x) + 2;
      snowman.scarfLag *= Math.pow(0.88, dt * 60);

      if (snowman.phaseTimer >= 0.32 && snowman.phaseTimer < 0.78) {
        snowman.rot += (0 - snowman.rot) * Math.min(1, dt * 9);
      } else if (snowman.phaseTimer >= 0.78 && snowman.phaseTimer < 1.15) {
        snowman.rot = Math.sin((snowman.phaseTimer - 0.78) * 34) * 0.16;
        if (Math.random() < dt * 10) spawnSnowPuff(snowman.x, snowman.y - 14, 1, 0.55);
      } else if (snowman.phaseTimer >= 1.15) {
        snowman.rot += (0 - snowman.rot) * Math.min(1, dt * 12);
      }

      if (snowman.stateTimer <= 0) {
        snowman.rot = 0;
        if (!beginHatRetrieval()) {
          snowman.state = 'walk';
          snowman.dir = Math.random() < 0.5 ? -1 : 1;
          snowman.stateTimer = 4.5 + Math.random() * 4.5;
        }
      }
      return;
    }

    /* ---------------- Comical Snow Tunneling States ---------------- */
    if (snowman.state === 'tunnel_dig') {
      snowman.phaseTimer += dt;
      var p = Math.min(1, snowman.phaseTimer / 0.58);
      snowman.sinkY = p * 44;
      snowman.rot = Math.sin(snowman.phaseTimer * 28) * 0.14;
      snowman.wavePhase += dt * 18;
      snowman.y = getSnowY(snowman.x) + 2;
      carveSnow(snowman.x, 4.5, 22, 0);
      if (Math.random() < dt * 22) {
        spawnSnowPuff(snowman.x, snowman.y - 2, 2, 0.85);
      }
      if (hat.grabbed) {
        snowman.state = 'tunnel_pop';
        snowman.phaseTimer = 0;
        snowman.hopVy = -90;
        snowman.rot = 0;
        return;
      }
      if (p >= 1) {
        snowman.state = 'tunnel_travel';
        snowman.phaseTimer = 0;
        snowman.tunnelStartX = snowman.x;
        snowman.tunnelTargetX = hat.detached ? hat.x : snowman.x;
      }
      return;
    }

    if (snowman.state === 'tunnel_travel') {
      snowman.phaseTimer += dt;
      if (hat.detached && !hat.grabbed) {
        snowman.tunnelTargetX = hat.x;
      }
      var t = Math.min(1, snowman.phaseTimer / snowman.tunnelDuration);
      var eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      snowman.x = snowman.tunnelStartX + (snowman.tunnelTargetX - snowman.tunnelStartX) * eased;
      snowman.y = getSnowY(snowman.x) + 2;
      snowman.sinkY = 48;

      // Visible snow-mole mound scooting across the bottom snow floor!
      moundSnow(snowman.x, 6.5, 22);
      if (Math.random() < dt * 18) {
        spawnSnowPuff(snowman.x, getSnowY(snowman.x) - 1, 1, 0.6);
      }

      if (t >= 1 || hat.grabbed) {
        snowman.state = 'tunnel_pop';
        snowman.phaseTimer = 0;
        snowman.hopVy = -145;
        snowman.rot = 0;
        spawnSnowPuff(snowman.x, snowman.y - 2, 9, 1.05);
        carveSnow(snowman.x, 6, 26, 0);
        if (hat.detached && !hat.grabbed && Math.abs(hat.x - snowman.x) < 38) {
          equipHat(false);
          if (Math.random() < 0.68) say(pickLine('tunnelPop'), 2.1, false);
        }
      }
      return;
    }

    if (snowman.state === 'tunnel_pop') {
      snowman.phaseTimer += dt;
      snowman.sinkY += (0 - snowman.sinkY) * Math.min(1, dt * 16);
      snowman.hopVy += 560 * dt;
      snowman.hopY += snowman.hopVy * dt;
      if (snowman.hopY >= 0) {
        snowman.hopY = 0;
        snowman.hopVy = 0;
      }
      snowman.y = getSnowY(snowman.x) + 2;
      if (snowman.phaseTimer > 0.55 && snowman.hopY === 0) {
        snowman.sinkY = 0;
        snowman.state = 'walk';
        snowman.speed = 16 + Math.random() * 6;
        snowman.stateTimer = 4.5 + Math.random() * 4.5;
      }
      return;
    }

    /* ---------------- Celebration When User Hands Hat Back ---------------- */
    if (snowman.state === 'celebrate') {
      snowman.stateTimer -= dt;
      snowman.phaseTimer += dt;
      snowman.wavePhase += dt * 13;
      snowman.hopVy += 580 * dt;
      snowman.hopY += snowman.hopVy * dt;
      if (snowman.hopY >= 0) {
        snowman.hopY = 0;
        if (snowman.phaseTimer < 0.85 && Math.abs(snowman.hopVy) > 50) {
          snowman.hopVy = -110; // happy double bounce!
          spawnSnowPuff(snowman.x, snowman.y - 1, 4, 0.65);
        } else {
          snowman.hopVy = 0;
        }
      }
      // Joyful 360-degree spin effect via horizontal scale cosine
      if (snowman.phaseTimer < 0.68) {
        var rawSpin = Math.cos((snowman.phaseTimer / 0.68) * Math.PI * 2);
        snowman.spinScaleX = Math.abs(rawSpin) < 0.08 ? (rawSpin >= 0 ? 0.08 : -0.08) : rawSpin;
      } else {
        snowman.spinScaleX += (1 - snowman.spinScaleX) * Math.min(1, dt * 12);
      }
      snowman.y = getSnowY(snowman.x) + 2;
      if (snowman.stateTimer <= 0) {
        snowman.spinScaleX = 1;
        snowman.hopY = 0;
        snowman.hopVy = 0;
        snowman.state = 'walk';
        snowman.stateTimer = 4.5 + Math.random() * 4.5;
      }
      return;
    }

    /* ---------------- Walking Over to Retrieve Nearby Hat ---------------- */
    if (snowman.state === 'seek_hat') {
      if (!hat.detached) {
        snowman.state = 'walk';
        snowman.stateTimer = 4;
        return;
      }
      if (hat.grabbed) {
        // Pause & watch eagerly while user carries his hat!
        snowman.lookX += (Math.max(-1, Math.min(1, (hat.x - snowman.x) / 90)) - snowman.lookX) * Math.min(1, dt * 10);
        snowman.lookY += (Math.max(-0.6, Math.min(0.3, (hat.y - (snowman.y - 26)) / 100)) - snowman.lookY) * Math.min(1, dt * 10);
        snowman.wavePhase += dt * 7;
        snowman.y = getSnowY(snowman.x) + 2;
        return;
      }
      if (!hat.landed) {
        snowman.y = getSnowY(snowman.x) + 2;
        return;
      }
      var diff = hat.x - snowman.x;
      if (Math.abs(diff) > 220) {
        // User tossed it far away — tunnel after it!
        beginHatRetrieval();
        return;
      }
      if (Math.abs(diff) <= 16) {
        equipHat(false);
        snowman.hopVy = -95;
        snowman.state = 'walk';
        snowman.speed = 16 + Math.random() * 6;
        snowman.stateTimer = 4.5 + Math.random() * 4.5;
        return;
      }
      snowman.dir = diff > 0 ? 1 : -1;
      snowman.x += snowman.dir * 28 * dt;
      snowman.walkPhase += dt * 6.4;
      snowman.scarfLag += (-snowman.dir * 8 - snowman.scarfLag) * Math.min(1, dt * 7);
      snowman.lookX += (snowman.dir * 0.7 - snowman.lookX) * Math.min(1, dt * 8);
      if (Math.random() < dt * 7) carveSnow(snowman.x, 1.5, 14, snowman.dir * 2);
      snowman.y = getSnowY(snowman.x) + 2;
      return;
    }

    /* ---------------- Grounded Normal States (walk / idle_look / idle_hat) ---------------- */
    snowman.stateTimer -= dt;
    snowman.sinkY = 0;
    snowman.spinScaleX = 1;
    snowman.rot += (0 - snowman.rot) * Math.min(1, dt * 10);

    if (snowman.hopY < 0 || snowman.hopVy !== 0) {
      snowman.hopVy += 560 * dt;
      snowman.hopY += snowman.hopVy * dt;
      if (snowman.hopY >= 0) {
        snowman.hopY = 0;
        if (Math.abs(snowman.hopVy) > 35) {
          snowman.scaleY = 0.88;
          carveSnow(snowman.x, 2.8, 18, 0);
          spawnSnowPuff(snowman.x, snowman.y - 1, 3, 0.6);
        }
        snowman.hopVy = 0;
      }
    }

    // If hat is sitting on the snow while idle/walking, go retrieve it
    if (hat.detached && hat.landed && !hat.grabbed) {
      beginHatRetrieval();
      return;
    }

    var targetLookX = snowman.dir * 0.3;
    var targetLookY = 0;
    snowman.hovering = false;

    // Eagerly watch the user if they are holding his hat!
    if (hat.detached && hat.grabbed) {
      targetLookX = Math.max(-1, Math.min(1, (hat.x - snowman.x) / 90));
      targetLookY = Math.max(-0.6, Math.min(0.3, (hat.y - (snowman.y - 26)) / 100));
      snowman.wavePhase += dt * 8;
    } else if (pointer.active) {
      var dx = pointer.x - snowman.x;
      var dy = pointer.y - (snowman.y - 22);
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 210) {
        var proximity = 1 - dist / 210;
        targetLookX = Math.max(-1, Math.min(1, dx / 80)) * (0.45 + 0.55 * proximity);
        targetLookY = Math.max(-0.55, Math.min(0.4, dy / 110)) * proximity;

        if (dist < 64 && snowman.hopY === 0 && snowman.hopCooldown <= 0) {
          snowman.hopVy = -132;
          snowman.hatVy = -80;
          snowman.hopCooldown = 3.4;
          spawnSnowPuff(snowman.x, snowman.y - 1, 3, 0.55);
        }
      }
      if (hitTestSnowman(pointer.x, pointer.y)) {
        snowman.hovering = true;
        snowman.wavePhase += dt * 9;
      }
    }

    // Small random charm: occasionally his hat slips off on its own during ordinary walking/idle
    if (!hat.detached && snowman.hatDropCooldown <= 0 && Math.random() < dt * 0.045) {
      var slipDir = Math.random() < 0.5 ? -1 : 1;
      var farSlip = Math.random() < 0.35; // sometimes tumbles further out of reach to trigger the tunnel!
      var svx = slipDir * (farSlip ? (145 + Math.random() * 90) : (40 + Math.random() * 55));
      var svy = farSlip ? (-190 - Math.random() * 45) : (-105 - Math.random() * 35);
      dropHat(svx, svy, slipDir * (3.5 + Math.random() * 3), Math.random() < 0.72);
    }

    if (snowman.state === 'walk') {
      snowman.x += snowman.dir * snowman.speed * dt;
      snowman.walkPhase += dt * 5.2;
      snowman.scarfLag += (-snowman.dir * 6.5 - snowman.scarfLag) * Math.min(1, dt * 6);

      if (Math.random() < dt * 7) {
        carveSnow(snowman.x, 1.5, 14, snowman.dir * 2);
      }

      if (snowman.x <= minX) { snowman.x = minX; snowman.dir = 1; }
      else if (snowman.x >= maxX) { snowman.x = maxX; snowman.dir = -1; }

      if (snowman.stateTimer <= 0) {
        if (Math.random() < 0.62) {
          snowman.state = 'idle_look';
          snowman.stateTimer = 2.0 + Math.random() * 2.4;
        } else {
          snowman.state = 'idle_hat';
          snowman.stateTimer = 1.65;
          snowman.wavePhase = 0;
        }
      }
    } else if (snowman.state === 'idle_look') {
      snowman.scarfLag *= Math.pow(0.9, dt * 60);
      if (!hat.grabbed && (!pointer.active || Math.abs(pointer.x - snowman.x) > 190)) {
        targetLookX = Math.sin(snowman.stateTimer * 2.1) * 0.72;
      }
      if (snowman.stateTimer <= 0) {
        snowman.state = 'walk';
        snowman.dir = Math.random() < 0.5 ? -snowman.dir : snowman.dir;
        snowman.speed = 14 + Math.random() * 8;
        snowman.stateTimer = 4.5 + Math.random() * 5.0;
      }
    } else if (snowman.state === 'idle_hat') {
      snowman.wavePhase += dt * 5.4;
      snowman.scarfLag *= Math.pow(0.9, dt * 60);
      if (snowman.stateTimer <= 0) {
        snowman.state = 'walk';
        snowman.stateTimer = 4.5 + Math.random() * 4.5;
      }
    }

    snowman.lookX += (targetLookX - snowman.lookX) * Math.min(1, dt * 8);
    snowman.lookY += (targetLookY - snowman.lookY) * Math.min(1, dt * 8);
    snowman.y = getSnowY(snowman.x) + 2;
  }

  function drawSnowman(ctx) {
    if (snowman.state === 'tunnel_travel') return;

    var scale = getSnowmanScale();
    var isAirborne = snowman.state === 'grabbed' || snowman.state === 'thrown';
    var isTunnelClipped = snowman.state === 'tunnel_dig' || snowman.state === 'tunnel_pop';
    var bob = (snowman.state === 'walk' || snowman.state === 'seek_hat') ? Math.abs(Math.sin(snowman.walkPhase)) * 2.2 : 0;
    var waddle = (snowman.state === 'walk' || snowman.state === 'seek_hat') ? Math.sin(snowman.walkPhase) * 0.06 : 0;
    var slope = isAirborne ? 0 : getSnowSlope(snowman.x) * 0.4;

    var snowLight = isDark ? '#dce7f4' : '#f7f9fc';
    var snowShade = isDark ? '#9bb2ce' : '#cedcf0';
    var ink = '#283042';
    var redMain = '#e61c2a';
    var redDark = '#ba1020';
    var wood = '#7d4529';

    ctx.save();
    // Clip cleanly at the snow floor surface while digging down / popping up!
    if (isTunnelClipped) {
      ctx.beginPath();
      ctx.rect(0, 0, vw, getSnowY(snowman.x) + 4);
      ctx.clip();
    }

    ctx.translate(snowman.x, snowman.y + snowman.hopY + snowman.sinkY - bob);

    if (!isAirborne && !isTunnelClipped) {
      ctx.fillStyle = isDark ? 'rgba(14, 26, 46, 0.34)' : 'rgba(126, 152, 184, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 1 - snowman.hopY * 0.5, 17 * scale, 3.8 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isAirborne || snowman.state === 'recover') {
      ctx.translate(0, -24 * scale);
      ctx.rotate(snowman.rot);
      ctx.translate(0, 24 * scale);
    } else {
      ctx.rotate(slope + waddle + snowman.rot);
    }

    var sx = scale * (2 - snowman.scaleY) * (snowman.spinScaleX || 1);
    ctx.scale(sx, scale * snowman.scaleY);

    // Stick arms
    var leftArmAngle = -0.35 + ((snowman.state === 'walk' || snowman.state === 'seek_hat') ? Math.sin(snowman.walkPhase) * 0.22 : 0);
    var rightArmAngle = 0.35 - ((snowman.state === 'walk' || snowman.state === 'seek_hat') ? Math.sin(snowman.walkPhase) * 0.22 : 0);
    if (isAirborne || snowman.state === 'celebrate' || snowman.state === 'tunnel_dig') {
      leftArmAngle = 0.85 + Math.sin(snowman.wavePhase) * 0.45;
      rightArmAngle = -0.85 - Math.sin(snowman.wavePhase) * 0.45;
    } else if (hat.detached && hat.grabbed) {
      leftArmAngle = 0.65 + Math.sin(snowman.wavePhase) * 0.18;
      rightArmAngle = -0.65 - Math.sin(snowman.wavePhase) * 0.18;
    } else if (snowman.hovering) {
      rightArmAngle = -0.85 + Math.sin(snowman.wavePhase) * 0.35;
    } else if (snowman.state === 'idle_hat' && !hat.detached) {
      rightArmAngle = -1.1 + Math.sin(snowman.wavePhase) * 0.14;
    }

    ctx.save();
    ctx.translate(-15, -24);
    ctx.rotate(leftArmAngle);
    ctx.strokeStyle = wood;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -7);
    ctx.moveTo(-9, -4.5);
    ctx.lineTo(-13, -12);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(15, -24);
    ctx.rotate(rightArmAngle);
    ctx.strokeStyle = wood;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, -7);
    ctx.moveTo(9, -4.5);
    ctx.lineTo(13, -12);
    ctx.stroke();
    ctx.restore();

    // Lower body
    ctx.fillStyle = snowLight;
    ctx.beginPath();
    ctx.ellipse(0, -16, 19.5, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -16, 19.5, 17, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = snowShade;
    ctx.beginPath();
    ctx.ellipse(5, -13, 19, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = snowLight;
    ctx.beginPath();
    ctx.ellipse(-3.5, -18.5, 16.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Coal buttons
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(snowman.lookX * 2.4, -21, 2.2, 0, Math.PI * 2);
    ctx.arc(snowman.lookX * 2.1, -13, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.save();
    ctx.translate(0, -40);
    ctx.rotate(snowman.lookX * 0.14);

    ctx.fillStyle = snowLight;
    ctx.beginPath();
    ctx.arc(0, 0, 14.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 14.2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = snowShade;
    ctx.beginPath();
    ctx.arc(4, 2.5, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = snowLight;
    ctx.beginPath();
    ctx.arc(-2.5, -2, 12.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    var fx = snowman.lookX * 4.2;
    var fy = snowman.lookY * 2.5;

    // Eyes
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(fx - 4.3, fy - 2.4, 2.0, 0, Math.PI * 2);
    ctx.arc(fx + 4.3, fy - 2.4, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Mouth expression
    if (isAirborne) {
      ctx.beginPath();
      ctx.arc(fx, fy + 4.6, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.75;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(fx, fy + 2.2, snowman.state === 'celebrate' ? 5.1 : 4.4, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }

    // Carrot nose
    var noseDir = snowman.lookX >= -0.05 ? 1 : -1;
    var noseLen = 8.5 + Math.abs(snowman.lookX) * 4.5;
    ctx.fillStyle = '#ff8a0a';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 0.6);
    ctx.lineTo(fx + noseDir * noseLen, fy + 1.4);
    ctx.lineTo(fx, fy + 3.1);
    ctx.closePath();
    ctx.fill();

    // Attached top hat (only drawn on head when not detached!)
    if (!hat.detached) {
      var tipAngle = snowman.state === 'idle_hat' ? Math.sin(snowman.wavePhase) * 0.22 : 0;
      var hatY = -12.5 - snowman.hatOffset - (snowman.state === 'idle_hat' ? Math.abs(Math.sin(snowman.wavePhase)) * 3 : 0);
      ctx.save();
      ctx.translate(0, hatY);
      ctx.rotate(0.08 + tipAngle);
      drawTopHatShape(ctx);
      ctx.restore();
    }
    ctx.restore();

    // Red scarf + trailing tail
    ctx.fillStyle = redDark;
    ctx.beginPath();
    ctx.moveTo(4, -29);
    ctx.quadraticCurveTo(10 + snowman.scarfLag * 0.6, -24, 9 + snowman.scarfLag, -15);
    ctx.lineTo(3 + snowman.scarfLag * 0.85, -14.5);
    ctx.quadraticCurveTo(3 + snowman.scarfLag * 0.3, -22, -1, -28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = redMain;
    ctx.beginPath();
    ctx.ellipse(0, -29.5, 13.5, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* ---------------- Deliberate Frosted Blocks (Click Only, Radial Crack!) ---------------- */
  function crackElement(el, clickEvent) {
    var st = frostedMap.get(el);
    if (!st || st.phase === 'thawed' || st.phase === 'cracking') return;

    clearTimeout(st.t1);
    clearTimeout(st.t2);
    clearTimeout(st.t3);

    st.phase = 'cracking';
    el.classList.remove('is-regrowing', 'is-thawed');

    var rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
      var rad = cs ? (parseFloat(cs.borderTopLeftRadius) || 4) : 4;
      var cx = clickEvent && clickEvent.clientX ? clickEvent.clientX : (rect.left + rect.width * 0.5);
      var cy = clickEvent && clickEvent.clientY ? clickEvent.clientY : (rect.top + rect.height * 0.5);
      spawnRadialCrackAndShards(rect, cx, cy, rad);
    }

    // Light contextual reaction the first time the visitor runs code
    if (!speech.runCommented && el.classList.contains('run-btn')) {
      speech.runCommented = true;
      say(pickLine('runCode'), 2.0, false);
    }

    st.t1 = setTimeout(function () {
      el.classList.add('is-thawed');
      st.phase = 'thawed';
    }, prefersReducedMotion() ? 20 : 120);

    st.t2 = setTimeout(function () {
      el.classList.remove('is-thawed');
      el.classList.add('is-regrowing');
      st.phase = 'regrowing';
    }, 4800);

    st.t3 = setTimeout(function () {
      el.classList.remove('is-regrowing');
      st.phase = 'frozen';
    }, 10200);
  }

  function bindFrosted(el) {
    if (!el || frostedMap.has(el)) return;
    if (el.closest('#landing-splash, .lp-portal-stage, .modal, .ai-panel')) return;

    var onClick = function (e) {
      if (performance.now() - lastGrabEnd < 180) return;
      crackElement(el, e);
    };
    var state = { phase: 'frozen', t1: 0, t2: 0, t3: 0, onClick: onClick };
    frostedMap.set(el, state);
    frostedSet.add(el);
    el.classList.add('winter-frosted');

    if (el.matches('.lp-reviews-link, #lp-continue')) {
      el.classList.add('winter-frosted-link');
    } else if (el.matches('.lp-mark, .rv-seal')) {
      el.classList.add('winter-frosted-seal');
    }

    el.addEventListener('click', onClick, { passive: true });
  }

  function scanFrostedElements() {
    if (!mounted) return;
    var nodes = document.querySelectorAll(FROST_ALL_SELECTOR);
    var blockCap = 0;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.matches(FROST_BLOCK_SELECTOR)) {
        if (blockCap >= 4) continue;
        blockCap++;
      }
      bindFrosted(n);
    }
  }

  function clearFrostedElements() {
    frostedSet.forEach(function (el) {
      var st = frostedMap.get(el);
      if (st) {
        clearTimeout(st.t1);
        clearTimeout(st.t2);
        clearTimeout(st.t3);
        el.removeEventListener('click', st.onClick);
        frostedMap.delete(el);
      }
      el.classList.remove('winter-frosted', 'winter-frosted-link', 'winter-frosted-seal', 'is-thawed', 'is-regrowing');
    });
    frostedSet.clear();
  }

  /* ---------------- Unified Splash Screen Winter Touch ---------------- */
  function decorateSplashContainer(container) {
    if (!container || prefersReducedMotion() || container.querySelector('.winter-splash-flurry')) return;
    var flurry = document.createElement('div');
    flurry.className = 'winter-splash-flurry';
    flurry.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 12; i++) {
      var f = document.createElement('span');
      f.className = 'winter-splash-flake';
      f.style.setProperty('--sf-x', (6 + ((i * 83) % 88)) + '%');
      f.style.setProperty('--sf-s', (3 + (i % 4)) + 'px');
      f.style.setProperty('--sf-d', (1.1 + (i % 5) * 0.28).toFixed(2) + 's');
      f.style.setProperty('--sf-delay', (-((i * 0.23) % 1.4)).toFixed(2) + 's');
      f.style.setProperty('--sf-drift', (((i % 2 === 0) ? 1 : -1) * (10 + (i % 4) * 5)) + 'px');
      flurry.appendChild(f);
    }
    container.insertBefore(flurry, container.firstChild);
  }

  function scanSplashOverlays() {
    if (!mounted) return;
    var arrival = document.getElementById('landing-splash');
    if (arrival) decorateSplashContainer(arrival);
    var portalStage = document.querySelector('.lp-portal-stage');
    if (portalStage) decorateSplashContainer(portalStage);
  }

  /* ---------------- Main Loop & Event Handlers ---------------- */
  function resizeCanvases() {
    if (!bgCanvas || !fgCanvas) return;
    vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    vh = window.innerHeight || document.documentElement.clientHeight || 768;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    bgCanvas.width = Math.round(vw * dpr);
    bgCanvas.height = Math.round(vh * dpr);
    fgCanvas.width = Math.round(vw * dpr);
    fgCanvas.height = Math.round(vh * dpr);

    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    isDark = detectDarkTheme();
    buildSnowPatterns(bgCtx, fgCtx);
    initSnowFloor();
    initFlakes();
    snowman.x = Math.min(Math.max(48, snowman.x), Math.max(48, vw - 48));
    if (snowman.state !== 'grabbed' && snowman.state !== 'thrown') {
      snowman.y = getSnowY(snowman.x) + 2;
    }
    if (hat.detached && hat.landed) {
      hat.x = Math.min(Math.max(24, hat.x), Math.max(24, vw - 24));
      hat.y = getSnowY(hat.x) + 1;
    }

    // Back layer (sky + distant back snow floor) only needs redraw on resize or theme change!
    drawBackLayer();
    if (prefersReducedMotion()) renderStaticFrame();
  }

  function renderFrontLayer(animated) {
    if (!fgCtx) return;
    fgCtx.clearRect(0, 0, vw, vh);
    // Plane 3 (on top of page content): falling snowflakes, front physics snow floor,
    // living snowman & hat, snow puffs, radial ice cracks/slivers, and speech bubble
    if (animated) {
      drawFlakes(fgCtx);
      drawPuffs(fgCtx);
    }
    drawFrontSnowFloor(fgCtx);
    drawSnowman(fgCtx);
    drawDetachedHat(fgCtx);
    if (animated) {
      drawCracksAndShards(fgCtx);
      drawSpeechBubble(fgCtx);
    }
  }

  function renderStaticFrame() {
    shards = [];
    cracks = [];
    puffs = [];
    speech.text = '';
    drawBackLayer();
    renderFrontLayer(false);
  }

  function tick(now) {
    if (!mounted || document.hidden || prefersReducedMotion()) {
      rafId = 0;
      return;
    }
    var dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;

    updateSnowFloor(dt);
    updateFlakesAndParticles(dt, now * 0.001);
    updateHat(dt);
    updateSnowman(dt);
    renderFrontLayer(true);

    pointer.vx *= 0.82;
    pointer.vy *= 0.82;

    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!mounted || rafId || document.hidden) return;
    if (prefersReducedMotion()) {
      renderStaticFrame();
      return;
    }
    lastTime = 0;
    rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function isOverInteractiveUi(target) {
    return Boolean(target && target.closest && target.closest(INTERACTIVE_GUARD));
  }

  function onPointerMove(e) {
    var x = e.clientX;
    var y = e.clientY;
    pointer.vx = pointer.active ? (x - pointer.x) : 0;
    pointer.vy = pointer.active ? (y - pointer.y) : 0;
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;

    if (prefersReducedMotion()) return;

    if (dragTarget === 'snowman' || dragTarget === 'hat') {
      dragSamples.push({ x: x, y: y, t: performance.now() });
      if (dragSamples.length > 10) dragSamples.shift();
      return;
    }

    var overUi = isOverInteractiveUi(e.target);
    var canGrab = !overUi && (hitTestHat(x, y) || hitTestSnowman(x, y));
    setGrabCursors(canGrab, false);

    // Tactile snow-furrow carving inside the bottom snow strip
    var surfaceY = getSnowY(x);
    if (y >= surfaceY - 14) {
      var speed = Math.min(30, Math.hypot(pointer.vx, pointer.vy));
      var depth = Math.min(9, 2.2 + (y - (surfaceY - 14)) * 0.22 + speed * 0.16);
      carveSnow(x, depth, 28, pointer.vx);
      if (speed > 3.5 && Math.random() < 0.5) {
        spawnSnowPuff(x, Math.min(y, surfaceY), speed > 12 ? 3 : 1, 0.7, pointer.vx * 1.6);
      }
    }
  }

  function onPointerDown(e) {
    if (prefersReducedMotion() || e.button !== 0) return;
    var x = e.clientX;
    var y = e.clientY;
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;

    if (isOverInteractiveUi(e.target)) {
      // Subtle send-off when picking a course on the landing page
      if (e.target.closest && e.target.closest('.lp-link')) {
        say(pickLine('pickCourse'), 1.2, true);
      }
      return;
    }

    // Prioritize grabbing the dropped hat if overlapping, else grab the snowman
    if (hitTestHat(x, y)) {
      e.preventDefault();
      grabHat(x, y);
      return;
    }

    if (hitTestSnowman(x, y)) {
      e.preventDefault();
      grabSnowman(x, y);
      return;
    }

    var surfaceY = getSnowY(x);
    if (y >= surfaceY - 12) {
      carveSnow(x, 9, 32, 0);
      spawnSnowPuff(x, surfaceY, 6, 0.85);
    }
  }

  function onPointerUp() {
    if (dragTarget === 'snowman') releaseSnowman();
    else if (dragTarget === 'hat') releaseHat();
  }

  function onPointerLeave() {
    pointer.active = false;
    pointer.vx = 0;
    pointer.vy = 0;
    if (dragTarget === 'snowman') releaseSnowman();
    else if (dragTarget === 'hat') releaseHat();
    else setGrabCursors(false, false);
  }

  var lastScrollAt = 0;
  function onScroll() {
    if (prefersReducedMotion() || !snowNodes.length) return;
    var now = performance.now();
    if (now - lastScrollAt < 110) return;
    lastScrollAt = now;
    var waveX = ((now * 0.3) % Math.max(1, vw));
    carveSnow(waveX, 2.8, 56, 4);
  }

  function onVisibilityChange() {
    if (!mounted) return;
    if (document.hidden) {
      if (dragTarget === 'snowman') releaseSnowman();
      else if (dragTarget === 'hat') releaseHat();
      stopLoop();
    } else {
      startLoop();
    }
  }

  /* ---------------- Lifecycle (Mount / Unmount) ---------------- */
  function mount() {
    if (mounted || !document.body) return;
    mounted = true;
    ensureStylesheet();
    preloadSprites();
    document.documentElement.dataset.winterScene = 'on';

    bgCanvas = document.createElement('canvas');
    bgCanvas.className = 'winter-bg';
    bgCanvas.setAttribute('aria-hidden', 'true');
    bgCtx = bgCanvas.getContext('2d');

    fgCanvas = document.createElement('canvas');
    fgCanvas.className = 'winter-fg';
    fgCanvas.setAttribute('aria-hidden', 'true');
    fgCtx = fgCanvas.getContext('2d');

    document.body.insertBefore(bgCanvas, document.body.firstChild);
    document.body.appendChild(fgCanvas);

    resizeCanvases();
    initSnowman();
    scanFrostedElements();
    scanSplashOverlays();

    window.addEventListener('resize', resizeCanvases, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (typeof MutationObserver === 'function') {
      themeObserver = new MutationObserver(function () {
        var nextDark = detectDarkTheme();
        if (nextDark !== isDark) {
          isDark = nextDark;
          buildSnowPatterns(bgCtx, fgCtx);
          drawBackLayer();
          if (prefersReducedMotion()) renderStaticFrame();
        }
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'data-palette']
      });

      domObserver = new MutationObserver(function () {
        scanSplashOverlays();
        clearTimeout(frostScanTimer);
        frostScanTimer = setTimeout(scanFrostedElements, 180);
      });
      domObserver.observe(document.body, { childList: true, subtree: true });
    }

    startLoop();
  }

  function unmount() {
    mounted = false;
    scheduled = false;
    stopLoop();
    clearTimeout(frostScanTimer);
    dragTarget = null;
    setGrabCursors(false, false);
    delete document.documentElement.dataset.winterScene;

    window.removeEventListener('resize', resizeCanvases);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('scroll', onScroll, true);
    document.removeEventListener('visibilitychange', onVisibilityChange);

    if (themeObserver) { themeObserver.disconnect(); themeObserver = null; }
    if (domObserver) { domObserver.disconnect(); domObserver = null; }

    clearFrostedElements();
    document.querySelectorAll('.winter-splash-flurry').forEach(function (n) { n.remove(); });
    if (bgCanvas && bgCanvas.parentNode) bgCanvas.parentNode.removeChild(bgCanvas);
    if (fgCanvas && fgCanvas.parentNode) fgCanvas.parentNode.removeChild(fgCanvas);
    bgCanvas = null;
    fgCanvas = null;
    bgCtx = null;
    fgCtx = null;
    snowPattern = null;
    backSnowPattern = null;
    flakes = [];
    puffs = [];
    shards = [];
    cracks = [];
    snowNodes = [];
    speech.text = '';
    hat.detached = false;
    hat.grabbed = false;
  }

  function scheduleMount() {
    if (mounted || scheduled) return;
    scheduled = true;
    var run = function () {
      if (!scheduled) return;
      scheduled = false;
      mount();
    };
    if (document.documentElement.classList.contains('from-landing')) {
      run();
      return;
    }
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(run, { timeout: 450 });
    } else {
      setTimeout(run, 80);
    }
  }

  function applyEnabledState(enabled) {
    if (enabled) scheduleMount();
    else unmount();
  }

  window.addEventListener('academy:config-ready', function (e) {
    var flags = e && e.detail && e.detail.flags;
    if (!flags || typeof flags.winterDecor !== 'boolean') return;
    writeCachedFlag(flags.winterDecor);
    applyEnabledState(flags.winterDecor);
  });

  if (reducedQuery && typeof reducedQuery.addEventListener === 'function') {
    reducedQuery.addEventListener('change', function () {
      if (!mounted) return;
      if (prefersReducedMotion()) {
        if (dragTarget === 'snowman') releaseSnowman();
        else if (dragTarget === 'hat') releaseHat();
        stopLoop();
        renderStaticFrame();
      } else {
        startLoop();
      }
    });
  }

  function boot() {
    applyEnabledState(resolveInitialEnabled());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
