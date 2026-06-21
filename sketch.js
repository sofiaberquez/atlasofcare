// ── COLOURS ────────────────────────────────────────────────────────────────
const C_TERRA  = [196,  98,  45];
const C_GREEN  = [ 45,  90,  61];
const C_COBALT = [ 43,  74, 143];
const C_PINK   = [232, 160, 176];
const C_BONE   = [240, 234, 214];

// ── POEM STATE ─────────────────────────────────────────────────────────────
let scrollY   = 0;
const FONT_SZ = 12;
const LINE_H  = FONT_SZ * 1.7;
const REPEAT  = 6;
let charPositions = [];

// ── GLOBE STATE ────────────────────────────────────────────────────────────
let globeAngle = 0;
let R;
let hoveredPin = null;
let p5instance; // reference to build the poem from ui.js

// Precompute sphere point positions (lat/lon grid in 3D)
let spherePoints = [];

function buildSpherePoints(p) {
  spherePoints = [];
  const latSteps = 60;
  const lonSteps = 120;
  for (let i = 0; i <= latSteps; i++) {
    for (let j = 0; j < lonSteps; j++) {
      const lat = p.map(i, 0, latSteps, -p.HALF_PI, p.HALF_PI);
      const lon = p.map(j, 0, lonSteps, 0, p.TWO_PI);
      const x = p.cos(lat) * p.cos(lon);
      const y = p.sin(lat);
      const z = p.cos(lat) * p.sin(lon);
      spherePoints.push({ x, y, z });
    }
  }
}

function buildCharPositions(p) {
  charPositions = [];
  const repeated = [];
  for (let r = 0; r < REPEAT; r++) repeated.push(...poemLines);

  p.textSize(FONT_SZ);
  p.textFont('Helvetica');

  repeated.forEach((line, i) => {
    const lineW  = p.textWidth(line);
    const xStart = (p.width - lineW) / 2;
    const y      = i * LINE_H;

    let cx = xStart;
    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      charPositions.push({ x: cx, y, ch });
      cx += p.textWidth(ch);
    }
  });
}

// Call ui.js after loading poemLines from Supabase
function rebuildPoem() {
  if (p5instance) buildCharPositions(p5instance);
}

// ── SKETCH ─────────────────────────────────────────────────────────────────
new p5(function(p) {
  p5instance = p;

  p.setup = function() {
    const cnv = p.createCanvas(window.innerWidth, window.innerHeight);
    cnv.parent('p5-canvas');
    p.cursor(p.CROSS);
    p.textFont('Helvetica');
    p.textSize(FONT_SZ);
    R = Math.min(p.width, p.height) * 0.22;
    buildCharPositions(p);
    buildSpherePoints(p);
  };

  p.windowResized = function() {
    p.resizeCanvas(window.innerWidth, window.innerHeight);
    R = Math.min(p.width, p.height) * 0.22;
    buildCharPositions(p);
    buildSpherePoints(p);
  };

  p.draw = function() {
    p.clear();

    const cx = p.width  / 2;
    const cy = p.height / 2;
    const mx = p.mouseX;
    const my = p.mouseY;

    const centerDist = p.dist(mx, my, cx, cy);
    const maxDist    = p.dist(0, 0, cx, cy);

    const jiggle    = p.map(centerDist, 0, maxDist * 0.55, 14, 0.2, true);
    const alphaText = p.map(centerDist, 0, maxDist * 0.45, 20, 160, true);

    // Scroll poem
    scrollY -= 0.6;
    const singleH = poemLines.length * LINE_H;
    if (Math.abs(scrollY) > singleH * (REPEAT / 2)) scrollY = 0;

    // ── POEM CHARACTERS ──
    p.noStroke();
    p.textSize(FONT_SZ);
    p.textFont('Helvetica');
    p.fill(C_BONE[0], C_BONE[1], C_BONE[2], alphaText);

    charPositions.forEach(({ x, y, ch }) => {
      const sx = x + (jiggle > 0.5 ? jiggle * p.randomGaussian() : 0);
      const sy = y + scrollY + (jiggle > 0.5 ? jiggle * p.randomGaussian() : 0);

      const dx = sx - cx;
      const dy = sy - cy;
      if (Math.sqrt(dx * dx + dy * dy) < R * 1.1) return;
      if (sy < -LINE_H || sy > p.height + LINE_H) return;

      p.text(ch, sx, sy);
    });

    // ── POINT CLOUD GLOBE ──
    p.push();
    p.translate(cx, cy);
    globeAngle += 0.003;

    p.noStroke();
    p.fill(8, 8, 15, 160);
    p.circle(0, 0, R * 2);

    spherePoints.forEach(pt => {
      const cosA = Math.cos(globeAngle);
      const sinA = Math.sin(globeAngle);
      const rx   = pt.x * cosA - pt.z * sinA;
      const ry   = pt.y;
      const rz   = pt.x * sinA + pt.z * cosA;

      const px = rx * R;
      const py = -ry * R;

      const depth = (rz + 1) / 2;
      const alpha = p.map(depth, 0, 1, 8, 130);
      const size  = p.map(depth, 0, 1, 0.6, 2.2);

      const r = p.lerp(C_COBALT[0], C_BONE[0], depth * 0.6);
      const g = p.lerp(C_COBALT[1], C_BONE[1], depth * 0.6);
      const b = p.lerp(C_COBALT[2], C_BONE[2], depth * 0.6);

      p.noStroke();
      p.fill(r, g, b, alpha);
      p.circle(px, py, size);
    });

    p.noFill();
    p.stroke(C_BONE[0], C_BONE[1], C_BONE[2], 35);
    p.strokeWeight(1);
    p.circle(0, 0, R * 2);

    // ── PINS ──
    hoveredPin = null;
    submissions.forEach((sub, idx) => {
      const phi   = p.HALF_PI - p.radians(sub.lat);
      const theta = p.radians(sub.lon) + globeAngle;

      const x3 = Math.sin(phi) * Math.cos(theta);
      const y3 = -Math.cos(phi);
      const z3 = Math.sin(phi) * Math.sin(theta);

      if (z3 < 0) return;

      const px    = x3 * R;
      const py    = y3 * R;
      const depth = (z3 + 1) / 2;
      const pulse = 0.75 + 0.25 * Math.sin(p.millis() * 0.002 + idx * 1.7);

      p.noStroke();
      p.fill(C_PINK[0], C_PINK[1], C_PINK[2], 50 * pulse * depth);
      p.circle(px, py, R * 0.10 * pulse * 1.8);

      p.fill(C_TERRA[0], C_TERRA[1], C_TERRA[2], 230);
      p.circle(px, py, R * 0.055);

      const hmx = mx - cx;
      const hmy = my - cy;
      if (Math.hypot(hmx - px, hmy - py) < 14) {
        hoveredPin = { sub, sx: mx, sy: my };
      }
    });

    p.pop();

    // ── TOOLTIP ──
    const tooltip = document.getElementById('pin-tooltip');
    if (hoveredPin) {
      tooltip.style.left = hoveredPin.sx + 'px';
      tooltip.style.top  = hoveredPin.sy + 'px';
      document.getElementById('tt-city').textContent = hoveredPin.sub.city;
      document.getElementById('tt-text').textContent = hoveredPin.sub.text;
      tooltip.classList.add('visible');
    } else {
      tooltip.classList.remove('visible');
    }
  };

});