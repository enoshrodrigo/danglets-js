/* Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo)
 *
 * Character art.
 * Characters are drawn standing up, in "units": feet at (0, 0) and the head toward -y.
 * The engine turns them upside-down to hang from the web, and scales units to pixels.
 * Every character is original, cartoon-style and drawn with code (no image files).
 */
export const Skins = (() => {
  const TAU = Math.PI * 2;
  const OUT = '#1c1b29'; // outline colour
  const LW = 1.7; // outline width

  // ---------- drawing helpers ----------
  function ell(c, x, y, rx, ry) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
  }
  function paint(c, fill, lw = LW) {
    c.fillStyle = fill;
    c.fill();
    if (lw) {
      c.lineWidth = lw;
      c.strokeStyle = OUT;
      c.lineJoin = 'round';
      c.stroke();
    }
  }
  function line(c, x1, y1, x2, y2, w = 1.6, col = OUT) {
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
  // a thick outlined stroke (limbs, tails)
  function tube(c, path, w, col) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    path(c);
    c.strokeStyle = OUT;
    c.lineWidth = w + LW * 2;
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  // rubber-hose limb from a to b that bends through m
  function hose(c, a, m, b, w, col) {
    const cx = 2 * m[0] - (a[0] + b[0]) / 2;
    const cy = 2 * m[1] - (a[1] + b[1]) / 2;
    tube(c, (k) => {
      k.moveTo(a[0], a[1]);
      k.quadraticCurveTo(cx, cy, b[0], b[1]);
    }, w, col);
  }
  // two-bone IK, elbow bends outward (side -1 = left, +1 = right)
  function ik(s, t, l1, l2, side) {
    let dx = t[0] - s[0];
    let dy = t[1] - s[1];
    let d = Math.hypot(dx, dy) || 0.001;
    const max = l1 + l2 - 0.05;
    if (d > max) {
      dx *= max / d;
      dy *= max / d;
      d = max;
    }
    const base = Math.atan2(dy, dx);
    const A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const e1 = [s[0] + l1 * Math.cos(base + A), s[1] + l1 * Math.sin(base + A)];
    const e2 = [s[0] + l1 * Math.cos(base - A), s[1] + l1 * Math.sin(base - A)];
    return { e: e1[0] * side > e2[0] * side ? e1 : e2, h: [s[0] + dx, s[1] + dy] };
  }
  function star4(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 4;
      const d = i % 2 ? r * 0.38 : r;
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.closePath();
  }
  function heart(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.9);
    c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.4);
    c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    c.closePath();
  }
  // web strands wrapped around the ankles
  function webWrap(c) {
    c.lineCap = 'round';
    for (const [col, w] of [['rgba(0,0,0,0.35)', 2.2], ['rgba(255,255,255,0.95)', 1.1]]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(0, -1.8 - i * 2, 7.8 - i * 0.6, 1.5, (i - 1) * 0.12, 0, TAU);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(0, -1);
      c.lineTo(0, 3);
      c.stroke();
    }
  }

  // ---------- faces ----------
  function drawEyes(c, pose, s) {
    const ex = s.ex ?? 6.2;
    const ey = s.ey ?? -83.5;
    const [erx, ery] = s.eyeR || [4.2, 5];
    const eyes = pose.eyes;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const side of [-1, 1]) {
      const x = ex * side;
      const y = ey;
      c.strokeStyle = OUT;
      c.lineWidth = 1.6;
      const blinking = pose.blink > 0.75 && (eyes === 'open' || eyes === 'angry' || eyes === 'surprised');
      if (eyes === 'closed' || blinking) {
        c.beginPath();
        c.arc(x, y - 2, erx * 0.85, 0.2 * Math.PI, 0.8 * Math.PI);
        c.stroke();
      } else if (eyes === 'happy') {
        c.beginPath();
        c.arc(x, y + 2, erx * 0.85, 1.2 * Math.PI, 1.8 * Math.PI);
        c.stroke();
      } else if (eyes === 'dizzy') {
        c.beginPath();
        for (let a = 0; a <= 4 * Math.PI; a += 0.35) {
          const r = 0.2 + a * 0.3 * (erx / 4.2);
          const px = x + Math.cos(a + pose.t * 9 * side) * r;
          const py = y + Math.sin(a + pose.t * 9 * side) * r;
          if (a === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.stroke();
      } else {
        const big = eyes === 'surprised' ? 1.22 : 1;
        const rx = erx * big;
        const ry = ery * big * (1 - pose.blink * 0.8);
        ell(c, x, y, rx, ry);
        paint(c, s.cat ? s.iris || '#9be15d' : '#ffffff', 1.4);
        const lx = pose.look[0] * rx * 0.42;
        const ly = pose.look[1] * ry * 0.38;
        c.fillStyle = s.pupil || '#16141f';
        if (s.cat) {
          ell(c, x + lx * 0.6, y + ly * 0.6, eyes === 'surprised' ? 2.1 : 1.1, ry * 0.72);
        } else {
          const pr = (s.pupilR || 2.3) * (eyes === 'surprised' ? 0.7 : 1);
          ell(c, x + lx, y + ly, pr, Math.min(pr, ry * 0.8));
        }
        c.fill();
        ell(c, x + lx - 0.9, y + ly - 1.2, 0.85, 0.85);
        c.fillStyle = '#ffffff';
        c.fill();
        if (eyes === 'angry') line(c, x - 4.4 * side, y - ery + 0.3, x + 4.2 * side, y - ery - 3.6, 2.2);
      }
    }
  }

  function drawMouth(c, pose, s) {
    const my = s.my ?? -73;
    const dark = '#5b1f2a';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = OUT;
    c.lineWidth = 1.6;
    switch (pose.mouth) {
      case 'grin':
        c.beginPath();
        c.moveTo(-4.8, my - 1.5);
        c.quadraticCurveTo(0, my + 7, 4.8, my - 1.5);
        c.closePath();
        paint(c, dark, 1.5);
        ell(c, 0, my + 1.8, 2.2, 1.2);
        c.fillStyle = '#ff7a90';
        c.fill();
        break;
      case 'o':
        ell(c, 0, my, 2.2, 2.6);
        paint(c, dark, 1.4);
        break;
      case 'yawn':
        ell(c, 0, my + 0.5, 4, 5.4);
        paint(c, dark, 1.5);
        ell(c, 0, my + 3.2, 2.5, 1.5);
        c.fillStyle = '#ff7a90';
        c.fill();
        break;
      case 'flat':
        line(c, -3.2, my, 3.2, my);
        break;
      case 'frown':
        c.beginPath();
        c.arc(0, my + 3.5, 4.2, 1.25 * Math.PI, 1.75 * Math.PI);
        c.stroke();
        break;
      case 'wavy':
        c.beginPath();
        for (let i = 0; i <= 8; i++) {
          const x = -4 + i;
          const y = my + Math.sin(i * 1.6 + pose.t * 10) * 0.9;
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.stroke();
        break;
      default: // smile
        c.beginPath();
        if (s.catMouth) {
          c.arc(-1.8, my - 1, 1.8, 0, Math.PI);
          c.moveTo(3.6, my - 1);
          c.arc(1.8, my - 1, 1.8, 0, Math.PI);
        } else {
          c.arc(0, my - 3, 4.6, 0.22 * Math.PI, 0.78 * Math.PI);
        }
        c.stroke();
    }
  }

  function face(c, pose, s) {
    drawEyes(c, pose, s);
    if (!s.noMouth) drawMouth(c, pose, s);
  }

  function robotFace(c, pose) {
    const angry = pose.eyes === 'angry';
    const led = angry ? '#ff5d73' : '#5ef2ff';
    c.save();
    c.shadowColor = led;
    c.shadowBlur = 6;
    c.fillStyle = led;
    c.strokeStyle = led;
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const lx = pose.look[0] * 1.6;
    const ly = pose.look[1] * 1.2;
    for (const side of [-1, 1]) {
      const x = side * 5.6 + lx;
      const y = -85 + ly;
      const closed = pose.eyes === 'closed' || (pose.blink > 0.75 && !['happy', 'dizzy'].includes(pose.eyes));
      c.beginPath();
      if (closed) {
        c.moveTo(x - 2.6, y);
        c.lineTo(x + 2.6, y);
        c.stroke();
      } else if (pose.eyes === 'happy') {
        c.moveTo(x - 2.6, y + 1.3);
        c.lineTo(x, y - 1.6);
        c.lineTo(x + 2.6, y + 1.3);
        c.stroke();
      } else if (pose.eyes === 'dizzy') {
        c.moveTo(x - 2.3, y - 2.3);
        c.lineTo(x + 2.3, y + 2.3);
        c.moveTo(x + 2.3, y - 2.3);
        c.lineTo(x - 2.3, y + 2.3);
        c.stroke();
      } else if (pose.eyes === 'surprised') {
        c.strokeRect(x - 3, y - 3, 6, 6);
        c.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
      } else if (angry) {
        const ix = x - 2.8 * side;
        const ox = x + 2.8 * side;
        c.moveTo(ix, y + 2.2);
        c.lineTo(ox, y + 2.2);
        c.lineTo(ox, y - 2.8);
        c.lineTo(ix, y - 0.4);
        c.closePath();
        c.fill();
      } else {
        c.fillRect(x - 2.2, y - 3 * (1 - pose.blink), 4.4, 6 * (1 - pose.blink) + 0.6);
      }
    }
    const my = -76.5;
    c.beginPath();
    switch (pose.mouth) {
      case 'grin':
        c.strokeRect(-4.5, my - 1.8, 9, 3.6);
        c.moveTo(-1.5, my - 1.8);
        c.lineTo(-1.5, my + 1.8);
        c.moveTo(1.5, my - 1.8);
        c.lineTo(1.5, my + 1.8);
        c.stroke();
        break;
      case 'o':
        c.arc(0, my, 1.9, 0, TAU);
        c.stroke();
        break;
      case 'yawn':
        c.strokeRect(-2.4, my - 2.6, 4.8, 5.8);
        break;
      case 'flat':
        c.moveTo(-3.5, my);
        c.lineTo(3.5, my);
        c.stroke();
        break;
      case 'frown':
        c.arc(0, my + 3, 3.6, 1.25 * Math.PI, 1.75 * Math.PI);
        c.stroke();
        break;
      case 'wavy':
        c.moveTo(-4, my);
        for (let i = 1; i <= 8; i++) c.lineTo(-4 + i, my + (i % 2 ? -1 : 1));
        c.stroke();
        break;
      default:
        c.arc(0, my - 3, 3.6, 0.25 * Math.PI, 0.75 * Math.PI);
        c.stroke();
    }
    c.restore();
  }

  // ---------- the shared body shape ----------
  const HUMAN = {
    head: [0, -80], // head centre
    headR: 17,
    cy: 50, // centre of mass, measured from the feet
    radius: 46, // rough size, for aiming jumps
    ends: [[0, -8, 12], [0, -80, 18]], // feet and head [x, y, radius]: what bumps into the screen edges
    height: 104,
    halfW: 30,
    bbox: [-32, 32, -101, 5], // click area
    grip: [11.6, -86], // hand that holds a new web when climbing back up
    hold: [[-11.6, -86], [11.6, -86]], // hands that hold the reminder sign
    holdUp: [[-24, -80], [24, -80]], // ...and when standing, holding it up over the head
  };

  // P may also give small hooks for clothes and things (used by the character maker):
  // leg / arm are drawn over that limb, foot replaces the foot, hand comes after the hand.
  function humanoid(P) {
    function draw(c, pose) {
      if (P.behind) P.behind(c, pose);
      // ankles: together when hanging, free to step when walking
      const ankle = (side) => (pose.feet ? (side < 0 ? pose.feet.L : pose.feet.R) : [2.8 * side, -3.5]);
      for (const side of [-1, 1]) {
        const knee = side < 0 ? pose.knees.L : pose.knees.R;
        hose(c, [6 * side, -30], knee, ankle(side), 7.5, P.legs);
        if (P.leg) P.leg(c, side, [6 * side, -30], knee, ankle(side), pose);
      }
      for (const side of [-1, 1]) {
        const a = ankle(side);
        if (P.foot) P.foot(c, side, a, pose);
        else {
          ell(c, a[0] + 0.6 * side, a[1] - 0.1, 4.4, 3.6);
          paint(c, P.feet);
        }
      }
      if (pose.wrap !== false) webWrap(c);
      if (P.torso) P.torso(c, pose);
      else {
        rr(c, -12.5, -63, 25, 35, 9);
        paint(c, P.body);
      }
      if (P.bodyDetail) P.bodyDetail(c, pose);
      P.head(c, pose);
      if (!pose.back) (P.face || face)(c, pose, P.faceStyle || {});
      for (const side of [-1, 1]) {
        const s = [10.5 * side, -57];
        const { e, h } = ik(s, side < 0 ? pose.hands.L : pose.hands.R, 14.5, 14.5, side);
        hose(c, s, e, h, 6.5, P.arms);
        if (P.arm) P.arm(c, side, s, e, h, pose);
        ell(c, h[0], h[1], 4.3, 4.3);
        paint(c, P.hands);
        if (P.hand) P.hand(c, side, h, e, pose);
      }
    }
    return { ...HUMAN, ...(P.meta || {}), name: P.name, draw };
  }

  // ---------- characters ----------
  const ninja = humanoid({
    name: 'Ninja',
    body: '#2b2e43',
    legs: '#2b2e43',
    arms: '#2b2e43',
    feet: '#1d1f2e',
    hands: '#3d4262',
    behind(c, pose) {
      const f = pose.flow;
      const t = pose.t;
      const g = pose.upright ? -1 : 1; // the headband tails hang with gravity
      for (let k = 0; k < 2; k++) {
        const sx = 12;
        const sy = -94 + k * 2.5;
        const w1 = Math.sin(t * 7 + k * 1.3) * 2.2;
        const w2 = Math.sin(t * 6.1 + k * 2) * 3.2;
        tube(c, (q) => {
          q.moveTo(sx, sy);
          q.bezierCurveTo(sx + 7 + f * 6, sy - (6 + w1) * g, sx + 5 + f * 12 + k * 4, sy - 14 * g, sx + 9 + f * 18 + k * 5, sy - (23 + w2) * g);
        }, 3.4, '#e63946');
      }
    },
    bodyDetail(c) {
      line(c, -9, -60, 9, -38, 1.6, '#1d1f2e');
      star4(c, 0, -49, 4.2);
      paint(c, '#cfd6e2', 1.1);
      rr(c, -12.5, -36.5, 25, 5.5, 2);
      paint(c, '#e63946', 1.4);
    },
    head(c, pose) {
      ell(c, 0, -80, 17, 17);
      paint(c, '#2b2e43');
      c.save();
      ell(c, 0, -80, 16.2, 16.2);
      c.clip();
      c.fillStyle = '#e63946';
      c.fillRect(-18, -96.5, 36, 5.5);
      if (!pose.back) {
        rr(c, -14.5, -89.5, 29, 11.5, 5.5);
        c.fillStyle = '#f2c38f';
        c.fill();
        c.lineWidth = 1.2;
        c.strokeStyle = OUT;
        c.stroke();
      }
      c.restore();
      ell(c, 13.5, -93.5, 2.8, 2.6);
      paint(c, '#e63946', 1.3);
    },
    faceStyle: { ex: 6, ey: -83.5, eyeR: [3.6, 3.4], pupilR: 2.0, noMouth: true },
  });

  const cat = humanoid({
    name: 'Cat',
    body: '#f6a54a',
    legs: '#f6a54a',
    arms: '#f6a54a',
    feet: '#fff4e3',
    hands: '#fff4e3',
    behind(c, pose) {
      const f = pose.flow;
      const sw = Math.sin(pose.t * 2.2) * 3;
      const o = f * 14 + sw;
      tube(c, (q) => {
        q.moveTo(5, -33);
        q.bezierCurveTo(20 + f * 6, -34, 25 + f * 10 + sw, -50, 18 + o, -62);
        q.bezierCurveTo(14 + o, -68, 17 + o, -76, 23 + o, -74);
      }, 5.5, '#f6a54a');
    },
    bodyDetail(c) {
      ell(c, 0, -44, 7.5, 11.5);
      c.fillStyle = '#fff4e3';
      c.fill();
      for (const [x, y] of [[-12, -55], [-12, -48], [12, -55], [12, -48]]) {
        line(c, x, y, x - Math.sign(x) * 4, y + 1.2, 1.8, '#d9822b');
      }
    },
    head(c, pose) {
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(16.5 * side, -86);
        c.lineTo(13 * side, -104);
        c.lineTo(3.5 * side, -95);
        c.closePath();
        paint(c, '#f6a54a');
        if (!pose.back) {
          c.beginPath();
          c.moveTo(14 * side, -90);
          c.lineTo(12.2 * side, -100);
          c.lineTo(7 * side, -95.5);
          c.closePath();
          c.fillStyle = '#ff9fb2';
          c.fill();
        }
      }
      ell(c, 0, -80, 17, 16.5);
      paint(c, '#f6a54a');
      for (const x of [-3.5, 0, 3.5]) line(c, x, -96, x * 0.8, -91.5, 1.8, '#d9822b');
      if (!pose.back) {
        ell(c, 0, -74, 7.5, 5);
        c.fillStyle = '#fff4e3';
        c.fill();
        c.beginPath();
        c.moveTo(-1.9, -77.8);
        c.lineTo(1.9, -77.8);
        c.lineTo(0, -75.8);
        c.closePath();
        c.fillStyle = '#ff7a9a';
        c.fill();
        for (const side of [-1, 1]) {
          line(c, 7 * side, -75.5, 19 * side, -77.5, 0.9);
          line(c, 7 * side, -73.5, 19 * side, -72, 0.9);
        }
      }
    },
    faceStyle: { ex: 6.4, ey: -84.5, eyeR: [4, 4.6], cat: true, iris: '#9be15d', my: -72.5, catMouth: true },
  });

  // The robot is drawn in parts, because it falls to pieces when it lands too hard
  // (and puts itself back together).
  const RB = { body: '#b9c3d3', limb: '#8d97a8', dark: '#5d667a' };
  function robotAntenna(c, pose) {
    const f = pose.flow || 0;
    tube(c, (q) => {
      q.moveTo(0, -96);
      q.quadraticCurveTo(f * 2, -102, f * 5, -107);
    }, 1.6, RB.limb);
    ell(c, f * 5, -109, 2.8, 2.8);
    paint(c, Math.sin(pose.t * 5) > 0 ? '#ff4d6d' : '#8a2a3d', 1.3);
  }
  function robotHead(c, pose) {
    for (const side of [-1, 1]) {
      rr(c, side > 0 ? 15 : -19.5, -87, 4.5, 11, 1.8);
      paint(c, RB.dark, 1.3);
    }
    rr(c, -16.5, -97, 33, 30, 7);
    paint(c, '#d0d7e2');
    if (!pose.back) {
      rr(c, -12.8, -93, 25.6, 21.5, 4.5);
      paint(c, '#171b2a', 1.3);
    } else {
      for (const y of [-88, -84, -80]) line(c, -8, y, 8, y, 1.4, '#9aa4b5');
    }
  }
  function robotTorso(c) {
    rr(c, -4, -69, 8, 7, 1.5);
    paint(c, RB.limb, 1.3);
    rr(c, -13.5, -63, 27, 35, 5);
    paint(c, RB.body);
  }
  function robotDetail(c, pose) {
    rr(c, -8.5, -57, 17, 11, 2);
    paint(c, '#23283b', 1.3);
    const lit = Math.floor(pose.t * 3) % 3;
    for (let i = 0; i < 3; i++) {
      ell(c, -4.5 + i * 4.5, -51.5, 1.5, 1.5);
      c.fillStyle = i === lit ? '#5ef2ff' : '#39506a';
      c.fill();
    }
    for (const y of [-41, -37.5]) line(c, -7, y, 7, y, 1.3, RB.limb);
    for (const [x, y] of [[-10.5, -60], [10.5, -60], [-10.5, -31], [10.5, -31]]) {
      ell(c, x, y, 0.9, 0.9);
      c.fillStyle = '#7d8799';
      c.fill();
    }
  }

  const robot = humanoid({
    name: 'Robot',
    body: RB.body,
    legs: RB.limb,
    arms: RB.limb,
    feet: RB.dark,
    hands: RB.dark,
    meta: { head: [0, -82] },
    torso: robotTorso,
    bodyDetail: robotDetail,
    head(c, pose) {
      robotAntenna(c, pose);
      robotHead(c, pose);
    },
    face: robotFace,
  });

  // small bits that live inside the robot and fly out when it breaks
  function nut(c, x, y) {
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      c.lineTo(x + Math.cos(a) * 2.8, y + Math.sin(a) * 2.8);
    }
    c.closePath();
    paint(c, '#c9d1dd', 1.1);
    ell(c, x, y, 1.1, 1.1);
    c.fillStyle = OUT;
    c.fill();
  }
  function gear(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      for (const [da, k] of [[-0.2, 1], [0.2, 1], [0.36, 0.72], [TAU / 8 - 0.36, 0.72]]) {
        c.lineTo(x + Math.cos(a + da) * r * k, y + Math.sin(a + da) * r * k);
      }
    }
    c.closePath();
    paint(c, '#e8b84a', 1.1);
    ell(c, x, y, r * 0.3, r * 0.3);
    paint(c, '#8a6420', 0.9);
  }
  function spring(c, x, y) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(x, y - 5.5);
    for (let i = 1; i <= 8; i++) c.lineTo(x + (i % 2 ? 2.8 : -2.8), y - 5.5 + i * 1.25);
    c.lineTo(x, y + 5.5);
    c.strokeStyle = OUT;
    c.lineWidth = 2.6;
    c.stroke();
    c.strokeStyle = '#dfe5ee';
    c.lineWidth = 1.2;
    c.stroke();
  }
  const robotLeg = (side) => (c) => {
    hose(c, [6 * side, -30], [8.5 * side, -16.5], [2.8 * side, -3.5], 7.5, RB.limb);
    ell(c, 3.4 * side, -3.6, 4.4, 3.6);
    paint(c, RB.dark);
  };
  const robotArm = (side) => (c) => {
    const s = [10.5 * side, -57];
    const { e, h } = ik(s, [19 * side, -36], 14.5, 14.5, side);
    hose(c, s, e, h, 6.5, RB.limb);
    ell(c, h[0], h[1], 4.3, 4.3);
    paint(c, RB.dark);
  };
  // at = the part's centre when assembled; ends = round bumpers [x, y, radius] around it;
  // box = drawing bounds around it; m = weight; order = when it flies back into place
  robot.pieces = [
    { id: 'nut', at: [-6, -40], ends: [[0, 0, 2.9]], box: [-4, -4, 4, 4], m: 0.15, order: 0, draw: (c) => nut(c, -6, -40) },
    { id: 'nut2', at: [6, -54], ends: [[0, 0, 2.9]], box: [-4, -4, 4, 4], m: 0.15, order: 0, draw: (c) => nut(c, 6, -54) },
    { id: 'gear', at: [-2, -50], ends: [[0, 0, 4.8]], box: [-6, -6, 6, 6], m: 0.25, order: 0, draw: (c) => gear(c, -2, -50, 4.9) },
    { id: 'spring', at: [4, -38], ends: [[0, -3.5, 2.8], [0, 3.5, 2.8]], box: [-5, -7, 5, 8], m: 0.2, order: 0, draw: (c) => spring(c, 4, -38) },
    { id: 'legL', at: [-5, -17], ends: [[-1, -9, 4.6], [1.6, 12.5, 5]], box: [-11, -18, 10, 19], m: 0.8, order: 1, draw: robotLeg(-1) },
    { id: 'legR', at: [5, -17], ends: [[1, -9, 4.6], [-1.6, 12.5, 5]], box: [-10, -18, 11, 19], m: 0.8, order: 1, draw: robotLeg(1) },
    {
      id: 'torso', at: [0, -46], ends: [[0, -7, 13.5], [0, 7, 13.5]], box: [-16, -25, 16, 20], m: 2.4, order: 2, live: true,
      draw: (c, pose) => {
        robotTorso(c);
        robotDetail(c, pose);
      },
    },
    { id: 'antenna', at: [0, -103], ends: [[0, -5, 3.4], [0, 4.5, 1.9]], box: [-5, -10, 5, 9], m: 0.12, order: 5, live: true, draw: (c, pose) => robotAntenna(c, { t: pose.t, flow: 0 }) },
    {
      id: 'head', at: [0, -82], ends: [[-7, 0, 14.5], [7, 0, 14.5]], box: [-21, -17, 21, 17], m: 1.4, order: 4, live: true,
      draw: (c, pose) => {
        robotHead(c, pose);
        robotFace(c, pose);
      },
    },
    { id: 'armL', at: [-15, -47], ends: [[4.5, -8, 4], [-4, 10.5, 4.6]], box: [-12, -15, 11, 17], m: 0.5, order: 3, draw: robotArm(-1) },
    { id: 'armR', at: [15, -47], ends: [[-4.5, -8, 4], [4, 10.5, 4.6]], box: [-11, -15, 12, 17], m: 0.5, order: 3, draw: robotArm(1) },
  ];

  const monkey = humanoid({
    name: 'Monkey',
    body: '#8a5530',
    legs: '#8a5530',
    arms: '#8a5530',
    feet: '#ebc89f',
    hands: '#ebc89f',
    behind(c, pose) {
      const f = pose.flow;
      const sw = Math.sin(pose.t * 1.8) * 3;
      const ex = -21 + f * 14 + sw;
      const ey = -64;
      tube(c, (q) => {
        q.moveTo(-4, -32);
        q.bezierCurveTo(-22 + f * 6, -31, -28 + f * 12 + sw, -52, ex, ey);
        q.arc(ex + 4.5, ey, 4.5, Math.PI, Math.PI * 2.75);
      }, 3.8, '#8a5530');
    },
    bodyDetail(c) {
      ell(c, 0, -45, 8, 11.5);
      c.fillStyle = '#ebc89f';
      c.fill();
    },
    head(c, pose) {
      for (const side of [-1, 1]) {
        ell(c, 18.5 * side, -81, 6.5, 6.5);
        paint(c, '#8a5530');
        if (!pose.back) {
          ell(c, 18.5 * side, -81, 3.8, 3.8);
          c.fillStyle = '#ebc89f';
          c.fill();
        }
      }
      tube(c, (q) => {
        q.moveTo(-2, -95);
        q.lineTo(-4.5, -101.5);
        q.moveTo(0.5, -96);
        q.lineTo(0.8, -103);
        q.moveTo(2.6, -95);
        q.lineTo(5.2, -100.8);
      }, 2.2, '#8a5530');
      ell(c, 0, -80, 17, 17);
      paint(c, '#8a5530');
      if (!pose.back) {
        c.beginPath();
        for (const [x, y, rx, ry] of [[-5.6, -84.5, 6.3, 6.8], [5.6, -84.5, 6.3, 6.8], [0, -74, 10.5, 7.6]]) {
          c.moveTo(x + rx, y);
          c.ellipse(x, y, rx, ry, 0, 0, TAU);
        }
        c.fillStyle = '#ebc89f';
        c.fill();
        for (const side of [-1, 1]) {
          ell(c, 1.8 * side, -77, 0.9, 0.9);
          c.fillStyle = OUT;
          c.fill();
        }
      }
    },
    faceStyle: { ex: 5.6, ey: -85, eyeR: [3.4, 4], pupilR: 2.3, pupil: '#2a1608', my: -71.5 },
  });

  // The spider hangs from its own thread, so it has its own shape.
  const spider = {
    name: 'Spider',
    head: [0, -44],
    headR: 13.5,
    cy: 30,
    radius: 36,
    ends: [[0, -14, 17], [0, -44, 15]],
    height: 62,
    halfW: 34,
    bbox: [-36, 36, -60, 5],
    grip: [0, -58],
    hold: [[-22, -55], [22, -55]],
    draw(c, pose) {
      const t = pose.t;
      const f = pose.flow;
      const act = pose.action;
      const e = pose.e || 0;
      const sink = pose.sink || 0;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const hip = [side * 7, -27 - i * 4.2];
          let wig = Math.sin(t * 3 + i * 1.3 + (side > 0 ? 0 : 2)) * 1.2;
          if (act === 'kick' || pose.flail) wig = Math.sin(t * 16 + i * 1.7 + side) * 4;
          if (act === 'yawn') wig -= 4 * e;
          let knee;
          let foot;
          if (pose.upright && !pose.flail) {
            // standing on its legs: knees up and out, feet on the floor, stepping in turns
            const step = Math.sin((pose.walk || 0) + i * 1.7 + (side > 0 ? Math.PI : 0));
            const lift = Math.max(0, step) * 6 * (pose.walkAmt || 0) + (act === 'kick' ? Math.max(0, wig) * e : 0);
            knee = [side * (17 + i * 2.6), hip[1] - 9 + i * 1.2 - lift * 0.5];
            foot = [side * (21 + i * 5.2) + f * 2, -1 - sink - lift];
          } else {
            const tuck = pose.curl ? 0.6 : 1; // legs pulled in while lying down
            knee = [side * (20 + i * 1.5) * tuck, -18 - i * 6 + wig];
            foot = [side * (27 + i * 2.5) * tuck + f * 3, -34 - i * 8.5 + wig * 1.4];
          }
          if (i === 3) {
            if (pose.holding) {
              foot = [side * 22, -55];
              knee = [side * 24, -42];
            } else if (pose.climb) {
              foot = [side * 3, -60];
              knee = [side * 16, -52];
            } else if (side > 0 && act === 'wave') {
              foot = [30 + Math.sin(t * 13) * 3, -63 + Math.cos(t * 13) * 5];
              knee = [24, -46];
            } else if (side < 0 && act === 'scratch') {
              foot = [-9 + Math.sin(t * 28) * 1.5, -55];
              knee = [-22, -50];
            }
          }
          tube(c, (q) => {
            q.moveTo(hip[0], hip[1]);
            q.lineTo(knee[0], knee[1]);
            q.lineTo(foot[0], foot[1]);
          }, 3, '#3a2c66');
        }
      }
      ell(c, 0, -15, 14.5, 15.5);
      paint(c, '#5a46a6');
      c.save();
      c.translate(0, -13);
      c.scale(1, -1);
      heart(c, 0, 0, 5.5);
      c.fillStyle = '#ff7eb6';
      c.fill();
      c.restore();
      ell(c, 0, -44, 13.5, 13);
      paint(c, '#4a3990');
      if (!pose.back) {
        for (const side of [-1, 1]) {
          ell(c, side * 3.4, -54.5, 1.5, 1.5);
          paint(c, '#ffffff', 1);
          ell(c, side * 3.4, -54.3, 0.7, 0.7);
          c.fillStyle = OUT;
          c.fill();
          ell(c, side * 9, -40, 2.6, 1.6);
          c.fillStyle = 'rgba(255,120,170,0.55)';
          c.fill();
        }
        face(c, pose, { ex: 5, ey: -46.5, eyeR: [4.1, 4.7], pupilR: 2.3, my: -38 });
      }
    },
  };

  // ---------- your own picture as the buddy ----------
  // A picture has no arms or legs, so it moves by squashing, stretching, wobbling and
  // tilting. Its outline (from the see-through parts) gives the click area and the
  // round bumpers it bounces with. Optional googly eyes blink and follow the mouse.
  const Picture = (() => {
    const MAX_SIDE = 400; // a still picture is kept at most this many pixels across
    const MAX_SIDE_ANIM = 280; // animated ones a bit smaller (they have many frames)
    const MAX_FRAMES = 80;
    const GRID = 48; // outline cells across the longer side
    const MAX_H = 100; // size in body units (the other characters are about 104 tall)
    const MAX_W = 88;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const canvas = (w, h) => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      return c;
    };
    const dist = (d, i, col) => Math.hypot(d[i] - col[0], d[i + 1] - col[1], d[i + 2] - col[2]);

    // every frame of an animated GIF/WebP, or the one picture
    async function decode(bytes, type) {
      if (typeof ImageDecoder === 'function' && /gif|webp|png/.test(type)) {
        let dec = null;
        try {
          dec = new ImageDecoder({ data: bytes, type });
          await dec.tracks.ready;
          await dec.completed;
          const track = dec.tracks.selectedTrack;
          const n = track ? track.frameCount : 1;
          if (n > 1) {
            const step = Math.ceil(n / MAX_FRAMES);
            const frames = [];
            for (let i = 0; i < n; i += step) {
              const { image } = await dec.decode({ frameIndex: i });
              let ms = (image.duration || 0) / 1000;
              if (!(ms >= 20)) ms = 100; // like browsers: too-fast frames play at 10 per second
              const w = image.displayWidth;
              const h = image.displayHeight;
              const k = Math.min(1, MAX_SIDE_ANIM / Math.max(w, h));
              const c = canvas(w * k, h * k);
              c.getContext('2d', { willReadFrequently: true }).drawImage(image, 0, 0, c.width, c.height);
              image.close();
              frames.push({ c, ms: ms * step });
            }
            return frames;
          }
        } catch {
          /* not animated after all: read it as a still picture below */
        } finally {
          if (dec) dec.close();
        }
      }
      const blob = new Blob([bytes], { type });
      let bmp = await createImageBitmap(blob);
      const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      if (k < 1) {
        const w = Math.max(1, Math.round(bmp.width * k));
        const h = Math.max(1, Math.round(bmp.height * k));
        bmp.close();
        bmp = await createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
      }
      const c = canvas(bmp.width, bmp.height);
      c.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0);
      bmp.close();
      return [{ c, ms: 0 }];
    }

    // what's around the edge: already see-through, or one plain colour (that can be removed)?
    function edgeInfo(d, w, h) {
      const px = [];
      const sx = Math.max(1, Math.floor(w / 150));
      const sy = Math.max(1, Math.floor(h / 150));
      for (let x = 0; x < w; x += sx) px.push(x * 4, ((h - 1) * w + x) * 4);
      for (let y = 0; y < h; y += sy) px.push(y * w * 4, (y * w + w - 1) * 4);
      let clear = 0;
      for (const i of px) if (d[i + 3] < 128) clear++;
      if (clear > px.length * 0.2) return { alpha: true, plain: false, col: null };
      const col = [0, 1, 2].map((c) => {
        const v = px.map((i) => d[i + c]).sort((a, b) => a - b);
        return v[v.length >> 1];
      });
      let near = 0;
      for (const i of px) if (dist(d, i, col) < 40) near++;
      return { alpha: false, plain: near > px.length * 0.6, col };
    }

    // flood-fill the background colour in from the edges, then soften the cut
    function removeBackground(img, col, tol = 42) {
      const { data: d, width: w, height: h } = img;
      const gone = new Uint8Array(w * h);
      const stack = [];
      const push = (x, y) => {
        const p = y * w + x;
        if (gone[p]) return;
        const i = p * 4;
        if (d[i + 3] < 10 || dist(d, i, col) < tol) {
          gone[p] = 1;
          stack.push(p);
        }
      };
      for (let x = 0; x < w; x++) {
        push(x, 0);
        push(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        push(0, y);
        push(w - 1, y);
      }
      while (stack.length) {
        const p = stack.pop();
        const x = p % w;
        const y = (p - x) / w;
        d[p * 4 + 3] = 0;
        if (x > 0) push(x - 1, y);
        if (x < w - 1) push(x + 1, y);
        if (y > 0) push(x, y - 1);
        if (y < h - 1) push(x, y + 1);
      }
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = y * w + x;
          if (gone[p]) continue;
          if ((x > 0 && gone[p - 1]) || (x < w - 1 && gone[p + 1]) || (y > 0 && gone[p - w]) || (y < h - 1 && gone[p + w])) {
            const i = p * 4;
            const dd = dist(d, i, col);
            if (dd < tol * 2.2) d[i + 3] = Math.round(d[i + 3] * clamp((dd - tol) / (tol * 1.2), 0.15, 1));
          }
        }
      }
    }

    // decode → (remove a plain background) → trim the empty edges → find the outline
    async function load(bytes, type, meta = {}) {
      const frames = await decode(bytes, type);
      const w = frames[0].c.width;
      const h = frames[0].c.height;
      const imgs = frames.map((f) => f.c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h));
      const info = edgeInfo(imgs[0].data, w, h);
      const removed = !!info.col && (meta.bg == null ? info.plain : !!meta.bg);
      let x0 = w;
      let y0 = h;
      let x1 = -1;
      let y1 = -1;
      imgs.forEach((img, n) => {
        if (removed) {
          removeBackground(img, info.col);
          frames[n].c.getContext('2d').putImageData(img, 0, 0);
        }
        const d = img.data;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (d[(y * w + x) * 4 + 3] > 20) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        }
      });
      if (x1 < 0) throw new Error('The picture is empty (fully see-through).');
      const cw = x1 - x0 + 1;
      const ch = y1 - y0 + 1;
      // the outline: which cells have something in them (over all frames)
      const cols = cw >= ch ? GRID : Math.max(4, Math.round((GRID * cw) / ch));
      const rows = ch >= cw ? GRID : Math.max(4, Math.round((GRID * ch) / cw));
      const bits = new Uint8Array(cols * rows);
      for (const img of imgs) {
        const d = img.data;
        for (let y = y0; y <= y1; y++) {
          const r = Math.min(rows - 1, Math.floor(((y - y0) / ch) * rows));
          for (let x = x0; x <= x1; x++) {
            if (d[(y * w + x) * 4 + 3] > 40) bits[r * cols + Math.min(cols - 1, Math.floor(((x - x0) / cw) * cols))] = 1;
          }
        }
      }
      const out = frames.map((f) => {
        const c = canvas(cw, ch);
        c.getContext('2d').drawImage(f.c, x0, y0, cw, ch, 0, 0, cw, ch);
        return { c, ms: f.ms };
      });
      return {
        frames: out,
        total: out.reduce((s, f) => s + f.ms, 0),
        w: cw,
        h: ch,
        mask: { cols, rows, bits },
        hasAlpha: info.alpha, // already see-through
        plain: info.plain, // a plain background was found
        removed, // ...and taken out
      };
    }

    function seeded(str) {
      let a = 2166136261;
      for (let i = 0; i < str.length; i++) a = Math.imul(a ^ str.charCodeAt(i), 16777619);
      return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // turn the loaded picture into a character
    function build(pic, meta = {}) {
      const s = Math.min(MAX_H / pic.h, MAX_W / pic.w);
      const W = pic.w * s;
      const H = pic.h * s;
      const { cols, rows, bits } = pic.mask;
      const cw = W / cols;
      const ch = H / rows;
      const on = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && bits[y * cols + x] === 1;

      // the outline, row by row: where it starts and ends (body units, 0 = the middle)
      const ext = [];
      let cells = 0;
      let sumY = 0;
      for (let r = 0; r < rows; r++) {
        let a = -1;
        let b = -1;
        for (let c = 0; c < cols; c++) {
          if (on(c, r)) {
            if (a < 0) a = c;
            b = c;
            cells++;
            sumY += -H + (r + 0.5) * ch;
          }
        }
        ext.push(a < 0 ? null : [-W / 2 + a * cw, -W / 2 + (b + 1) * cw]);
      }
      const half = (r0, r1) => {
        let sum = 0;
        let n = 0;
        for (let r = r0; r < r1; r++) {
          if (ext[r]) {
            sum += Math.max(-ext[r][0], ext[r][1]);
            n++;
          }
        }
        return n ? sum / n : W / 4;
      };
      const band = Math.max(1, Math.round(rows * 0.22));
      const rMax = Math.max(6, Math.min(30, H * 0.3, W * 0.5));
      const r0 = clamp(half(rows - band, rows), 5, rMax); // feet end
      const r1 = clamp(half(0, band), 5, rMax); // head end
      const ends = [[0, -r0, r0], [0, -H + r1, r1]];
      // wide pictures get bumpers on the sides too, so the corners don't sink into things
      let wr = -1;
      let ww = 0;
      ext.forEach((e, r) => {
        if (e && e[1] - e[0] > ww) {
          ww = e[1] - e[0];
          wr = r;
        }
      });
      if (wr >= 0 && ww / 2 > Math.max(r0, r1) * 1.6) {
        const rs = clamp(Math.min(H * 0.35, W * 0.18), 5, 24);
        const y = clamp(-H + (wr + 0.5) * ch, -H + rs, -rs);
        ends.push([ext[wr][0] + rs, y, rs], [ext[wr][1] - rs, y, rs]);
      }
      const cy = cells ? -sumY / cells : H / 2;
      const headR = clamp(Math.min(W, H) * 0.26, 9, 22);
      const head = [0, -H + Math.max(headR, H * 0.22)];

      const frames = pic.frames;
      const animated = frames.length > 1;
      function frameAt(t) {
        if (!animated) return frames[0].c;
        let ms = (((t || 0) * 1000) % pic.total + pic.total) % pic.total;
        for (const f of frames) {
          if (ms < f.ms) return f.c;
          ms -= f.ms;
        }
        return frames[frames.length - 1].c;
      }

      // ----- googly eyes: the pupils are springy and hang down a little, like real ones
      const eyes = (Array.isArray(meta.eyes) ? meta.eyes : []).slice(0, 2);
      const goo = eyes.map(() => ({ x: 0, y: 0.3, vx: 0, vy: 0 }));
      let gT = 0;
      function drawEye(c, i, x, y, r, pose) {
        const g = goo[i];
        const ex = pose.eyes || 'open';
        const lw = Math.max(0.7, r * 0.14);
        const big = ex === 'surprised' ? 1.12 : 1;
        const R = r * big;
        const blink = ex === 'open' || ex === 'angry' || ex === 'surprised' ? pose.blink || 0 : 0;
        c.save();
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = OUT;
        c.lineWidth = lw;
        ell(c, x, y, R, R);
        c.fillStyle = '#ffffff';
        c.fill();
        if (ex === 'closed' || blink > 0.75) {
          c.save();
          ell(c, x, y, R, R);
          c.clip();
          c.fillStyle = '#d9cfc1';
          c.fillRect(x - R, y - R, R * 2, R * 1.05);
          c.restore();
          c.beginPath();
          c.arc(x, y - R * 0.5, R * 0.95, 0.22 * Math.PI, 0.78 * Math.PI);
          c.stroke();
        } else if (ex === 'happy') {
          c.lineWidth = lw * 1.4;
          c.beginPath();
          c.arc(x, y + R * 0.35, R * 0.55, 1.15 * Math.PI, 1.85 * Math.PI);
          c.stroke();
        } else if (ex === 'dizzy') {
          c.beginPath();
          for (let a = 0; a <= 4 * Math.PI; a += 0.3) {
            const rr = R * (0.06 + a * 0.06);
            const px = x + Math.cos(a + (pose.t || 0) * 9) * rr;
            const py = y + Math.sin(a + (pose.t || 0) * 9) * rr;
            if (a === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          }
          c.stroke();
        } else {
          const pr = R * (ex === 'surprised' ? 0.36 : 0.5);
          const room = R - pr - lw * 0.4;
          const px = x + g.x * room;
          const py = y + g.y * room;
          ell(c, px, py, pr, pr);
          c.fillStyle = '#16141f';
          c.fill();
          ell(c, px - pr * 0.35, py - pr * 0.38, pr * 0.28, pr * 0.28);
          c.fillStyle = '#ffffff';
          c.fill();
          if (blink > 0.05) {
            c.save();
            ell(c, x, y, R, R);
            c.clip();
            c.fillStyle = '#d9cfc1';
            c.fillRect(x - R, y - R, R * 2, R * 2 * blink);
            c.restore();
          }
          if (ex === 'angry') {
            const other = eyes[1 - i];
            const side = other ? (eyes[i].x < other.x ? -1 : 1) : 0;
            line(c, x - R * 1.05 * (side || 1), y - R * (side ? 1.35 : 1.15), x + R * 0.95 * (side || 1), y - R * (side ? 0.85 : 1.15), lw * 1.8);
          }
        }
        c.lineWidth = lw;
        c.strokeStyle = OUT;
        ell(c, x, y, R, R);
        c.stroke();
        c.restore();
      }
      function drawEyes2(c, pose, flip) {
        if (!eyes.length) return;
        const t = pose.t || 0;
        const dt = clamp(t - gT, 0, 0.05);
        gT = t;
        // which way is down, seen from the picture
        let [dx, dy] = pose.down || [0, 1];
        if (flip) {
          const cf = Math.cos(flip);
          const sf = Math.sin(flip);
          [dx, dy] = [dx * cf + dy * sf, -dx * sf + dy * cf];
        }
        const look = pose.look || [0, 0];
        const tx = clamp(look[0] * 0.8 + dx * 0.4, -1, 1);
        const ty = clamp(look[1] * 0.8 + dy * 0.4, -1, 1);
        eyes.forEach((e, i) => {
          const g = goo[i];
          if (dt > 0) {
            g.vx += ((tx - g.x) * 110 - g.vx * 7) * dt;
            g.vy += ((ty - g.y) * 110 - g.vy * 7) * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            const m = Math.hypot(g.x, g.y);
            if (m > 1) {
              g.x /= m;
              g.y /= m;
              const vn = g.vx * g.x + g.vy * g.y;
              if (vn > 0) {
                g.vx -= vn * g.x * 1.6; // bounces off the rim
                g.vy -= vn * g.y * 1.6;
              }
            }
          }
          drawEye(c, i, -W / 2 + e.x * W, -H + e.y * H, e.r * W, pose);
        });
      }

      // the picture itself (and its eyes), standing on (0, 0); flip turns it around its middle
      function drawBase(c, pose, flip) {
        if (flip) {
          c.translate(0, -H / 2);
          c.rotate(flip);
          c.translate(0, H / 2);
        }
        // (high quality: drawn much smaller than the file, thin outlines would turn dotted)
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = 'high';
        c.drawImage(frameAt(pose.t), -W / 2, -H, W, H);
        if (pose.back) {
          // turned around: we see its back (a darker picture)
          c.save();
          c.globalCompositeOperation = 'source-atop';
          c.fillStyle = 'rgba(28, 24, 40, 0.42)';
          c.fillRect(-W / 2, -H, W, H);
          c.restore();
        }
        if (!pose.back) drawEyes2(c, pose, flip);
      }

      function draw(c, pose) {
        const t = pose.t || 0;
        const e = pose.e || 0;
        let sx = 1;
        let sy = 1 + Math.sin(t * 2.3) * 0.012; // breathing
        let lift = 0;
        let tilt = 0;
        const sink = pose.sink || 0;
        if (sink > 0) {
          // sitting or landing: squashes down instead of bending its knees
          const q = Math.min(0.32, sink / (H * 0.7));
          sy *= 1 - q;
          sx *= 1 + q * 0.75;
        }
        const wa = pose.walkAmt || 0;
        if (wa > 0) {
          // walking: a little hop with each step, squashing as it lands, rocking side to side
          const st = Math.sin(pose.walk || 0);
          const up = Math.abs(st);
          lift += up * 4.5 * wa;
          sy *= 1 - (1 - up) * 0.05 * wa;
          sx *= 1 + (1 - up) * 0.035 * wa;
          tilt += st * 0.07 * wa;
        }
        if (pose.flail) {
          const w = Math.sin(t * 23);
          sx *= 1 + w * 0.06;
          sy *= 1 - w * 0.06;
          tilt += Math.sin(t * 17) * 0.06;
        }
        if (pose.curl) {
          sy *= 0.9;
          sx *= 1.06;
        }
        if (pose.mode === 'hop') {
          sy *= 1.06;
          sx *= 0.95;
        }
        if (pose.climb) tilt += Math.sin(t * 8) * 0.04;
        switch (pose.action) {
          case 'wave':
            tilt += Math.sin(t * 11) * 0.1 * e;
            break;
          case 'yawn':
            sy *= 1 + 0.08 * e;
            sx *= 1 - 0.04 * e;
            break;
          case 'scratch':
            tilt += Math.sin(t * 38) * 0.025 * e;
            break;
          case 'kick':
          case 'bounce':
            lift += Math.abs(Math.sin(t * 9)) * 7 * e;
            break;
          case 'look':
            tilt += (pose.look ? pose.look[0] : 0) * 0.06 * e;
            break;
          default:
        }
        // swinging and being carried: the far end lags behind, like jelly
        const shear = clamp(pose.flow || 0, -1.2, 1.2) * (W > 70 ? 0.06 : 0.1);
        c.save();
        if (sink) c.translate(0, -sink);
        c.translate(0, -lift);
        c.rotate(tilt);
        c.transform(1, 0, shear, 1, 0, 0);
        c.scale(sx, sy);
        drawBase(c, pose, (pose.flip || 0) * Math.PI);
        c.restore();
      }

      // is (lx, ly) on the picture itself (not on its see-through parts)?
      function hit(lx, ly, pose) {
        let x = lx;
        let y = ly;
        if (pose && pose.flip > 0.5) {
          x = -x;
          y = -H - y;
        }
        const u = (x + W / 2) / W;
        const v = (y + H) / H;
        if (u < -0.03 || u > 1.03 || v < -0.03 || v > 1.03) return false;
        const cx = Math.floor(u * cols);
        const cy2 = Math.floor(v * rows);
        for (let yy = cy2 - 1; yy <= cy2 + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) if (on(xx, yy)) return true;
        return false;
      }

      // ----- falling to pieces: the picture cracks into jagged triangles
      let pieces = null;
      if (meta.shatter !== false) {
        const rnd = seeded(String(meta.file || 'picture'));
        const nc = clamp(Math.round(W / 34), 2, 3);
        const nr = clamp(Math.round(H / 34), 2, 3);
        const P = [];
        for (let j = 0; j <= nr; j++) {
          const row = [];
          for (let i = 0; i <= nc; i++) {
            let x = -W / 2 + (i / nc) * W;
            let y = -H + (j / nr) * H;
            if (i > 0 && i < nc) x += (rnd() - 0.5) * 0.55 * (W / nc);
            if (j > 0 && j < nr) y += (rnd() - 0.5) * 0.55 * (H / nr);
            row.push([x, y]);
          }
          P.push(row);
        }
        const tris = [];
        for (let j = 0; j < nr; j++) {
          for (let i = 0; i < nc; i++) {
            const a = P[j][i];
            const b = P[j][i + 1];
            const c2 = P[j + 1][i + 1];
            const d = P[j + 1][i];
            if (rnd() < 0.5) tris.push({ v: [a, b, c2], j }, { v: [a, c2, d], j });
            else tris.push({ v: [a, b, d], j }, { v: [b, c2, d], j });
          }
        }
        const inside = (p, [a, b, c2]) => {
          const s1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
          const s2 = (c2[0] - b[0]) * (p[1] - b[1]) - (c2[1] - b[1]) * (p[0] - b[0]);
          const s3 = (a[0] - c2[0]) * (p[1] - c2[1]) - (a[1] - c2[1]) * (p[0] - c2[0]);
          return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
        };
        pieces = [];
        let best = null;
        let bestD = Infinity;
        tris.forEach((tri, n) => {
          const [a, b, c2] = tri.v;
          let full = 0;
          for (let r = 0; r < rows; r++) {
            for (let cc = 0; cc < cols; cc++) {
              if (bits[r * cols + cc] && inside([-W / 2 + (cc + 0.5) * cw, -H + (r + 0.5) * ch], tri.v)) full++;
            }
          }
          if (full < 2) return; // nothing there (see-through)
          const at = [(a[0] + b[0] + c2[0]) / 3, (a[1] + b[1] + c2[1]) / 3];
          const area = Math.abs((b[0] - a[0]) * (c2[1] - a[1]) - (c2[0] - a[0]) * (b[1] - a[1])) / 2;
          const xs = [a[0], b[0], c2[0]];
          const ys = [a[1], b[1], c2[1]];
          const piece = {
            id: `s${n}`,
            at,
            ends: [[0, 0, clamp(Math.sqrt(area / Math.PI) * 0.85, 3, 22)]],
            box: [Math.min(...xs) - at[0] - 2, Math.min(...ys) - at[1] - 2, Math.max(...xs) - at[0] + 2, Math.max(...ys) - at[1] + 2],
            m: clamp((full * cw * ch) / 900, 0.2, 1.4), // weight from how much picture it holds
            order: nr - 1 - tri.j, // bottom pieces fly back first
            live: animated || eyes.length > 0,
            draw: (c, pose) => {
              c.save();
              c.beginPath();
              c.moveTo(a[0], a[1]);
              c.lineTo(b[0], b[1]);
              c.lineTo(c2[0], c2[1]);
              c.closePath();
              c.clip();
              drawBase(c, pose, 0);
              c.restore();
            },
          };
          const dd = Math.hypot(at[0] - head[0], at[1] - head[1]);
          if (dd < bestD) {
            bestD = dd;
            best = piece;
          }
          pieces.push(piece);
        });
        if (best) {
          best.id = 'head'; // the bubble follows this one, and it spins on the way back
          best.order = nr + 1;
        }
        if (pieces.length < 2) pieces = null;
      }

      return {
        name: 'Your picture',
        isPicture: true,
        flipHang: meta.flipHang !== false, // right way up while hanging
        animated,
        W,
        H,
        eyes,
        head,
        headR,
        cy,
        radius: Math.max(H, W) * 0.46,
        ends,
        height: H,
        halfW: W / 2,
        bbox: [-W / 2 - 2, W / 2 + 2, -H - 2, 2],
        grip: [0, -H], // holds a new web at its top
        hold: [[-W * 0.28, -H + 3], [W * 0.28, -H + 3]],
        holdUp: [[-W * 0.36, -H * 0.6], [W * 0.36, -H * 0.6]],
        pieces,
        draw,
        hit,
        drawPlain: (c, pose) => drawBase(c, pose, 0),
      };
    }

    return { load, build };
  })();

  const list = { ninja, cat, robot, monkey, spider };
  const ids = Object.keys(list);
  return {
    get: (id) => list[id] || list.ninja,
    ids,
    picture: {
      // bytes of the picture file → decoded, cleaned-up picture (async)
      load: Picture.load,
      // ...→ the character (also what Skins.get('picture') gives from now on)
      build: (pic, meta) => {
        list.picture = Picture.build(pic, meta);
        return list.picture;
      },
      // ...→ a character of its own (previews of templates, other buddies)
      make: (pic, meta) => Picture.build(pic, meta),
      clear: () => {
        delete list.picture;
      },
      has: () => !!list.picture,
    },
    // for maker.js (make your own character): the drawing tools, and a place for its character
    kit: { TAU, OUT, LW, ell, rr, paint, line, tube, star4, face, humanoid },
    set: (id, skin) => {
      list[id] = skin;
    },
    drop: (id) => {
      delete list[id];
    },
    has: (id) => !!list[id],
  };
})();
