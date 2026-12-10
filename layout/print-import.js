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
      out.push({ x0, y0, x1, y1, px, big: { x0, y0, x1, y1, px } });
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
          if (b.big.px > a.big.px) a.big = b.big;   // the symbol itself, not the label merged next to it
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
    // fan symbols are about as wide as tall and solid in the middle (spokes or blades meet there);
    // number boxes are hollow, text like "105ft" is long and thin, dimension lines are thin
    const looksLikeFan = b => { const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1; return Math.max(w, h) / Math.min(w, h) <= 1.6 && centerFill(mask, W, b) >= 0.12; };
    comps = comps.filter(o => {
      if (looksLikeFan(o.big)) return true;            // the symbol alone (a label may sit next to it)
      if (looksLikeFan(o)) { o.big = { x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1, px: o.px }; return true; }  // symbol drawn in pieces
      return false;
    });
    if (!comps.length) return [];
    const dim = o => Math.max(o.big.x1 - o.big.x0, o.big.y1 - o.big.y0) + 1;
    const ds = comps.map(dim).sort((a, b) => a - b);
    const med = ds[ds.length >> 1];
    return comps
      .filter(o => { const d = dim(o); return d >= med * 0.5 && d <= med * 2; })
      .map(o => ({ x: (o.big.x0 + o.big.x1) / 2, y: (o.big.y0 + o.big.y1) / 2, d: dim(o) }));
  }
  function centerFill(mask, W, b) {
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, r = Math.max(1.5, Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.18);
    let n = 0, hit = 0;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      n++; if (mask[y * W + x]) hit++;
    }
    return n ? hit / n : 0;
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

  function colorGroups(C, W, H, bins) {
    const maxDim = Math.max(W, H);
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
    return colors.sort((a, b) => b.fans.length - a.fans.length || b.pixels - a.pixels);
  }

  function detect(canvas) {
    const W = canvas.width, H = canvas.height, maxDim = Math.max(W, H);
    const px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    const C = { hue: new Uint16Array(W * H), sat: new Uint8Array(W * H), val: new Uint8Array(W * H) };
    const dark = new Uint8Array(W * H), gray = new Uint8Array(W * H), bins = new Array(24).fill(0);
    for (let i = 0, j = 0; i < W * H; i++, j += 4) {
      const r = px[j], g = px[j + 1], b = px[j + 2], a = px[j + 3];
      if (a < 128) { C.val[i] = 255; continue; }
      const [h, s, v] = rgbToHsv(r, g, b);
      C.hue[i] = Math.round(h) % 360; C.sat[i] = Math.round(s * 255); C.val[i] = Math.round(v * 255);
      if (s >= 0.35 && v >= 0.3) bins[Math.floor(h / 15) % 24]++;
      if (v < 0.45 && s < 0.35) dark[i] = 1;
      if (v < 0.75 && s < 0.18) gray[i] = 1;
    }
    const nativeColors = colorGroups(C, W, H, bins);
    let colors = nativeColors;
    // Thin CAD strokes can break into separate islands at the full PDF raster
    // size. Normalize the symbol pass only; keep the full-size wall geometry.
    if (maxDim > 1700) {
      const k = 1664 / maxDim;
      const cv = document.createElement('canvas');
      cv.width = Math.round(W * k); cv.height = Math.round(H * k);
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(canvas, 0, 0, cv.width, cv.height);
      const fine = g.getImageData(0, 0, cv.width, cv.height).data;
      const count = cv.width * cv.height;
      const small = { hue: new Uint16Array(count), sat: new Uint8Array(count), val: new Uint8Array(count) };
      const smallBins = new Array(24).fill(0);
      for (let i = 0, j = 0; i < count; i++, j += 4) {
        const [h, s, v] = rgbToHsv(fine[j], fine[j + 1], fine[j + 2]);
        small.hue[i] = Math.round(h) % 360; small.sat[i] = Math.round(s * 255); small.val[i] = Math.round(v * 255);
        if (s >= 0.35 && v >= 0.3) smallBins[Math.floor(h / 15) % 24]++;
      }
      const xScale = W / cv.width, yScale = H / cv.height;
      const repeated = colorGroups(small, cv.width, cv.height, smallBins)
        .filter(c => c.fans.length >= 3)
        .map(c => ({ ...c, fans: c.fans.map(f => ({ x: (f.x + .5) * xScale - .5, y: (f.y + .5) * yScale - .5, d: f.d / k })) }));
      // Use the normalized centers when it found at least as many repeated
      // symbols in that color. Keep native detections for very small marks.
      colors = nativeColors.map(c => {
        const match = repeated.find(r => hueDist(r.hue, c.hue) <= 18);
        return match && match.fans.length >= c.fans.length ? match : c;
      });
      colors.push(...repeated.filter(r => !nativeColors.some(c => hueDist(r.hue, c.hue) <= 18)));
      colors.sort((a, b) => b.fans.length - a.fans.length || b.pixels - a.pixels);
    }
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
    // building outline: the rectangle of long lines that holds the most fan symbols (smallest one wins a tie),
    // so dimension lines outside the building and the legend under it are left out
    const all = colors.flatMap(c => c.fans);
    const building = findBuilding(lineRuns(gray, W, H, true, maxDim), lineRuns(gray, W, H, false, maxDim), all, maxDim);
    if (building) {
      const inB = (x, y, m) => x >= building.x0 - m && x <= building.x1 + m && y >= building.y0 - m && y <= building.y1 + m;
      colors.forEach(c => { c.fans = c.fans.filter(f => inB(f.x, f.y, 0)); });
      for (let i = colors.length - 1; i >= 0; i--) if (!colors[i].fans.length) colors.splice(i, 1);
      colors.sort((a, b) => b.fans.length - a.fans.length || b.pixels - a.pixels);
      const tol = maxDim * 0.01;
      const edge = w => (Math.abs(w.x1 - w.x2) < 1 && (Math.abs(w.x1 - building.x0) < tol || Math.abs(w.x1 - building.x1) < tol)) ||
                        (Math.abs(w.y1 - w.y2) < 1 && (Math.abs(w.y1 - building.y0) < tol || Math.abs(w.y1 - building.y1) < tol));
      const inner = walls.filter(w => !edge(w) && inB(w.x1, w.y1, tol) && inB(w.x2, w.y2, tol));
      walls = [
        { x1: building.x0, y1: building.y0, x2: building.x1, y2: building.y0, shell: true },
        { x1: building.x1, y1: building.y0, x2: building.x1, y2: building.y1, shell: true },
        { x1: building.x1, y1: building.y1, x2: building.x0, y2: building.y1, shell: true },
        { x1: building.x0, y1: building.y1, x2: building.x0, y2: building.y0, shell: true }
      ].concat(inner);
    }
    // typical fan-to-fan spacing along a row, for scaling when the building size isn't known
    const pts = (colors[0] ? colors.flatMap(c => c.fans) : []);
    let spacing = null;
    if (pts.length > 1) {
      const md = pts.map(f => f.d).sort((a, b) => a - b)[pts.length >> 1], gaps = [];
      pts.forEach(a => { let best = null; pts.forEach(b => { if (b === a || Math.abs(b.y - a.y) > md * 0.6 || b.x <= a.x) return; const g = b.x - a.x; if (!best || g < best) best = g; }); if (best) gaps.push(best); });
      if (gaps.length) spacing = gaps.sort((a, b) => a - b)[gaps.length >> 1];
    }
    LAB = STACK = null;
    const lines = lineRuns(gray, W, H, true, maxDim).concat(lineRuns(gray, W, H, false, maxDim));   // gray + black, for the building box guess
    return { colors, walls, lines, building, spacing, w: W, h: H };
  }
  function findBuilding(hz, vt, fans, maxDim) {
    if (fans.length < 2) return null;
    const minLen = maxDim * 0.2, covers = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) >= (b1 - b0) * 0.85;
    const H_ = hz.filter(l => l.x2 - l.x1 >= minLen).sort((a, b) => (b.x2 - b.x1) - (a.x2 - a.x1)).slice(0, 24);
    const V_ = vt.filter(l => l.y2 - l.y1 >= minLen).sort((a, b) => (b.y2 - b.y1) - (a.y2 - a.y1)).slice(0, 24);
    let best = null;
    for (let i = 0; i < V_.length; i++) for (let j = 0; j < V_.length; j++) {
      const L = V_[i], R = V_[j]; if (R.x1 - L.x1 < minLen) continue;
      for (let a = 0; a < H_.length; a++) for (let b = 0; b < H_.length; b++) {
        const T = H_[a], B = H_[b]; if (B.y1 - T.y1 < minLen * 0.5) continue;
        const x0 = L.x1, x1 = R.x1, y0 = T.y1, y1 = B.y1;
        if (!covers(T.x1, T.x2, x0, x1) || !covers(B.x1, B.x2, x0, x1) || !covers(L.y1, L.y2, y0, y1) || !covers(R.y1, R.y2, y0, y1)) continue;
        const n = fans.filter(f => f.x > x0 && f.x < x1 && f.y > y0 && f.y < y1).length, area = (x1 - x0) * (y1 - y0);
        if (n >= 2 && (!best || n > best.n || (n === best.n && area < best.area))) best = { x0, y0, x1, y1, n, area };
      }
    }
    return best && { x0: best.x0, y0: best.y0, x1: best.x1, y1: best.y1 };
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


  /* ---- tap one symbol, find the rest (black-and-white prints) ---- */
  const MCACHE = new WeakMap();
  function inkOf(canvas) {
    let c = MCACHE.get(canvas); if (c) return c;
    const maxDim = Math.max(canvas.width, canvas.height), f = Math.min(1, 1800 / maxDim);
    const W = Math.max(1, Math.round(canvas.width * f)), H = Math.max(1, Math.round(canvas.height * f));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(canvas, 0, 0, W, H);
    const px = g.getImageData(0, 0, W, H).data, ink = new Uint8Array(W * H);
    for (let i = 0, j = 0; i < W * H; i++, j += 4) { const l = 0.3 * px[j] + 0.59 * px[j + 1] + 0.11 * px[j + 2]; if (l < 200) ink[i] = 1; }   // thin CAD lines in a JPEG come out light gray
    const near = new Uint8Array(W * H);      // ink grown by 1 px: tolerance for thin, blurry lines
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!ink[y * W + x]) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) near[Y * W + X] = 1; } }
    c = { W, H, f, ink, near, px, colorMasks: new Map() }; MCACHE.set(canvas, c); return c;
  }
  // grow a square around the tap until its edge is nearly clear of ink: that square is the symbol
  function symbolBox(M, cx, cy) {
    const { W, H, ink } = M, maxR = Math.round(Math.max(W, H) * 0.06);
    let best = null;
    for (let r = 4; r <= maxR; r++) {
      let n = 0, hit = 0, inside = 0;
      for (let k = -r; k <= r; k++) for (const [x, y] of [[cx + k, cy - r], [cx + k, cy + r], [cx - r, cy + k], [cx + r, cy + k]]) { n++; if (x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x]) hit++; }
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x]) inside++;
      if (inside >= 12 && hit / n < 0.08) { best = r; break; }
    }
    return best || Math.round(Math.max(W, H) * 0.02);
  }
  function rotPts(pts, a) { const c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [Math.round(x * c - y * s), Math.round(x * s + y * c)]); }
  // If the selected symbol has colored ink, fingerprint that ink alone.
  // Nearby gray ceiling-grid lines and equipment text are not part of the fan.
  function symbolColor(M, cx, cy) {
    const { W, H, px } = M, bins = new Float64Array(24), counts = new Uint16Array(24);
    const r = Math.max(6, Math.min(12, Math.round(Math.max(W, H) * .005)));
    let total = 0;
    for (let y = Math.max(0,cy-r); y <= Math.min(H-1,cy+r); y++)
      for (let x = Math.max(0,cx-r); x <= Math.min(W-1,cx+r); x++) {
        const j = 4*(y*W+x), [h,s,v] = rgbToHsv(px[j], px[j+1], px[j+2]);
        if (s < .28 || v < .25) continue;
        const bin = Math.floor(h / 15) % 24;
        bins[bin] += s / (1 + Math.hypot(x-cx,y-cy)); counts[bin]++; total++;
      }
    if (total < 8) return M;
    let i = 0;
    for (let j = 1; j < 24; j++) if (bins[j] > bins[i]) i = j;
    if (counts[i] + counts[(i+1)%24] + counts[(i+23)%24] < total*.65) return M;
    if (M.colorMasks.has(i)) return M.colorMasks.get(i);
    const hue = i*15+7.5, ink = new Uint8Array(W*H), near = new Uint8Array(W*H);
    for (let p = 0, j = 0; p < ink.length; p++, j+=4) {
      if (Math.max(px[j],px[j+1],px[j+2])-Math.min(px[j],px[j+1],px[j+2]) < 22) continue;
      const [h,s,v] = rgbToHsv(px[j], px[j+1], px[j+2]);
      if (s >= .24 && v >= .25 && hueDist(h,hue) <= 22) ink[p] = 1;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!ink[y*W+x]) continue;
      for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) {
        const X=x+dx,Y=y+dy; if (X>=0&&X<W&&Y>=0&&Y<H) near[Y*W+X]=1;
      }
    }
    const c = { W,H,f:M.f,ink,near };
    M.colorMasks.clear(); M.colorMasks.set(i,c);
    return c;
  }
  function matchSymbol(canvas, tx, ty) {
    const mono = inkOf(canvas);
    const M = symbolColor(mono, Math.round(tx * mono.f), Math.round(ty * mono.f));
    const { W, H, f, ink, near } = M;
    let cx = Math.round(tx * f), cy = Math.round(ty * f);
    // grow from the tap itself (tapping inside an open square takes the square);
    // only if that finds nothing, snap to the nearest ink so a near-miss still picks the symbol
    let bestD = 1e9, sx = cx, sy = cy;
    let near0 = 0; for (let y = cy - 12; y <= cy + 12; y++) for (let x = cx - 12; x <= cx + 12; x++) if (x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x]) near0++;
    if (near0) bestD = 0; else
    for (let y = cy - 12; y <= cy + 12; y++) for (let x = cx - 12; x <= cx + 12; x++) if (x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x]) { const d = (x - cx) ** 2 + (y - cy) ** 2; if (d < bestD) { bestD = d; sx = x; sy = y; } }
    if (bestD === 1e9) return { hits: [], size: 0 };
    if (!bestD) { sx = cx; sy = cy; }
    let r = symbolBox(M, sx, sy);
    // centre the box on the symbol's ink
    let mx = 0, my = 0, n = 0;
    for (let y = sy - r; y <= sy + r; y++) for (let x = sx - r; x <= sx + r; x++) if (x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x]) { mx += x; my += y; n++; }
    cx = Math.round(mx / n); cy = Math.round(my / n); r = symbolBox(M, cx, cy);
    const on = [], off = [];
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const X = cx + x, Y = cy + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      if (ink[Y * W + X]) on.push([x, y]); else if (!near[Y * W + X] && (x + y) % 2 === 0) off.push([x, y]);
    }
    if (on.length < 8) return { hits: [], size: 0 };
    // up to ~400 ink points and ~400 blank points keep it quick on a phone
    const thin = (a, m) => a.length <= m ? a : a.filter((_, i) => i % Math.ceil(a.length / m) === 0);
    const ON = thin(on, 400), OFF = thin(off, 400);
    const angles = []; for (let k = 0; k < 8; k++) angles.push(k * Math.PI / 8);
    const scoreAt = (onP, offP, X, Y, cut) => {
      let h = 0, miss = 0; const lim = onP.length * (1 - cut);
      for (const [dx, dy] of onP) { const x = X + dx, y = Y + dy; if (x >= 0 && y >= 0 && x < W && y < H && near[y * W + x]) h++; else if (++miss > lim) return -1; }
      let bad = 0; for (const [dx, dy] of offP) { const x = X + dx, y = Y + dy; if (x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x]) bad++; }
      return h / onP.length - 0.8 * bad / Math.max(1, offP.length);
    };
    const CUT = 0.72, found = [];
    for (const a of angles) {
      const onP = rotPts(ON, a), offP = rotPts(OFF, a);
      // anchor: the template ink point nearest the middle; only spots where that point has ink can match
      let ai = 0, ad = 1e9; onP.forEach(([x, y], i) => { const d = x * x + y * y; if (d < ad) { ad = d; ai = i; } });
      const [ax, ay] = onP[ai];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {   // symbols near the sheet edge count too
        if (!ink[y * W + x]) continue;
        const X = x - ax, Y = y - ay, sc = scoreAt(onP, offP, X, Y, CUT);
        if (sc >= CUT) found.push({ x: X, y: Y, s: sc, a });
      }
    }
    // keep the best match in each spot
    found.sort((p, q) => q.s - p.s);
    const keep = [], rr = r * 1.2;
    for (const p of found) if (!keep.some(k => (k.x - p.x) ** 2 + (k.y - p.y) ** 2 < rr * rr)) keep.push(p);
    return { size: (2 * r + 1) / f, hits: keep.map(p => ({ x: p.x / f, y: p.y / f, d: (2 * r + 1) / f, s: +p.s.toFixed(2), rot: Math.round(p.a * 180 / Math.PI) })) };
  }

  window.FGPrint = { detect, findScale, matchSymbol };
})();
