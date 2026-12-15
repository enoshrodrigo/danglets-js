/* Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo)
 *
 * Make your own character.
 * A character is put together from parts (hair, hat, top, legs, shoes, face and extras) and
 * colours. Every part is original, generic cartoon art drawn with code. It goes on the same
 * body as the other characters (see skins.js), so it hangs, walks and waves like them.
 * Loose things (long hair, capes, scarves, balloons) hang the way gravity pulls them, also
 * while the buddy is upside down.
 */
import { Skins } from './skins.js';

(() => {
  const { TAU, OUT, LW, ell, rr, paint, line, tube, star4, face, humanoid } = Skins.kit;
  const PI = Math.PI;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // ---------- colours ----------
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  // a darker (k < 0) or lighter (k > 0) shade
  function shade(h, k) {
    const to = k < 0 ? 0 : 255;
    return `#${rgb(h).map((v) => Math.round(v + (to - v) * Math.abs(k)).toString(16).padStart(2, '0')).join('')}`;
  }
  const lum = (h) => {
    const [r, g, b] = rgb(h);
    return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
  };
  // a colour for details on top of a colour: darker on light ones, lighter on dark ones
  const trim = (h, k = 0.22) => shade(h, lum(h) > 0.32 ? -k : k * 1.6);

  // ---------- drawing helpers ----------
  function poly(c, pts) {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }
  function star5(c, x, y, r, rot = 0) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot - PI / 2 + (i * PI) / 5;
      const d = i % 2 ? r * 0.46 : r;
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.closePath();
  }
  // a thin line that only gets a colour (no outline)
  function ink(c, col, w = 1.3) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
  // several shapes that melt into one: all the outlines first, then the fills on top
  function blob(c, col, shapes) {
    c.lineJoin = 'round';
    for (const s of shapes) {
      s(c);
      c.strokeStyle = OUT;
      c.lineWidth = LW * 2;
      c.stroke();
    }
    c.fillStyle = col;
    for (const s of shapes) {
      s(c);
      c.fill();
    }
  }
  const circle = (x, y, rx, ry = rx) => (c) => ell(c, x, y, rx, ry);
  // a sausage from a to b
  const capsule = (ax, ay, bx, by, r) => (c) => {
    const ang = Math.atan2(by - ay, bx - ax);
    c.beginPath();
    c.arc(ax, ay, r, ang + PI / 2, ang + PI * 1.5);
    c.arc(bx, by, r, ang - PI / 2, ang + PI / 2);
    c.closePath();
  };
  function clipTo(c, path, fn) {
    c.save();
    path(c);
    c.clip();
    fn();
    c.restore();
  }
  // the curve a limb follows (the one hose() in skins.js draws from a to b through m)
  function bez(a, m, b, s, t) {
    return [0, 1].map((i) => {
      const p = 2 * m[i] - (a[i] + b[i]) / 2;
      return (1 - s) * (1 - t) * a[i] + (s * (1 - t) + t * (1 - s)) * p + s * t * b[i];
    });
  }
  // ...and a piece of it, from t0 to t1 along the limb (sleeves, shorts, boots)
  function limb(c, a, m, b, t0, t1, w, col) {
    const q0 = bez(a, m, b, t0, t0);
    const q1 = bez(a, m, b, t0, t1);
    const q2 = bez(a, m, b, t1, t1);
    tube(c, (k) => {
      k.moveTo(q0[0], q0[1]);
      k.quadraticCurveTo(q1[0], q1[1], q2[0], q2[1]);
    }, w, col);
  }
  // which way loose things hang, as the character sees it: down, pushed aside when it moves
  function hang(pose, lag = 0.5) {
    const d = pose.down || [0, pose.upright ? 1 : -1];
    const x = d[0] + (pose.flow || 0) * lag;
    const m = Math.hypot(x, d[1]) || 1;
    return [x / m, d[1] / m];
  }
  // something that dangles from p (a lock of hair, the end of a scarf)
  function strand(c, p, len, w, col, pose, phase = 0, out = 0) {
    const [dx, dy] = hang(pose);
    const wob = Math.sin((pose.t || 0) * 3.1 + phase) * 1.4;
    const nx = -dy;
    const ny = dx;
    const end = [p[0] + dx * len + nx * wob + out * 0.4, p[1] + dy * len + ny * wob];
    tube(c, (q) => {
      q.moveTo(p[0], p[1]);
      q.quadraticCurveTo(p[0] + dx * len * 0.45 + out, p[1] + dy * len * 0.45, end[0], end[1]);
    }, w, col);
    return end;
  }

  const torsoPath = (c) => rr(c, -12.5, -63, 25, 35, 9);
  function torsoEdge(c) {
    torsoPath(c);
    c.lineWidth = LW;
    c.strokeStyle = OUT;
    c.lineJoin = 'round';
    c.stroke();
  }
  function belt(c, col, buckle, y = -36.5) {
    rr(c, -12.7, y, 25.4, 4.6, 2);
    paint(c, col, 1.4);
    if (buckle) {
      rr(c, -2.3, y + 0.3, 4.6, 4, 1);
      paint(c, buckle, 1.1);
    }
  }
  function neckline(c, col) {
    c.beginPath();
    c.arc(0, -64.5, 7, 0.2 * PI, 0.8 * PI);
    ink(c, trim(col), 1.4);
  }

  // ---------- hair ----------
  // Hair on top of the head: over the top from just above one ear to the other, then back
  // along the fringe.
  const SIDE = 0.2;
  function cap(c, col, fringe, edge = true) {
    c.beginPath();
    c.arc(0, -80, 18.2, PI + SIDE, TAU - SIDE);
    fringe(c);
    c.closePath();
    paint(c, col, edge ? LW : 0);
    if (edge) {
      c.beginPath();
      c.arc(0, -80, 15.4, PI * 1.27, PI * 1.44);
      ink(c, shade(col, lum(col) > 0.6 ? -0.13 : 0.28), 1.5);
    }
  }
  const FRINGE = {
    soft(c) {
      c.lineTo(15.1, -84.2);
      c.quadraticCurveTo(14.4, -89, 9, -90.6);
      c.quadraticCurveTo(3.5, -93, 0, -90);
      c.quadraticCurveTo(-3.5, -93, -9, -90.6);
      c.quadraticCurveTo(-14.4, -89, -15.1, -84.2);
    },
    flat(c) {
      c.lineTo(15.1, -84.2);
      c.quadraticCurveTo(15, -90.2, 10.5, -90.2);
      c.lineTo(-10.5, -90.2);
      c.quadraticCurveTo(-15, -90.2, -15.1, -84.2);
    },
    swoop(c) {
      c.lineTo(15.2, -84.2);
      c.quadraticCurveTo(14.8, -87.6, 11.6, -89);
      c.quadraticCurveTo(1, -88.4, -8.5, -94.8);
      c.quadraticCurveTo(-13.8, -91, -15.1, -84.2);
    },
    spikes(c) {
      for (const [x, y] of [[15.1, -84.2], [13.6, -89.4], [9.6, -87], [6.4, -91.6], [2, -88.2], [-2.5, -92], [-6.6, -87.6], [-10.4, -91], [-13.8, -87.2], [-15.1, -84.2]]) c.lineTo(x, y);
    },
    curls(c) {
      const pts = [[15.1, -84.2], [12.6, -88.4], [7.6, -90.2], [2.6, -90.8], [-2.6, -90.8], [-7.6, -90.2], [-12.6, -88.4], [-15.1, -84.2]];
      c.lineTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        const mx = (pts[i - 1][0] + pts[i][0]) / 2;
        const my = (pts[i - 1][1] + pts[i][1]) / 2;
        const d = Math.hypot(mx, my + 80) || 1;
        c.quadraticCurveTo(mx - (mx / d) * 3, my - ((my + 80) / d) * 3, pts[i][0], pts[i][1]);
      }
    },
    // the back of the head, down to the neck
    nape(c) {
      c.quadraticCurveTo(19.4, -66, 0, -65.8);
      c.quadraticCurveTo(-19.4, -66, -17.84, -83.6);
    },
  };
  // fringe: which fringe it has.  shape(c, col, fringe, under): the hair on the head, when it
  // is more than a plain cap of hair (under = a hat sits on top of it; the fringe is the back of
  // the head when the buddy has turned around).  back(c, col, pose, under): behind the head.
  const HAIR = {
    none: { label: 'Bald', bald: true },
    short: { label: 'Short', fringe: 'soft' },
    spiky: {
      label: 'Spiky',
      fringe: 'spikes',
      shape(c, col, fringe, under) {
        if (under) {
          cap(c, col, fringe);
          return;
        }
        const a0 = PI + SIDE;
        const a1 = TAU - SIDE;
        const n = 6;
        c.beginPath();
        c.moveTo(Math.cos(a0) * 18.2, -80 + Math.sin(a0) * 18.2);
        for (let i = 0; i < n; i++) {
          const am = a0 + ((i + 0.5) / n) * (a1 - a0) + 0.08;
          const ab = a0 + ((i + 1) / n) * (a1 - a0);
          const rt = i % 2 ? 26 : 23.6;
          c.lineTo(Math.cos(am) * rt, -80 + Math.sin(am) * rt);
          c.lineTo(Math.cos(ab) * 18.4, -80 + Math.sin(ab) * 18.4);
        }
        fringe(c);
        c.closePath();
        paint(c, col);
      },
    },
    swoop: { label: 'Side sweep', fringe: 'swoop' },
    curly: {
      label: 'Curly',
      fringe: 'curls',
      full: true,
      back(c, col, pose, under) {
        const shapes = [];
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * TAU + 0.3;
          shapes.push(circle(Math.cos(a) * 17.5, -84 + Math.sin(a) * 16.5, 7.4));
        }
        shapes.push(circle(0, -84, 19.5, 18.5));
        // under a hat only what sticks out below it shows
        if (under === true) clipTo(c, (k) => rr(k, -40, -90.5, 80, 50, 0), () => blob(c, col, shapes));
        else blob(c, col, shapes);
      },
      shape(c, col, fringe) {
        cap(c, col, fringe, false);
        c.beginPath();
        fringe(c);
        ink(c, OUT, LW);
      },
    },
    bob: {
      label: 'Bob',
      fringe: 'flat',
      back(c, col, pose) {
        const g = hang(pose);
        ell(c, g[0] * 1.6, -79 + g[1] * 1.6, 20.4, 20);
        paint(c, col);
      },
    },
    long: {
      label: 'Long',
      fringe: 'swoop',
      back(c, col, pose) {
        const g = hang(pose);
        const sw = Math.sin((pose.t || 0) * 2.3) * 0.8;
        blob(c, col, [circle(0, -80, 19.6), capsule(g[0] * 4, -79 + g[1] * 4, g[0] * 17 - g[1] * sw, -79 + g[1] * 17 + g[0] * sw, 13.6)]);
      },
    },
    ponytail: {
      label: 'Ponytail',
      fringe: 'soft',
      back(c, col, pose) {
        const [dx, dy] = hang(pose);
        const wob = Math.sin((pose.t || 0) * 3) * 1.5;
        tube(c, (q) => {
          q.moveTo(10, -93);
          q.bezierCurveTo(19, -100, 24 + dx * 6, -93 + dy * 6, 21.5 + dx * 21 - dy * wob, -90.5 + dy * 21 + dx * wob);
        }, 6.6, col);
      },
    },
    pigtails: {
      label: 'Pigtails',
      fringe: 'soft',
      back(c, col, pose) {
        for (const s of [-1, 1]) strand(c, [17.5 * s, -85.5], 15, 6.4, col, pose, s, 3.5 * s);
      },
    },
    buns: {
      label: 'Buns',
      fringe: 'soft',
      shape(c, col, fringe, under) {
        if (!under) {
          for (const s of [-1, 1]) {
            ell(c, 12.8 * s, -96.2, 6.4, 6.1);
            paint(c, col);
          }
        }
        cap(c, col, fringe);
      },
    },
    mohawk: {
      label: 'Mohawk',
      bald: true,
      shape(c, col, fringe, under) {
        if (under) return;
        c.beginPath();
        c.moveTo(-6.4, -94.6);
        for (const [x, y] of [[-8, -105.5], [-3.6, -101.5], [-1.5, -111], [2.4, -102.4], [6.6, -107.6], [6.6, -94.8]]) c.lineTo(x, y);
        c.quadraticCurveTo(0, -97, -6.4, -94.6);
        c.closePath();
        paint(c, col);
      },
    },
  };

  // ---------- hats ----------
  // A round hat that hugs the head: over the top, with a lower edge that is `mid` high in the middle.
  function dome(c, r, a, mid) {
    const ye = -80 - r * Math.sin(a);
    const xe = r * Math.cos(a);
    c.beginPath();
    c.arc(0, -80, r, PI + a, TAU - a);
    c.quadraticCurveTo(0, 2 * mid - ye, -xe, ye);
    c.closePath();
  }
  // the band around the bottom of a crown that is w wide at y
  function hatBand(c, col, w, y0, y1) {
    c.beginPath();
    c.moveTo(-w, y1);
    c.lineTo(-w + 0.5, y0);
    c.quadraticCurveTo(0, y0 + 2.2, w - 0.5, y0);
    c.lineTo(w, y1);
    c.quadraticCurveTo(0, y1 + 2.4, -w, y1);
    c.closePath();
    paint(c, col, 1.2);
  }
  // covers: it sits on top of the hair. top: how high it goes (for clicking). wide: a wide brim.
  const HATS = {
    none: { label: 'No hat' },
    cap: {
      label: 'Cap',
      covers: true,
      top: -100,
      draw(c, k) {
        // the bill, off to one side
        c.beginPath();
        c.moveTo(6, -91);
        c.quadraticCurveTo(18, -95.5, 28, -90.8);
        c.quadraticCurveTo(30.2, -87.4, 26, -86.9);
        c.quadraticCurveTo(16, -87.6, 8, -89.4);
        c.closePath();
        paint(c, shade(k.hat, -0.2));
        dome(c, 18.7, 0.42, -90);
        paint(c, k.hat);
        c.beginPath();
        c.moveTo(0, -98.6);
        c.quadraticCurveTo(-7, -96, -9.5, -89.4);
        c.moveTo(0, -98.6);
        c.quadraticCurveTo(7, -96, 9.5, -89.4);
        ink(c, trim(k.hat, 0.16), 1.1);
        ell(c, 0, -98.7, 2, 1.4);
        paint(c, k.acc, 1.1);
      },
    },
    beanie: {
      label: 'Beanie',
      covers: true,
      top: -107,
      draw(c, k) {
        ell(c, 0, -101.6, 4.7, 4.5);
        paint(c, k.acc);
        dome(c, 18.8, 0.36, -89.6);
        paint(c, k.hat);
        c.beginPath();
        c.moveTo(18.5, -86.4);
        c.quadraticCurveTo(0, -92.6, -18.5, -86.4);
        c.lineTo(-19, -91.8);
        c.quadraticCurveTo(0, -98.4, 19, -91.8);
        c.closePath();
        paint(c, shade(k.hat, lum(k.hat) > 0.75 ? -0.1 : 0.2));
        c.beginPath();
        for (const x of [-12.5, -6.3, 0, 6.3, 12.5]) {
          const u = 1 - (x / 19) ** 2;
          c.moveTo(x, -91.4 - u * 3.2);
          c.lineTo(x * 0.98, -87.2 - u * 3.1);
        }
        ink(c, trim(k.hat, 0.2), 1);
      },
    },
    straw: {
      label: 'Sun hat',
      covers: true,
      top: -109,
      wide: 21,
      draw(c, k) {
        ell(c, 0, -92.2, 27, 3.7);
        paint(c, k.hat);
        c.beginPath();
        c.ellipse(0, -92.2, 21, 2.2, 0, 0.12 * PI, 0.88 * PI);
        ink(c, trim(k.hat, 0.16), 1);
        c.beginPath();
        c.moveTo(-13.5, -92.5);
        c.lineTo(-12.6, -101.5);
        c.quadraticCurveTo(-12, -107.6, 0, -107.6);
        c.quadraticCurveTo(12, -107.6, 12.6, -101.5);
        c.lineTo(13.5, -92.5);
        c.quadraticCurveTo(0, -90, -13.5, -92.5);
        c.closePath();
        paint(c, k.hat);
        hatBand(c, k.acc, 13.3, -97.6, -93);
      },
    },
    cowboy: {
      label: 'Cowboy hat',
      covers: true,
      top: -110,
      wide: 21,
      draw(c, k) {
        c.beginPath();
        c.moveTo(-27.5, -96);
        c.quadraticCurveTo(-22, -88.6, -10, -89.6);
        c.quadraticCurveTo(0, -88.8, 10, -89.6);
        c.quadraticCurveTo(22, -88.6, 27.5, -96);
        c.quadraticCurveTo(20, -92.4, 10, -93.2);
        c.lineTo(-10, -93.2);
        c.quadraticCurveTo(-20, -92.4, -27.5, -96);
        c.closePath();
        paint(c, k.hat);
        c.beginPath();
        c.moveTo(-12.6, -92.6);
        c.quadraticCurveTo(-14.4, -104.5, -8, -107.4);
        c.quadraticCurveTo(-3, -109, 0, -104.6);
        c.quadraticCurveTo(3, -109, 8, -107.4);
        c.quadraticCurveTo(14.4, -104.5, 12.6, -92.6);
        c.quadraticCurveTo(0, -90.2, -12.6, -92.6);
        c.closePath();
        paint(c, k.hat);
        hatBand(c, k.acc, 12.7, -96.8, -93);
      },
    },
    tophat: {
      label: 'Top hat',
      covers: true,
      top: -118,
      draw(c, k) {
        ell(c, 0, -92, 19.5, 3.3);
        paint(c, k.hat);
        c.beginPath();
        c.moveTo(-11.5, -92.5);
        c.lineTo(-12.6, -113.6);
        c.quadraticCurveTo(0, -116.6, 12.6, -113.6);
        c.lineTo(11.5, -92.5);
        c.quadraticCurveTo(0, -90.4, -11.5, -92.5);
        c.closePath();
        paint(c, k.hat);
        hatBand(c, k.acc, 11.7, -98, -93);
      },
    },
    wizard: {
      label: 'Wizard hat',
      covers: true,
      top: -125,
      wide: 20,
      draw(c, k, pose) {
        const f = (pose.flow || 0) * 3;
        ell(c, 0, -92, 24, 3.7);
        paint(c, k.hat);
        c.beginPath();
        c.moveTo(-14, -92.8);
        c.quadraticCurveTo(-9, -106, 1, -117.6);
        c.quadraticCurveTo(6, -123.4, 12.5 + f, -119.4);
        c.quadraticCurveTo(8, -118.4, 7.5, -113.4);
        c.quadraticCurveTo(11, -102, 14, -92.8);
        c.quadraticCurveTo(0, -90.4, -14, -92.8);
        c.closePath();
        paint(c, k.hat);
        hatBand(c, k.acc, 13.8, -97.2, -93.2);
        star4(c, -2.5, -104.5, 3);
        c.fillStyle = k.acc;
        c.fill();
        star4(c, 5, -100.4, 1.7);
        c.fill();
      },
    },
    party: {
      label: 'Party hat',
      top: -122,
      draw(c, k) {
        const cone = (q) => {
          q.beginPath();
          q.moveTo(-8, -95);
          q.lineTo(1.5, -116.5);
          q.lineTo(8.5, -94.6);
          q.quadraticCurveTo(0, -98, -8, -95);
          q.closePath();
        };
        cone(c);
        paint(c, k.hat, 0);
        clipTo(c, cone, () => {
          line(c, -9, -100.4, 9, -103.4, 2.6, k.acc);
          line(c, -6, -107.6, 7, -109.8, 2.4, k.acc);
        });
        cone(c);
        ink(c, OUT, LW);
        ell(c, 1.5, -117.6, 3, 3);
        paint(c, k.acc);
      },
    },
    crown: {
      label: 'Crown',
      top: -109,
      draw(c, k) {
        c.beginPath();
        c.moveTo(-14, -90.6);
        for (const [x, y] of [[-15.6, -103], [-7.8, -97.2], [0, -106.4], [7.8, -97.2], [15.6, -103], [14, -90.6]]) c.lineTo(x, y);
        c.quadraticCurveTo(0, -93.8, -14, -90.6);
        c.closePath();
        paint(c, k.hat);
        for (const [x, y] of [[-15.6, -103.6], [0, -107], [15.6, -103.6]]) {
          ell(c, x, y, 1.6, 1.6);
          paint(c, k.hat, 1.1);
        }
        ell(c, 0, -96, 2.1, 2.1);
        paint(c, k.acc, 1.1);
        for (const s of [-1, 1]) {
          ell(c, 8.6 * s, -94.2, 1.3, 1.3);
          paint(c, k.acc, 0.9);
        }
      },
    },
    chef: {
      label: 'Chef hat',
      covers: true,
      top: -119,
      draw(c, k) {
        blob(c, k.hat, [circle(-9.6, -105, 8.2, 7.6), circle(9.6, -105, 8.2, 7.6), circle(0, -108.6, 9.6, 8.6), circle(0, -102, 11, 5)]);
        c.beginPath();
        c.moveTo(-13, -90.8);
        c.lineTo(-13.7, -100.6);
        c.quadraticCurveTo(0, -103.2, 13.7, -100.6);
        c.lineTo(13, -90.8);
        c.quadraticCurveTo(0, -93.6, -13, -90.8);
        c.closePath();
        paint(c, k.hat);
        c.beginPath();
        c.moveTo(-6, -105);
        c.quadraticCurveTo(-5, -109, -6.6, -112);
        c.moveTo(6, -105);
        c.quadraticCurveTo(5, -109, 6.6, -112);
        ink(c, trim(k.hat, 0.14), 1);
      },
    },
    bandana: {
      label: 'Bandana',
      covers: true,
      top: -100,
      behind(c, k, pose) {
        strand(c, [17.4, -86], 15, 3.6, k.hat, pose, 0.4, 3);
        strand(c, [17.8, -84.4], 11, 3.4, k.hat, pose, 1.7, 5);
      },
      draw(c, k) {
        const wrap = (q) => dome(q, 18.5, 0.2, -89.4);
        wrap(c);
        paint(c, k.hat, 0);
        clipTo(c, wrap, () => {
          c.fillStyle = k.acc;
          for (const [x, y] of [[-12, -92], [-5, -96.4], [3, -93], [10, -96], [-9.5, -86.6], [14, -89.6], [-2, -90.4], [6.4, -88]]) {
            ell(c, x, y, 1.25, 1.25);
            c.fill();
          }
        });
        wrap(c);
        ink(c, OUT, LW);
        ell(c, 17.6, -85.2, 3, 2.7);
        paint(c, k.hat);
      },
    },
    viking: {
      label: 'Viking helmet',
      covers: true,
      top: -112,
      wide: 20,
      draw(c, k) {
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(16.4 * s, -91.6);
          c.quadraticCurveTo(29.5 * s, -95, 24.6 * s, -112);
          c.quadraticCurveTo(21 * s, -100.5, 12.4 * s, -100.4);
          c.closePath();
          paint(c, '#efe3c6');
        }
        dome(c, 18.8, 0.34, -89.8);
        paint(c, k.hat);
        poly(c, [[-1.9, -98.6], [1.9, -98.6], [2.2, -92.4], [-2.2, -92.4]]);
        paint(c, shade(k.hat, -0.22), 1.1);
        c.beginPath();
        c.moveTo(18.2, -86.6);
        c.quadraticCurveTo(0, -92.8, -18.2, -86.6);
        c.lineTo(-18.6, -90);
        c.quadraticCurveTo(0, -96.4, 18.6, -90);
        c.closePath();
        paint(c, shade(k.hat, -0.22), 1.2);
        c.fillStyle = shade(k.hat, 0.4);
        for (const x of [-12.4, -6.4, 6.4, 12.4]) {
          ell(c, x, -89.4 - (1 - (x / 18.4) ** 2) * 3.1, 0.9, 0.9);
          c.fill();
        }
      },
    },
    helmet: {
      label: 'Space helmet',
      covers: true,
      top: -105,
      wide: 23,
      glass: (c) => ell(c, 0, -80.5, 21.8, 21.4), // hair stays inside it
      over(c, k) {
        ell(c, 0, -80.5, 22.6, 22.2);
        c.fillStyle = 'rgba(178, 226, 255, 0.2)';
        c.fill();
        c.lineWidth = LW;
        c.strokeStyle = OUT;
        c.stroke();
        c.beginPath();
        c.arc(0, -80.5, 18.6, PI * 1.12, PI * 1.38);
        ink(c, 'rgba(255, 255, 255, 0.8)', 2.6);
        c.beginPath();
        c.arc(0, -80.5, 18.6, PI * 1.43, PI * 1.47);
        ink(c, 'rgba(255, 255, 255, 0.8)', 2.6);
        rr(c, -14, -64.8, 28, 6.2, 3);
        paint(c, k.hat);
        rr(c, -3, -63.6, 6, 3.6, 1.2);
        paint(c, k.acc, 1.1);
      },
    },
    headphones: {
      label: 'Headphones',
      top: -103,
      wide: 21,
      draw(c, k) {
        tube(c, (q) => q.arc(0, -80, 20.2, PI + 0.16, TAU - 0.16), 2.8, shade(k.hat, -0.25));
        for (const s of [-1, 1]) {
          rr(c, s > 0 ? 15.6 : -22.4, -87.2, 6.8, 13.4, 3);
          paint(c, k.hat);
          line(c, 20.2 * s, -84, 20.2 * s, -77, 1.8, k.acc);
        }
      },
    },
    bunny: {
      label: 'Bunny ears',
      top: -122,
      draw(c, k, pose) {
        const f = pose.flow || 0;
        for (const s of [-1, 1]) {
          c.save();
          c.translate(7.4 * s, -95.4);
          c.rotate(0.2 * s + f * 0.12 + Math.sin((pose.t || 0) * 2 + s) * 0.03);
          ell(c, 0, -11.5, 4.8, 12.6);
          paint(c, k.hat);
          ell(c, 0, -11, 2.3, 8.6);
          c.fillStyle = k.acc;
          c.fill();
          c.restore();
        }
      },
    },
    halo: {
      label: 'Halo',
      top: -110,
      draw(c, k, pose) {
        const y = -105 + Math.sin((pose.t || 0) * 2.2) * 0.8;
        tube(c, (q) => q.ellipse(0, y, 11.5, 3.3, 0, 0, TAU), 2.2, k.hat);
      },
    },
    flower: {
      label: 'Flower',
      top: -101,
      draw(c, k) {
        const x = 12.8;
        const y = -93.2;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU - PI / 2;
          ell(c, x + Math.cos(a) * 3.9, y + Math.sin(a) * 3.9, 3.1, 3.1);
          paint(c, k.hat, 1.2);
        }
        ell(c, x, y, 2.5, 2.5);
        paint(c, k.acc, 1.2);
      },
    },
  };

  // ---------- tops ----------
  // sleeves: 'short' | 'long' | 'none'.  long: it reaches over the legs (dress, robe).
  // body / arms / gloves: colours when they are not simply the top's colour / the skin.
  // under(c, k, pose): behind the body, over the legs.  detail(c, k, pose): on the body.
  // rear(c, k, pose): on its back, when the buddy has turned around.
  const TOPS = {
    tee: { label: 'T-shirt', sleeves: 'short', detail: (c, k) => neckline(c, k.top) },
    stripes: {
      label: 'Stripes',
      sleeves: 'long',
      detail(c, k) {
        clipTo(c, torsoPath, () => {
          c.fillStyle = k.acc;
          for (const y of [-58.5, -51.5, -44.5, -37.5]) c.fillRect(-14, y, 28, 3.3);
        });
        torsoEdge(c);
        neckline(c, k.top);
      },
    },
    hoodie: {
      label: 'Hoodie',
      sleeves: 'long',
      under(c, k) {
        ell(c, 0, -63.4, 15.6, 6.6);
        paint(c, shade(k.top, -0.1));
      },
      rear(c, k) {
        ell(c, 0, -56.4, 10.6, 7.6);
        paint(c, shade(k.top, -0.1));
      },
      detail(c, k) {
        rr(c, -7.6, -41, 15.2, 8.4, 3.2);
        paint(c, trim(k.top, 0.14), 1.2);
        c.beginPath();
        c.arc(0, -64.5, 8, 0.2 * PI, 0.8 * PI);
        ink(c, trim(k.top), 1.4);
        for (const s of [-1, 1]) {
          line(c, 2.6 * s, -57.6, 3 * s, -50.4, 1.3, k.acc);
          ell(c, 3 * s, -49.6, 1.1, 1.1);
          c.fillStyle = k.acc;
          c.fill();
        }
      },
    },
    vest: {
      label: 'Vest',
      sleeves: 'none',
      body: (k) => k.skin,
      detail(c, k) {
        const side = (s) => (q) => {
          q.beginPath();
          q.moveTo(13.5 * s, -64);
          q.lineTo(5 * s, -64);
          q.quadraticCurveTo(0.6 * s, -46, 5.6 * s, -27);
          q.lineTo(13.5 * s, -27);
          q.closePath();
        };
        clipTo(c, torsoPath, () => {
          for (const s of [-1, 1]) {
            side(s)(c);
            paint(c, k.top, 1.4);
          }
        });
        torsoEdge(c);
        c.beginPath();
        c.arc(0, -37.6, 1.1, 0.1 * PI, 0.9 * PI);
        ink(c, shade(k.skin, -0.32), 1.1);
      },
    },
    jacket: {
      label: 'Jacket',
      sleeves: 'long',
      body: (k) => k.acc,
      detail(c, k) {
        clipTo(c, torsoPath, () => {
          for (const s of [-1, 1]) {
            poly(c, [[13.5 * s, -64], [4.6 * s, -64], [1.3 * s, -50], [1.3 * s, -27], [13.5 * s, -27]]);
            paint(c, k.top, 1.4);
          }
        });
        for (const s of [-1, 1]) {
          poly(c, [[4.8 * s, -63], [1.5 * s, -50.4], [8.4 * s, -55.4]]);
          paint(c, trim(k.top, 0.14), 1.1);
        }
        torsoEdge(c);
        c.fillStyle = trim(k.top, 0.3);
        for (const y of [-43.6, -36.4]) {
          ell(c, 4.6, y, 1, 1);
          c.fill();
        }
      },
    },
    overalls: {
      label: 'Overalls',
      sleeves: 'short',
      rear(c, k) {
        clipTo(c, torsoPath, () => {
          poly(c, [[-14, -40], [14, -40], [14, -26], [-14, -26]]);
          paint(c, k.bot, 1.4);
        });
        for (const s of [-1, 1]) {
          tube(c, (q) => {
            q.moveTo(7 * s, -40.6);
            q.lineTo(-8.6 * s, -61.6);
          }, 2.6, k.bot);
        }
        torsoEdge(c);
      },
      detail(c, k) {
        neckline(c, k.top);
        clipTo(c, torsoPath, () => {
          poly(c, [[-14, -40], [-8, -40], [-8, -52.6], [8, -52.6], [8, -40], [14, -40], [14, -26], [-14, -26]]);
          paint(c, k.bot, 1.4);
        });
        for (const s of [-1, 1]) {
          tube(c, (q) => {
            q.moveTo(6.6 * s, -52);
            q.lineTo(9.4 * s, -62);
          }, 2.6, k.bot);
        }
        torsoEdge(c);
        rr(c, -3.8, -48.6, 7.6, 5.6, 1.4);
        ink(c, trim(k.bot, 0.2), 1.1);
        for (const s of [-1, 1]) {
          ell(c, 6.4 * s, -50.4, 1.3, 1.3);
          paint(c, '#ffd166', 0.9);
        }
      },
    },
    dress: {
      label: 'Dress',
      sleeves: 'short',
      long: true,
      under(c, k, pose) {
        const sx = (pose.flow || 0) * 3;
        c.beginPath();
        c.moveTo(-11.5, -38);
        c.quadraticCurveTo(-15, -30, -19.5 + sx, -19.6);
        c.quadraticCurveTo(sx, -15.4, 19.5 + sx, -19.6);
        c.quadraticCurveTo(15, -30, 11.5, -38);
        c.closePath();
        paint(c, k.top);
        c.beginPath();
        c.moveTo(-17.6 + sx, -22.6);
        c.quadraticCurveTo(sx, -18.6, 17.6 + sx, -22.6);
        ink(c, k.acc, 1.5);
      },
      detail(c, k) {
        neckline(c, k.top);
        belt(c, k.acc, null, -37.4);
      },
    },
    robe: {
      label: 'Robe',
      sleeves: 'long',
      long: true,
      wide: true,
      under(c, k, pose) {
        const sx = (pose.flow || 0) * 2.4;
        const hem = Math.min(-8.6, -(pose.sink || 0) - 4);
        c.beginPath();
        c.moveTo(-12, -40);
        c.lineTo(-16.6 + sx, hem);
        c.quadraticCurveTo(sx, hem + 2.6, 16.6 + sx, hem);
        c.lineTo(12, -40);
        c.closePath();
        paint(c, k.top);
        line(c, 0, -31, sx * 0.6, hem + 0.4, 1.2, trim(k.top));
        c.beginPath();
        c.moveTo(-15.4 + sx, hem - 2.6);
        c.quadraticCurveTo(sx, hem - 0.2, 15.4 + sx, hem - 2.6);
        ink(c, k.acc, 1.5);
      },
      detail(c, k) {
        c.beginPath();
        c.moveTo(-5.4, -62.4);
        c.lineTo(0, -53.6);
        c.lineTo(5.4, -62.4);
        ink(c, k.acc, 2.2);
        belt(c, k.acc, null, -38);
      },
    },
    armor: {
      label: 'Armour',
      sleeves: 'long',
      arms: (k) => shade(k.top, -0.14),
      gloves: (k) => shade(k.top, -0.32),
      detail(c, k) {
        c.beginPath();
        c.moveTo(-9.6, -58.4);
        c.quadraticCurveTo(0, -61.2, 9.6, -58.4);
        c.quadraticCurveTo(10.6, -48, 0, -43.6);
        c.quadraticCurveTo(-10.6, -48, -9.6, -58.4);
        c.closePath();
        paint(c, shade(k.top, 0.22), 1.2);
        star4(c, 0, -51.6, 3.6);
        paint(c, k.acc, 0.9);
        belt(c, shade(k.top, -0.3), k.acc, -37);
      },
      shoulder(c, k, side) {
        ell(c, 12.4 * side, -59, 6.2, 5.2);
        paint(c, shade(k.top, 0.12));
      },
    },
    space: {
      label: 'Space suit',
      sleeves: 'long',
      gloves: (k) => k.acc,
      cuffs: (k) => k.acc,
      detail(c, k) {
        rr(c, -7.2, -55.6, 14.4, 9.4, 2.2);
        paint(c, '#23283b', 1.2);
        for (const [x, col] of [[-3.6, k.acc], [0, '#7ee08a'], [3.6, '#ff6b7d']]) {
          ell(c, x, -50.9, 1.3, 1.3);
          c.fillStyle = col;
          c.fill();
        }
        belt(c, k.acc, null, -36);
      },
    },
    hero: {
      label: 'Hero suit',
      sleeves: 'long',
      gloves: (k) => k.acc,
      detail(c, k) {
        ell(c, 0, -50.4, 6.4, 6.4);
        paint(c, k.acc, 1.3);
        star5(c, 0, -50.2, 4.2);
        c.fillStyle = k.top;
        c.fill();
        belt(c, k.acc, shade(k.acc, 0.5), -36.6);
      },
    },
  };

  // ---------- around the neck ----------
  const NECK = {
    none: { label: 'Nothing' },
    scarf: {
      label: 'Scarf',
      draw(c, k, pose) {
        const end = strand(c, [6.4, -60.4], 12.5, 5.4, k.acc, pose, 2.2);
        const [dx, dy] = hang(pose);
        line(c, end[0] + dy * 2.2 - dx * 1.2, end[1] - dx * 2.2 - dy * 1.2, end[0] - dy * 2.2 - dx * 1.2, end[1] + dx * 2.2 - dy * 1.2, 1.1, trim(k.acc, 0.3));
        rr(c, -11.6, -64.6, 23.2, 6.8, 3.3);
        paint(c, k.acc);
      },
    },
    bowtie: {
      label: 'Bow tie',
      draw(c, k) {
        for (const s of [-1, 1]) {
          poly(c, [[0.6 * s, -60.4], [7.4 * s, -64], [7.4 * s, -56.8]]);
          paint(c, k.acc, 1.3);
        }
        ell(c, 0, -60.4, 2, 2.2);
        paint(c, trim(k.acc, 0.2), 1.2);
      },
    },
    tie: {
      label: 'Tie',
      draw(c, k) {
        poly(c, [[-1.5, -59.6], [1.5, -59.6], [3.1, -45.4], [0, -41.4], [-3.1, -45.4]]);
        paint(c, k.acc, 1.3);
        poly(c, [[-2.3, -62.6], [2.3, -62.6], [1.5, -59.2], [-1.5, -59.2]]);
        paint(c, trim(k.acc, 0.2), 1.2);
      },
    },
    medal: {
      label: 'Medal',
      draw(c, k) {
        c.beginPath();
        c.moveTo(-6.4, -62);
        c.lineTo(0, -51);
        c.lineTo(6.4, -62);
        c.lineJoin = 'round';
        c.lineWidth = 4.2;
        c.strokeStyle = OUT;
        c.stroke();
        ink(c, k.acc, 2.2);
        ell(c, 0, -48.6, 3.8, 3.8);
        paint(c, '#ffd166', 1.3);
        star5(c, 0, -48.5, 2.2);
        c.fillStyle = '#b9772e';
        c.fill();
      },
    },
  };

  // ---------- legs and shoes ----------
  const BOTTOMS = {
    pants: { label: 'Trousers', legs: (k) => k.bot },
    shorts: {
      label: 'Shorts',
      leg(c, k, side, hip, knee, ankle) {
        limb(c, hip, knee, ankle, 0, 0.44, 8.8, k.bot);
      },
    },
    skirt: {
      label: 'Skirt',
      under(c, k, pose) {
        const sx = (pose.flow || 0) * 2.6;
        c.beginPath();
        c.moveTo(-12, -37);
        c.lineTo(-17.4 + sx, -20.6);
        c.quadraticCurveTo(sx, -17, 17.4 + sx, -20.6);
        c.lineTo(12, -37);
        c.closePath();
        paint(c, k.bot);
        c.beginPath();
        for (const x of [-7.5, 0, 7.5]) {
          c.moveTo(x * 0.8, -29);
          c.lineTo(x * 1.25 + sx, -19.8);
        }
        ink(c, trim(k.bot), 1.1);
      },
    },
  };
  const SHOES = {
    shoes: {
      label: 'Shoes',
      foot(c, k, side, a) {
        ell(c, a[0] + 0.6 * side, a[1] - 0.1, 4.4, 3.6);
        paint(c, k.shoe);
      },
    },
    boots: {
      label: 'Boots',
      leg(c, k, side, hip, knee, ankle) {
        limb(c, hip, knee, ankle, 0.64, 1, 8.6, k.shoe);
      },
      foot(c, k, side, a) {
        ell(c, a[0] + 0.8 * side, a[1] - 0.1, 4.9, 3.8);
        paint(c, k.shoe);
      },
    },
    sandals: {
      label: 'Sandals',
      foot(c, k, side, a) {
        const x = a[0] + 0.6 * side;
        ell(c, x, a[1] + 1, 5, 3);
        paint(c, k.shoe);
        ell(c, x, a[1] - 0.6, 4.1, 3.2);
        paint(c, k.skin);
        line(c, x - 3.3, a[1] - 0.6, x + 3.3, a[1] - 0.6, 1.7, k.shoe);
      },
    },
    bare: {
      label: 'Barefoot',
      foot(c, k, side, a) {
        ell(c, a[0] + 0.6 * side, a[1] - 0.1, 4.4, 3.6);
        paint(c, k.skin);
      },
    },
  };

  // ---------- face ----------
  const EYES = {
    round: { label: 'Round', style: { ex: 6.2, ey: -83.5, eyeR: [4.2, 5], pupilR: 2.3 } },
    big: { label: 'Big', style: { ex: 6.7, ey: -83.3, eyeR: [5, 5.8], pupilR: 2.9 } },
    small: { label: 'Small', style: { ex: 6, ey: -83.2, eyeR: [3, 3.4], pupilR: 1.9 } },
    lashes: { label: 'Lashes', style: { ex: 6.2, ey: -83.5, eyeR: [4.2, 5], pupilR: 2.3 }, lashes: true },
  };
  // before(c, k, pose): under the eyes.  draw(c, k, pose): over the face.
  const GLASSES = {
    none: { label: 'None' },
    glasses: {
      label: 'Glasses',
      draw(c, k) {
        for (const s of [-1, 1]) {
          ell(c, 6.3 * s, -83.4, 5.9, 6.1);
          c.fillStyle = 'rgba(255, 255, 255, 0.16)';
          c.fill();
          ink(c, OUT, 1.5);
          line(c, 12 * s, -84.6, 16.6 * s, -85.8, 1.4);
        }
        c.beginPath();
        c.arc(0, -83, 1.4, PI * 1.1, PI * 1.9);
        ink(c, OUT, 1.5);
      },
    },
    shades: {
      label: 'Sunglasses',
      draw(c) {
        line(c, -16.6, -86, 16.6, -86, 1.5);
        for (const s of [-1, 1]) {
          rr(c, s > 0 ? 1 : -12.4, -88.4, 11.4, 8.8, [2.4, 2.4, 4.6, 4.6]);
          paint(c, 'rgba(24, 22, 36, 0.9)', 1.4);
          line(c, 3.4 * s + (s > 0 ? 0 : -3.6), -86.4, 7 * s + (s > 0 ? 0 : -3.6), -86.4, 1.1, 'rgba(255, 255, 255, 0.55)');
        }
      },
    },
    patch: {
      label: 'Eye patch',
      draw(c) {
        line(c, -16.2, -90.4, 16.8, -86.4, 1.5, '#23202e');
        c.beginPath();
        c.moveTo(1, -88);
        c.lineTo(11.4, -88);
        c.quadraticCurveTo(12.4, -80, 6.2, -77);
        c.quadraticCurveTo(0, -80, 1, -88);
        c.closePath();
        paint(c, '#23202e', 1.3);
      },
    },
    mask: {
      label: 'Mask',
      before(c, k) {
        c.beginPath();
        c.moveTo(-16.4, -87.4);
        c.quadraticCurveTo(-8, -91.6, 0, -88.6);
        c.quadraticCurveTo(8, -91.6, 16.4, -87.4);
        c.quadraticCurveTo(17.2, -81, 13.4, -77.6);
        c.quadraticCurveTo(6, -76.4, 0, -79.8);
        c.quadraticCurveTo(-6, -76.4, -13.4, -77.6);
        c.quadraticCurveTo(-17.2, -81, -16.4, -87.4);
        c.closePath();
        paint(c, k.acc, 1.4);
      },
    },
  };
  const MARKS = {
    none: { label: 'None' },
    blush: {
      label: 'Rosy cheeks',
      before(c) {
        c.fillStyle = 'rgba(255, 96, 128, 0.38)';
        for (const s of [-1, 1]) {
          ell(c, 11.2 * s, -76.4, 3.5, 2.2);
          c.fill();
        }
      },
    },
    freckles: {
      label: 'Freckles',
      draw(c, k) {
        c.fillStyle = shade(k.skin, -0.34);
        for (const s of [-1, 1]) {
          for (const [x, y] of [[9.4, -77], [12, -76.2], [10.6, -74.6]]) {
            ell(c, x * s, y, 0.65, 0.65);
            c.fill();
          }
        }
      },
    },
    moustache: { label: 'Moustache', draw: (c, k) => moustache(c, k.hair) },
    beard: {
      label: 'Beard',
      draw(c, k) {
        c.beginPath();
        c.moveTo(-16.8, -78.4);
        c.quadraticCurveTo(-17.4, -62, -6, -57.4);
        c.quadraticCurveTo(0, -52.6, 6, -57.4);
        c.quadraticCurveTo(17.4, -62, 16.8, -78.4);
        c.quadraticCurveTo(13.4, -78, 12.2, -73);
        c.quadraticCurveTo(8.6, -65.4, 0, -65.2);
        c.quadraticCurveTo(-8.6, -65.4, -12.2, -73);
        c.quadraticCurveTo(-13.4, -78, -16.8, -78.4);
        c.closePath();
        paint(c, k.hair);
        moustache(c, k.hair);
      },
    },
    scar: {
      label: 'Scar',
      draw(c, k) {
        line(c, 10.6, -78.6, 14, -73.4, 1.5, shade(k.skin, -0.4));
      },
    },
    bandaid: {
      label: 'Plaster',
      draw(c) {
        c.save();
        c.translate(0, -77.2);
        c.rotate(-0.16);
        rr(c, -4.6, -1.7, 9.2, 3.4, 1.6);
        paint(c, '#f6d2a8', 1.1);
        rr(c, -1.5, -1.2, 3, 2.4, 0.6);
        c.fillStyle = '#fff1dc';
        c.fill();
        c.restore();
      },
    },
  };
  function moustache(c, col) {
    c.beginPath();
    c.moveTo(0, -77.4);
    c.bezierCurveTo(-3, -79.8, -8.4, -77.8, -10.4, -74.4);
    c.bezierCurveTo(-7, -75.2, -3, -74.4, 0, -75.8);
    c.bezierCurveTo(3, -74.4, 7, -75.2, 10.4, -74.4);
    c.bezierCurveTo(8.4, -77.8, 3, -79.8, 0, -77.4);
    c.closePath();
    paint(c, col, 1.3);
  }

  // ---------- on the back ----------
  // draw(c, k, pose, back): behind the body (or on its back, when it has turned around).
  // front(c, k, pose): what shows of it on the chest.
  const BACKS = {
    none: { label: 'Nothing' },
    cape: {
      label: 'Cape',
      draw(c, k, pose) {
        const [dx, dy] = hang(pose, 0.45);
        const wob = Math.sin((pose.t || 0) * 2.6) * 1.6;
        const nx = -dy;
        const ny = dx;
        const A = [0, -61];
        const at = (len, w, o = 0) => [A[0] + dx * len + nx * (w + o), A[1] + dy * len + ny * (w + o)];
        const tl = at(0, 11.5);
        const tr = at(0, -11.5);
        const bl = at(44, 20, wob);
        const br = at(44, -20, wob);
        const ml = at(22, 17.5, -wob * 0.6);
        const mr = at(22, -17.5, -wob * 0.6);
        const bm = at(47.5, 0, wob);
        c.beginPath();
        c.moveTo(tl[0], tl[1]);
        c.quadraticCurveTo(ml[0], ml[1], bl[0], bl[1]);
        c.quadraticCurveTo(bm[0], bm[1], br[0], br[1]);
        c.quadraticCurveTo(mr[0], mr[1], tr[0], tr[1]);
        c.closePath();
        paint(c, k.ex);
      },
      front(c, k) {
        rr(c, -12.2, -64.6, 24.4, 4.8, 2.2);
        paint(c, k.ex);
        ell(c, 0, -61.6, 1.9, 1.9);
        paint(c, '#ffd166', 1.1);
      },
    },
    backpack: {
      label: 'Backpack',
      draw(c, k, pose, back) {
        if (back) {
          rr(c, -11.6, -60.4, 23.2, 25.4, 6);
          paint(c, k.ex);
          rr(c, -7, -47.4, 14, 9.6, 3);
          paint(c, trim(k.ex, 0.14), 1.2);
          return;
        }
        c.beginPath();
        c.arc(0, -61, 4.6, PI, TAU);
        ink(c, OUT, 4.4);
        ink(c, trim(k.ex, 0.25), 2);
        rr(c, -16, -60.6, 32, 27.6, 7.5);
        paint(c, k.ex);
      },
      front(c, k) {
        for (const s of [-1, 1]) {
          tube(c, (q) => {
            q.moveTo(7.6 * s, -62);
            q.quadraticCurveTo(9.6 * s, -52, 10.6 * s, -42.6);
          }, 2.5, trim(k.ex, 0.25));
        }
      },
    },
    wings: {
      label: 'Wings',
      draw(c, k, pose) {
        const flap = 1 + Math.sin((pose.t || 0) * 7) * 0.08;
        const vein = trim(k.ex, 0.22);
        for (const s of [-1, 1]) {
          c.save();
          c.translate(7 * s, -52);
          c.scale(s * flap, 1);
          c.save();
          c.rotate(-0.5);
          ell(c, 15, -3, 13.6, 7.4);
          paint(c, k.ex);
          c.beginPath();
          c.moveTo(4, -3);
          c.lineTo(24, -3);
          ink(c, vein, 1);
          c.restore();
          c.save();
          c.rotate(0.42);
          ell(c, 11.4, 3.4, 9.6, 5.4);
          paint(c, k.ex);
          c.beginPath();
          c.moveTo(4, 3.4);
          c.lineTo(17.4, 3.4);
          ink(c, vein, 1);
          c.restore();
          c.restore();
        }
      },
    },
    tail: {
      label: 'Tail',
      draw(c, k, pose) {
        const f = pose.flow || 0;
        const sw = Math.sin((pose.t || 0) * 2.2) * 3;
        const o = f * 9 + sw;
        tube(c, (q) => {
          q.moveTo(4, -31);
          q.bezierCurveTo(18 + f * 5, -24, 31 + f * 8, -28, 31 + o, -42);
        }, 5.2, k.ex);
        ell(c, 31 + o, -43, 3.5, 3.5);
        paint(c, shade(k.ex, lum(k.ex) > 0.7 ? -0.2 : 0.45));
      },
    },
  };

  // ---------- in the hand ----------
  // Held in the left hand, drawn standing up from (0, 0): the buddy holds it up and out.
  const stick = (c, y0, y1, col, w = 2) => tube(c, (q) => {
    q.moveTo(0, y0);
    q.lineTo(0, y1);
  }, w, col);
  const HANDS = {
    none: { label: 'Nothing' },
    wand: {
      label: 'Magic wand',
      draw(c, k, pose) {
        stick(c, 3.4, -12, '#7b4a26');
        star5(c, 0, -15.4, 5, Math.sin((pose.t || 0) * 2) * 0.2);
        paint(c, '#ffd166', 1.3);
        const tw = (Math.sin((pose.t || 0) * 5) + 1) / 2;
        c.fillStyle = `rgba(255, 255, 255, ${(0.35 + tw * 0.6).toFixed(2)})`;
        star4(c, 6.4, -20.6, 1.4 + tw * 1.4);
        c.fill();
        star4(c, -6, -11.4, 2.4 - tw * 1.2);
        c.fill();
      },
    },
    sword: {
      label: 'Sword',
      draw(c, k) {
        poly(c, [[-2, -4.4], [2, -4.4], [2, -19], [0, -23], [-2, -19]]);
        paint(c, '#e3e9f1', 1.3);
        line(c, 0, -5.4, 0, -19.4, 0.9, '#aab4c3');
        rr(c, -5.4, -5.4, 10.8, 2.8, 1.3);
        paint(c, k.ex, 1.3);
        rr(c, -1.5, -2.8, 3, 7.4, 1.2);
        paint(c, '#7b4a26', 1.2);
        ell(c, 0, 5.2, 1.9, 1.9);
        paint(c, k.ex, 1.1);
      },
    },
    lollipop: {
      label: 'Lollipop',
      draw(c, k) {
        stick(c, 3.4, -9, '#f6f1e6', 1.7);
        ell(c, 0, -13.6, 5.4, 5.4);
        paint(c, k.ex);
        c.beginPath();
        for (let a = 0; a <= 3.2 * PI; a += 0.3) {
          const r = 0.5 + a * 0.4;
          const x = Math.cos(a) * r;
          const y = -13.6 + Math.sin(a) * r;
          if (a === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        ink(c, 'rgba(255, 255, 255, 0.85)', 1.2);
      },
    },
    flower: {
      label: 'Flower',
      draw(c, k) {
        stick(c, 3.4, -9.6, '#4caf6a', 1.6);
        c.beginPath();
        c.moveTo(0, -3);
        c.quadraticCurveTo(5, -6.6, 6.4, -2.4);
        c.quadraticCurveTo(3, -1.6, 0, -3);
        c.closePath();
        paint(c, '#5cc96b', 1);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU - PI / 2;
          ell(c, Math.cos(a) * 4, -13.6 + Math.sin(a) * 4, 3, 3);
          paint(c, k.ex, 1.2);
        }
        ell(c, 0, -13.6, 2.5, 2.5);
        paint(c, '#ffd166', 1.1);
      },
    },
    balloon: {
      label: 'Balloon',
      floats: true,
      draw(c, k, pose, h) {
        // it floats up on its string, whichever way up the buddy is
        const d = pose.down || [0, pose.upright ? 1 : -1];
        const sway = Math.sin((pose.t || 0) * 1.7) * 2.4 - (pose.flow || 0) * 5;
        const ex = h[0] - d[0] * 29 - d[1] * sway - 9 * Math.abs(d[1]);
        const ey = h[1] - d[1] * 29 + d[0] * sway;
        c.beginPath();
        c.moveTo(h[0], h[1]);
        c.quadraticCurveTo(h[0] - d[0] * 10 + d[1] * 2, h[1] - d[1] * 10 - d[0] * 2, ex + d[0] * 8.6, ey + d[1] * 8.6);
        ink(c, OUT, 1);
        poly(c, [[ex + d[0] * 8, ey + d[1] * 8], [ex + d[0] * 10.6 - d[1] * 1.8, ey + d[1] * 10.6 + d[0] * 1.8], [ex + d[0] * 10.6 + d[1] * 1.8, ey + d[1] * 10.6 - d[0] * 1.8]]);
        paint(c, k.ex, 1.1);
        c.save();
        c.translate(ex, ey);
        c.rotate(Math.atan2(-d[0], d[1]));
        ell(c, 0, 0, 7.4, 8.6);
        paint(c, k.ex);
        c.beginPath();
        c.arc(0, 0, 5, PI * 1.1, PI * 1.4);
        ink(c, 'rgba(255, 255, 255, 0.75)', 1.6);
        c.restore();
      },
    },
  };

  // ---------- what there is to choose from ----------
  const PARTS = { eyes: EYES, hair: HAIR, hat: HATS, glasses: GLASSES, mark: MARKS, top: TOPS, neck: NECK, bottom: BOTTOMS, shoes: SHOES, back: BACKS, hand: HANDS };
  const TONES = ['#ffe2c6', '#f6cfa1', '#e8b07a', '#c98a55', '#9c6539', '#6d4425', '#a9e07a', '#8fd0ff', '#c9a8ff', '#ff9ec0', '#d5dbe6'];
  const HAIRS = ['#2a2230', '#4a2f1d', '#7b4a26', '#c8622b', '#e8c15a', '#f3ead7', '#9aa1ad', '#e8455a', '#ff8fc2', '#8a5cf0', '#2fa7d9', '#39b36b'];
  const CLOTH = ['#e8455a', '#ff8a3d', '#ffd166', '#5cc96b', '#2fb8a6', '#3f8fe8', '#4a56c9', '#8a5cf0', '#ff7eb6', '#8a5530', '#f4f1ea', '#b9c3d3', '#2b2e43'];
  const COLOURS = { skin: TONES, hairCol: HAIRS, hatCol: CLOTH, topCol: CLOTH, accent: CLOTH, bottomCol: CLOTH, shoesCol: CLOTH, extraCol: CLOTH };
  const DEFAULT = {
    skin: '#f6cfa1', eyes: 'round', glasses: 'none', mark: 'none',
    hair: 'short', hairCol: '#4a2f1d',
    hat: 'none', hatCol: '#3f8fe8',
    top: 'tee', topCol: '#e8455a', accent: '#ffd166', neck: 'none',
    bottom: 'pants', bottomCol: '#3d4a78', shoes: 'shoes', shoesCol: '#2b2e43',
    back: 'none', hand: 'none', extraCol: '#8a5cf0',
  };
  // ready-made looks to start from (all our own: everyday costumes, nobody in particular)
  const look = (id, name, d) => ({ id, name, design: { ...DEFAULT, ...d } });
  const PRESETS = [
    look('buddy', 'Buddy', {}),
    look('pirate', 'Pirate', { skin: '#e8b07a', hair: 'short', hairCol: '#2a2230', hat: 'bandana', hatCol: '#d8434f', accent: '#2b2e43', glasses: 'patch', top: 'stripes', topCol: '#f4f1ea', bottom: 'pants', bottomCol: '#6b4a2f', shoes: 'boots', shoesCol: '#2b2e43', hand: 'sword', extraCol: '#ffd166' }),
    look('wizard', 'Wizard', { skin: '#ffe2c6', hair: 'long', hairCol: '#f3ead7', hat: 'wizard', hatCol: '#5b3fb8', accent: '#ffd166', mark: 'beard', top: 'robe', topCol: '#5b3fb8', shoes: 'shoes', shoesCol: '#3a2a5c', hand: 'wand' }),
    look('astronaut', 'Astronaut', { skin: '#c98a55', hair: 'short', hairCol: '#2a2230', hat: 'helmet', hatCol: '#f4f1ea', accent: '#ff8a3d', top: 'space', topCol: '#f4f1ea', bottom: 'pants', bottomCol: '#f4f1ea', shoes: 'boots', shoesCol: '#b9c3d3', back: 'backpack', extraCol: '#b9c3d3' }),
    look('chef', 'Chef', { skin: '#f6cfa1', hair: 'short', hairCol: '#2a2230', hat: 'chef', hatCol: '#ffffff', accent: '#e8455a', mark: 'moustache', top: 'jacket', topCol: '#f8f6f0', neck: 'scarf', bottom: 'pants', bottomCol: '#3d4a78', shoes: 'shoes', shoesCol: '#2b2e43' }),
    look('viking', 'Viking', { skin: '#ffe2c6', hair: 'long', hairCol: '#c8622b', hat: 'viking', hatCol: '#b9c3d3', accent: '#ffd166', mark: 'beard', top: 'armor', topCol: '#9aa6b8', bottom: 'pants', bottomCol: '#6b4a2f', shoes: 'boots', shoesCol: '#4a2f1d', back: 'cape', extraCol: '#c8324a', hand: 'sword' }),
    look('fairy', 'Fairy', { skin: '#ffe2c6', eyes: 'lashes', mark: 'blush', hair: 'buns', hairCol: '#ff8fc2', hat: 'flower', hatCol: '#ffffff', accent: '#ffd166', top: 'dress', topCol: '#7fd9c0', bottom: 'shorts', bottomCol: '#7fd9c0', shoes: 'shoes', shoesCol: '#ff7eb6', back: 'wings', extraCol: '#d9f2ff', hand: 'wand' }),
    look('farmer', 'Farmer', { skin: '#f6cfa1', mark: 'freckles', hair: 'short', hairCol: '#c8622b', hat: 'straw', hatCol: '#f2cf6b', accent: '#8a5530', top: 'overalls', topCol: '#f4f1ea', bottom: 'pants', bottomCol: '#3f6fb8', shoes: 'boots', shoesCol: '#6b4a2f', hand: 'flower', extraCol: '#ff8a3d' }),
    look('rocker', 'Rocker', { skin: '#e8b07a', hair: 'mohawk', hairCol: '#ff4fa3', glasses: 'shades', top: 'jacket', topCol: '#2b2e43', accent: '#f4f1ea', bottom: 'pants', bottomCol: '#3a3d52', shoes: 'boots', shoesCol: '#1d1f2e' }),
    look('royal', 'Royal', { skin: '#9c6539', eyes: 'lashes', hair: 'bob', hairCol: '#2a2230', hat: 'crown', hatCol: '#ffd166', accent: '#e8455a', top: 'dress', topCol: '#7a3fb8', neck: 'medal', bottom: 'shorts', bottomCol: '#7a3fb8', shoes: 'shoes', shoesCol: '#ffd166', back: 'cape', extraCol: '#c8324a' }),
    look('hero', 'Hero', { skin: '#c98a55', hair: 'swoop', hairCol: '#2a2230', glasses: 'mask', accent: '#ff8a3d', top: 'hero', topCol: '#2fb8a6', bottom: 'pants', bottomCol: '#2fb8a6', shoes: 'boots', shoesCol: '#ff8a3d', back: 'cape', extraCol: '#8a5cf0' }),
    look('skater', 'Skater', { skin: '#ffe2c6', mark: 'bandaid', hair: 'swoop', hairCol: '#e8c15a', hat: 'cap', hatCol: '#e8455a', accent: '#f4f1ea', top: 'hoodie', topCol: '#3f8fe8', bottom: 'shorts', bottomCol: '#2b2e43', shoes: 'shoes', shoesCol: '#f4f1ea' }),
  ];

  // only known parts and real colours; anything else becomes the default
  function clean(d) {
    const o = { ...DEFAULT };
    if (!d || typeof d !== 'object') return o;
    for (const key of Object.keys(PARTS)) if (typeof d[key] === 'string' && has(PARTS[key], d[key])) o[key] = d[key];
    for (const key of Object.keys(COLOURS)) if (typeof d[key] === 'string' && /^#[0-9a-f]{6}$/i.test(d[key])) o[key] = d[key].toLowerCase();
    return o;
  }

  // a surprise: any parts, in colours that are easy on the eye
  function random() {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const maybe = (table, chance) => (Math.random() < chance ? pick(Object.keys(table).filter((id) => id !== 'none')) : 'none');
    return {
      skin: pick(Math.random() < 0.85 ? TONES.slice(0, 6) : TONES.slice(6)),
      eyes: pick(Object.keys(EYES)),
      glasses: maybe(GLASSES, 0.3),
      mark: maybe(MARKS, 0.4),
      hair: Math.random() < 0.08 ? 'none' : pick(Object.keys(HAIR).filter((id) => id !== 'none')),
      hairCol: pick(HAIRS),
      hat: maybe(HATS, 0.6),
      hatCol: pick(CLOTH),
      top: pick(Object.keys(TOPS)),
      topCol: pick(CLOTH),
      accent: pick(CLOTH),
      neck: maybe(NECK, 0.25),
      bottom: pick(Object.keys(BOTTOMS)),
      bottomCol: pick(CLOTH),
      shoes: pick(Object.keys(SHOES)),
      shoesCol: pick(CLOTH),
      back: maybe(BACKS, 0.4),
      hand: maybe(HANDS, 0.4),
      extraCol: pick(CLOTH),
    };
  }

  // ---------- what it says ----------
  const SAY = {
    any: ['One of a kind!', 'Custom made, just for you.', 'Do you like my outfit?', "I'm an original!", 'You made me. No pressure.', 'Looking good, right?'],
    hat: {
      wizard: ['Abracadabra! ✨', 'Want to see a magic trick?'],
      crown: ['Bow before me! 👑', 'It is good to be royal.'],
      chef: ['Order up! 🍳', 'Who is hungry?'],
      helmet: ['Ground control, do you copy?', 'One small step for a buddy. 🚀'],
      cowboy: ['Howdy, partner! 🤠', 'Yeehaw!'],
      straw: ['Nice day for a nap in the sun. ☀️'],
      party: ['Party time! 🎉'],
      viking: ['To the longship!', 'Skål!'],
      headphones: ['This song is a banger. 🎧'],
      bunny: ['Hop hop! 🐰'],
      halo: ["I'm an angel. Mostly. 😇"],
      tophat: ['How do you do?'],
    },
    glasses: { patch: ['Arr, matey! 🏴‍☠️', 'Where be the treasure?'], shades: ['Too cool for this screen. 😎'], mask: ['You never saw me.'] },
    back: { cape: ['Capes are cool.'], wings: ['I can almost fly!'], backpack: ['Packed and ready to go!'] },
    hand: { sword: ['En garde! ⚔️'], wand: ['Poof! ✨'], balloon: ["Don't pop my balloon! 🎈"], lollipop: ['Want a lick? No? Good. 🍭'], flower: ['I picked this for you. 🌼'] },
  };
  const HI = { wizard: 'A wizard has arrived! ✨', crown: 'Your royal buddy is here! 👑', helmet: 'Buddy to ground control! 🚀', cowboy: 'Howdy! 🤠', chef: 'The chef is in! 🍳', viking: 'Ahoy from the north!' };
  function words(d) {
    const themed = [];
    for (const key of ['hat', 'glasses', 'back', 'hand']) themed.push(...(SAY[key][d[key]] || []));
    return { lines: [...themed, ...SAY.any.slice(0, themed.length ? 4 : 6)], hello: HI[d.hat] || 'Ta-da! Made just for you!' };
  }

  // ---------- the character ----------
  function make(input) {
    const d = clean(input);
    const k = { skin: d.skin, hair: d.hairCol, hat: d.hatCol, top: d.topCol, acc: d.accent, bot: d.bottomCol, shoe: d.shoesCol, ex: d.extraCol };
    const hair = HAIR[d.hair];
    const hat = HATS[d.hat];
    const top = TOPS[d.top];
    const neck = NECK[d.neck];
    const bottom = BOTTOMS[d.bottom];
    const shoes = SHOES[d.shoes];
    const eyes = EYES[d.eyes];
    const glasses = GLASSES[d.glasses];
    const mark = MARKS[d.mark];
    const back = BACKS[d.back];
    const item = HANDS[d.hand];
    const under = hat.glass ? 'glass' : !!hat.covers;
    const hands = top.gloves ? top.gloves(k) : k.skin;
    const bodyCol = top.body ? top.body(k) : k.top;
    const hairTop = (c, fringe) => {
      if (hair.shape) hair.shape(c, k.hair, fringe, under);
      else if (!hair.bald) cap(c, k.hair, fringe);
    };
    const hairBack = (c, pose) => {
      if (!hair.back) return;
      if (hat.glass) clipTo(c, hat.glass, () => hair.back(c, k.hair, pose, under));
      else hair.back(c, k.hair, pose, under);
    };

    const skin = humanoid({
      name: 'Your character',
      body: bodyCol,
      legs: bottom.legs ? bottom.legs(k) : k.skin,
      arms: top.sleeves === 'long' ? (top.arms ? top.arms(k) : k.top) : k.skin,
      feet: k.shoe,
      hands,
      meta: {
        headR: hat.wide || 17,
        bbox: [-32, 32, Math.min(-101, (hat.top || -101) - 1, d.hair === 'spiky' || d.hair === 'curly' || d.hair === 'mohawk' ? -110 : -101), 5],
      },
      behind(c, pose) {
        if (pose.back) {
          if (d.back === 'tail') back.draw(c, k, pose, true);
          return;
        }
        if (back.draw) back.draw(c, k, pose, false);
        if (hat.behind) hat.behind(c, k, pose);
        hairBack(c, pose);
      },
      leg(c, side, hip, knee, ankle) {
        if (bottom.leg && !top.long) bottom.leg(c, k, side, hip, knee, ankle);
        if (shoes.leg) shoes.leg(c, k, side, hip, knee, ankle);
      },
      foot(c, side, a) {
        shoes.foot(c, k, side, a);
      },
      torso(c, pose) {
        if (bottom.under && !top.long) bottom.under(c, k, pose);
        if (top.under) top.under(c, k, pose);
        torsoPath(c);
        paint(c, pose.back ? k.top : bodyCol);
      },
      bodyDetail(c, pose) {
        if (pose.back) {
          // turned around: its back, and what it carries there
          if (top.rear) top.rear(c, k, pose);
          if (back.draw && d.back !== 'tail') back.draw(c, k, pose, true);
          return;
        }
        if (top.detail) top.detail(c, k, pose);
        if (back.front) back.front(c, k, pose);
        if (neck.draw) neck.draw(c, k, pose);
      },
      head(c, pose) {
        for (const s of [-1, 1]) {
          ell(c, 16.9 * s, -79.4, 3, 3.9);
          paint(c, k.skin);
        }
        ell(c, 0, -80, 17, 17);
        paint(c, k.skin);
        if (pose.back) {
          // the back of its head
          if (!hair.full) hairTop(c, FRINGE.nape);
          hairBack(c, pose);
        } else hairTop(c, FRINGE[hair.fringe]);
        if (hat.draw) hat.draw(c, k, pose);
        if (pose.back && hat.over) hat.over(c, k, pose);
      },
      face(c, pose) {
        if (mark.before) mark.before(c, k, pose);
        if (glasses.before) glasses.before(c, k, pose);
        face(c, pose, eyes.style);
        if (eyes.lashes && pose.eyes !== 'dizzy') {
          const { ex, ey } = eyes.style;
          for (const s of [-1, 1]) {
            line(c, (ex + 3.3) * s, ey - 3.4, (ex + 5.6) * s, ey - 5.2, 1.2);
            line(c, (ex + 4.1) * s, ey - 1.4, (ex + 6.6) * s, ey - 2.3, 1.2);
          }
        }
        if (mark.draw) mark.draw(c, k, pose);
        if (glasses.draw) glasses.draw(c, k, pose);
        if (hat.over) hat.over(c, k, pose);
      },
      arm(c, side, s, e, h) {
        if (top.sleeves === 'short') limb(c, s, e, h, 0, 0.4, 7.6, k.top);
        if (top.wide) limb(c, s, e, h, 0.5, 0.9, 8.8, k.top);
        if (top.cuffs) limb(c, s, e, h, 0.72, 0.84, 7.4, top.cuffs(k));
        if (top.shoulder) top.shoulder(c, k, side);
      },
      hand(c, side, h, e, pose) {
        if (side > 0 || !item.draw || pose.holding) return;
        if (item.floats) item.draw(c, k, pose, h);
        else {
          // held up and out: a quarter turn from the forearm, leaning back along it
          let ux = h[0] - e[0];
          let uy = h[1] - e[1];
          const m = Math.hypot(ux, uy) || 1;
          ux /= m;
          uy /= m;
          let px = uy;
          let py = -ux;
          if (px > 0) {
            px = -px;
            py = -py;
          }
          const dx = px * 0.8 - ux * 0.6;
          const dy = py * 0.8 - uy * 0.6;
          c.save();
          c.translate(h[0], h[1]);
          c.rotate(Math.atan2(dx, -dy));
          item.draw(c, k, pose, h);
          c.restore();
        }
        ell(c, h[0], h[1], 4.3, 4.3);
        paint(c, hands);
      },
    });
    return Object.assign(skin, { isCustom: true, design: d, ...words(d) });
  }

  const options = (table) => Object.keys(table).map((id) => ({ id, label: table[id].label }));
  Skins.custom = {
    // what can be chosen: { hair: [{ id, label }], ... } and the colours on offer for each colour
    parts: Object.fromEntries(Object.keys(PARTS).map((key) => [key, options(PARTS[key])])),
    colours: COLOURS,
    presets: PRESETS,
    defaults: () => ({ ...DEFAULT }),
    clean,
    random,
    // a design → a character of its own (previews)
    make,
    // ...→ one character shared by every buddy that asks for Skins.get('custom') (the engine uses make)
    build: (design) => {
      const skin = make(design);
      Skins.set('custom', skin);
      return skin;
    },
    clear: () => Skins.drop('custom'),
    has: () => Skins.has('custom'),
  };
})();
