/* Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo)

   One buddy: physics, behaviour, input and drawing, on a canvas of its own.
   The canvas covers its whole area (the page, or one element on it), so everything here is in area
   coordinates. Everything from outside comes in through `hang` (see stage.js): the area's size,
   the mouse, settings and commands; and everything going out goes through it too (events, and where
   the buddy is, for the other buddies).
   Three ways to live on the page: Hang (from a web), Walk (strolls along the bottom and climbs the
   sides) and Stay (stands in one spot). */
import { Skins } from './skins.js';
import './maker.js';

export function createEngine(hang, cvs, Sound) {
  const ctx = cvs.getContext('2d');

  // ---------- small helpers ----------
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const now = () => performance.now() / 1000;
  const easeOut = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
  const easeOutBack = (u) => {
    const k = clamp(u, 0, 1) - 1;
    return 1 + 2.70158 * k * k * k + 1.70158 * k * k;
  };
  const ease = (rate, dt) => 1 - Math.exp(-rate * dt); // smoothing that doesn't depend on the frame rate
  const wrapAngle = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  let lastLine = '';
  function pick(list) {
    let s = list[0];
    for (let i = 0; i < 5; i++) {
      s = list[Math.floor(Math.random() * list.length)];
      if (s !== lastLine) break;
    }
    lastLine = s;
    return s;
  }

  // ---------- tuning ----------
  const SIZE_SCALE = { small: 0.85, medium: 1.2, big: 1.65 };
  const GRAVITY = 1400; // swinging, px/s²
  const AIR = 0.25; // swing damping
  const FALL_G = 1700; // falling after the web snaps
  const SNAP_SPEED = 2600; // fling faster than this (px/s) and the web snaps
  const BOUNCE = 0.42; // how bouncy the screen edges are
  const FRICTION = 0.5; // how grippy the screen edges are
  const DRAG_FOLLOW = 190; // drag further sideways than this and the web's top point slides along
  const ANCHOR_EDGE = 90; // the web's top point stays this far from the outer screen edges
  const SLEEP_AFTER = 75; // seconds without attention before a nap
  const TRAVEL_EVERY = 150; // wander to another screen at most this often (seconds)
  const MAX_STEP = 1 / 240; // physics step
  const RISE_TIME = 0.75; // getting back up after a fall
  const STAND_TIME = 0.5;
  const WALK_SPEED = 78; // walking, px/s at medium size
  const CLIMB_SPEED = 62; // climbing up the side of the screen
  const BREAK_SPEED = 1050; // the robot falls to pieces when it lands harder than this (px/s)
  const DISMOUNT_AFTER = 1.1; // Walk/Stay: seconds on the web before letting go
  const BOX = { x0: -58, x1: 58, y0: -128, y1: 12 }; // character canvas, in skin units
  const BOX_R = Math.hypot(Math.max(-BOX.x0, BOX.x1), Math.max(-BOX.y0, BOX.y1));
  const DEFAULT_ENDS = [[0, -8, 12], [0, -80, 18]]; // feet and head, for bumping into things
  const FONT = 'system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

  // ---------- what the buddy says (a language pack: see lang/en.js) ----------
  let TX, LINES, HELLO, ANGRY, WAKE, DIZZY, WHEE, WALL, WIND, SNAP, BUMP, BUMP_HARD, OOPS, STRIKE, LANDED, BACK,
    TRAVEL, ARRIVE, NO_SCREEN, NAG, SHAKE, SHAKE_HARD, SHAKE_SICK, SHAKE_AFTER, SHAKE_SLEEPY, SHAKE_FUN, WALK_SAY,
    CLIMB_SAY, TOP_SAY, JUMP_SAY, SLIP, HELD_SAY, MODE_SAY, BREAK, SCATTERED, REBUILT, FLICK, FLICK_HEAD, PIC_BREAK,
    PIC_SCATTERED, PIC_REBUILT, PIC_FLICK, PIC_FLICK_HEAD, IDLE_SAY, REMIND, RIDE_FUN, RIDE_FAST;
  function useText(T) {
    TX = T;
    ({
      lines: LINES,
      hello: HELLO,
      angry: ANGRY,
      wake: WAKE,
      dizzy: DIZZY,
      whee: WHEE,
      wall: WALL,
      wind: WIND,
      snap: SNAP,
      bump: BUMP,
      bumpHard: BUMP_HARD,
      oops: OOPS,
      strike: STRIKE,
      landed: LANDED,
      back: BACK,
      travel: TRAVEL,
      arrive: ARRIVE,
      noScreen: NO_SCREEN,
      nag: NAG,
      shake: SHAKE,
      shakeHard: SHAKE_HARD,
      shakeSick: SHAKE_SICK,
      shakeAfter: SHAKE_AFTER,
      shakeSleepy: SHAKE_SLEEPY,
      shakeFun: SHAKE_FUN,
      walk: WALK_SAY,
      climb: CLIMB_SAY,
      top: TOP_SAY,
      jump: JUMP_SAY,
      slip: SLIP,
      held: HELD_SAY,
      mode: MODE_SAY,
      break: BREAK,
      scattered: SCATTERED,
      rebuilt: REBUILT,
      flick: FLICK,
      flickHead: FLICK_HEAD,
      picBreak: PIC_BREAK,
      picScattered: PIC_SCATTERED,
      picRebuilt: PIC_REBUILT,
      picFlick: PIC_FLICK,
      picFlickHead: PIC_FLICK_HEAD,
      idle: IDLE_SAY,
      remind: REMIND,
      rideFun: RIDE_FUN,
      rideFast: RIDE_FAST,
    } = T);
  }
  useText(hang.text);

  // ---------- screens ----------
  let W = hang.width();
  let H = hang.height();
  let DPR = hang.dpr();

  // areas = the usable part of each screen (above the taskbar), in window coordinates
  function makeGeo(g) {
    const areas = g.areas && g.areas.length ? g.areas : [{ x: 0, y: 0, w: g.width || W, h: g.height || H }];
    return {
      winX: g.winX || 0,
      winY: g.winY || 0,
      areas,
      L: Math.min(...areas.map((a) => a.x)),
      R: Math.max(...areas.map((a) => a.x + a.w)),
      neighbors: g.neighbors || { left: false, right: false },
      screens: g.screens || 1,
      anchor: g.anchor,
      hz: g.hz || null,
    };
  }
  let geo = makeGeo({ width: W, height: H });

  function areaAt(x) {
    let best = geo.areas[0];
    let bestGap = Infinity;
    for (const a of geo.areas) {
      if (x >= a.x && x < a.x + a.w) return a;
      const gap = x < a.x ? a.x - x : x - (a.x + a.w);
      if (gap < bestGap) {
        bestGap = gap;
        best = a;
      }
    }
    return best;
  }
  const topAt = (x) => areaAt(x).y;
  const bottomAt = (x) => {
    const a = areaAt(x);
    return a.y + a.h;
  };
  // (in a small area the web may come closer to the sides)
  const anchorEdge = () => Math.min(ANCHOR_EDGE, (geo.R - geo.L) / 4);
  const clampAnchorX = (x) => clamp(x, geo.L + anchorEdge(), geo.R - anchorEdge());

  // the screen next door on one side (null if there is none)
  function nextArea(dir, x) {
    const a = areaAt(x);
    const side = geo.areas.filter((b) => b !== a && (dir > 0 ? b.x >= a.x + a.w - 4 : b.x + b.w <= a.x + 4));
    if (!side.length) return null;
    return side.reduce((p, q) => (dir > 0 ? (q.x < p.x ? q : p) : q.x > p.x ? q : p));
  }
  function sideHasScreen(dir, x) {
    return !!(dir < 0 ? geo.neighbors.left : geo.neighbors.right) || !!nextArea(dir, x);
  }

  // ---------- state ----------
  let skinId = 'ninja';
  const mySkins = {}; // this buddy's own characters: a made-up design, a picture
  const getSkin = (id) => mySkins[id] || Skins.get(id);
  let skin = getSkin(skinId);
  let scale = SIZE_SCALE.medium;
  let pendingSkin = null;
  let picFlip = 0; // your picture turns the right way up while hanging (0..1)
  let wander = true;
  let chatty = true; // says things on its own (it always answers when you poke or shake it)
  let buddyName = '';
  let behavior = 'hang'; // hang | walk | stay
  let buddyId = 'main'; // which buddy this window shows (there can be several)
  const restKey = () => (buddyId === 'main' ? 'restFrac' : `restFrac:${buddyId}`);

  const st = {
    // hanging: dropping | live | zipping
    // free: flying | landed | climbing (back up a new web) | ground | wall | hop | held | broken
    mode: 'hidden',
    ax: W - 220, // where the web is attached (window x)
    ay: 0, // ...and how high (the top of that screen)
    angle: 0, // swing angle (radians)
    vel: 0, // swing speed (radians/s)
    len: -300, // web length (px); negative = pulled up above the screen
    lenVel: 0,
    rest: 260, // the length the web settles at
    liveAt: 0,
    onZipped: null,
    inWall: false,
    // free flight after the web snaps: centre of mass, speed, rotation and spin
    fx: 0, fy: 0, fvx: 0, fvy: 0, frot: 0, fspin: 0,
    inertia: 1000, flyT: 0, restT: 0, frozen: false, travelDir: 0, lastThud: 0, ouch: false,
    // lying on the floor, then getting up
    landT: 0, landRot0: 0, lieFor: 1, pivX: 0, pivY: 0, floorY: 0,
    // climbing back up
    shotT: 0, webX: 0, climbV: 0,
    stub: null, // broken piece of web springing back up
    travel: null, // pumping up a swing to jump to the next screen
    // on its own feet (Walk / Stay): where the feet are
    gx: 0, gy: 0, hasWeb: false, afterClimb: null, standExtra: 0, tada: false,
    // the robot in pieces
    breakHit: false, brokeAt: 0, bitsRest: 0, rebuildAt: 0, rebuilding: false, homeX: 0, homeY: 0,
    twitchAt: 0, lastClink: 0, lastFlickSay: 0,
  };
  // walking about (Walk and Stay)
  const gnd = {
    target: null, then: null, v: 0, dir: 1, phase: 0, speedMul: 1, traveling: false,
    wall: 0, wallStage: '', wallUntil: 0, climbTo: 0, saidTop: false,
    hop: null, landT: -9, sitAmt: 0, savedAt: -99,
  };
  // dangling from the mouse (Walk and Stay)
  const held = { lx: 0, ly: 0, d: 0, ag: 0, th: 0, w: 0, px: 0, py: 0, vx: 0, vy: 0, L: 1 };
  let bits = null; // the robot's parts after a hard fall
  const beh = {
    lastInteract: now(), nextIdle: now() + rand(5, 9), action: null, asleep: false,
    blinkT: -9, blinkNext: now() + 2,
    exprUntil: 0, exprEyes: 'open', exprMouth: 'smile',
    angryUntil: 0, dizzyUntil: 0, dizzy: 0, wobbleUntil: 0, clicks: [], zzzNext: 0, lastTravel: now(),
  };
  const gust = { t0: -99, dur: 1, str: 0, next: now() + rand(20, 40) };
  const drag = { pending: false, active: false, sx: 0, sy: 0, scrX: 0, scrY: 0, along: 0, t0: 0, lx: 0, ly: 0 };
  const knot = { x: 0 };
  const shake = { energy: 0, dx: 0, dy: 0, lastFlip: 0, stage: 0, woke: false };
  const samples = []; // recent mouse positions (screen coordinates) while dragging
  const mouse = { x: -1e4, y: -1e4, t: -99, inside: false, realT: -99 }; // realT: the last real mouse event
  let anchorDragging = false;
  let interactive = false;
  let hoverChar = false;
  let hoverAnchor = false;
  let hoverSign = false;
  let cursor = '';
  let bubble = null;
  let bubbleSide = 0; // which side of the head speech bubbles go (kept steady so they're easy to read)
  let reminder = null;
  const remQueue = []; // reminders waiting for their turn (one sign at a time) or for the buddy to be ready
  let signBox = null;
  let curPose = null;
  const parts = [];

  // ---------- layout ----------
  const isHanging = () => st.mode === 'dropping' || st.mode === 'live' || st.mode === 'zipping';
  const isFree = () => st.mode !== 'hidden' && !isHanging();
  const onFeet = () => st.mode === 'ground' || st.mode === 'wall' || st.mode === 'hop';
  const grounded = () => behavior !== 'hang'; // Walk or Stay
  const pace = () => scale / SIZE_SCALE.medium; // bigger buddies take bigger steps
  const charH = () => skin.height * scale;
  const halfW = () => skin.halfW * scale;
  const ends = () => skin.ends || DEFAULT_ENDS;
  const minLen = () => 24;
  const roomBelow = () => bottomAt(st.ax) - st.ay;
  const maxLen = () => Math.max(60, roomBelow() - charH() - 14 - (reminder ? 92 : 0));
  const hardMax = () => Math.max(60, roomBelow() - charH() - 10);

  let prevBox = null; // what was drawn last frame (cleared next frame)
  function resize() {
    W = hang.width();
    H = hang.height();
    DPR = hang.dpr();
    cvs.width = Math.round(W * DPR);
    cvs.height = Math.round(H * DPR);
    prevBox = null;
  }
  hang.onResize(resize);

  // The window moved or changed size: keep everything where it is on the real screen.
  // adopt = also take the saved web position from the main process.
  function applyGeometry(g, adopt) {
    if (!g) return;
    const ng = makeGeo(g);
    const dx = geo.winX - ng.winX;
    const dy = geo.winY - ng.winY;
    if (dx || dy) shiftAll(dx, dy);
    geo = ng;
    applyHz(ng.hz);
    wake(0.3);
    if (adopt && Number.isFinite(g.anchor)) st.ax = g.anchor;
    st.ax = clampAnchorX(st.ax);
    if (adopt || st.mode === 'hidden') st.ay = topAt(st.ax);
  }

  // everything it has on screen moves by (dx, dy)
  function shiftAll(dx, dy) {
    {
      st.ax += dx;
      st.ay += dy;
      st.fx += dx;
      st.fy += dy;
      st.webX += dx;
      st.pivX += dx;
      st.pivY += dy;
      st.floorY += dy;
      if (st.stub) {
        st.stub.ax += dx;
        st.stub.ay += dy;
      }
      if (bubble && bubble.x != null) {
        bubble.x += dx;
        bubble.y += dy;
      }
      for (const p of parts) {
        p.x += dx;
        p.y += dy;
      }
      st.gx += dx;
      st.gy += dy;
      st.homeX += dx;
      st.homeY += dy;
      if (gnd.target != null) gnd.target += dx;
      gnd.climbTo += dy;
      if (gnd.hop) {
        gnd.hop.x0 += dx;
        gnd.hop.y0 += dy;
        gnd.hop.fx += dx;
        gnd.hop.fy += dy;
      }
      held.px += dx;
      held.py += dy;
      if (bits) {
        for (const b of bits) {
          b.x += dx;
          b.y += dy;
          if (b.home) {
            b.home.hx += dx;
            b.home.hy += dy;
            b.home.x0 += dx;
            b.home.y0 += dy;
          }
        }
      }
    }
  }

  function saveRest() {
    try {
      hang.store.setItem(restKey(), String(st.rest / roomBelow()));
    } catch {
      /* not important */
    }
  }

  // ---------- character position ----------
  function bodyAngle() {
    return st.angle - clamp(st.vel * 0.045, -0.25, 0.25);
  }
  // feet position + rotation of the character on screen
  function xform(sx = curPose ? curPose.scaleX : 1) {
    let x;
    let y;
    let rot;
    if (st.mode === 'broken' && bits) {
      // in pieces: follow the head (speech bubbles, stars and the eyes go with it)
      const hb = bits.find((b) => b.p.id === 'head') || bits[0];
      const c = Math.cos(hb.a);
      const s = Math.sin(hb.a);
      const [lx, ly] = hb.p.at;
      return { F: { x: hb.x - (lx * c - ly * s) * scale, y: hb.y - (lx * s + ly * c) * scale }, rot: hb.a, c, s, sx: 1 };
    }
    if (isFree()) {
      const d = skin.cy * scale;
      rot = st.frot;
      x = st.fx - d * Math.sin(rot);
      y = st.fy + d * Math.cos(rot);
    } else {
      x = st.ax + Math.sin(st.angle) * st.len;
      y = st.ay + Math.cos(st.angle) * st.len;
      rot = Math.PI - bodyAngle();
    }
    return { F: { x, y }, rot, c: Math.cos(rot), s: Math.sin(rot), sx };
  }
  function toWorld(lx, ly, X) {
    const x = lx * scale * X.sx;
    const y = ly * scale;
    return { x: X.F.x + x * X.c - y * X.s, y: X.F.y + x * X.s + y * X.c };
  }
  function toLocal(wx, wy, X) {
    const dx = wx - X.F.x;
    const dy = wy - X.F.y;
    const sx = Math.max(0.35, Math.abs(X.sx));
    return { x: (dx * X.c + dy * X.s) / (scale * sx), y: (-dx * X.s + dy * X.c) / scale };
  }

  const GRABBABLE = ['live', 'dropping', 'landed', 'ground', 'wall', 'hop', 'flying'];
  function hitChar(mx, my) {
    if (!GRABBABLE.includes(st.mode)) return false;
    const l = toLocal(mx, my, xform());
    const b = skin.bbox;
    if (!(l.x >= b[0] && l.x <= b[1] && l.y >= b[2] && l.y <= b[3])) return false;
    // your picture: only where there is picture (clicks go through its see-through parts)
    return skin.hit ? skin.hit(l.x, l.y, curPose) : true;
  }
  // a robot part lying around (you can flick them)
  function hitBit(mx, my) {
    if (st.mode !== 'broken' || !bits) return null;
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      if (b.home && b.home.started) continue;
      for (const e of bitEnds(b)) if (Math.hypot(mx - e.x, my - e.y) < e.r + 7) return b;
    }
    return null;
  }
  function hitAnchor(mx, my) {
    return isHanging() && Math.abs(mx - st.ax) < 16 && my > st.ay - 4 && my < st.ay + 26;
  }
  function hitSign(mx, my) {
    const s = signBox;
    return !!s && mx >= s.x && mx <= s.x + s.w && my >= s.y - 6 && my <= s.y + s.h;
  }

  // ---------- talking & moods ----------
  let lastSayT = -99;
  function say(text, life = 2.4) {
    // a new line replaces the old one in the same bubble, so it doesn't jump around
    const old = bubble && now() - bubble.t0 < bubble.life - 0.25 ? bubble : null;
    bubble = { text, t0: now(), life, x: old ? old.x : null, y: old ? old.y : null, pop: !old };
    lastSayT = now();
    wake();
    if (hang.event && text) hang.event('say', { text });
  }
  // things it says by itself only when it hasn't just said something (no chatter on every bump)
  function chimeIn(list, life = 2, quiet = 3) {
    if (now() - lastSayT < quiet) return false;
    say(pick(list), life);
    return true;
  }
  function setExpr(eyes, mouth, dur) {
    beh.exprEyes = eyes;
    beh.exprMouth = mouth;
    beh.exprUntil = now() + dur;
  }
  // returns true if this woke the buddy up
  function noticed() {
    beh.lastInteract = now();
    beh.nextIdle = Math.max(beh.nextIdle, now() + 5);
    if (beh.asleep) {
      beh.asleep = false;
      say(pick(WAKE), 2.2);
      setExpr('surprised', 'o', 0.9);
      return true;
    }
    return false;
  }

  // ---------- physics: hanging ----------
  function windAt(t) {
    let w = 26 * Math.sin(t * 0.63) + 16 * Math.sin(t * 1.37 + 1.3) + 8 * Math.sin(t * 2.9 + 0.4);
    const u = (t - gust.t0) / gust.dur;
    if (u >= 0 && u <= 1) w += gust.str * Math.sin(Math.PI * u);
    return w;
  }

  function physics(dt, t) {
    switch (st.mode) {
      case 'hidden':
      case 'landed':
      case 'climbing':
        return;
      case 'flying':
        if (!st.frozen) flyStep(dt);
        return;
      case 'ground':
        if (!st.frozen) groundStep(dt, t);
        return;
      case 'wall':
        wallStep(dt, t);
        return;
      case 'hop':
        hopStep(t);
        return;
      case 'held':
        heldStep(dt);
        return;
      case 'broken':
        brokenStep(dt, t);
        return;
      default:
    }
    // the web's top point moves to the top of whichever screen it is on
    st.ay += (topAt(st.ax) - st.ay) * ease(14, dt);
    if (drag.active) {
      dragStep(dt);
      return;
    }
    if (anchorDragging) knotStep(dt);
    swingStep(dt, t);
  }

  function swingStep(dt, t) {
    const zipping = st.mode === 'zipping';

    // a pendulum, nudged by the wind
    const L = Math.max(st.len, 40);
    let acc = -(GRAVITY / L) * Math.sin(st.angle) + (windAt(t) * Math.cos(st.angle)) / L - AIR * st.vel;
    if (zipping) acc -= 4 * st.vel + 12 * st.angle;
    if (st.mode === 'dropping') acc -= 2.5 * st.vel; // the bungee bounce shouldn't pump the swing
    if (st.travel && st.mode === 'live') acc += 1.8 * Math.sign(st.vel || st.travel.dir);
    if (t < beh.wobbleUntil) acc += Math.sin(t * 6.5) * 2.2; // woozy after being shaken
    // swinging very high gets gently harder instead of hitting a hard stop
    const over = Math.abs(st.angle) - 1.2;
    if (over > 0) {
      const s = Math.sign(st.angle);
      acc -= s * over * 140;
      if (st.vel * s > 0) acc -= st.vel * 5;
    }

    // the screen edge pushes back like a cushion, so bumps look soft instead of snapping
    const w = wallPen();
    if (w && !zipping) {
      const into = st.vel * w.dir;
      if (!st.inWall) {
        st.inWall = true;
        const hit = into * w.reach;
        if (hit > 380) onWallHit(hit);
      }
      acc -= w.dir * (w.pen / w.reach) * 5200;
      if (into > 0) acc -= st.vel * 16;
    } else if (!w) {
      st.inWall = false;
    }

    st.vel += acc * dt;
    st.angle += st.vel * dt;
    if (Math.abs(st.angle) > 1.6) {
      st.angle = Math.sign(st.angle) * 1.6;
      if (st.vel * st.angle > 0) st.vel = 0;
    }
    if (w && w.pen > 46) keepInside(); // never sink far into the edge

    // the web is springy, like a bungee cord
    const target = zipping ? -(charH() + 80) : Math.min(reminder ? st.rest + 70 : st.rest, maxLen());
    const k = zipping ? 70 : 55;
    const damp = zipping ? 16 : 5.5;
    st.lenVel += ((target - st.len) * k - st.lenVel * damp) * dt;
    st.len += st.lenVel * dt;
    const hm = hardMax();
    if (st.len > hm) {
      st.len = hm;
      if (st.lenVel > 0) st.lenVel *= -0.3;
    }
  }

  // how far the far end of the body pokes past the outer screen edges
  function wallPen() {
    if (st.len <= 0) return null;
    const reach = st.len + (skin.height - 18) * scale;
    const m = halfW() + 6;
    const x = st.ax + Math.sin(st.angle) * reach;
    if (x < geo.L + m) return { dir: -1, pen: geo.L + m - x, reach };
    if (x > geo.R - m) return { dir: 1, pen: x - (geo.R - m), reach };
    return null;
  }

  // hard limit: put the body back inside the screens
  function keepInside() {
    if (st.len <= 0) return;
    const reach = st.len + (skin.height - 18) * scale;
    const m = halfW() * 0.75 + 4;
    const lo = geo.L + m;
    const hi = geo.R - m;
    const x = st.ax + Math.sin(st.angle) * reach;
    if (x < lo || x > hi) {
      const s = ((x < lo ? lo : hi) - st.ax) / reach;
      if (Math.abs(s) < 1) st.angle = Math.asin(s);
      if (st.vel * (x < lo ? -1 : 1) > 0) st.vel *= -0.3;
    }
  }

  // bumping into the edge of the screen: how much it minds depends on how hard
  function onWallHit(hit) {
    Sound.boing(clamp(hit / 1500, 0.25, 0.8));
    if (hit > 600) setExpr('surprised', 'o', 0.6);
    if (hit > 900) beh.dizzy += 0.4;
    if (hit > 1100 && Math.random() < 0.5) chimeIn(WALL, 1.4);
  }

  // you're holding the buddy: it follows the mouse with a little weight, never jumps
  function dragStep(dt) {
    const tx = drag.scrX - geo.winX;
    const ty = drag.scrY - geo.winY;
    crossScreens(tx);
    // pulled far to the side: the web's top point slides along, even onto other screens
    const pull = tx - st.ax;
    if (Math.abs(pull) > DRAG_FOLLOW) {
      const want = clampAnchorX(tx - Math.sign(pull) * DRAG_FOLLOW);
      st.ax += (want - st.ax) * ease(9, dt);
    }
    const my = clamp(ty, st.ay + 12, bottomAt(tx) - 8);
    const dx = tx - st.ax;
    const dy = my - st.ay;
    const wantAngle = clamp(Math.atan2(dx, dy), -1.45, 1.45);
    const wantLen = clamp(Math.hypot(dx, dy) - drag.along, minLen(), hardMax());
    const k = ease(28, dt);
    const a0 = st.angle;
    const l0 = st.len;
    st.angle += (wantAngle - st.angle) * k;
    st.len += (wantLen - st.len) * k;
    // remember how fast it is moving, so letting go carries on smoothly
    st.vel += ((st.angle - a0) / dt - st.vel) * ease(25, dt);
    st.lenVel += ((st.len - l0) / dt - st.lenVel) * ease(25, dt);
    keepInside();
  }

  // you're dragging the web's top point
  function knotStep(dt) {
    const target = clampAnchorX(knot.x - geo.winX);
    crossScreens(knot.x - geo.winX);
    const nx = st.ax + (target - st.ax) * ease(16, dt);
    if (st.len > 0) {
      const feetX = st.ax + Math.sin(st.angle) * st.len; // the body stays put and swings after it
      st.angle = Math.asin(clamp((feetX - nx) / st.len, -0.97, 0.97));
    }
    st.ax = nx;
  }

  // ---------- physics: flying free ----------
  // The body is two round ends (feet and head) joined together, so it tumbles,
  // bounces and slides off the screen edges like a real thrown toy.
  function inertia() {
    let s = 0;
    let rmax = 0;
    for (const e of ends()) {
      const d = (e[1] + skin.cy) * scale;
      s += d * d;
      rmax = Math.max(rmax, e[2] * scale);
    }
    return 0.4 * s + 0.25 * rmax * rmax;
  }

  function endPos(e) {
    const c = Math.cos(st.frot);
    const s = Math.sin(st.frot);
    const lx = e[0] * scale;
    const ly = (e[1] + skin.cy) * scale;
    const rx = lx * c - ly * s;
    const ry = lx * s + ly * c;
    return { rx, ry, x: st.fx + rx, y: st.fy + ry, r: e[2] * scale };
  }

  // a push from a screen edge (normal nx, ny) at contact point p
  function impact(p, nx, ny, pen) {
    st.fx += nx * pen;
    st.fy += ny * pen;
    const I = st.inertia;
    const vx = st.fvx - st.fspin * p.ry;
    const vy = st.fvy + st.fspin * p.rx;
    const vn = vx * nx + vy * ny;
    if (vn >= 0) return;
    // the robot lands too hard (not when it jumped on purpose): it falls to pieces
    if (skin.pieces && !st.travelDir && -vn > BREAK_SPEED && (ny < -0.5 || -vn > BREAK_SPEED * 1.5)) st.breakHit = true;
    const rn = p.rx * ny - p.ry * nx;
    const e = -vn > 170 ? BOUNCE : 0; // slow touches don't bounce, so it can settle
    const j = (-(1 + e) * vn) / (1 + (rn * rn) / I);
    st.fvx += j * nx;
    st.fvy += j * ny;
    st.fspin += (j * rn) / I;
    // friction along the edge
    const tx = -ny;
    const ty = nx;
    const vx2 = st.fvx - st.fspin * p.ry;
    const vy2 = st.fvy + st.fspin * p.rx;
    const vt = vx2 * tx + vy2 * ty;
    const rt = p.rx * ty - p.ry * tx;
    const jt = clamp(-vt / (1 + (rt * rt) / I), -FRICTION * j, FRICTION * j);
    st.fvx += jt * tx;
    st.fvy += jt * ty;
    st.fspin += (jt * rt) / I;
    bumped(-vn);
  }

  function bumped(speed) {
    const t = now();
    if (speed < 240 || t - st.lastThud < 0.12) return;
    st.lastThud = t;
    Sound.thud(clamp(speed / 1600, 0.2, 1));
    if (speed > 700) setExpr('surprised', 'o', 0.5);
    if (speed > 1500 && !st.ouch) {
      st.ouch = true;
      say(pick(WALL), 1.3);
    }
  }

  // a screen next door whose floor is lower/ceiling higher: this screen's edge acts as a wall
  function stepWall(p, a, floor) {
    const left = p.x - a.x < a.x + a.w - p.x;
    const b = areaAt(left ? a.x - 1 : a.x + a.w + 1);
    if (b === a) return false;
    const deeper = floor ? b.y + b.h > a.y + a.h + 20 : b.y < a.y - 20;
    if (!deeper) return false;
    if (left) impact(p, -1, 0, p.x - a.x + p.r);
    else impact(p, 1, 0, a.x + a.w - p.x + p.r);
    return true;
  }

  // one end of the body against the screen edges; returns true when it is on a floor
  function collideEnd(e) {
    let p = endPos(e);
    if (!geo.neighbors.left && p.x - p.r < geo.L) {
      impact(p, 1, 0, geo.L - (p.x - p.r));
      p = endPos(e);
    } else if (!geo.neighbors.right && p.x + p.r > geo.R) {
      impact(p, -1, 0, p.x + p.r - geo.R);
      p = endPos(e);
    }
    const a = areaAt(p.x);
    const down = p.y + p.r - (a.y + a.h);
    if (down > 0) {
      if (down > Math.max(p.r * 1.3, 24) && stepWall(p, a, true)) return false;
      impact(p, 0, -1, down);
      return true;
    }
    const up = a.y - (p.y - p.r);
    if (up > 0 && !(up > Math.max(p.r * 1.3, 24) && stepWall(p, a, false))) impact(p, 0, 1, up);
    return down > -1.5;
  }

  function flyStep(dt) {
    st.flyT += dt;
    st.fvy += FALL_G * dt;
    const air = 1 - 0.04 * dt;
    st.fvx *= air;
    st.fvy *= air;
    st.fspin *= 1 - 0.2 * dt;
    st.fx += st.fvx * dt;
    st.fy += st.fvy * dt;
    st.frot += st.fspin * dt;

    // one screen at a time (screens with different scaling): carry on to the next screen
    if (geo.neighbors.left && st.fx < geo.L && st.fvx < 0) {
      hop(-1);
      return;
    }
    if (geo.neighbors.right && st.fx > geo.R && st.fvx > 0) {
      hop(1);
      return;
    }

    let floor = false;
    for (const e of ends()) if (collideEnd(e)) floor = true;
    if (st.breakHit) {
      breakApart();
      return;
    }
    if (floor) st.fspin *= 1 - 1.5 * dt; // rolling resistance

    const slow = Math.hypot(st.fvx, st.fvy) < 45 && Math.abs(st.fspin) < 0.9;
    st.restT = floor && slow ? st.restT + dt : 0;
    if (st.restT > 0.3 || (floor && st.flyT > 9) || st.flyT > 14) land();
  }

  // came to rest: lie there for a moment, then get up
  function land() {
    const t = now();
    st.mode = 'landed';
    st.travelDir = 0;
    st.landT = t;
    st.frot = wrapAngle(st.frot);
    st.landRot0 = st.frot;
    const feet = endPos(ends()[0]);
    st.pivX = clamp(feet.x, geo.L + feet.r, geo.R - feet.r);
    st.pivY = feet.y;
    st.floorY = bottomAt(feet.x) - feet.r;
    const fell = Math.abs(st.frot) > 0.5;
    st.lieFor = fell ? 1.1 : 0.25;
    st.fvx = 0;
    st.fvy = 0;
    st.fspin = 0;
    st.standExtra = 0;
    st.tada = false;
    if (grounded() && !fell) {
      // landed on its feet: carry on walking (or standing)
      const F = xform(1).F;
      enterGround(F.x, F.y);
      gnd.landT = t;
      dust(F.x, bottomAt(F.x), 4);
      return;
    }
    beh.dizzyUntil = Math.max(beh.dizzyUntil, t + (fell ? 1.6 : 0.8));
    if (Math.random() < (fell ? 0.9 : 0.5)) say(pick(LANDED), 1.8);
  }

  // one screen at a time only: move the window to the screen next door
  async function hop(dir) {
    st.frozen = true;
    st.stub = null;
    let g = null;
    try {
      g = await hang.hop(dir);
    } catch {
      g = null;
    }
    if (g) {
      applyGeometry(g); // keeps the buddy at the same spot on the real screen
      if (Math.random() < 0.6) say(pick(ARRIVE), 2);
    } else {
      st.fvx = -st.fvx * 0.5;
    }
    st.frozen = false;
  }

  // leave the web and fly: snap = thrown too hard, travel = jumping to another screen
  // fly free from where the body is now (st.fx, st.fy, st.frot)
  function fly(vx, vy, spin, opts = {}) {
    st.fvx = clamp(vx, -4200, 4200);
    st.fvy = clamp(vy, -4200, 4200);
    st.fspin = clamp(spin, -9, 9);
    st.inertia = inertia();
    st.flyT = 0;
    st.restT = 0;
    st.ouch = false;
    st.breakHit = false;
    st.travelDir = opts.travel || 0;
    st.travel = null;
    st.mode = 'flying';
    st.frozen = false;
    beh.action = null;
    beh.asleep = false;
    gnd.wall = 0;
    gnd.hop = null;
    stashReminder();
  }
  function stashReminder() {
    if (reminder) {
      remQueue.unshift({ kind: reminder.kind, title: reminder.title, sub: reminder.sub, life: reminder.life, id: reminder.id });
      reminder = null;
    }
  }

  function launch(vx, vy, opts = {}) {
    const X = xform();
    const c = toWorld(0, -skin.cy, X);
    st.stub = { t0: now(), dx: X.F.x - st.ax, dy: X.F.y - st.ay, ax: st.ax, ay: st.ay };
    st.fx = c.x;
    st.fy = c.y;
    st.frot = X.rot;
    st.hasWeb = true;
    fly(vx, vy, opts.spin ?? -st.vel * 0.8 + clamp(vx, -4200, 4200) / 700 + rand(-1.2, 1.2), opts);
    if (opts.snap) {
      Sound.snap();
      if (hang.event && !opts.knocked) hang.event('throw');
      say(pick(skinId === 'spider' ? SNAP.concat(TX.snapWeb || []) : SNAP), 1.6);
    } else {
      Sound.thwip();
    }
  }

  // shoot a web up and climb it: back to hanging, or (after) off the top of the screen
  function startClimb(t, after) {
    st.webX = clampAnchorX(toWorld(skin.grip[0], skin.grip[1], xform(1)).x);
    st.mode = 'climbing';
    st.shotT = t;
    st.climbV = 0;
    st.afterClimb = after || null;
    st.frot = 0;
    beh.action = null;
    beh.asleep = false;
    gnd.target = null;
    gnd.wall = 0;
    stashReminder();
    Sound.thwip();
  }

  function reattach() {
    st.ax = clampAnchorX(st.webX);
    st.ay = topAt(st.ax);
    hang.saveAnchor(st.ax);
    dropIn(false);
    setTimeout(() => {
      if (isHanging()) say(pick(BACK), 2.2);
    }, 750);
  }

  // pump the swing, then let go toward the screen next door
  function startTravel(dir) {
    if (dir && !sideHasScreen(dir, st.ax)) dir = 0; // no screen on that side
    if (!dir) {
      const options = [-1, 1].filter((d) => sideHasScreen(d, st.ax));
      if (!options.length) {
        if (st.mode === 'live') say(pick(NO_SCREEN), 2);
        return false;
      }
      dir = options[Math.floor(Math.random() * options.length)];
    }
    if (st.mode !== 'live' || drag.active || reminder) return false;
    beh.action = null;
    beh.asleep = false;
    beh.lastTravel = now();
    st.travel = { dir, t0: now() };
    st.vel -= dir * 1.2; // wind up the other way first
    say(pick(TRAVEL), 2);
    return true;
  }

  // let go at the top of the swing, aimed to land a little way into the next screen
  function leap(dir) {
    const X = xform();
    const c = toWorld(0, -skin.cy, X);
    const here = areaAt(c.x);
    const next = nextArea(dir, c.x);
    let targetX;
    let floor;
    if (next) {
      targetX = dir > 0 ? next.x + 320 : next.x + next.w - 320;
      floor = next.y + next.h;
    } else {
      targetX = dir > 0 ? geo.R + 320 : geo.L - 320; // the next screen (one screen at a time)
      floor = here.y + here.h;
    }
    const ceiling = Math.max(here.y, next ? next.y : here.y);
    const room = Math.max(0, c.y - ceiling - skin.radius * scale - 30);
    const vy0 = -Math.min(760, Math.sqrt(2 * FALL_G * room));
    const drop = Math.max(0, floor - skin.cy * scale - c.y);
    const T = (-vy0 + Math.sqrt(vy0 * vy0 + 2 * FALL_G * drop)) / FALL_G;
    const vx = (targetX - c.x) / Math.max(0.3, T);
    launch(vx, vy0, { travel: dir, spin: -st.vel * 0.4 + dir * 2.2 });
  }

  // one screen at a time only: the mouse went past the edge while dragging
  let dragHopping = false;
  function crossScreens(x) {
    if (dragHopping) return;
    const dir = x > geo.R && geo.neighbors.right ? 1 : x < geo.L && geo.neighbors.left ? -1 : 0;
    if (!dir) return;
    dragHopping = true;
    hang
      .hop(dir)
      .then((g) => {
        if (g && st.mode === 'held') {
          applyGeometry(g);
          return;
        }
        if (g) {
          const oldWinX = geo.winX;
          const feetX = st.ax + Math.sin(st.angle) * st.len;
          applyGeometry(g);
          const fx = feetX + (oldWinX - geo.winX); // the feet keep their place on the real screen
          st.ax = clampAnchorX(dir > 0 ? geo.L + ANCHOR_EDGE : geo.R - ANCHOR_EDGE);
          st.ay = topAt(st.ax);
          if (st.len > 0) st.angle = Math.asin(clamp((fx - st.ax) / st.len, -0.97, 0.97));
        }
      })
      .catch(() => {})
      .finally(() => {
        dragHopping = false;
      });
  }

  // ---------- zip up / drop down ----------
  function zipThen(cb) {
    bubble = null;
    st.travel = null;
    if (st.mode === 'hidden') return cb();
    if (st.mode === 'ground' || st.mode === 'wall') {
      startClimb(now(), cb); // shoots a web and climbs away
      return undefined;
    }
    if (st.mode === 'climbing') {
      st.afterClimb = cb;
      return undefined;
    }
    if (isFree()) {
      st.mode = 'hidden';
      bits = null;
      return cb();
    }
    st.mode = 'zipping';
    st.onZipped = cb;
    Sound.zip();
    return undefined;
  }

  // wait until the empty frame is on screen (so hiding never leaves a ghost behind)
  const afterClear = (fn) => setTimeout(fn, 60);

  function dropIn(hello) {
    wake(0.4);
    st.mode = 'dropping';
    st.ay = topAt(st.ax);
    st.len = -(charH() + 30);
    st.lenVel = 0;
    st.angle = rand(-0.15, 0.15);
    st.vel = 0;
    st.inWall = false;
    st.liveAt = now() + 1;
    st.hasWeb = true;
    st.afterClimb = null;
    bits = null;
    gnd.target = null;
    gnd.then = null;
    gnd.wall = 0;
    gnd.hop = null;
    beh.lastInteract = now();
    beh.nextIdle = now() + rand(6, 10);
    beh.asleep = false;
    beh.action = null;
    beh.dizzyUntil = 0; // a new character never starts out dizzy (it may have been in pieces)
    Sound.thwip();
    if (hello) {
      const special = helloOnce;
      helloOnce = null;
      const line = special || (buddyName ? TX.helloNamed.replace(/\{name\}/g, buddyName) : (skinId === 'picture' && picWords().hello) || (skin.isCustom && HELLO.custom) || skin.hello || HELLO[skinId] || TX.hi);
      setTimeout(() => {
        if (isHanging() || onFeet()) say(line, special ? 3.2 : 2.4);
      }, 650);
    }
  }
  let helloOnce = null; // a special first hello (after an update)

  // ---------- on its own feet (Walk and Stay) ----------
  // put the body where it stands with its feet at (x, y), tilted by rot
  function placeFeet(x, y, rot) {
    const d = skin.cy * scale;
    st.frot = rot;
    st.fx = x + d * Math.sin(rot);
    st.fy = y - d * Math.cos(rot);
  }
  const edgeLo = () => (geo.neighbors.left ? -Infinity : geo.L + halfW() * 0.8);
  const edgeHi = () => (geo.neighbors.right ? Infinity : geo.R - halfW() * 0.8);
  const wallX = (side) => (side < 0 ? geo.L + halfW() * 0.8 : geo.R - halfW() * 0.8);

  function enterGround(x, y, keep) {
    st.mode = 'ground';
    st.gx = clamp(x, edgeLo(), edgeHi());
    st.gy = Number.isFinite(y) ? y : bottomAt(st.gx);
    st.hasWeb = false;
    st.travelDir = 0;
    gnd.wall = 0;
    gnd.hop = null;
    if (!keep) {
      gnd.target = null;
      gnd.then = null;
      gnd.v = 0;
      gnd.traveling = false;
      gnd.speedMul = 1;
    }
    placeFeet(st.gx, st.gy, 0);
    beh.nextIdle = Math.max(beh.nextIdle, now() + rand(0.8, 2));
    if (behavior === 'stay' && !keep) rememberSpot(true);
  }

  // remember where it is, so it comes back there next time
  function rememberSpot(force) {
    const t = now();
    if (!force && t - gnd.savedAt < 45) return;
    gnd.savedAt = t;
    hang.saveAnchor(clampAnchorX(st.gx));
  }

  function groundStep(dt, t) {
    let want = 0;
    if (gnd.target != null) {
      const dx = gnd.target - st.gx;
      if (Math.abs(dx) < 2.5) arrive(t);
      else want = Math.sign(dx) * Math.min(WALK_SPEED * pace() * gnd.speedMul, Math.abs(dx) * 2.5 + 14);
    }
    gnd.v += (want - gnd.v) * ease(5, dt);
    if (!want && Math.abs(gnd.v) < 0.5) gnd.v = 0;
    if (want) gnd.dir = Math.sign(want);
    let nx = st.gx + gnd.v * dt;

    if (gnd.v) {
      const s = Math.sign(gnd.v);
      // the screen next door sits higher or lower: jump up or down to it
      const probe = nx + s * halfW() * 0.55;
      const here = bottomAt(st.gx);
      const there = bottomAt(probe);
      if (Math.abs(there - here) > 10) {
        if (here - there > charH() * 1.4) {
          gnd.target = null; // too high to jump up
          gnd.then = null;
          gnd.v = 0;
          return;
        }
        const tx = probe + s * halfW();
        startHop(tx, bottomAt(tx), { apex: 22 * pace(), keep: true });
        return;
      }
      // one screen at a time (mixed scaling): walk on to the next screen
      if ((s > 0 && geo.neighbors.right && nx > geo.R - 2) || (s < 0 && geo.neighbors.left && nx < geo.L + 2)) {
        hopWindow(s);
      }
    }
    const lo = edgeLo();
    const hi = edgeHi();
    if (nx <= lo || nx >= hi) {
      nx = clamp(nx, lo, hi);
      if (gnd.target != null && Math.sign(gnd.target - nx) === Math.sign(gnd.v)) gnd.target = nx;
    }
    st.gx = nx;
    st.gy += (bottomAt(st.gx) - st.gy) * ease(14, dt);
    // one step every ~26 units walked; the body rocks over the foot it stands on
    gnd.phase += (Math.abs(gnd.v) * dt * Math.PI) / (26 * scale);
    const w = clamp(Math.abs(gnd.v) / (WALK_SPEED * pace() * 0.6), 0, 1);
    let rot = Math.sin(gnd.phase) * 0.045 * w;
    if (t < beh.wobbleUntil) rot += Math.sin(t * 6.5) * 0.1; // woozy after being shaken
    placeFeet(st.gx, st.gy, rot);
  }

  function arrive(t) {
    gnd.target = null;
    const then = gnd.then;
    gnd.then = null;
    if (gnd.traveling) {
      gnd.traveling = false;
      gnd.speedMul = 1;
      if (chatty && Math.random() < 0.6) say(pick(ARRIVE), 2);
    }
    if (then && then.climb) {
      startWall(then.climb);
      return;
    }
    beh.nextIdle = t + (behavior === 'walk' ? rand(0.8, 3.5) : rand(5, 12));
    rememberSpot(false);
  }

  function walkTo(x) {
    gnd.target = x;
    gnd.then = null;
    beh.action = null;
  }

  // somewhere else on this screen
  function randomSpot() {
    const a = areaAt(st.gx);
    const lo = Math.max(a.x + halfW() + 24, edgeLo());
    const hi = Math.min(a.x + a.w - halfW() - 24, edgeHi());
    let dir = Math.random() < 0.5 ? -1 : 1;
    const dist = rand(120, 520) * pace();
    if (st.gx + dir * dist > hi || st.gx + dir * dist < lo) dir = -dir;
    return clamp(st.gx + dir * dist, lo, hi);
  }

  function walkToNextScreen(fromMenu) {
    const dirs = [-1, 1].filter((d) => nextArea(d, st.gx) || (d < 0 ? geo.neighbors.left : geo.neighbors.right));
    if (!dirs.length) {
      if (fromMenu) say(pick(NO_SCREEN), 2);
      return false;
    }
    const d = dirs[Math.floor(Math.random() * dirs.length)];
    const na = nextArea(d, st.gx);
    walkTo(na ? na.x + na.w * rand(0.25, 0.75) : d > 0 ? geo.R + 600 : geo.L - 600);
    gnd.traveling = true;
    gnd.speedMul = 1.35;
    beh.lastTravel = now();
    say(pick(TRAVEL), 2);
    return true;
  }

  // the outer edge of the screens it can climb (0 = none it can get to)
  function wallSide() {
    const here = areaAt(st.gx);
    const opts = [];
    for (const side of [-1, 1]) {
      const open = side < 0 ? !geo.neighbors.left : !geo.neighbors.right;
      const sameScreen = areaAt(side < 0 ? geo.L + 1 : geo.R - 1) === here;
      if (open && (sameScreen || wander) && Math.abs(wallX(side) - st.gx) < 2600) opts.push(side);
    }
    if (!opts.length) return 0;
    opts.sort((p, q) => Math.abs(wallX(p) - st.gx) - Math.abs(wallX(q) - st.gx));
    return opts.length > 1 && Math.random() < 0.25 ? opts[1] : opts[0];
  }

  function goClimb(side) {
    if (!side) return;
    walkTo(wallX(side));
    gnd.then = { climb: side };
  }

  // climbing up the side of the screen
  function startWall(side) {
    const floor = bottomAt(st.gx);
    const room = floor - topAt(st.gx) - charH() - 30;
    if (room < 80) return;
    st.mode = 'wall';
    gnd.wall = side;
    gnd.wallStage = 'up';
    gnd.saidTop = false;
    gnd.v = 0;
    gnd.phase = 0;
    gnd.climbTo = floor - Math.max(60, room * rand(0.35, 0.75));
    beh.action = null;
    if (chatty && Math.random() < 0.6) say(pick(CLIMB_SAY), 1.8);
  }

  function wallStep(dt, t) {
    const side = gnd.wall;
    st.gx += (wallX(side) - st.gx) * ease(12, dt);
    const floor = bottomAt(st.gx);
    const sp = CLIMB_SPEED * pace();
    if (gnd.wallStage === 'up' || gnd.wallStage === 'down') {
      gnd.phase += dt * 7; // hand over hand
      const pull = 0.3 + 0.7 * Math.abs(Math.sin(gnd.phase));
      if (gnd.wallStage === 'up') {
        st.gy -= sp * 1.5 * pull * dt;
        if (st.gy <= gnd.climbTo) {
          st.gy = gnd.climbTo;
          gnd.wallStage = 'cling';
          gnd.wallUntil = t + rand(2.5, 5.5);
        }
      } else {
        st.gy += sp * 1.9 * pull * dt;
        if (st.gy >= floor) {
          enterGround(st.gx, floor);
          return;
        }
      }
    }
    placeFeet(st.gx, st.gy, side * 0.07);
  }

  // push off the wall with a flip and land on the floor
  function jumpOffWall() {
    const side = gnd.wall;
    const a = areaAt(st.gx);
    const x1 = clamp(st.gx - side * rand(220, 420) * pace(), a.x + halfW() + 20, a.x + a.w - halfW() - 20);
    startHop(x1, a.y + a.h, { apex: 50 * pace(), rot1: -side * TAU });
    Sound.boing(0.35);
    if (chatty && Math.random() < 0.7) say(pick(JUMP_SAY), 1.5);
  }

  // A jump: the body flies on a real (ballistic) arc and spins at a steady rate,
  // from where it is now to standing at (x1, floor1).
  function startHop(x1, floor1, opts = {}) {
    const g = FALL_G;
    const d = skin.cy * scale;
    const x0 = st.fx;
    const y0 = st.fy;
    const cy1 = floor1 - d;
    const ceiling = Math.min(topAt(x0), topAt(x1)) + skin.radius * scale + 10;
    let rise = Math.max(0, y0 - cy1) + (opts.apex ?? 40);
    rise = Math.min(rise, Math.max(0, y0 - ceiling));
    const vy = -Math.sqrt(2 * g * rise);
    const disc = vy * vy + 2 * g * (cy1 - y0);
    const T = Math.max(0.2, disc > 0 ? (-vy + Math.sqrt(disc)) / g : 0.35);
    gnd.hop = {
      x0, y0, vx: (x1 - x0) / T, vy, rot0: st.frot, rot1: opts.rot1 ?? 0, T, t0: now(),
      fx: x1, fy: floor1, keep: !!opts.keep,
    };
    beh.asleep = false;
    st.mode = 'hop';
  }

  function hopStep(t) {
    const h = gnd.hop;
    if (!h) return;
    const k = Math.min(t - h.t0, h.T);
    st.fx = h.x0 + h.vx * k;
    st.fy = h.y0 + h.vy * k + 0.5 * FALL_G * k * k;
    st.frot = h.rot0 + (h.rot1 - h.rot0) * (k / h.T);
    if (t - h.t0 >= h.T) {
      enterGround(h.fx, h.fy, h.keep);
      gnd.landT = t;
      Sound.thud(0.22);
      dust(h.fx, h.fy, 5);
    }
  }

  const hopInPlace = () => startHop(st.gx, bottomAt(st.gx), { apex: 32 * pace() });

  // Walk/Stay: let go of the web and flip down onto the floor
  function dismount() {
    const X = xform();
    const c = toWorld(0, -skin.cy, X);
    st.stub = { t0: now(), dx: X.F.x - st.ax, dy: X.F.y - st.ay, ax: st.ax, ay: st.ay };
    st.fx = c.x;
    st.fy = c.y;
    st.frot = X.rot;
    st.hasWeb = false;
    st.travel = null;
    beh.action = null;
    stashReminder();
    const a = areaAt(c.x);
    const x1 = clamp(c.x + st.vel * 55 + rand(-25, 25), a.x + halfW() + 16, a.x + a.w - halfW() - 16);
    startHop(x1, a.y + a.h, { apex: 24 * pace(), rot1: x1 >= c.x ? TAU : 0 });
    Sound.pop();
  }

  // one screen at a time only: walk across to the screen next door
  let windowHopping = false;
  async function hopWindow(dir) {
    if (windowHopping) return;
    windowHopping = true;
    st.frozen = true;
    try {
      const g = await hang.hop(dir);
      if (g) applyGeometry(g);
      else {
        gnd.target = null;
        gnd.v = 0;
      }
    } catch {
      /* stay here */
    }
    st.frozen = false;
    windowHopping = false;
  }

  // what to do next, when it's up to the buddy
  function groundBrain(t) {
    if (drag.active || drag.pending || st.frozen) return;
    if (!beh.asleep && !reminder && !beh.action && gnd.target == null && t - beh.lastInteract > SLEEP_AFTER) {
      beh.asleep = true; // sits down for a nap
    }
    if (beh.asleep || reminder) {
      gnd.target = null;
      gnd.then = null;
      return;
    }
    if (gnd.target != null || beh.action || t < beh.nextIdle) return;
    const walk = behavior === 'walk';
    const pool = [];
    if (walk) pool.push(['walk', 3.4]);
    for (const [name, , w] of ACTIONS) if (name !== 'travel') pool.push([name, w * (walk ? 0.5 : 1)]);
    pool.push(['sit', walk ? 0.6 : 1.5]);
    if (walk && wallSide()) pool.push(['climb', 1]);
    const otherScreen = nextArea(-1, st.gx) || nextArea(1, st.gx) || geo.neighbors.left || geo.neighbors.right;
    if (walk && wander && otherScreen && t - beh.lastTravel > 90) pool.push(['travel', 0.8]);
    let r = Math.random() * pool.reduce((s, x) => s + x[1], 0);
    let choice = pool[pool.length - 1][0];
    for (const [name, w] of pool) {
      r -= w;
      if (r <= 0) {
        choice = name;
        break;
      }
    }
    switch (choice) {
      case 'walk':
        walkTo(randomSpot());
        if (chatty && Math.random() < 0.18) say(pick(WALK_SAY), 2);
        break;
      case 'climb':
        goClimb(wallSide());
        break;
      case 'travel':
        walkToNextScreen(false);
        break;
      case 'sit':
        beh.action = { type: 'sit', t0: t, dur: rand(6, 12) };
        break;
      default:
        doAction(choice, t);
    }
  }

  // ---------- held by the mouse (Walk and Stay) ----------
  // It dangles from the spot you grabbed, like a real thing held at one point:
  // a pendulum whose pivot is the mouse, so moving the mouse swings it about.
  function startHeld(lx, ly) {
    const X = xform(1);
    const grab = toWorld(lx, ly, X);
    const c = toWorld(0, -skin.cy, X);
    const spin = st.mode === 'flying' ? st.fspin : 0;
    st.fx = c.x;
    st.fy = c.y;
    st.frot = X.rot;
    held.lx = lx * scale;
    held.ly = (ly + skin.cy) * scale;
    held.d = Math.hypot(held.lx, held.ly);
    held.ag = Math.atan2(-held.lx, -held.ly);
    held.th = wrapAngle(held.ag - st.frot);
    held.w = -spin * 0.5;
    held.px = grab.x;
    held.py = grab.y;
    held.vx = 0;
    held.vy = 0;
    held.L = held.d > 1 ? inertia() / held.d + held.d : 1;
    st.mode = 'held';
    st.travelDir = 0;
    gnd.wall = 0;
    gnd.hop = null;
    gnd.target = null;
    gnd.then = null;
    beh.action = null;
  }

  function heldStep(dt) {
    const tx = drag.scrX - geo.winX;
    const ty = drag.scrY - geo.winY;
    crossScreens(tx);
    const k = ease(40, dt);
    const nx = held.px + (tx - held.px) * k;
    const ny = held.py + (ty - held.py) * k;
    const vx = (nx - held.px) / dt;
    const vy = (ny - held.py) / dt;
    const ax = (vx - held.vx) / dt;
    const ay = (vy - held.vy) / dt;
    held.px = nx;
    held.py = ny;
    held.vx = vx;
    held.vy = vy;
    if (held.d > 4) {
      const acc = -((GRAVITY - ay) * Math.sin(held.th) + ax * Math.cos(held.th)) / held.L - 1.4 * held.w;
      held.w = clamp(held.w + acc * dt, -25, 25);
      held.th += held.w * dt;
    }
    st.frot = held.ag - held.th;
    st.fx = held.px + held.d * Math.sin(held.th);
    st.fy = held.py + held.d * Math.cos(held.th);
    // never through the floor or past the outer edges
    let up = 0;
    let push = 0;
    for (const e of ends()) {
      const p = endPos(e);
      up = Math.max(up, p.y + p.r - bottomAt(p.x));
      if (!geo.neighbors.left && p.x - p.r < geo.L) push = Math.max(push, geo.L - (p.x - p.r));
      if (!geo.neighbors.right && p.x + p.r > geo.R) push = Math.min(push, geo.R - (p.x + p.r));
    }
    if (up > 0) {
      held.py -= up;
      st.fy -= up;
      held.w *= 1 - 6 * dt;
    }
    if (push) {
      held.px += push;
      st.fx += push;
    }
  }

  function releaseHeld(t) {
    const v = mouseVel(0.08, t);
    const swing = held.d * held.w;
    fly(v.vx + swing * Math.cos(held.th), v.vy - swing * Math.sin(held.th), -held.w);
  }

  // ---------- the robot falls to pieces (and puts itself back together) ----------
  function bitEnds(b) {
    const c = Math.cos(b.a);
    const s = Math.sin(b.a);
    return b.p.ends.map(([ex, ey, er]) => {
      const lx = ex * scale;
      const ly = ey * scale;
      const rx = lx * c - ly * s;
      const ry = lx * s + ly * c;
      return { rx, ry, x: b.x + rx, y: b.y + ry, r: er * scale };
    });
  }

  // a part pushed out of a screen edge (normal nx, ny) at one of its ends
  function bitWall(b, e, nx, ny, pen) {
    b.x += nx * pen;
    b.y += ny * pen;
    const vx = b.vx - b.w * e.ry;
    const vy = b.vy + b.w * e.rx;
    const vn = vx * nx + vy * ny;
    if (vn >= 0) return 0;
    const rn = e.rx * ny - e.ry * nx;
    const bounce = -vn > 150 ? 0.38 : 0;
    const j = (-(1 + bounce) * vn) / (1 / b.m + (rn * rn) / b.I);
    b.vx += (j * nx) / b.m;
    b.vy += (j * ny) / b.m;
    b.w += (rn * j) / b.I;
    const tx = -ny;
    const ty = nx;
    const vt = (b.vx - b.w * e.ry) * tx + (b.vy + b.w * e.rx) * ty;
    const rt = e.rx * ty - e.ry * tx;
    const jt = clamp(-vt / (1 / b.m + (rt * rt) / b.I), -0.55 * j, 0.55 * j);
    b.vx += (jt * tx) / b.m;
    b.vy += (jt * ty) / b.m;
    b.w += (rt * jt) / b.I;
    return -vn;
  }

  // two parts knocking into each other
  function bitPair(A, B) {
    const EA = bitEnds(A);
    const EB = bitEnds(B);
    for (const ea of EA) {
      for (const eb of EB) {
        let nx = eb.x - ea.x;
        let ny = eb.y - ea.y;
        const dist = Math.hypot(nx, ny);
        const pen = ea.r + eb.r - dist;
        if (pen <= 0 || dist < 1e-6) continue;
        nx /= dist;
        ny /= dist;
        const ia = 1 / A.m;
        const ib = 1 / B.m;
        const sa = ia / (ia + ib);
        A.x -= nx * pen * sa;
        A.y -= ny * pen * sa;
        B.x += nx * pen * (1 - sa);
        B.y += ny * pen * (1 - sa);
        const cx = ea.x + nx * ea.r;
        const cy = ea.y + ny * ea.r;
        const rax = cx - A.x;
        const ray = cy - A.y;
        const rbx = cx - B.x;
        const rby = cy - B.y;
        const rel = () => [B.vx - B.w * rby - (A.vx - A.w * ray), B.vy + B.w * rbx - (A.vy + A.w * rax)];
        let [rvx, rvy] = rel();
        const vn = rvx * nx + rvy * ny;
        if (vn >= 0) continue;
        const ran = rax * ny - ray * nx;
        const rbn = rbx * ny - rby * nx;
        const j = (-(1 + (-vn > 150 ? 0.3 : 0)) * vn) / (ia + ib + (ran * ran) / A.I + (rbn * rbn) / B.I);
        A.vx -= j * nx * ia;
        A.vy -= j * ny * ia;
        A.w -= (ran * j) / A.I;
        B.vx += j * nx * ib;
        B.vy += j * ny * ib;
        B.w += (rbn * j) / B.I;
        [rvx, rvy] = rel();
        const tx = -ny;
        const ty = nx;
        const vt = rvx * tx + rvy * ty;
        const rat = rax * ty - ray * tx;
        const rbt = rbx * ty - rby * tx;
        const jt = clamp(-vt / (ia + ib + (rat * rat) / A.I + (rbt * rbt) / B.I), -0.4 * j, 0.4 * j);
        A.vx -= jt * tx * ia;
        A.vy -= jt * ty * ia;
        A.w -= (rat * jt) / A.I;
        B.vx += jt * tx * ib;
        B.vy += jt * ty * ib;
        B.w += (rbt * jt) / B.I;
        if (-vn > 220) clinkFor(-vn * 0.6, A);
      }
    }
  }

  function clinkFor(speed, b) {
    const t = now();
    if (speed < 160 || t - st.lastClink < 0.05) return;
    st.lastClink = t;
    Sound.clink(rand(0.8, 1.3) * (b.m < 0.3 ? 1.6 : 1), clamp(speed / 1400, 0.15, 0.7));
  }

  function breakApart() {
    const t = now();
    st.breakHit = false;
    const X = xform(1);
    bits = skin.pieces.map((p) => {
      const w = toWorld(p.at[0], p.at[1], X);
      const rx = w.x - st.fx;
      const ry = w.y - st.fy;
      const d = Math.hypot(rx, ry) || 1;
      const small = p.m < 0.3;
      const burst = rand(160, 380) * (small ? 1.6 : 1);
      let ipm = 0;
      let rmax = 0;
      for (const [ex, ey, er] of p.ends) {
        ipm += 0.4 * (ex * ex + ey * ey);
        rmax = Math.max(rmax, er);
      }
      ipm = (ipm + 0.5 * rmax * rmax) * scale * scale;
      return {
        p,
        x: w.x,
        y: w.y,
        a: X.rot,
        // each part keeps the speed it had as part of the body, plus a burst outward
        vx: (st.fvx - st.fspin * ry) * 0.4 + (rx / d) * burst + rand(-90, 90),
        vy: Math.min(0, (st.fvy + st.fspin * rx) * 0.4) - rand(240, 500) * (small ? 1.25 : 1),
        w: st.fspin * 0.5 + rand(-9, 9),
        m: p.m,
        I: p.m * ipm,
        home: null,
      };
    });
    st.mode = 'broken';
    st.brokeAt = t;
    st.bitsRest = 0;
    st.rebuildAt = 0;
    st.rebuilding = false;
    st.hasWeb = false;
    st.stub = null;
    beh.dizzyUntil = t + 60;
    if (skin.isPicture) Sound.shatter();
    else Sound.crash();
    const F = X.F;
    sparks(F.x, Math.min(F.y, bottomAt(F.x) - 4), 10);
    dust(F.x, bottomAt(F.x), 6);
    say(pick(skin.isPicture ? PIC_BREAK : BREAK), 2.2);
  }

  function brokenStep(dt, t) {
    if (!bits) return;
    let calm = true;
    for (const b of bits) {
      const h = b.home;
      if (h && h.started) {
        if (h.done) continue;
        const k = t - h.t0;
        if (k >= h.T) {
          snapHome(b);
          continue;
        }
        // flying back on a real arc, spinning steadily into place
        b.x = h.x0 + h.vx * k;
        b.y = h.y0 + h.vy * k + 0.5 * FALL_G * k * k;
        b.a = h.a0 + h.spin * k;
        continue;
      }
      if (h && t >= h.t0) {
        launchHome(b, t);
        continue;
      }
      b.vy += FALL_G * dt;
      const air = 1 - 0.05 * dt;
      b.vx *= air;
      b.vy *= air;
      b.w *= 1 - 0.1 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.w * dt;
      let floor = false;
      for (let i = 0; i < b.p.ends.length; i++) {
        let e = bitEnds(b)[i];
        if (e.x - e.r < geo.L) clinkFor(bitWall(b, e, 1, 0, geo.L - (e.x - e.r)), b);
        else if (e.x + e.r > geo.R) clinkFor(bitWall(b, e, -1, 0, e.x + e.r - geo.R), b);
        e = bitEnds(b)[i];
        const ar = areaAt(e.x);
        const down = e.y + e.r - (ar.y + ar.h);
        if (down > 0) {
          clinkFor(bitWall(b, e, 0, -1, down), b);
          floor = true;
        } else if (down > -1.5) floor = true;
        const up = ar.y - (e.y - e.r);
        if (up > 0) bitWall(b, e, 0, 1, up);
      }
      if (floor) {
        b.w *= 1 - 4 * dt; // parts don't roll like balls
        b.vx *= 1 - 2 * dt;
      }
      if (Math.hypot(b.vx, b.vy) > 28 || Math.abs(b.w) > 1.2) calm = false;
    }
    for (let i = 0; i < bits.length; i++) {
      const A = bits[i];
      if (A.home && A.home.started) continue;
      for (let j = i + 1; j < bits.length; j++) {
        const B = bits[j];
        if (!(B.home && B.home.started)) bitPair(A, B);
      }
    }
    st.bitsRest = calm ? st.bitsRest + dt : 0;
  }

  // every part picks a spot in the rebuilt robot and is pulled back there, smallest first
  function rebuild(t) {
    st.rebuilding = true;
    beh.dizzyUntil = 0;
    let sx = 0;
    let n = 0;
    for (const b of bits) {
      if (b.m >= 0.5) {
        sx += b.x;
        n++;
      }
    }
    const a = areaAt(n ? sx / n : st.fx);
    const hx = clamp(n ? sx / n : st.fx, a.x + halfW() + 12, a.x + a.w - halfW() - 12);
    st.homeX = hx;
    st.homeY = a.y + a.h;
    const Xh = { F: { x: hx, y: st.homeY }, rot: 0, c: 1, s: 0, sx: 1 };
    for (const b of bits) {
      const h = toWorld(b.p.at[0], b.p.at[1], Xh);
      b.home = { hx: h.x, hy: h.y, t0: t + b.p.order * 0.2 + rand(0, 0.08), started: false, done: false, x0: 0, y0: 0 };
    }
    Sound.whirr(1.6);
    setExpr('surprised', 'o', 1);
  }

  function launchHome(b, t) {
    const h = b.home;
    const dx = h.hx - b.x;
    const dy = h.hy - b.y;
    const T = clamp(0.36 + Math.hypot(dx, dy) * 0.0005, 0.36, 0.7);
    let a1 = Math.round(b.a / TAU) * TAU;
    if (b.p.id === 'head') a1 += dx > 0 ? TAU : -TAU; // a happy spin on the way back
    Object.assign(h, {
      started: true, t0: t, T, x0: b.x, y0: b.y, a0: b.a,
      vx: dx / T, vy: (dy - 0.5 * FALL_G * T * T) / T, spin: (a1 - b.a) / T,
    });
  }

  function snapHome(b) {
    const h = b.home;
    b.x = h.hx;
    b.y = h.hy;
    b.a = 0;
    h.done = true;
    Sound.clink(1 + b.p.order * 0.14, b.m < 0.3 ? 0.35 : 0.6);
    if (b.m >= 0.3) sparks(b.x, b.y, 5);
  }

  function finishRebuild(t) {
    bits = null;
    st.rebuilding = false;
    st.rebuildAt = 0;
    beh.dizzyUntil = 0;
    placeFeet(st.homeX, st.homeY, 0);
    // stand there for a moment, arms up, then carry on as usual
    st.mode = 'landed';
    st.lieFor = 0;
    st.landRot0 = 0;
    st.landT = t - RISE_TIME - 0.001;
    st.pivX = st.homeX;
    st.pivY = st.homeY + ends()[0][1] * scale;
    st.floorY = st.pivY;
    st.standExtra = 1.1;
    st.tada = true;
    say(pick(skin.isPicture ? PIC_REBUILT : REBUILT), 2.4);
    setExpr('happy', 'grin', 1.8);
    Sound.powerUp();
  }

  // what the parts do while lying around
  function brokenBrain(t) {
    if (!bits) return;
    if (st.rebuilding) {
      if (bits.every((b) => b.home && b.home.done)) finishRebuild(t);
      return;
    }
    if (!st.rebuildAt && (st.bitsRest > 0.5 || t - st.brokeAt > 3.5)) {
      st.rebuildAt = t + 1;
      st.twitchAt = t + 0.3;
      if (Math.random() < 0.7) say(pick(skin.isPicture ? PIC_SCATTERED : SCATTERED), 2);
    }
    if (st.rebuildAt) {
      // the parts twitch, trying to find each other
      if (t > st.twitchAt) {
        const b = bits[Math.floor(Math.random() * bits.length)];
        b.vy -= rand(110, 200);
        b.w += rand(-4, 4);
        st.twitchAt = t + rand(0.22, 0.4);
      }
      if (t >= st.rebuildAt) rebuild(t);
    }
  }

  // click a part lying around: it gets kicked away
  function flick(b, mx) {
    const t = now();
    b.vx += clamp((b.x - mx) * 9, -300, 300) + rand(-120, 120);
    b.vy -= rand(380, 560);
    b.w += rand(-11, 11);
    if (b.home && !b.home.started) b.home.t0 = Math.max(b.home.t0, t + 0.7);
    if (!st.rebuilding) {
      st.bitsRest = 0;
      st.rebuildAt = 0;
      st.brokeAt = Math.max(st.brokeAt, t - 1.5);
    }
    Sound.clink(rand(1, 1.5), 0.5);
    beh.lastInteract = t;
    if (t - st.lastFlickSay > 2.5) {
      st.lastFlickSay = t;
      const head = b.p.id === 'head';
      say(pick(skin.isPicture ? (head ? PIC_FLICK_HEAD : PIC_FLICK) : head ? FLICK_HEAD : FLICK), 1.8);
    }
  }

  // little effects
  function sparks(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI, 0);
      const sp = rand(160, 420);
      parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t0: now(), life: rand(0.25, 0.45) });
    }
  }
  function dust(x, y, n) {
    for (let i = 0; i < n; i++) {
      parts.push({
        kind: 'dust', x: x + rand(-8, 8), y: y - 3, vx: (i % 2 ? 1 : -1) * rand(30, 80),
        t0: now(), life: rand(0.35, 0.55), size: rand(3, 5.5) * pace(),
      });
    }
  }

  // ---------- idle animations ----------
  const ACTIONS = [
    // name, seconds, how often
    ['wave', 2.6, 2],
    ['scratch', 2.4, 1.6],
    ['yawn', 2.8, 1.3],
    ['look', 3, 2],
    ['twirl', 1.6, 1],
    ['kick', 2.2, 1.4],
    ['bounce', 1.4, 1],
    ['travel', 0, 0.7],
  ];

  function startAction(t, forced) {
    const canTravel = wander && (sideHasScreen(-1, st.ax) || sideHasScreen(1, st.ax)) && t - beh.lastTravel > TRAVEL_EVERY;
    let a = forced ? ACTIONS.find((x) => x[0] === forced) : null;
    if (!a) {
      const pool = ACTIONS.filter((x) => x[0] !== 'travel' || canTravel);
      let r = Math.random() * pool.reduce((s, x) => s + x[2], 0);
      a = pool[pool.length - 1];
      for (const x of pool) {
        r -= x[2];
        if (r <= 0) {
          a = x;
          break;
        }
      }
    }
    if (a[0] === 'travel') {
      startTravel();
      beh.nextIdle = t + rand(8, 14);
      return;
    }
    doAction(a[0], t);
  }

  // quiet: part of a chat, which already gave the buddy something to say
  function doAction(type, t, quiet = false) {
    const a = ACTIONS.find((x) => x[0] === type);
    if (!a) return;
    beh.action = { type, t0: t, dur: a[1] };
    if (type === 'bounce') {
      if (st.mode === 'ground') hopInPlace();
      else {
        Sound.thwip();
        st.lenVel -= 520;
      }
    }
    if (!chatty || quiet) return;
    if (type === 'yawn') say(TX.yawn, 2.2);
    else if (IDLE_SAY[type] && Math.random() < 0.45) say(pick(IDLE_SAY[type]), 2);
  }

  // ---------- reminders ----------
  const canRemind = () => !drag.active && !st.travel && (grounded() ? st.mode === 'ground' : st.mode === 'live');

  function showReminder(r) {
    // one sign at a time: the others wait their turn (a test from Customize shows right away)
    if (!canRemind() || (reminder && !r.test)) {
      const same = (q) => q.kind === r.kind && q.title === r.title;
      if (!(reminder && same(reminder)) && !remQueue.some(same)) remQueue.push(r);
      return;
    }
    const R = REMIND[r.kind] || REMIND.water;
    beh.asleep = false;
    beh.action = null;
    beh.lastInteract = now();
    reminder = { kind: r.kind, title: r.title || pick(R.titles), sub: r.sub || TX.remindSub, life: r.life || 120, t0: now(), nagged: false, id: r.id || null };
    Sound.chime();
    if (st.mode === 'ground') {
      gnd.target = null;
      gnd.then = null;
      hopInPlace();
    } else st.lenVel += 420;
    say(pick(TX.remindCall), 1.8);
    if (hang.event) hang.event('remind', { id: reminder.id, title: reminder.title, sub: reminder.sub });
  }

  function dismissReminder() {
    if (!reminder) return;
    const R = REMIND[reminder.kind] || REMIND.water;
    const done = reminder;
    reminder = null;
    if (hang.event) hang.event('done', { id: done.id, title: done.title });
    Sound.pop();
    say(pick(R.done), 2.2);
    setExpr('happy', 'grin', 1.6);
    st.lenVel -= 380;
    beh.lastInteract = now();
  }

  // ---------- crashes with other buddies ----------
  function knocked(cmd) {
    const t = now();
    if (drag.active || drag.pending || anchorDragging || st.mode === 'held') return; // you're holding it
    if (hang.event) hang.event('bump', { hard: !!cmd.hard });
    const vx = clamp(Number(cmd.vx) || 0, -3200, 3200);
    const vy = clamp(Number(cmd.vy) || 0, -3200, 3200);
    const speed = Math.hypot(vx, vy);
    const hard = !!cmd.hard;
    beh.asleep = false;
    beh.action = null;
    beh.lastInteract = t;
    if (st.mode === 'broken' && bits) {
      // the parts lying around scatter
      const ax = Number(cmd.at && cmd.at.x) - geo.winX;
      for (const b of bits) {
        if (b.home && b.home.started) continue;
        if (Math.abs(b.x - ax) > 160) continue;
        b.vx += vx * 0.35 + rand(-80, 80);
        b.vy -= rand(250, 450);
        b.w += rand(-8, 8);
      }
      st.bitsRest = 0;
      Sound.clink(1.2, 0.6);
      return;
    }
    if (st.mode === 'flying') {
      st.fvx += vx * 0.5;
      st.fvy += vy * 0.4;
      st.fspin += clamp(vx / 400, -5, 5);
    } else if (st.mode === 'live' || st.mode === 'dropping') {
      if (hard) {
        launch(vx * 0.6, vy * 0.6 - 150, { snap: true, knocked: true }); // knocked off its web
        stashReminder();
      } else {
        st.vel += clamp(vx / 320, -5, 5); // a big swing
        st.lenVel += clamp(vy * 0.4, -600, 600);
        Sound.boing(0.6);
      }
    } else if (['ground', 'wall', 'hop', 'landed'].includes(st.mode)) {
      // knocked over (a gentle one only makes it stumble)
      gnd.target = null;
      gnd.then = null;
      stashReminder();
      const k = hard ? 0.55 : 0.25;
      fly(vx * k, Math.min(vy * 0.4, 0) - (hard ? rand(380, 520) : rand(200, 260)), hard ? clamp(vx / 260, -9, 9) : clamp(vx / 1600, -1.5, 1.5));
      Sound.boing(hard ? 0.8 : 0.5);
    } else {
      return;
    }
    // a really hard one: the Robot (and a picture that can break) falls to pieces right away
    if (hard && speed > 2000 && skin.pieces && st.mode === 'flying') breakApart();
    setExpr('surprised', 'o', 1.4);
    if (st.mode !== 'broken' && !(st.mode === 'flying' && hard && bubble)) say(pick(hard ? BUMP_HARD : BUMP), 1.8);
  }

  // ---------- poking ----------
  function poke() {
    const t = now();
    if (st.mode === 'landed') {
      Sound.pop();
      say(pick(TX.landedPoke), 1.5);
      return;
    }
    if (st.mode === 'wall') {
      // poked while climbing: loses its grip and falls
      noticed();
      fly(-gnd.wall * rand(120, 220), -rand(80, 160), -gnd.wall * rand(2, 4));
      say(pick(SLIP), 1.6);
      Sound.boing(0.5);
      return;
    }
    const standing = st.mode === 'ground' || st.mode === 'hop';
    if (!standing && st.mode !== 'live' && st.mode !== 'dropping') return;
    if (reminder) {
      dismissReminder();
      return;
    }
    if (noticed()) return; // just woke up
    Sound.pop();
    if (hang.event) hang.event('poked'); // the others may say something about it
    if (st.mode === 'ground') {
      gnd.target = null;
      gnd.then = null;
      beh.action = null;
      hopInPlace(); // a little jump of surprise
    } else if (!standing) {
      st.vel += (Math.random() < 0.5 ? -1 : 1) * rand(1.1, 2.2);
    }
    beh.clicks = beh.clicks.filter((c) => t - c < 3);
    beh.clicks.push(t);
    if (beh.clicks.length >= 5) {
      beh.clicks = [];
      beh.angryUntil = t + 2.6;
      say(pick(ANGRY), 2.4);
      Sound.boing(0.5);
    } else {
      const general = [...LINES.any, ...(standing ? LINES.ground : LINES.hang)];
      const own = (skinId === 'picture' && picWords().lines) || (skin.isCustom && LINES.custom) || skin.lines || LINES[skinId];
      say(pick(Math.random() < 0.5 && own ? own : general), 2.4);
      if (Math.random() < 0.5) setExpr('surprised', 'o', 0.7);
      else setExpr('happy', 'grin', 0.9);
    }
  }

  // ---------- shaking ----------
  function addSample(x, y, t) {
    samples.push({ x, y, t });
    while (samples.length > 2 && t - samples[0].t > 0.15) samples.shift();
  }
  // mouse speed over the last `span` seconds (0 if the mouse stopped before letting go)
  function mouseVel(span, t) {
    const n = samples.length;
    if (n < 2) return { vx: 0, vy: 0 };
    const b = samples[n - 1];
    const idle = t - b.t;
    if (idle > 0.12) return { vx: 0, vy: 0 };
    let a = samples[n - 2];
    for (let i = n - 2; i >= 0 && b.t - samples[i].t <= span; i--) a = samples[i];
    const dt = Math.max(0.008, b.t - a.t);
    const k = Math.exp(-Math.max(0, idle - 0.03) * 20);
    return { vx: ((b.x - a.x) / dt) * k, vy: ((b.y - a.y) / dt) * k };
  }

  // A shake = the mouse snapping back and forth quickly (several times a second).
  // Smooth swinging, even wide and fast, is not shaking: those strokes take longer.
  function trackShake(t) {
    const v = mouseVel(0.04, t);
    const sp = Math.hypot(v.vx, v.vy);
    if (sp < 650) return;
    const ux = v.vx / sp;
    const uy = v.vy / sp;
    if (!shake.dx && !shake.dy) {
      shake.dx = ux;
      shake.dy = uy;
      shake.lastFlip = t;
      return;
    }
    // Compare with the direction this stroke started in (not the last sample), so
    // round-and-round or figure-8 shaking counts too, not only straight back-and-forth.
    if (ux * shake.dx + uy * shake.dy < -0.35) {
      // a reversal: counts only when strokes are short (faster than ~1.8 per second)
      // and harder shakes count for more
      const gap = t - shake.lastFlip;
      if (gap > 0.022 && gap < 0.28) shake.energy = Math.min(16, shake.energy + clamp((sp - 500) / 1000, 0.35, 1.2));
      shake.lastFlip = t;
      shake.dx = ux;
      shake.dy = uy;
    }
  }

  // How it feels about being carried around, from how fast and how smoothly it moves:
  // a nice swing is fun, very fast is scary, only real shaking makes it sick.
  const ride = { speed: 0, funT: 0, fastT: 0, saidFun: false, saidFast: false };
  function trackRide(t, dt) {
    const v = mouseVel(0.1, t);
    ride.speed += (Math.hypot(v.vx, v.vy) - ride.speed) * ease(4, dt);
    if (shake.stage > 0) return;
    ride.fastT = ride.speed > 1700 ? ride.fastT + dt : Math.max(0, ride.fastT - dt);
    ride.funT = ride.speed > 320 && ride.speed < 1500 ? ride.funT + dt : Math.max(0, ride.funT - dt * 0.5);
    if (ride.fastT > 0.45 && !ride.saidFast) {
      ride.saidFast = true;
      chimeIn(RIDE_FAST, 1.8, 1.2);
    } else if (ride.funT > 1.1 && !ride.saidFun && !ride.saidFast) {
      ride.saidFun = true;
      if (Math.random() < 0.75) chimeIn(RIDE_FUN, 1.8, 1.2);
    }
  }

  function shakeReact(t) {
    const e = shake.energy;
    if (e >= 3 && shake.stage < 1) {
      shake.stage = 1;
      if (shake.woke) {
        say(pick(SHAKE_SLEEPY), 2.4);
        beh.angryUntil = t + 2.2;
      } else {
        say(pick(Math.random() < 0.5 && SHAKE[skinId] ? SHAKE[skinId] : SHAKE.any), 2.2);
      }
      Sound.boing(0.45);
    } else if (e >= 7 && shake.stage < 2) {
      shake.stage = 2;
      say(pick(SHAKE_HARD), 2.2);
      Sound.boing(0.7);
    } else if (e >= 12 && shake.stage < 3) {
      shake.stage = 3;
      say(pick(SHAKE_SICK), 2.6);
    }
    if (e >= 5.5) beh.dizzyUntil = Math.max(beh.dizzyUntil, t + 1.2);
  }

  // let go after a shake: react to how bad it was
  function afterShake(t) {
    const stage = shake.stage;
    const woke = shake.woke;
    shake.stage = 0;
    shake.woke = false;
    shake.energy = 0;
    const awake = () => st.mode !== 'hidden' && st.mode !== 'broken' && st.mode !== 'held';
    if (stage >= 2) {
      beh.dizzyUntil = Math.max(beh.dizzyUntil, t + (stage >= 3 ? 4.5 : 3));
      beh.wobbleUntil = t + 2.8;
      setTimeout(() => {
        if (awake()) say(pick(SHAKE_AFTER), 2.4);
      }, 900);
    } else if (stage === 1 && !woke && Math.random() < 0.65) {
      setTimeout(() => {
        if (awake()) {
          say(pick(SHAKE_FUN), 2);
          setExpr('happy', 'grin', 1.4);
        }
      }, 700);
    }
  }

  // ---------- per-frame behaviour ----------
  function update(t, dt) {
    const live = st.mode === 'live';

    // your picture hangs the right way up (the characters hang upside down by their feet);
    // it turns around when it lets go of the web
    const hangs = st.mode === 'live' || st.mode === 'dropping' || st.mode === 'zipping' || st.mode === 'hidden';
    const flipTo = skin.isPicture && skin.flipHang && hangs ? 1 : 0;
    picFlip = st.mode === 'hidden' ? flipTo : picFlip + (flipTo - picFlip) * ease(8, dt);

    if (st.mode === 'zipping' && st.len < -(charH() + 20)) {
      st.mode = 'hidden';
      const cb = st.onZipped;
      st.onZipped = null;
      if (cb) cb();
    }
    if (st.mode === 'dropping' && t > st.liveAt) st.mode = 'live';

    // lying on the floor → push up on the feet (with a little wobble) → shoot a web and climb
    if (st.mode === 'landed') {
      const k = t - st.landT;
      const u = (k - st.lieFor) / RISE_TIME;
      if (u > 0) {
        const th = st.landRot0 * (1 - easeOutBack(Math.min(1, u)));
        const py = lerp(st.pivY, st.floorY, easeOut(u));
        const d = (skin.cy + ends()[0][1]) * scale;
        st.frot = th;
        st.fx = st.pivX + d * Math.sin(th);
        st.fy = py - d * Math.cos(th);
      }
      if (k > st.lieFor + RISE_TIME + STAND_TIME + st.standExtra) {
        st.tada = false;
        if (grounded()) {
          const F = xform(1).F;
          enterGround(F.x, F.y);
        } else startClimb(t);
      }
    }
    if (st.mode === 'climbing') {
      if (t - st.shotT > 0.22) {
        st.climbV = Math.min(st.climbV + 2600 * dt, 1500);
        st.fy -= st.climbV * dt;
      }
      st.fx += (st.webX - skin.grip[0] * scale - st.fx) * ease(9, dt);
      if (st.fy + skin.cy * scale < topAt(st.webX) - 30) {
        const after = st.afterClimb;
        st.afterClimb = null;
        if (after) {
          st.mode = 'hidden'; // climbed off the top of the screen
          after();
        } else reattach();
      }
    }

    // Walk / Stay: let go of the web after a moment; Hang: back up a web
    if (st.mode === 'live' && grounded() && !drag.active && !drag.pending && !anchorDragging && t > st.liveAt + DISMOUNT_AFTER) {
      dismount();
    }
    if ((st.mode === 'ground' || st.mode === 'wall') && !grounded() && !drag.pending) startClimb(t);

    // walking about
    if (st.mode === 'ground') groundBrain(t);
    if (st.mode === 'wall' && gnd.wallStage === 'cling') {
      if (!gnd.saidTop) {
        gnd.saidTop = true;
        if (chatty && Math.random() < 0.55) say(pick(TOP_SAY), 2.2);
      }
      if (t > gnd.wallUntil && !drag.pending) {
        if (Math.random() < 0.6) jumpOffWall();
        else gnd.wallStage = 'down';
      }
    }
    const sitting = st.mode === 'ground' && (beh.asleep || (beh.action && beh.action.type === 'sit'));
    gnd.sitAmt += ((sitting ? 1 : 0) - gnd.sitAmt) * ease(6, dt);

    // the robot in pieces
    if (st.mode === 'broken') brokenBrain(t);

    // swinging to another screen: let go near the top of the swing
    if (st.travel) {
      const dir = st.travel.dir;
      const k = t - st.travel.t0;
      if (!live || drag.active) st.travel = null;
      else if ((k > 1 && st.angle * dir > 0.35 && st.vel * dir > 0) || k > 5) leap(dir);
    }

    // gusts of wind
    if (t > gust.next) {
      gust.t0 = t;
      gust.dur = rand(1.6, 3.2);
      gust.str = (Math.random() < 0.5 ? -1 : 1) * rand(140, 280);
      gust.next = t + rand(18, 45);
      if (chatty && live && !beh.asleep && !bubble && Math.random() < 0.4) chimeIn(WIND, 1.8);
    }

    // being carried / shaken
    if (drag.active) {
      trackRide(t, dt);
      shakeReact(t);
    }
    shake.energy = Math.max(0, shake.energy - dt * (drag.active ? 1.5 : 3));

    // only really wild spinning makes it dizzy (an ordinary swing is fine)
    if (Math.abs(st.vel) > 4.5 && !drag.active && isHanging()) beh.dizzy += (Math.abs(st.vel) - 4.5) * dt * 0.4;
    beh.dizzy = Math.max(0, beh.dizzy - dt * 0.6);
    if (beh.dizzy > 2.5 && live) {
      beh.dizzy = 0;
      beh.dizzyUntil = t + 3.2;
      chimeIn(DIZZY, 2.4, 1.5);
    }

    // reminders
    if (!reminder && remQueue.length && canRemind()) showReminder(remQueue.shift());
    if (reminder) {
      const age = t - reminder.t0;
      if (!reminder.nagged && age > 30) {
        reminder.nagged = true;
        say(pick(NAG), 2.4);
        if (st.mode === 'ground') hopInPlace();
        else st.vel += 1.6;
        Sound.chime();
      }
      if (age > (reminder.life || 120)) reminder = null; // nobody came: it gives up
    }

    // naps and idle animations (on its feet, groundBrain decides)
    const hangingHere = live && !grounded();
    if (hangingHere && !beh.asleep && !reminder && !drag.active && !st.travel && t - beh.lastInteract > SLEEP_AFTER) {
      beh.asleep = true;
      beh.action = null;
    }
    if (hangingHere && !beh.asleep && !reminder && !beh.action && !drag.active && !st.travel && t > beh.nextIdle) startAction(t);
    const canAct = isHanging() || st.mode === 'ground' || st.mode === 'hop';
    if (beh.action && (t > beh.action.t0 + beh.action.dur || !canAct)) {
      beh.action = null;
      if (st.mode === 'ground') beh.nextIdle = t + (behavior === 'walk' ? rand(1.5, 5) : rand(6, 14));
      else beh.nextIdle = t + rand(7, 16);
    }

    if (t > beh.blinkNext) {
      beh.blinkT = t;
      beh.blinkNext = t + rand(2, 5.5);
    }
    if (beh.asleep && (live || st.mode === 'ground') && t > beh.zzzNext) {
      spawnZ();
      beh.zzzNext = t + 1.3;
    }
  }

  // ---------- pose (what the arms, legs and face are doing) ----------
  // An idle action, on top of the resting pose (hanging upside down, or standing).
  function applyAction(P, a, t, upright) {
    const u = clamp((t - a.t0) / a.dur, 0, 1);
    const e = Math.min(1, u * 5, (1 - u) * 5);
    P.e = e;
    const mix = (p, q) => [lerp(p[0], q[0], e), lerp(p[1], q[1], e)];
    switch (a.type) {
      case 'wave':
        P.hands.R = mix(P.hands.R, [31 + Math.sin(t * 13) * 2.5, -71 + Math.sin(t * 13 + 0.7) * 6]);
        P.mouth = 'grin';
        if (e > 0.5) P.eyes = 'happy';
        break;
      case 'scratch':
        P.hands.L = mix(P.hands.L, [-16 + Math.sin(t * 28) * 1.3, -91 + Math.cos(t * 28) * 1.6]);
        P.look = [-0.5, -0.6];
        P.mouth = 'flat';
        break;
      case 'yawn':
        P.hands.L = mix(P.hands.L, [-35, -72]);
        P.hands.R = mix(P.hands.R, [35, -72]);
        if (e > 0.4) {
          P.mouth = 'yawn';
          P.eyes = 'closed';
        }
        break;
      case 'look': {
        const k = t - a.t0;
        P.look = [Math.sin(k * 2.4) * e, Math.sin(k * 1.3) * 0.3 * e];
        break;
      }
      case 'twirl':
        P.scaleX = Math.cos(u * TAU);
        P.back = P.scaleX < 0;
        P.mouth = 'grin';
        break;
      case 'kick':
        if (upright) {
          // a little tap dance
          const s = Math.sin(t * 14);
          const lL = Math.max(0, s) * 4.5 * e;
          const lR = Math.max(0, -s) * 4.5 * e;
          P.feet.L = [P.feet.L[0], P.feet.L[1] - lL];
          P.feet.R = [P.feet.R[0], P.feet.R[1] - lR];
          P.knees.L = [P.knees.L[0] - lL * 0.4, P.knees.L[1] - lL * 0.8];
          P.knees.R = [P.knees.R[0] + lR * 0.4, P.knees.R[1] - lR * 0.8];
          P.hands.L = mix(P.hands.L, [-24, -44 - lR * 1.5]);
          P.hands.R = mix(P.hands.R, [24, -44 - lL * 1.5]);
        } else {
          P.knees.L = [-8.5 - Math.sin(t * 14) * 5 * e, -16.5 + Math.cos(t * 14) * 3 * e];
          P.knees.R = [8.5 + Math.sin(t * 14 + Math.PI) * 5 * e, -16.5 + Math.cos(t * 14 + Math.PI) * 3 * e];
        }
        P.eyes = 'happy';
        P.mouth = 'grin';
        break;
      case 'bounce':
        P.eyes = 'happy';
        P.mouth = 'grin';
        break;
      default:
    }
  }

  // arms and legs flapping about
  function flail(P, t) {
    P.flail = true;
    P.hands.L = [-28 + Math.sin(t * 24) * 6, -76 + Math.cos(t * 19) * 10];
    P.hands.R = [28 + Math.sin(t * 22 + 1) * 6, -76 + Math.cos(t * 25) * 10];
    P.knees.L = [-11 + Math.sin(t * 20) * 4, -16];
    P.knees.R = [11 + Math.sin(t * 20 + 2) * 4, -16];
  }

  // the body sinks down and the knees bend out (sitting, landing from a jump)
  function crouch(P, s, spread) {
    P.sink += s;
    for (const [k, sd] of [['L', -1], ['R', 1]]) {
      P.feet[k] = [P.feet[k][0] + sd * spread, P.feet[k][1] - s];
      P.knees[k] = [P.knees[k][0] + sd * spread * 0.9, P.knees[k][1] - s * 0.75];
    }
  }

  // standing, walking, climbing, jumping, or dangling from the mouse
  function groundPose(P, t, a) {
    P.upright = true;
    P.wrap = false;
    const br = Math.sin(t * (beh.asleep ? 1.6 : 2.2)) * (beh.asleep ? 1.4 : 1);
    P.hands.L = [-19, -36 + br];
    P.hands.R = [19, -36 - br];
    const m = st.mode;
    if (m === 'ground') {
      const w = clamp(Math.abs(gnd.v) / (WALK_SPEED * pace() * 0.6), 0, 1);
      if (w > 0.02) {
        // steps: one foot lifts while the other carries the body, arms swing the other way
        const s = Math.sin(gnd.phase);
        const lL = Math.max(0, s) * 5 * w;
        const lR = Math.max(0, -s) * 5 * w;
        P.feet.L = [-2.8, -3.5 - lL];
        P.feet.R = [2.8, -3.5 - lR];
        P.knees.L = [-8.5 - lL * 0.4, -16.5 - lL * 0.8];
        P.knees.R = [8.5 + lR * 0.4, -16.5 - lR * 0.8];
        P.hands.L = [-19 - s * 1.5 * w, -36 - s * 3 * w];
        P.hands.R = [19 - s * 1.5 * w, -36 + s * 3 * w];
        P.flow = -gnd.dir * 0.7 * w;
        P.walk = gnd.phase;
        P.walkAmt = w;
        P.look = [gnd.dir * 0.8 * w, 0.15 * w];
      }
      if (reminder) {
        P.holding = true;
        const hu = skin.holdUp || skin.hold;
        P.hands.L = [hu[0][0], hu[0][1]];
        P.hands.R = [hu[1][0], hu[1][1]];
        P.mouth = 'grin';
      } else if (a && a.type !== 'sit') applyAction(P, a, t, true);
      if (gnd.sitAmt > 0.01) {
        const k = gnd.sitAmt;
        crouch(P, 13 * k, 9 * k);
        P.hands.L = [lerp(P.hands.L[0], -15, k), lerp(P.hands.L[1], -27, k)];
        P.hands.R = [lerp(P.hands.R[0], 15, k), lerp(P.hands.R[1], -27, k)];
      }
      const sq = clamp(1 - (t - gnd.landT) / 0.3, 0, 1);
      if (sq > 0) crouch(P, 8 * sq * sq, 3 * sq);
    } else if (m === 'wall') {
      const side = gnd.wall;
      const moving = gnd.wallStage !== 'cling';
      const s = moving ? Math.sin(gnd.phase) : 0;
      const near = side < 0 ? 'L' : 'R';
      const far = side < 0 ? 'R' : 'L';
      // hand over hand
      P.hands[near] = [side * 22, -83 + s * 6];
      P.hands[far] = [-side * 17, -84 - s * 6];
      if (moving) {
        const lN = Math.max(0, -s) * 6;
        const lF = Math.max(0, s) * 6;
        P.feet[near] = [side * 3.5, -3.5 - lN];
        P.feet[far] = [-side * 2.8, -3.5 - lF];
        P.knees[near] = [side * (9 + lN * 0.4), -16.5 - lN * 0.9];
        P.knees[far] = [-side * (8.5 + lF * 0.4), -16.5 - lF * 0.9];
        P.look = [side * 0.25, -0.9];
        P.mouth = 'grin';
      } else {
        // holding on, legs dangling, looking at the view
        const sw = Math.sin(t * 2.4);
        P.knees.L = [-8.5 + sw * 2.5, -16.5];
        P.knees.R = [8.5 + sw * 2.5, -16.5];
        P.feet.L = [-2.8 + sw * 3.5, -3.5];
        P.feet.R = [2.8 + sw * 3.5, -3.5];
        P.look = [-side * 0.8, 0.25];
      }
      P.climb = true;
      P.flow = -side * 0.3;
    } else if (m === 'hop') {
      // tucked up in the air, arms up
      P.knees.L = [-10, -22];
      P.knees.R = [10, -22];
      P.feet.L = [-4.5, -9];
      P.feet.R = [4.5, -9];
      P.hands.L = [-27, -70];
      P.hands.R = [27, -70];
      P.eyes = 'happy';
      P.mouth = 'grin';
      if (gnd.hop) P.flow = clamp(-gnd.hop.vx / 500, -1, 1);
    } else if (m === 'held') {
      // dangling: arms out a little, legs paddling in the air
      P.walk = t * 9;
      P.walkAmt = 0.55;
      const s = Math.sin(P.walk);
      const lL = Math.max(0, s) * 3.5;
      const lR = Math.max(0, -s) * 3.5;
      P.feet.L = [-2.8, -3.5 - lL];
      P.feet.R = [2.8, -3.5 - lR];
      P.knees.L = [-8.5 - lL * 0.4, -16.5 - lL * 0.8];
      P.knees.R = [8.5 + lR * 0.4, -16.5 - lR * 0.8];
      P.hands.L = [-25, -46 + Math.sin(t * 5) * 2];
      P.hands.R = [25, -46 - Math.sin(t * 5) * 2];
      P.flow = clamp(held.w * 0.25, -1, 1);
      if (shake.energy > 2) flail(P, t);
    }
  }

  function computePose(t) {
    const a = beh.action;
    const P = {
      t,
      flow: 0,
      action: a ? a.type : null,
      e: 0,
      back: false,
      scaleX: 1,
      holding: false,
      climb: false,
      flail: false,
      curl: false,
      upright: false,
      hands: { L: [-20, -83], R: [20, -83] },
      knees: { L: [-8.5, -16.5], R: [8.5, -16.5] },
      feet: { L: [-2.8, -3.5], R: [2.8, -3.5] },
      wrap: true, // web wrapped around the ankles
      sink: 0, // body lowered (sitting), in skin units
      walk: 0, // walking cycle
      walkAmt: 0,
      eyes: 'open',
      mouth: 'smile',
      blink: 0,
      look: [0, 0],
    };
    const ba = t - beh.blinkT;
    if (ba < 0.14) P.blink = Math.sin((ba / 0.14) * Math.PI);

    const m = st.mode;
    P.mode = m;
    if (skin.isPicture) {
      // which way is down (googly pupils hang down), and how far it has turned the right way up
      const X = xform(1);
      P.down = [Math.sin(X.rot), Math.cos(X.rot)];
      P.flip = picFlip;
    }
    if (m === 'ground' || m === 'wall' || m === 'hop' || m === 'held') {
      groundPose(P, t, a);
    } else if (m === 'broken') {
      P.upright = true;
      P.wrap = false;
      P.eyes = st.rebuilding ? 'surprised' : 'dizzy';
      P.mouth = st.rebuilding ? 'o' : 'wavy';
    } else if (isFree()) {
      P.upright = m !== 'flying';
      P.wrap = st.hasWeb;
      if (m === 'flying') {
        P.flail = true;
        P.flow = clamp(-st.fvx / 900, -1.2, 1.2);
        P.hands.L = [-27 + Math.sin(t * 21) * 5, -78 + Math.cos(t * 17) * 9];
        P.hands.R = [27 + Math.sin(t * 19 + 1) * 5, -78 + Math.cos(t * 23) * 9];
        P.knees.L = [-11 + Math.sin(t * 18) * 4, -16];
        P.knees.R = [11 + Math.sin(t * 18 + 2) * 4, -16];
        P.eyes = st.travelDir ? 'happy' : 'surprised';
        P.mouth = st.travelDir ? 'grin' : 'yawn';
      } else if (m === 'landed') {
        const k = t - st.landT;
        if (k < st.lieFor) {
          // flat out, arms tucked in
          P.curl = true;
          P.hands.L = [-13, -56];
          P.hands.R = [13, -56];
          P.mouth = 'wavy';
        } else if (k < st.lieFor + RISE_TIME) {
          // pushing up
          P.hands.L = [-25, -42];
          P.hands.R = [25, -42];
          P.knees.L = [-10, -15];
          P.knees.R = [10, -15];
          P.mouth = 'flat';
        } else if (st.tada) {
          // back in one piece: ta-da!
          P.hands.L = [-31, -71];
          P.hands.R = [31, -71];
          P.eyes = 'happy';
          P.mouth = 'grin';
        } else {
          // dusting off (about to shoot a web, when hanging is its thing)
          P.hands.L = [-18, -40];
          P.hands.R = [22, -64];
          P.mouth = 'grin';
          P.look = grounded() ? [0, 0] : [0.3, -1];
        }
      } else {
        P.climb = true;
        P.hands.R = [13, -112];
        P.hands.L = [-18 + Math.sin(t * 9) * 3, -38];
        P.knees.L = [-9 + Math.sin(t * 10) * 3, -16];
        P.knees.R = [9 - Math.sin(t * 10) * 3, -16];
        P.eyes = 'happy';
        P.mouth = 'grin';
      }
    } else {
      P.flow = clamp(st.vel * 0.28 - windAt(t) / 260, -1.2, 1.2);
      const shift = clamp(st.vel * 2.4, -9, 9); // arms lag behind the swing
      const breathe = Math.sin(t * (beh.asleep ? 1.6 : 2.4)) * (beh.asleep ? 1.4 : 0.8);
      const lift = Math.abs(shift) * 0.15;
      P.hands.L = [-20 + shift, -83 + breathe + lift];
      P.hands.R = [20 + shift, -83 - breathe + lift];
      if (reminder) {
        P.holding = true;
        P.hands.L = [-12, -95];
        P.hands.R = [12, -95];
        P.mouth = 'grin';
      } else if (drag.active && shake.energy > 2) {
        flail(P, t);
      } else if (a) {
        applyAction(P, a, t, false);
      }
      if (st.travel) {
        P.eyes = 'happy';
        P.mouth = 'grin';
      }
    }

    // moods win over everything else
    if (beh.asleep && (m === 'live' || m === 'ground')) {
      P.eyes = 'closed';
      P.mouth = 'o';
    }
    if (drag.active) {
      // being carried: the face follows how fast it's going
      const k = t - drag.t0;
      if (k < 0.35) {
        P.eyes = 'surprised';
        P.mouth = 'o';
      } else if (ride.speed > 1600) {
        P.eyes = 'surprised';
        P.mouth = 'yawn';
      } else if (ride.speed > 300) {
        P.eyes = 'happy';
        P.mouth = 'grin';
      } else {
        P.eyes = 'open';
        P.mouth = 'smile';
      }
      if (shake.energy > 2) {
        P.eyes = 'surprised';
        P.mouth = 'yawn';
      }
    }
    if (t < beh.exprUntil) {
      P.eyes = beh.exprEyes;
      P.mouth = beh.exprMouth;
    }
    if (t < beh.angryUntil) {
      P.eyes = 'angry';
      P.mouth = 'frown';
    }
    if (t < beh.dizzyUntil) {
      P.eyes = 'dizzy';
      P.mouth = 'wavy';
    }

    // eyes follow the mouse (or another buddy that's talking)
    const eyesOpen = P.eyes === 'open' || P.eyes === 'surprised' || P.eyes === 'angry';
    if (eyesOpen && P.action !== 'look' && t < friendLook.until && !(mouse.inside && t - mouse.t < 0.6)) {
      const X = xform(P.scaleX || 1);
      const hp = toWorld(skin.head[0], skin.head[1], X);
      const dx = friendLook.x - hp.x;
      const dy = friendLook.y - hp.y;
      const d = Math.hypot(dx, dy);
      if (d > 1) {
        const lx = dx * X.c + dy * X.s;
        const ly = -dx * X.s + dy * X.c;
        const k = 1 / (Math.hypot(lx, ly) || 1);
        P.look = [lx * k * Math.sign(P.scaleX || 1), ly * k];
      }
    } else if (eyesOpen && P.action !== 'look' && mouse.inside && t - mouse.t < 3) {
      const X = xform(P.scaleX || 1);
      const hp = toWorld(skin.head[0], skin.head[1], X);
      const dx = mouse.x - hp.x;
      const dy = mouse.y - hp.y;
      const d = Math.hypot(dx, dy);
      if (d > 1 && d < 450) {
        const lx = dx * X.c + dy * X.s;
        const ly = -dx * X.s + dy * X.c;
        const k = Math.min(1, d / 70) / (Math.hypot(lx, ly) || 1);
        P.look = [lx * k * Math.sign(P.scaleX || 1), ly * k];
      }
    }
    if (skin.isCustom) {
      // which way is down, as the character sees it: its hair, cape and balloon hang that way
      const rot = xform(1).rot;
      P.down = [Math.sin(rot) * (P.scaleX < 0 ? -1 : 1), Math.cos(rot)];
    }
    return P;
  }

  // ---------- drawing ----------
  // Only the part of the screen that changed is cleared and redrawn each frame.
  let box = null;
  function mark(x0, y0, x1, y1) {
    if (!box) box = { x0, y0, x1, y1 };
    else {
      box.x0 = Math.min(box.x0, x0);
      box.y0 = Math.min(box.y0, y0);
      box.x1 = Math.max(box.x1, x1);
      box.y1 = Math.max(box.y1, y1);
    }
  }

  function webLine(x1, y1, x2, y2, cx, cy) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    if (cx === undefined) ctx.lineTo(x2, y2);
    else ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const xs = cx === undefined ? [x1, x2] : [x1, x2, cx];
    const ys = cy === undefined ? [y1, y2] : [y1, y2, cy];
    mark(Math.min(...xs) - 4, Math.min(...ys) - 4, Math.max(...xs) + 4, Math.max(...ys) + 4);
  }

  function drawKnot(x, y) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const [col, w] of [['rgba(0,0,0,0.25)', 2.6], ['rgba(255,255,255,0.95)', 1.2]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      for (const dx of [-11, -5, 5, 11]) {
        ctx.beginPath();
        ctx.moveTo(x, y + 6);
        ctx.lineTo(x + dx, y);
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.arc(x, y + 6, hoverAnchor || anchorDragging ? 4.8 : 3.4, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    mark(x - 16, y - 4, x + 16, y + 14);
  }

  function drawWeb(t, X) {
    if (isHanging() && X.F.y > st.ay) {
      webLine(st.ax, st.ay, X.F.x, X.F.y);
      drawKnot(st.ax, st.ay);
    }
    if (st.stub) {
      const u = (t - st.stub.t0) / 0.5;
      if (u >= 1) st.stub = null;
      else {
        const k = 1 - easeOut(u);
        const ex = st.stub.ax + st.stub.dx * k;
        const ey = st.stub.ay + st.stub.dy * k;
        webLine(st.stub.ax, st.stub.ay, ex, ey, st.stub.ax + st.stub.dx * k * 0.5 + Math.sin(t * 40) * 12 * k, st.stub.ay + st.stub.dy * k * 0.5);
        drawKnot(st.stub.ax, st.stub.ay);
      }
    }
    if (st.mode === 'flying' && st.hasWeb) {
      // the broken end still stuck to the feet
      const sp = Math.hypot(st.fvx, st.fvy) || 1;
      const L = Math.min(46, sp * 0.03) * scale;
      const ux = -st.fvx / sp;
      const uy = -st.fvy / sp;
      webLine(
        X.F.x, X.F.y,
        X.F.x + ux * L + Math.sin(t * 30) * 3, X.F.y + uy * L + 6,
        X.F.x + ux * L * 0.5 - uy * 6, X.F.y + uy * L * 0.5 + ux * 6,
      );
    }
    if (st.mode === 'climbing') {
      const top = topAt(st.webX);
      const hp = toWorld(skin.grip[0], skin.grip[1], X);
      const u = clamp((t - st.shotT) / 0.22, 0, 1);
      webLine(st.webX, lerp(hp.y, top, easeOut(u)), hp.x, hp.y);
      if (u >= 1) drawKnot(st.webX, top);
    }
  }

  const off = document.createElement('canvas');
  const octx = off.getContext('2d');
  function drawCharacter(pose, X) {
    const k = scale * DPR;
    const w = Math.ceil((BOX.x1 - BOX.x0) * k);
    const h = Math.ceil((BOX.y1 - BOX.y0) * k);
    if (off.width !== w || off.height !== h) {
      off.width = w;
      off.height = h;
    }
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, w, h);
    octx.setTransform(k, 0, 0, k, -BOX.x0 * k, (-BOX.y0 + (pose.sink || 0)) * k);
    skin.draw(octx, pose);

    ctx.save();
    ctx.translate(X.F.x, X.F.y);
    ctx.rotate(X.rot);
    ctx.scale(pose.scaleX, 1);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 7 * DPR;
    ctx.shadowOffsetY = 3 * DPR;
    ctx.drawImage(off, BOX.x0 * scale, BOX.y0 * scale, w / DPR, h / DPR);
    ctx.restore();
    const R = BOX_R * scale + 18;
    mark(X.F.x - R, X.F.y - R, X.F.x + R, X.F.y + R);
  }

  // the robot's parts, each drawn on its own little canvas, then placed and turned
  const bitCanvas = [];
  function drawBits(pose) {
    const k = scale * DPR;
    bits.forEach((b, i) => {
      const p = b.p;
      const [x0, y0, x1, y1] = p.box;
      const w = Math.ceil((x1 - x0) * k) + 2;
      const h = Math.ceil((y1 - y0) * k) + 2;
      let cv = bitCanvas[i];
      if (!cv) {
        cv = document.createElement('canvas');
        bitCanvas[i] = cv;
      }
      const stale = cv.width !== w || cv.height !== h || cv.k !== k || cv.pid !== p.id;
      if (stale || p.live) {
        if (cv.width !== w) cv.width = w;
        if (cv.height !== h) cv.height = h;
        const c = cv.getContext('2d');
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, w, h);
        c.setTransform(k, 0, 0, k, (-x0 - p.at[0]) * k, (-y0 - p.at[1]) * k);
        p.draw(c, pose);
        cv.k = k;
        cv.pid = p.id;
      }
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 6 * DPR;
      ctx.shadowOffsetY = 3 * DPR;
      ctx.drawImage(cv, x0 * scale, y0 * scale, w / DPR, h / DPR);
      ctx.restore();
      const R = Math.max(-x0, x1, -y0, y1) * 1.42 * scale + 14;
      mark(b.x - R, b.y - R, b.x + R, b.y + R);
    });
  }

  // little stars circling the head when dizzy
  function drawStars(t, X) {
    if (t >= beh.dizzyUntil || st.mode === 'hidden') return;
    const head = toWorld(skin.head[0], skin.head[1], X);
    const ux = head.x - X.F.x;
    const uy = head.y - X.F.y;
    const ul = Math.hypot(ux, uy) || 1;
    const out = (skin.headR + 9) * scale;
    const cx = head.x + (ux / ul) * out;
    const cy = head.y + (uy / ul) * out;
    const R = 17 * scale;
    const fade = clamp((beh.dizzyUntil - t) / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    for (let i = 0; i < 3; i++) {
      const a = t * 4.2 + (i * TAU) / 3;
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R * 0.38;
      const s = (3.4 + (Math.sin(a) + 1) * 1.1) * scale;
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const r = j % 2 ? s * 0.45 : s;
        const b = (j * Math.PI) / 5 - Math.PI / 2 + t * 3;
        ctx.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffd84a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,0,0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
    mark(cx - R - 12, cy - R - 12, cx + R + 12, cy + R + 12);
  }

  function wrapText(text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(test).width > maxW) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  // Speech bubble: stays on one side of the head and glides after it, so it's easy to read
  // even while the buddy swings. It only changes side when there's really no room.
  function drawBubble(t, X, dt) {
    if (!bubble) return;
    const age = t - bubble.t0;
    if (age > bubble.life || st.mode === 'hidden') {
      bubble = null;
      return;
    }
    const head = toWorld(skin.head[0], skin.head[1], X);
    const area = areaAt(head.x);
    ctx.font = `600 14px ${FONT}`;
    const lines = wrapText(bubble.text, 190);
    const lh = 19;
    const padX = 12;
    const padY = 8;
    const bw = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + padX * 2;
    const bh = lines.length * lh + padY * 2;
    const gap = (skin.headR + 18) * scale + 10;
    const lo = area.x + 6;
    const hi = area.x + area.w - 6;
    const away = Math.sign(head.y - X.F.y) * 10 * scale; // a little past the head, away from the body
    const overflow = (side) => (side > 0 ? Math.max(0, head.x + gap + bw - hi) : Math.max(0, lo - (head.x - gap - bw)));
    if (!bubbleSide) bubbleSide = head.x - area.x > area.x + area.w - head.x ? -1 : 1;
    if (overflow(bubbleSide) > bw * 0.45 && overflow(-bubbleSide) === 0) bubbleSide = -bubbleSide;
    const side = bubbleSide;
    const tx = clamp(side > 0 ? head.x + gap : head.x - gap - bw, lo, hi - bw);
    const ty = clamp(head.y - bh / 2 + away, area.y + 6, area.y + area.h - bh - 6);
    if (bubble.x == null) {
      bubble.x = tx;
      bubble.y = ty;
    } else {
      const k = ease(9, dt);
      bubble.x += (tx - bubble.x) * k;
      bubble.y += (ty - bubble.y) * k;
    }
    const bx = clamp(bubble.x, lo, hi - bw);
    const by = clamp(bubble.y, area.y + 6, area.y + area.h - bh - 6);
    // the tail points at the head from whichever edge of the box is closest
    const tipSide = head.x >= bx + bw / 2 ? 1 : -1;
    const tipX = head.x - tipSide * (skin.headR * scale + 4);
    const tipY = head.y;
    const baseX = tipSide > 0 ? bx + bw : bx;
    const baseY = clamp(tipY, by + 12, by + bh - 12);
    const tailOk = tipSide > 0 ? tipX > baseX + 4 : tipX < baseX - 4;
    const pop = bubble.pop && age < 0.22 ? easeOutBack(age / 0.22) : 1;
    const cx = bx + bw / 2;
    const cy = by + bh / 2;

    ctx.save();
    ctx.globalAlpha = clamp((bubble.life - age) / 0.3, 0, 1);
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);
    ctx.translate(-cx, -cy);
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1c1b29';
    ctx.lineWidth = 2;
    if (tailOk) {
      ctx.beginPath();
      ctx.moveTo(baseX, baseY - 7);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(baseX, baseY + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 8 * DPR;
    ctx.shadowOffsetY = 2 * DPR;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.stroke();
    if (tailOk) ctx.fillRect(baseX - 2, baseY - 5.6, 4, 11.2); // hide the seam under the tail
    ctx.fillStyle = '#1c1b29';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, cx, by + padY + lh * i + lh / 2 + 0.5));
    ctx.restore();
    const m = 16 + 0.12 * Math.max(bw, bh);
    mark(Math.min(bx, tipX) - m, Math.min(by, tipY) - m, Math.max(bx + bw, tipX) + m, Math.max(by + bh, tipY) + m);
  }

  function layoutSign(X) {
    if (!reminder) return null;
    const up = st.mode === 'ground'; // standing: held up over the head on two sticks
    if (!up && st.mode !== 'live' && st.mode !== 'dropping') return null;
    const head = toWorld(skin.head[0], skin.head[1], X);
    const area = areaAt(head.x);
    ctx.font = `700 15px ${FONT}`;
    const tw = ctx.measureText(reminder.title).width;
    ctx.font = `500 11.5px ${FONT}`;
    const sw = ctx.measureText(reminder.sub).width;
    const w = Math.ceil(Math.max(tw, sw)) + 32;
    const h = 52;
    const x = clamp(head.x - w / 2, area.x + 6, area.x + area.w - w - 6);
    const y = up ? Math.max(area.y + 6, head.y - (skin.headR + 8) * scale - 24 - h) : head.y + (skin.headR + 12) * scale;
    return { x, y, w, h, up };
  }

  function drawSign(t, X) {
    signBox = layoutSign(X);
    const S = signBox;
    if (!S) return;
    const age = t - reminder.t0;
    const pop = age < 0.3 ? easeOutBack(age / 0.3) : 1;
    const holdPts = S.up ? skin.holdUp || skin.hold : skin.hold;
    const holds = holdPts.map(([lx, ly]) => toWorld(lx, ly - (S.up && curPose ? curPose.sink : 0), X)).sort((p, q) => p.x - q.x);
    const cx = S.x + S.w / 2;

    ctx.save();
    ctx.globalAlpha = Math.min(1, age / 0.15);
    if (S.up) {
      // two sticks from the hands up to the bottom of the sign
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const p of holds) {
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(clamp(p.x, S.x + 14, S.x + S.w - 14), S.y + S.h - 6);
      }
      ctx.stroke();
      ctx.translate(cx, S.y + S.h);
      ctx.scale(pop, pop);
      ctx.translate(-cx, -(S.y + S.h));
    } else {
      // hanging from the hands on two strings
      const tl = { x: S.x + 16, y: S.y + 4 };
      const tr = { x: S.x + S.w - 16, y: S.y + 4 };
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(holds[0].x, holds[0].y);
      ctx.lineTo(tl.x, tl.y);
      ctx.moveTo(holds[1].x, holds[1].y);
      ctx.lineTo(tr.x, tr.y);
      ctx.stroke();
      ctx.translate(cx, S.y);
      ctx.scale(pop, pop);
      ctx.translate(-cx, -S.y);
    }
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 10 * DPR;
    ctx.shadowOffsetY = 3 * DPR;
    ctx.beginPath();
    ctx.roundRect(S.x, S.y, S.w, S.h, 9);
    ctx.fillStyle = hoverSign ? '#fff0c9' : '#ffe7b0';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#8a5a2b';
    ctx.stroke();
    const nailY = S.up ? S.y + S.h - 5 : S.y + 4; // where the strings / sticks are fixed
    for (const x of [S.x + 16, S.x + S.w - 16]) {
      ctx.beginPath();
      ctx.arc(x, nailY, 2.2, 0, TAU);
      ctx.fillStyle = '#8a5a2b';
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = '#3b2716';
    ctx.fillText(reminder.title, cx, S.y + 21);
    ctx.font = `500 11.5px ${FONT}`;
    ctx.fillStyle = '#8a6a48';
    ctx.fillText(reminder.sub, cx, S.y + 39);
    ctx.restore();
    const m = 20 + 0.12 * S.w;
    const xs = [S.x, S.x + S.w, holds[0].x, holds[1].x];
    const ys = [S.y, S.y + S.h, holds[0].y, holds[1].y];
    mark(Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m);
  }

  function spawnZ() {
    const X = xform();
    const hp = toWorld(skin.head[0], skin.head[1], X);
    const side = bubbleSide ? -bubbleSide : 1; // the other side from speech bubbles
    parts.push({
      x: hp.x + side * 22 * scale,
      y: hp.y - 6,
      vx: side * 10,
      vy: -22,
      t0: now(),
      life: 2.6,
      size: 12 + Math.random() * 6,
      ch: Math.random() < 0.5 ? 'z' : 'Z',
    });
  }

  function drawParticles(t) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      const age = t - p.t0;
      if (age > p.life) {
        parts.splice(i, 1);
        continue;
      }
      if (p.kind === 'spark') {
        // a short bright streak, falling
        const x = p.x + p.vx * age;
        const y = p.y + p.vy * age + 700 * age * age;
        const vy = p.vy + 1400 * age;
        ctx.globalAlpha = clamp(1 - age / p.life, 0, 1);
        ctx.strokeStyle = '#ffe27a';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - p.vx * 0.025, y - vy * 0.025);
        ctx.stroke();
        mark(x - 16, y - 16, x + 16, y + 16);
        continue;
      }
      if (p.kind === 'dust') {
        // a soft puff that spreads and fades
        const u = age / p.life;
        const x = p.x + p.vx * age * (1 - u * 0.5);
        const y = p.y - 10 * age;
        const r = p.size * (0.6 + u);
        ctx.globalAlpha = 0.45 * (1 - u);
        ctx.fillStyle = '#d9d3ca';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        mark(x - r - 2, y - r - 2, x + r + 2, y + r + 2);
        continue;
      }
      const x = p.x + p.vx * age + Math.sin(age * 3) * 5;
      const y = p.y + p.vy * age;
      const size = Math.round(p.size + age * 4);
      ctx.globalAlpha = clamp(Math.min((p.life - age) / 0.8, age / 0.25), 0, 1);
      ctx.font = `800 ${size}px ${FONT}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(20,20,35,0.7)';
      ctx.strokeText(p.ch, x, y);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(p.ch, x, y);
      mark(x - size, y - size, x + size, y + size);
    }
    ctx.restore();
  }

  let fullClearAt = 0;
  function render(t, pose, dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!prevBox || t > fullClearAt) {
      ctx.clearRect(0, 0, W, H);
      fullClearAt = t + 2;
    } else if (prevBox.x1 > prevBox.x0) {
      const x0 = Math.floor(prevBox.x0) - 2;
      const y0 = Math.floor(prevBox.y0) - 2;
      ctx.clearRect(x0, y0, Math.ceil(prevBox.x1) + 2 - x0, Math.ceil(prevBox.y1) + 2 - y0);
    }
    box = null;
    const X = xform(pose.scaleX);
    drawWeb(t, X);
    if (st.mode === 'broken' && bits) {
      signBox = null;
      drawBits(pose);
      drawStars(t, X);
    } else if (st.mode !== 'hidden') {
      drawSign(t, X);
      drawCharacter(pose, X);
      drawStars(t, X);
    } else {
      signBox = null;
    }
    drawParticles(t);
    drawBubble(t, X, dt);
    prevBox = box || { x0: 0, y0: 0, x1: 0, y1: 0 };
  }

  // ---------- mouse ----------
  function setInteractive(on) {
    if (on !== interactive) {
      interactive = on;
      hang.setInteractive(on);
    }
  }

  // The window ignores the mouse except right over the buddy, so clicks pass through.
  let hoverBit = false;
  function refreshHover() {
    if (!mouse.inside) {
      hoverChar = false;
      hoverAnchor = false;
      hoverSign = false;
      hoverBit = false;
    } else {
      hoverSign = hitSign(mouse.x, mouse.y);
      hoverAnchor = !hoverSign && hitAnchor(mouse.x, mouse.y);
      hoverChar = !hoverSign && !hoverAnchor && hitChar(mouse.x, mouse.y);
      hoverBit = !!hitBit(mouse.x, mouse.y);
    }
    const busy = drag.active || drag.pending || anchorDragging;
    setInteractive(busy || hoverChar || hoverAnchor || hoverSign || hoverBit);
    let c = 'default';
    if (anchorDragging || hoverAnchor) c = 'ew-resize';
    else if (drag.active) c = 'grabbing';
    else if (hoverSign || hoverBit) c = 'pointer';
    else if (hoverChar) c = 'grab';
    if (c !== cursor) {
      cursor = c;
      hang.setCursor(c);
    }
  }

  function pointer(e) {
    wake(0.5);
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.t = now();
    mouse.realT = now();
    mouse.inside = true;
  }

  // Where the mouse is, from the main process: the window lets clicks through, so it doesn't hear the
  // mouse itself until the mouse is right over the buddy (then it takes clicks and real events come in).
  hang.onCursor((p) => {
    const x = p.x - geo.winX;
    const y = p.y - geo.winY;
    const moved = Math.abs(x - mouse.x) > 0.5 || Math.abs(y - mouse.y) > 0.5;
    if (drag.active || drag.pending || anchorDragging) {
      // held, but the mouse moves on and the window hears nothing: the button went up somewhere
      // else (another buddy, another app), so let go instead of keeping the mouse
      if (moved && now() - mouse.realT > 0.5) {
        mouse.x = x;
        mouse.y = y;
        hang.fire('mouseup', { button: 0, clientX: x, clientY: y });
      }
      return;
    }
    mouse.x = x;
    mouse.y = y;
    mouse.inside = x >= 0 && y >= 0 && x < W && y < H;
    if (moved) mouse.t = now();
    // napping between pictures: the mouse still gets its answer right away (the window has to take
    // clicks the moment the mouse is over the buddy, and awake eyes follow a mouse nearby)
    if (moved && pacer.timer && st.mode !== 'hidden') {
      refreshHover();
      if (interactive) wake(0.5);
      else if (!beh.asleep && mouse.inside && nearMouse()) wake();
    }
  });

  hang.listen('mousedown', (e) => {
    pointer(e);
    if (e.button !== 0) return;
    const t = now();
    const bit = hitBit(e.clientX, e.clientY);
    if (bit) {
      flick(bit, e.clientX);
      return;
    }
    if (hitSign(e.clientX, e.clientY)) {
      dismissReminder();
      return;
    }
    if (hitAnchor(e.clientX, e.clientY)) {
      anchorDragging = true;
      knot.x = e.clientX + geo.winX;
      noticed();
      return;
    }
    if (hitChar(e.clientX, e.clientY)) {
      const l = toLocal(e.clientX, e.clientY, xform());
      const l1 = toLocal(e.clientX, e.clientY, xform(1));
      Object.assign(drag, {
        pending: true,
        active: false,
        sx: e.clientX,
        sy: e.clientY,
        scrX: e.clientX + geo.winX,
        scrY: e.clientY + geo.winY,
        along: Math.max(0, -l.y * scale),
        lx: l1.x, // the spot you grabbed, on the body (for dangling from it)
        ly: l1.y,
        t0: t,
      });
      samples.length = 0;
      addSample(drag.scrX, drag.scrY, t);
    }
  });

  hang.listen('mousemove', (e) => {
    pointer(e);
    const t = now();
    const sx = e.clientX + geo.winX;
    const sy = e.clientY + geo.winY;
    if (anchorDragging) {
      knot.x = sx;
      refreshHover();
      return;
    }
    if (drag.pending && !drag.active && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) {
      const hanging = st.mode === 'live' || st.mode === 'dropping';
      const free = ['ground', 'wall', 'hop', 'landed', 'flying'].includes(st.mode);
      if ((hanging || free) && !reminder) {
        drag.active = true;
        drag.t0 = t;
        shake.energy = 0;
        shake.stage = 0;
        shake.dx = 0;
        shake.dy = 0;
        shake.woke = beh.asleep;
        Object.assign(ride, { speed: 0, funT: 0, fastT: 0, saidFun: false, saidFast: false });
        if (hanging) {
          // pulling it on its web
          st.mode = 'live';
          st.travel = null;
          beh.action = null;
          Sound.boing(0.7);
        } else {
          // picked up: dangles from where you grabbed it
          startHeld(drag.lx, drag.ly);
          Sound.boing(0.55);
          if (chatty && Math.random() < 0.3) chimeIn(HELD_SAY, 1.6, 1);
        }
        noticed();
        if (hang.event) hang.event('grab');
      } else {
        drag.pending = false;
      }
    }
    if (drag.active) {
      drag.scrX = sx;
      drag.scrY = sy;
      addSample(sx, sy, t);
      trackShake(t);
    }
    refreshHover();
  });

  hang.listen('mouseup', (e) => {
    if (e.button !== 0) return;
    const t = now();
    if (anchorDragging) {
      anchorDragging = false;
      hang.saveAnchor(st.ax);
      refreshHover();
      return;
    }
    if (drag.active) {
      const v = mouseVel(0.08, t);
      drag.active = false;
      drag.pending = false;
      if (st.mode === 'held') {
        // let go: it flies off with the speed it had (or just drops)
        releaseHeld(t);
        afterShake(t);
      } else if (!isHanging()) {
        afterShake(t);
      } else if (Math.hypot(v.vx, v.vy) > SNAP_SPEED) {
        afterShake(t);
        launch(v.vx, v.vy, { snap: true });
      } else {
        st.vel = clamp(st.vel, -7, 7);
        st.lenVel = clamp(st.lenVel, -1500, 1500);
        st.rest = clamp(st.len, minLen(), maxLen());
        saveRest();
        hang.saveAnchor(st.ax);
        const wasShaken = shake.stage > 0;
        afterShake(t);
        // let go with a big swing: that's fun (but it doesn't comment on every little swing)
        if (!wasShaken && Math.abs(st.vel) > 4.5 && !ride.saidFun) {
          if (chimeIn(WHEE, 1.6, 1.5)) setExpr('happy', 'grin', 1.2);
        }
      }
    } else if (drag.pending) {
      drag.pending = false;
      poke();
    }
    refreshHover();
  });

  hang.listen(
    'wheel',
    (e) => {
      wake(0.5);
      if (st.mode !== 'live' || !hitChar(e.clientX, e.clientY)) return;
      st.rest = clamp(st.rest + e.deltaY * 0.35, minLen(), maxLen());
      saveRest();
      noticed();
    },
    { passive: true },
  );

  hang.listen('contextmenu', (e) => {
    e.preventDefault();
    if (hitChar(e.clientX, e.clientY) || hitAnchor(e.clientX, e.clientY)) hang.openMenu();
  });

  hang.listen('mouseleave', () => {
    mouse.inside = false;
    refreshHover();
  });

  // ---------- your own picture ----------
  // Loaded from the main process and turned into a character (see Skins.picture).
  // Changes come in quickly while you drag the eyes around, so only the newest is used.
  const pic = { json: 'null', file: null, bytes: null, type: null, data: null, bg: undefined };
  // a template's own hello and click lines (templates that come with the app have them)
  function picWords() {
    const m = JSON.parse(pic.json) || {};
    const lines = Array.isArray(m.lines) ? m.lines.filter((x) => typeof x === 'string' && x).slice(0, 8) : [];
    return { hello: typeof m.hello === 'string' ? m.hello : null, lines: lines.length ? lines : null };
  }
  let picWant = null;
  let picBusy = null;
  async function loadPictureNow(meta) {
    if (!meta || !meta.file) {
      Object.assign(pic, { file: null, bytes: null, data: null, bg: undefined });
      delete mySkins.picture;
      return;
    }
    try {
      if (meta.file !== pic.file || !pic.bytes) {
        const res = await hang.getPicture();
        if (!res || !res.meta || res.meta.file !== meta.file) throw new Error('picture not found');
        Object.assign(pic, { file: meta.file, bytes: res.bytes, type: res.type, data: null });
      }
      if (!pic.data || meta.bg !== pic.bg) {
        pic.data = await Skins.picture.load(pic.bytes, pic.type, meta);
        pic.bg = meta.bg;
      }
      mySkins.picture = Skins.picture.make(pic.data, meta);
    } catch (err) {
      console.warn('Could not load the picture:', err && err.message);
      Object.assign(pic, { file: null, bytes: null, data: null });
      delete mySkins.picture;
    }
  }
  function syncPicture(meta) {
    picWant = meta;
    if (!picBusy) {
      picBusy = (async () => {
        let done;
        do {
          done = picWant;
          await loadPictureNow(done);
        } while (picWant !== done);
      })().finally(() => {
        picBusy = null;
      });
    }
    return picBusy;
  }
  // ---------- your own character (made in the Customize window) ----------
  let designJson; // the design it was last built from
  function syncDesign(design, first) {
    const dj = JSON.stringify(design || null);
    if (dj === designJson) return;
    designJson = dj;
    mySkins.custom = Skins.custom.make(design);
    if (skinId !== 'custom' || pendingSkin) return;
    // it changes right where it is, and likes its new look
    skin = getSkin('custom');
    if (!first && st.mode !== 'hidden') setExpr('happy', 'grin', 0.8);
  }

  // climb/zip away, then come back as another character (once it's ready)
  function swapTo(id, ready) {
    pendingSkin = id;
    zipThen(async () => {
      await ready;
      skinId = pendingSkin || id;
      skin = getSkin(skinId);
      pendingSkin = null;
      dropIn(true);
      if (skinId === 'picture' && !mySkins.picture) setTimeout(() => say(TX.noPicture, 2.6), 700);
    });
  }

  // ---------- messages from the main process ----------
  function applySettings(s, first) {
    if (s.text && s.text !== TX) useText(s.text);
    applyPace(s.pace);
    wake(0.3);
    Sound.setMuted(s.muted);
    Sound.setVolume((s.volume ?? 80) / 100);
    wander = s.wander !== false;
    chatty = s.chatty !== false;
    if (typeof s.id === 'string') buddyId = s.id;
    buddyName = String(s.name || '').trim();
    const nb = ['hang', 'walk', 'stay'].includes(s.behavior) ? s.behavior : 'hang';
    if (nb !== behavior) {
      behavior = nb;
      if (!first) behaviorChanged();
    }
    const sc = Number(s.scale) > 0 ? Number(s.scale) : SIZE_SCALE[s.size] || SIZE_SCALE.medium;
    if (sc !== scale) {
      scale = sc;
      st.rest = clamp(st.rest, minLen(), maxLen());
      if (!first && st.mode === 'live') st.lenVel -= 200;
    }
    syncDesign(s.design, first);
    // your picture changed: a new picture comes in like a new character; new eyes or
    // options just update it where it is
    const pj = JSON.stringify(s.picture || null);
    let picReady = picBusy || Promise.resolve();
    if (pj !== pic.json) {
      const was = JSON.parse(pic.json);
      pic.json = pj;
      picReady = syncPicture(s.picture || null);
      const newFile = !was || !s.picture || was.file !== s.picture.file;
      if (!first && skinId === 'picture' && s.skin === 'picture' && !pendingSkin) {
        if (newFile && st.mode !== 'hidden') swapTo('picture', picReady);
        else {
          picReady.then(() => {
            if (skinId === 'picture' && !pendingSkin) skin = getSkin('picture');
          });
        }
      }
    }
    if (s.skin && s.skin !== skinId && s.skin !== pendingSkin) {
      if (first || st.mode === 'hidden') {
        skinId = s.skin;
        skin = getSkin(skinId);
        if (skinId === 'picture') {
          picReady.then(() => {
            if (skinId === 'picture') skin = getSkin('picture');
          });
        }
      } else {
        swapTo(s.skin, picReady);
      }
    }
  }

  // Hang / Walk / Stay was changed: the buddy goes along with it from wherever it is
  // (hanging lets go and flips down, standing shoots a web and climbs up).
  function behaviorChanged() {
    const t = now();
    if (st.mode === 'hidden') return;
    if (grounded()) {
      if (st.mode === 'ground') {
        gnd.target = null;
        gnd.then = null;
        beh.action = null;
        beh.nextIdle = t + 0.8;
      }
      if (st.mode === 'wall' && behavior === 'stay') {
        if (gnd.wallStage === 'up') gnd.wallStage = 'down';
        else gnd.wallUntil = t;
      }
    }
    say(MODE_SAY[behavior], 2.2);
  }

  // ---------- other buddies ----------
  const friendLook = { x: 0, y: 0, until: 0 };
  // a screen point → this window
  function lookAtFriend(at, dur) {
    friendLook.x = at.x - geo.winX;
    friendLook.y = at.y - geo.winY;
    friendLook.until = now() + dur;
  }
  // stand still for a moment to talk (no wandering off mid-sentence)
  function holdStill() {
    beh.lastInteract = now();
    beh.nextIdle = Math.max(beh.nextIdle, now() + 4);
    if (st.mode === 'ground' && behavior === 'walk') gnd.target = null;
  }
  // where this buddy is, a few times a second (screen coordinates), so the others can find it
  let reportT = 0;
  // the body's speed on the real screen (smoothed), for crashing into other buddies
  const bodyV = { x: 0, y: 0 };
  let lastBody = null;
  function report(t) {
    if (!hang.report) return;
    let body = null;
    if (st.mode !== 'hidden' && curPose) {
      const bp = toWorld(0, -skin.cy, xform(curPose.scaleX || 1));
      body = { x: bp.x + geo.winX, y: bp.y + geo.winY };
      if (lastBody && t - lastBody.t > 0.004) {
        const dt = t - lastBody.t;
        const k = Math.min(1, dt / 0.05);
        bodyV.x += ((body.x - lastBody.x) / dt - bodyV.x) * k;
        bodyV.y += ((body.y - lastBody.y) / dt - bodyV.y) * k;
      }
      lastBody = { x: body.x, y: body.y, t };
    } else {
      lastBody = null;
      bodyV.x = 0;
      bodyV.y = 0;
    }
    // flying fast: tell the others often, so a crash is noticed on time
    const fast = Math.hypot(bodyV.x, bodyV.y) > 500;
    if (t - reportT < (fast ? 0.03 : 0.25)) return;
    reportT = t;
    let head = null;
    if (st.mode !== 'hidden' && curPose) {
      const hp = toWorld(skin.head[0], skin.head[1], xform(curPose.scaleX || 1));
      head = { x: hp.x + geo.winX, y: hp.y + geo.winY };
    }
    const idle =
      (st.mode === 'live' || st.mode === 'ground' || st.mode === 'wall') &&
      !drag.active && !drag.pending && !anchorDragging && !reminder && !beh.asleep &&
      t > beh.angryUntil && t > beh.dizzyUntil && !st.travel;
    const r = Math.max(skin.W || 60, skin.height * 0.55) * scale * 0.5;
    hang.report({ head, mode: st.mode, idle, asleep: beh.asleep, body, r, v: { x: Math.round(bodyV.x), y: Math.round(bodyV.y) } });
  }

  hang.onSettings((s) => applySettings(s, false));
  // shift: the area changed size and the buddy moves along by this much
  hang.onGeometry((g, shift) => {
    if (Number.isFinite(shift) && shift) shiftAll(shift, 0);
    applyGeometry(g, false);
  });
  if (hang.onPace) hang.onPace(applyPace);
  hang.onCommand((cmd) => {
    wake(0.3);
    switch (cmd.type) {
      case 'reposition':
        // climbs (or zips) away, then drops in at the new spot
        if ((isHanging() || st.mode === 'ground' || st.mode === 'wall') && !drag.active) {
          zipThen(async () => {
            try {
              applyGeometry(await hang.moveTo(cmd.anchorX), true);
            } catch {
              /* ignore */
            }
            dropIn(false);
          });
        }
        break;
      case 'hide':
        zipThen(() => afterClear(() => hang.hidden()));
        break;
      case 'drop':
        if (st.mode === 'hidden') dropIn(false);
        break;
      case 'quit':
        zipThen(() => afterClear(() => hang.quit()));
        break;
      case 'remind':
        showReminder({
          kind: ['water', 'break', 'custom'].includes(cmd.kind) ? cmd.kind : 'water',
          title: cmd.title ? String(cmd.title).slice(0, 80) : null,
          sub: cmd.sub ? String(cmd.sub).slice(0, 80) : null,
          life: Number(cmd.life) > 0 ? Math.min(600, Number(cmd.life)) : 120,
          test: !!cmd.test,
          id: cmd.id ? String(cmd.id) : null,
        });
        break;
      // the page takes a reminder back (the sign goes away without a word)
      case 'unremind': {
        const gone = (q) => !cmd.id || q.id === cmd.id;
        for (let i = remQueue.length - 1; i >= 0; i--) if (gone(remQueue[i])) remQueue.splice(i, 1);
        if (reminder && gone(reminder)) reminder = null;
        break;
      }
      // the page makes it say something
      case 'say':
        if (st.mode === 'hidden') break;
        if (cmd.text) say(String(cmd.text), Number(cmd.dur) > 0 ? Math.min(60, Number(cmd.dur)) : 2.4);
        else bubble = null;
        break;
      case 'travel':
        if (st.mode === 'ground') walkToNextScreen(true);
        else startTravel();
        break;
      // other buddies: one says something to another, looks at it, or everybody does a move together
      case 'chat':
        if (st.mode === 'hidden' || drag.active) break;
        if (cmd.at) lookAtFriend(cmd.at, (cmd.dur || 2.4) + 0.4);
        say(String(cmd.text || ''), cmd.dur || 2.4);
        if (cmd.expr === 'surprised') setExpr('surprised', 'o', 1.2);
        else setExpr('happy', 'grin', 0.8);
        if (cmd.action) doAction(cmd.action, now(), true);
        holdStill();
        break;
      case 'look':
        if (st.mode === 'hidden' || drag.active || !cmd.at) break;
        lookAtFriend(cmd.at, cmd.dur || 2.4);
        holdStill();
        break;
      case 'act':
        if ((st.mode === 'live' || st.mode === 'ground') && !drag.active && !beh.asleep && !reminder) {
          gnd.target = null;
          doAction(String(cmd.action || 'wave'), now());
          beh.lastInteract = now();
        }
        break;
      // another buddy crashed into this one
      case 'bump':
        knocked(cmd);
        if (cmd.at) lookAtFriend(cmd.at, 1.6);
        break;
      // this one crashed into another buddy
      case 'bumped':
        if (st.mode === 'flying') {
          const away = Number(cmd.at && cmd.at.x) > st.fx ? -1 : 1;
          st.fvx = away * Math.abs(st.fvx) * 0.35;
          st.fvy *= 0.5;
          st.fspin = -st.fspin * 0.6;
        }
        Sound.boing(0.4);
        setExpr('surprised', 'o', 1);
        say(pick(cmd.hard ? STRIKE : OOPS), 1.6);
        if (cmd.at) lookAtFriend(cmd.at, 1.6);
        break;
      case 'hello':
        if (st.mode === 'live' || st.mode === 'ground') {
          say(TX.alreadyHere, 2.2);
          gnd.target = null;
          doAction('wave', now());
        }
        break;
      default:
    }
  });

  // ---------- how often it draws ----------
  // What this app costs the PC is putting new pictures on the screen: the windows are see-through and
  // as big as the screens, and how fast a PC does that differs a lot. So the buddy draws only as often
  // as what it is doing needs: every refresh while it is thrown or carried, less often while it hangs
  // about, a few times a second asleep, and hardly at all while it is hidden. On fast screens (120,
  // 144, 240 Hz...) it skips refreshes, so it never draws much more than 60 times a second.
  // How far to take this on this PC comes from the main process (level 0, 1 or 2: see "going easy on
  // the PC" there), and the buddy tells it when its pictures come late: then the PC is busy or too
  // small for this level, whatever its parts list says.
  const RATES = [
    { play: 60, move: 60, calm: 30, sleep: 15 }, // smooth
    { play: 60, move: 30, calm: 20, sleep: 10 }, // light
    { play: 30, move: 30, calm: 15, sleep: 8 }, // low
  ];
  const SCREEN_HZ = [24, 30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 200, 240, 360];
  const pacer = {
    level: 0,
    paused: false, // nobody can see the screen
    watch: false, // say so when pictures come late
    period: 1 / 60, // the time between two refreshes of the screen (measured)
    told: false, // the system said how fast the screens refresh...
    hi: 1 / 24, // ...so it's never slower than this
    gaps: [],
    gapsAt: 0,
    late: 0, // how many of the last pictures came late (0..1)
    toldAt: -99,
    quietUntil: now() + 10, // starting up is always bumpy
    boostUntil: 0,
    mode: '',
    drawnAt: -9,
    tickAt: -9,
    drew: false, // the last refresh got a new picture
    direct: false, // this refresh follows straight on the last one (no nap in between)
    raf: 0,
    timer: 0,
    frames: 0,
    ticks: 0,
    want: 60,
  };

  function applyPace(p) {
    if (!p) return;
    const level = clamp(Math.round(Number(p.level)) || 0, 0, RATES.length - 1);
    if (level !== pacer.level) {
      pacer.level = level;
      pacer.late = 0;
      pacer.quietUntil = Math.max(pacer.quietUntil, now() + 2);
    }
    pacer.paused = !!p.paused;
    pacer.watch = !!p.watch;
    wake();
  }

  // The screens' refresh rate, as far as the system knows it: [slowest, fastest]. It starts from the
  // slowest (a 30 Hz screen is not a PC that falls behind); faster ones show up by themselves (see
  // measure).
  let hzTold = '';
  function applyHz(hz) {
    const ok = Array.isArray(hz) && hz.length === 2 && hz[0] > 0 && hz[1] >= hz[0];
    const key = ok ? hz.join() : '';
    if (key === hzTold && pacer.tickAt > 0) return; // the same screens as before
    hzTold = key;
    pacer.told = ok;
    pacer.hi = ok ? 1 / hz[0] : 1 / 24;
    pacer.period = ok ? pacer.hi : 1 / 60;
    pacer.gaps.length = 0;
    pacer.late = 0;
    pacer.quietUntil = Math.max(pacer.quietUntil, now() + 3);
  }

  // How many pictures a second it needs right now.
  function wantFps(t) {
    if (pacer.paused) return 1;
    const R = RATES[pacer.level];
    const m = st.mode;
    if (m !== pacer.mode) {
      // something new begins: start it smoothly
      pacer.mode = m;
      pacer.boostUntil = Math.max(pacer.boostUntil, t + 0.4);
    }
    const boost = t < pacer.boostUntil;
    // nothing on screen (apart from what is still fading away)
    if (m === 'hidden') return boost || parts.length || st.stub || bubble ? R.move : 2;
    // in your hand or under the mouse, flying, falling, jumping, zipping, in pieces: as smooth as it gets
    if (boost || drag.active || drag.pending || anchorDragging || interactive) return R.play;
    if (m !== 'live' && m !== 'ground' && m !== 'wall') return R.play;
    // how fast it moves across the screen (the wind alone moves it slowly)
    const speed = m === 'live' ? Math.abs(st.vel) * Math.max(st.len, 40) + Math.abs(st.lenVel) : m === 'ground' ? Math.abs(gnd.v) : 99;
    if (speed > 300) return R.play;
    if (speed > 60 || beh.action || st.travel || t < beh.wobbleUntil || t < beh.dizzyUntil) return R.move;
    if (gnd.target != null || (gnd.sitAmt > 0.03 && gnd.sitAmt < 0.97) || (picFlip > 0.02 && picFlip < 0.98)) return R.move;
    if (parts.some((p) => p.kind)) return R.move; // sparks and dust (not the z z z of a nap)
    if (bubble && (t - bubble.t0 < 0.35 || t - bubble.t0 > bubble.life - 0.35)) return R.move; // popping in or out
    if (reminder && t - reminder.t0 < 0.6) return R.move;
    // its eyes follow the mouse nearby
    if (!beh.asleep && mouse.inside && t - mouse.t < 0.6 && nearMouse()) return Math.max(R.calm, 30);
    if (beh.asleep && !reminder) return skin.animated ? Math.max(R.sleep, 12) : R.sleep;
    return R.calm;
  }
  function nearMouse() {
    return !!lastBody && Math.hypot(mouse.x + geo.winX - lastBody.x, mouse.y + geo.winY - lastBody.y) < 520;
  }

  // Each refresh: how long since the last one. That tells the screen's refresh rate and, after a
  // refresh that got a new picture, whether the PC keeps up.
  function measure(t) {
    const g = t - pacer.tickAt;
    const direct = pacer.direct;
    const drew = pacer.drew;
    pacer.tickAt = t;
    pacer.direct = true;
    pacer.drew = false;
    pacer.ticks++;
    if (!direct || g <= 0 || g > 0.25) return;
    // How fast the screen refreshes: the middle one of the last two dozen gaps (on a busy PC they
    // come early and late), as one of the usual rates. A PC that falls behind makes the gaps longer,
    // so it's never taken as slower than the system said: only as faster (a faster screen than it
    // said, or one that speeds up by itself).
    if (t - pacer.gapsAt > 8) pacer.gaps.length = 0;
    if (!pacer.gaps.length) pacer.gapsAt = t;
    pacer.gaps.push(g);
    if (pacer.gaps.length >= 24) {
      const q = pacer.gaps.sort((a, b) => a - b)[12];
      pacer.gaps.length = 0;
      let best = 60;
      for (const hz of SCREEN_HZ) if (Math.abs(Math.log(hz * q)) < Math.abs(Math.log(best * q))) best = hz;
      pacer.period = Math.min(1 / best, pacer.hi);
    }
    if (!drew || !pacer.watch || t < pacer.quietUntil) return;
    // late: the next refresh was missed, and that is under about 40 pictures a second
    const late = g > 0.024 && g > pacer.period * 1.5 ? 1 : 0;
    pacer.late += (late - pacer.late) / 90;
    if (pacer.late > 0.3 && t - pacer.toldAt > 5) {
      pacer.toldAt = t;
      pacer.late = 0;
      if (hang.strain) hang.strain();
    }
  }

  // Something happened (the mouse, a message, a new setting): look again now, and with a boost
  // draw as smoothly as it gets for that long.
  function wake(boost = 0) {
    if (boost) pacer.boostUntil = Math.max(pacer.boostUntil, now() + boost);
    if (!pacer.timer) return;
    clearTimeout(pacer.timer);
    pacer.timer = 0;
    pacer.direct = false;
    if (!pacer.raf) pacer.raf = requestAnimationFrame(loop);
  }

  // ---------- main loop ----------
  let lastT = now();
  let dead = false; // removed from the page
  function frame(t) {
    const dt = clamp(t - lastT, 0, 0.13);
    lastT = t;
    if (hang.dpr() !== DPR) resize();
    // small, even physics steps: the same at any frame rate
    const n = Math.max(1, Math.ceil(dt / MAX_STEP));
    for (let i = 1; i <= n; i++) physics(dt / n, t - dt + (dt * i) / n);
    update(t, dt);
    curPose = computePose(t);
    refreshHover();
    render(t, curPose, dt);
    report(t);
    pacer.frames++;
  }

  function loop() {
    pacer.raf = 0;
    if (dead) return;
    const t = now();
    measure(t);
    const p = pacer.period;
    let gap = 1 / wantFps(t);
    // draw on every refresh, or every 2nd, 3rd... (never much faster than wanted, whatever the screen)
    const every = Math.max(1, Math.ceil((gap * 0.8) / p - 0.001));
    if (t - pacer.drawnAt >= (every - 0.5) * p) {
      pacer.drawnAt = t;
      pacer.drew = true;
      frame(t);
      gap = 1 / wantFps(t);
    }
    pacer.want = Math.round(1 / gap);
    // a long wait is slept through (no refreshes at all in between), a short one counts refreshes
    const wait = pacer.drawnAt + gap - t;
    if (wait > 0.045) {
      pacer.timer = setTimeout(() => {
        pacer.timer = 0;
        pacer.direct = false;
        if (!pacer.raf) pacer.raf = requestAnimationFrame(loop);
      }, Math.max(4, (wait - p) * 1000));
    } else {
      pacer.raf = requestAnimationFrame(loop);
    }
  }

  async function init() {
    resize();
    const { settings, geometry, updated } = await hang.init();
    if (typeof settings.hello === 'string' && settings.hello) helloOnce = settings.hello;
    applyGeometry(geometry, true);
    if (settings.picture) {
      // your picture is ready before the buddy first drops in
      pic.json = JSON.stringify(settings.picture);
      await syncPicture(settings.picture);
    }
    applySettings(settings, true);
    const frac = parseFloat(hang.store.getItem(restKey()));
    st.rest = clamp((Number.isFinite(frac) ? frac : 0.3) * roomBelow(), minLen(), maxLen());
    st.len = -(charH() + 40);
    pacer.raf = requestAnimationFrame(loop);
    setTimeout(() => dropIn(settings.hello !== false), 400);
  }

  // hooks for tests
  const debug = (() => {
    return {
      setSkin: (id) => {
        skinId = id;
        skin = getSkin(id);
      },
      setSize: (s) => {
        scale = SIZE_SCALE[s];
      },
      say: (text) => say(text, 60),
      clear: () => {
        bubble = null;
        beh.action = null;
        beh.exprUntil = 0;
        beh.angryUntil = 0;
        beh.dizzyUntil = 0;
        beh.wobbleUntil = 0;
        beh.asleep = false;
        beh.lastInteract = now();
        reminder = null;
        remQueue.length = 0;
        st.travel = null;
      },
      action: (type) => startAction(now(), type),
      expr: (eyes, mouth) => setExpr(eyes, mouth, 60),
      remind: (kind) => showReminder({ kind }),
      throwIt: (vx, vy) => launch(vx, vy, { snap: true }),
      travel: (dir) => startTravel(dir),
      setBehavior: (b) => {
        behavior = b;
        behaviorChanged();
      },
      climb: (side) => goClimb(side),
      walkTo: (x) => walkTo(x),
      jumpOff: () => {
        if (st.mode === 'wall') jumpOffWall();
      },
      // drop it from where it is, like letting go after carrying it up there
      dropFrom: (x, y) => {
        placeFeet(x, y, 0);
        st.hasWeb = false;
        fly(0, 0, 0);
      },
      sleep: () => {
        beh.asleep = true;
        beh.lastInteract = -1e9;
      },
      poke: () => poke(),
      freezeIdle: () => {
        beh.nextIdle = 1e12;
        gust.next = 1e12;
      },
      unfreeze: () => {
        beh.nextIdle = now();
      },
      dizzy: (s) => {
        beh.dizzyUntil = now() + s;
      },
      hit: (x, y) => hitChar(x, y),
      // how often it draws: what it wants now, what it did, and what it knows about the screen
      pace: () => ({
        level: pacer.level, paused: pacer.paused, watch: pacer.watch, want: pacer.want, hz: Math.round(1 / pacer.period),
        told: pacer.told, frames: pacer.frames, ticks: pacer.ticks, late: +pacer.late.toFixed(3), napping: !!pacer.timer, t: now(),
      }),
      worldOf: (lx, ly) => toWorld(lx, ly, xform()),
      state: () => {
        const X = xform();
        const body = toWorld(0, -skin.cy, X);
        return {
          mode: st.mode,
          len: Math.round(st.len),
          angle: +st.angle.toFixed(2),
          vel: +st.vel.toFixed(2),
          ax: Math.round(st.ax),
          ay: Math.round(st.ay),
          fx: Math.round(st.fx),
          fy: Math.round(st.fy),
          frot: +st.frot.toFixed(2),
          W,
          H,
          geo,
          body,
          head: toWorld(skin.head[0], skin.head[1], X),
          bubble: bubble ? { text: bubble.text, x: Math.round(bubble.x), side: bubbleSide } : null,
          shake: { energy: +shake.energy.toFixed(1), stage: shake.stage },
          dizzy: beh.dizzyUntil > now(),
          behavior,
          gx: Math.round(st.gx),
          gy: Math.round(st.gy),
          v: Math.round(gnd.v),
          target: gnd.target == null ? null : Math.round(gnd.target),
          wall: gnd.wall,
          stage: gnd.wallStage,
          sit: +gnd.sitAmt.toFixed(2),
          action: beh.action ? beh.action.type : null,
          asleep: beh.asleep,
          buddyId,
          looking: now() < friendLook.until,
          reminder: reminder ? { kind: reminder.kind, title: reminder.title, sub: reminder.sub, life: reminder.life } : null,
          queued: remQueue.length,
          mouse: { x: Math.round(mouse.x), y: Math.round(mouse.y), inside: mouse.inside, real: +(now() - mouse.realT).toFixed(1), pending: drag.pending, active: drag.active, interactive, hover: hoverChar },
          sign: signBox ? { x: Math.round(signBox.x), y: Math.round(signBox.y), w: signBox.w, h: signBox.h } : null,
          bits: bits ? bits.map((b) => ({ id: b.p.id, x: Math.round(b.x), y: Math.round(b.y), home: b.home ? (b.home.done ? 'done' : b.home.started ? 'flying' : 'waiting') : null })) : null,
          rebuilding: st.rebuilding,
          ride: Math.round(ride.speed),
          held: st.mode === 'held' ? { th: +held.th.toFixed(2), w: +held.w.toFixed(2), d: Math.round(held.d) } : null,
          skin: skinId,
          design: skin.isCustom ? skin.design : null,
          lines: skin.lines || null,
          picture: skin.isPicture
            ? { W: +skin.W.toFixed(1), H: +skin.H.toFixed(1), cy: +skin.cy.toFixed(1), ends: skin.ends.map((e) => e.map((v) => +v.toFixed(1))), pieces: skin.pieces ? skin.pieces.length : 0, eyes: skin.eyes.length, flip: +picFlip.toFixed(2), animated: skin.animated }
            : null,
        };
      },
    };
  })();

  init();
  return {
    debug,
    // is (x, y) on the buddy, the knot of its web, its sign or one of its parts?
    hit: (x, y) => st.mode !== 'hidden' && (hitSign(x, y) || hitAnchor(x, y) || hitChar(x, y) || !!hitBit(x, y)),
    stop() {
      dead = true;
      cancelAnimationFrame(pacer.raf);
      clearTimeout(pacer.timer);
      pacer.raf = 0;
      pacer.timer = 0;
    },
  };
}
