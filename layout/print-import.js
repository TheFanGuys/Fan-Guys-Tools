/* Fan Guys Tools — build a Layout plan from a job print (PDF or image).
   Finds colored fan symbols and long solid wall lines in a rendered page, and the
   drawing scale (e.g. 1" = 30') from the PDF text. No network, no build step.
   window.FGPrint.detect(canvas) -> { colors:[{hex,hue,pixels,fans:[{x,y,d}]}], walls:[{x1,y1,x2,y2}], w, h }
   window.FGPrint.findScale(text) -> { label, feetPerInch } | null */
(function () {
  'use strict';

  function rgbToHsv(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) {
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [h, mx ? d / mx : 0, mx / 255];
  }
  const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

  /* ---- colored symbols ---- */
  let LAB = null, STACK = null;
  function components(mask, W, H) {
    if (!LAB || LAB.length !== W * H) { LAB = new Int32Array(W * H); STACK = new Int32Array(W * H); } else LAB.fill(0);
    const lab = LAB, stack = STACK, out = [];
    let n = 0;
    for (let i = 0; i < W * H; i++) {
      if (!mask[i] || lab[i]) continue;
      n++; let sp = 0; stack[sp++] = i; lab[i] = n;
      let x0 = W, y0 = H, x1 = 0, y1 = 0, px = 0;
      while (sp) {
        const p = stack[--sp], x = p % W, y = (p / W) | 0; px++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const q = ny * W + nx;
          if (mask[q] && !lab[q]) { lab[q] = n; stack[sp++] = q; }
        }
      }
      out.push({ x0, y0, x1, y1, px });
    }
    return out;
  }
  function mergeNear(comps, gap) {
    const c = comps.map(o => ({ ...o })), alive = c.map(() => true);
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < c.length; i++) if (alive[i]) for (let j = i + 1; j < c.length; j++) if (alive[j]) {
        const a = c[i], b = c[j];
        if (a.x0 - gap <= b.x1 && b.x0 - gap <= a.x1 && a.y0 - gap <= b.y1 && b.y0 - gap <= a.y1) {
          a.x0 = Math.min(a.x0, b.x0); a.y0 = Math.min(a.y0, b.y0); a.x1 = Math.max(a.x1, b.x1); a.y1 = Math.max(a.y1, b.y1); a.px += b.px;
          alive[j] = false; changed = true;
        }
      }
    }
    return c.filter((_, i) => alive[i]);
  }
  function symbolsForHue(C, W, H, hue, maxDim) {
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (C.sat[i] >= 89 && C.val[i] >= 77 && hueDist(C.hue[i], hue) <= 18) mask[i] = 1;
    }
    let comps = components(mask, W, H).filter(o => o.px >= 3);
    if (comps.length > 2500) return [];   // this colour is text or linework, not symbols
    comps = mergeNear(comps, Math.max(3, Math.round(maxDim * 0.006)));
    const minD = maxDim * 0.004;
    comps = comps.filter(o => Math.max(o.x1 - o.x0, o.y1 - o.y0) >= minD && o.px >= 20);
    if (!comps.length) return [];
    const ds = comps.map(o => Math.max(o.x1 - o.x0, o.y1 - o.y0)).sort((a, b) => a - b);
    const med = ds[ds.length >> 1];
    return comps
      .filter(o => { const d = Math.max(o.x1 - o.x0, o.y1 - o.y0); return d >= med * 0.5 && d <= med * 2; })
      .map(o => ({ x: (o.x0 + o.x1) / 2, y: (o.y0 + o.y1) / 2, d: Math.max(o.x1 - o.x0, o.y1 - o.y0) }));
  }

  /* ---- wall lines ---- */
  function lineRuns(dark, W, H, horiz, maxDim) {
    // 1) solid pieces (tiny gaps only)  2) bridge door openings between LONG pieces only,
    // so dash-dot grid lines (short dashes) never turn into walls  3) keep long results
    const minLen = maxDim * 0.12, joinLen = maxDim * 0.03, gapMax = Math.round(maxDim * 0.012), runs = [];
    const A = horiz ? H : W, B = horiz ? W : H;
    for (let a = 0; a < A; a++) {
      const pieces = [];
      let start = -1, last = -1;
      for (let b = 0; b < B; b++) {
        if (horiz ? dark[a * W + b] : dark[b * W + a]) {
          if (start < 0) start = b; else if (b - last > 3) { pieces.push([start, last]); start = b; }
          last = b;
        }
      }
      if (start >= 0) pieces.push([start, last]);
      let cur = null;
      for (const p of pieces) {
        if (p[1] - p[0] < joinLen) { if (cur) { if (cur[1] - cur[0] >= minLen) runs.push({ a, s: cur[0], e: cur[1] }); cur = null; } continue; }
        if (cur && p[0] - cur[1] <= gapMax) cur[1] = p[1];
        else { if (cur && cur[1] - cur[0] >= minLen) runs.push({ a, s: cur[0], e: cur[1] }); cur = [p[0], p[1]]; }
      }
      if (cur && cur[1] - cur[0] >= minLen) runs.push({ a, s: cur[0], e: cur[1] });
    }
    // merge neighbouring rows/cols that are the same drawn line
    runs.sort((p, q) => p.a - q.a);
    const lines = [], tol = Math.max(3, Math.round(maxDim * 0.002));
    for (const r of runs) {
      const hit = lines.find(l => r.a - l.aLast <= tol && Math.min(l.e, r.e) - Math.max(l.s, r.s) > 0.5 * Math.min(l.e - l.s, r.e - r.s));
      if (hit) { hit.aSum += r.a; hit.n++; hit.aLast = r.a; hit.s = Math.min(hit.s, r.s); hit.e = Math.max(hit.e, r.e); }
      else lines.push({ aSum: r.a, n: 1, aLast: r.a, s: r.s, e: r.e });
    }
    // fold together duplicates of the same line (double-drawn or split by thickness)
    const merged = [];
    lines.map(l => ({ a: l.aSum / l.n, s: l.s, e: l.e })).sort((p, q) => p.a - q.a).forEach(l => {
      const m = merged.find(o => Math.abs(o.a - l.a) <= tol * 2 && l.s <= o.e + gapMax && o.s <= l.e + gapMax);
      if (m) { const lenM = m.e - m.s, lenL = l.e - l.s; m.a = (m.a * lenM + l.a * lenL) / (lenM + lenL); m.s = Math.min(m.s, l.s); m.e = Math.max(m.e, l.e); }
      else merged.push({ ...l });
    });
    return merged.map(l => {
      const a = l.a;
      return horiz ? { x1: l.s, y1: a, x2: l.e, y2: a } : { x1: a, y1: l.s, x2: a, y2: l.e };
    });
  }

  function detect(canvas) {
    const W = canvas.width, H = canvas.height, maxDim = Math.max(W, H);
    const px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    const C = { hue: new Uint16Array(W * H), sat: new Uint8Array(W * H), val: new Uint8Array(W * H) };
    const dark = new Uint8Array(W * H), bins = new Array(24).fill(0);
    for (let i = 0, j = 0; i < W * H; i++, j += 4) {
      const r = px[j], g = px[j + 1], b = px[j + 2], a = px[j + 3];
      if (a < 128) { C.val[i] = 255; continue; }
      const [h, s, v] = rgbToHsv(r, g, b);
      C.hue[i] = Math.round(h) % 360; C.sat[i] = Math.round(s * 255); C.val[i] = Math.round(v * 255);
      if (s >= 0.35 && v >= 0.3) bins[Math.floor(h / 15) % 24]++;
      if (v < 0.45 && s < 0.35) dark[i] = 1;
    }
    // candidate symbol colours: hue peaks with enough ink
    const colors = [], used = new Array(24).fill(false), minPx = W * H * 0.00003;
    for (let k = 0; k < 4; k++) {
      let best = -1;
      for (let i = 0; i < 24; i++) if (!used[i] && bins[i] > minPx && (best < 0 || bins[i] > bins[best])) best = i;
      if (best < 0) break;
      [-1, 0, 1].forEach(o => used[(best + o + 24) % 24] = true);
      // weighted mean hue of the peak and its neighbours
      let sx = 0, sy = 0;
      [-1, 0, 1].forEach(o => { const i = (best + o + 24) % 24, ang = (i * 15 + 7.5) * Math.PI / 180; sx += Math.cos(ang) * bins[i]; sy += Math.sin(ang) * bins[i]; });
      const hue = (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360;
      const fans = symbolsForHue(C, W, H, hue, maxDim);
      if (fans.length) colors.push({ hue, hex: hueHex(hue), pixels: bins[best], fans });
    }
    colors.sort((a, b) => b.fans.length - a.fans.length || b.pixels - a.pixels);
    const hz = lineRuns(dark, W, H, true, maxDim), vt = lineRuns(dark, W, H, false, maxDim);
    // tidy corners: pull line ends that run a little past (or stop a little short of) a crossing wall onto it
    const snap = maxDim * 0.02;
    hz.forEach(h => vt.forEach(v => {
      if (h.y1 < Math.min(v.y1, v.y2) - snap || h.y1 > Math.max(v.y1, v.y2) + snap) return;
      if (Math.abs(h.x1 - v.x1) <= snap) h.x1 = v.x1;
      if (Math.abs(h.x2 - v.x1) <= snap) h.x2 = v.x1;
    }));
    vt.forEach(v => hz.forEach(h => {
      if (v.x1 < Math.min(h.x1, h.x2) - snap || v.x1 > Math.max(h.x1, h.x2) + snap) return;
      if (Math.abs(v.y1 - h.y1) <= snap) v.y1 = h.y1;
      if (Math.abs(v.y2 - h.y1) <= snap) v.y2 = h.y1;
    }));
    let walls = hz.concat(vt);
    const f = colors[0] && colors[0].fans;
    if (f && f.length >= 2) {   // drop title-block rules, underlines etc. far from the fans
      const xs = f.map(o => o.x), ys = f.map(o => o.y);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const m = Math.max(x1 - x0, y1 - y0) * 0.2 + maxDim * 0.02;
      walls = walls.filter(w => Math.max(w.x1, w.x2) >= x0 - m && Math.min(w.x1, w.x2) <= x1 + m && Math.max(w.y1, w.y2) >= y0 - m && Math.min(w.y1, w.y2) <= y1 + m);
    }
    LAB = STACK = null;
    return { colors, walls, w: W, h: H };
  }
  function hueHex(h) {
    const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (1 - 0.85 * Math.max(0, Math.min(k, 4 - k, 1)))); };
    return '#' + [f(5), f(3), f(1)].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  /* ---- drawing scale from PDF text ---- */
  function findScale(text) {
    const t = String(text).replace(/[“”″]/g, '"').replace(/[‘’′]/g, "'");
    const re = /(\d+(?:\s*\/\s*\d+)?|\d+\s+\d+\s*\/\s*\d+)\s*"\s*=\s*(\d+(?:\.\d+)?)\s*'(?:\s*-?\s*(\d+(?:\.\d+)?)\s*")?/g;
    const seen = {};
    let m;
    while ((m = re.exec(t))) {
      const inch = frac(m[1]), feet = parseFloat(m[2]) + (m[3] ? parseFloat(m[3]) / 12 : 0);
      if (!(inch > 0) || !(feet > 0)) continue;
      const key = (feet / inch).toFixed(4);
      (seen[key] = seen[key] || { label: m[0].replace(/\s+/g, ' ').trim(), feetPerInch: feet / inch, n: 0 }).n++;
    }
    const list = Object.values(seen).sort((a, b) => b.n - a.n);
    return list.length ? { label: list[0].label, feetPerInch: list[0].feetPerInch, others: list.length - 1 } : null;
  }
  function frac(s) {
    s = s.trim();
    const mixed = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
    if (mixed) return +mixed[1] + mixed[2] / mixed[3];
    const f = s.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (f) return f[1] / f[2];
    return parseFloat(s);
  }

  window.FGPrint = { detect, findScale };
})();
