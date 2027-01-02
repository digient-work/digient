import { type Brush, dot, glow, noise, polygon, ridge, sky, tau, view } from "./effect-art";

export function drawSound(c: Brush, t: number) {
  const w = view(c);
  const ink = c.createLinearGradient(0, 0, w, 0);
  ["#04dabc", "#05b9ff", "#7650ff", "#ff36c2", "#ff9459"].forEach((color, i) => ink.addColorStop(i / 4, color));
  const beat = .7 + .3 * Math.sin(t * 3.8);
  glow(c, w * .35, 302, 220, "#00caff55");
  glow(c, w * .67, 302, 210, "#e433ff50");
  c.strokeStyle = ink;
  c.lineCap = "round";
  // Mirrored spectrum behind a twisting bundle of phase-shifted traces.
  for (let x = 0; x < w; x += 6) {
    const u = x / w;
    const envelope = Math.sin(Math.PI * u) * (.52 + .48 * Math.cos(u * 17 - t * 2));
    const height = 2 + (35 + 135 * beat) * envelope * (.65 + .35 * Math.sin(t * 7 + x));
    c.globalAlpha = .32;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, 300 - height);
    c.lineTo(x, 300 + height);
    c.stroke();
  }
  for (let i = -14; i <= 14; i++) {
    const p = i / 14;
    c.beginPath();
    for (let j = 0; j <= 220; j++) {
      const u = j / 220;
      const phase = 17 * u - t * 2.2 + p * 1.6;
      const envelope = Math.sin(Math.PI * u) * (90 + 75 * beat);
      const y = Math.sin(phase) * Math.cos(5 * u + t + p) + .18 * Math.sin(phase * 2.2 + t);
      c.lineTo(u * w, 300 + y * envelope);
    }
    c.globalAlpha = i === 0 ? 1 : .48;
    c.lineWidth = i === 0 ? 3.2 : 1.2;
    c.stroke();
  }
}

export function drawCyber(c: Brush, t: number) {
  const w = view(c);
  const cx = w / 2;
  sky(c, w, "#090932", "#42208b", "#ec387d", "#301463", "#030722");
  glow(c, cx, 230, 230, "#ff6365");
  for (let i = 0; i < 100; i++) dot(c, w * noise(i), noise(i + 300) * 220, noise(i + 80), "#d2dfff");
  const sun = c.createLinearGradient(0, 104, 0, 338);
  sun.addColorStop(0, "#fff49b");
  sun.addColorStop(.5, "#ff8746");
  sun.addColorStop(1, "#ff167d");
  c.fillStyle = sun;
  for (let y = -116; y < 116; y += 8) {
    const a = Math.sqrt(116 ** 2 - y ** 2);
    c.fillRect(cx - a, 220 + y, 2 * a, Math.min(8, 6 - y / 24));
  }
  for (let layer = 0; layer < 3; layer++) {
    const step = 16 + layer * 13;
    for (let i = 0; i * step < w; i++) {
      const x = i * step;
      const depth = Math.min(1, Math.abs(x + step / 2 - cx) / (w * .38));
      const h = 18 + (32 + depth * (162 + layer * 62)) * noise(271 * layer + i);
      const neon = i % 3 ? "#16f5ff" : "#ff38bb";
      c.fillStyle = ["#672188", "#291454", "#0b0c30"][layer];
      c.fillRect(x, 365 - h, step, h);
      c.fillStyle = neon;
      c.fillRect(x, 365 - h, 1.6, h);
      c.fillRect(x, 365 - h, step * .78, 1.3);
      if (h > 142) {
        c.fillRect(x + 5, 337 - h, 1, 28);
        dot(c, x + 5, 337 - h, 2, "#fff0cd");
      }
      for (let j = 0; j < step / 7 - 1; j++) {
        for (let k = 0; k < (h - 10) / 9; k++) {
          if (Math.sin(4 * i + j * 27 + k * 73 + t * .6) > .38) c.fillRect(x + j * 7 + 4, 370 - h + k * 9, 3, 2);
        }
      }
    }
  }
  c.fillStyle = "#09072bcc";
  c.fillRect(0, 365, w, 235);
  c.strokeStyle = "#34daff";
  c.lineWidth = 1.3;
  c.beginPath();
  for (let x = -w; x < w * 2; x += 82) {
    c.moveTo(cx + (x - cx) * .04, 365);
    c.lineTo(x, 600);
  }
  for (let i = 0; i < 14; i++) {
    const y = 365 + 235 * ((i + (t * 1.5) % 1) / 14) ** 2;
    c.moveTo(0, y);
    c.lineTo(w, y);
  }
  c.stroke();
  glow(c, cx, 370, 154, "#ff2589bb");
  for (let i = 0; i < 70; i++) {
    c.fillStyle = "#92eeff88";
    c.fillRect(noise(i) * w, (noise(i + 12) * 600 + t * (80 + i)) % 600, 1, 5 + i % 9);
  }
}

export function drawDream(c: Brush, t: number, seed: number) {
  const w = view(c);
  // Each splatter has a fixed contour and satellites for its entire lifetime.
  for (let i = 0; i < 9; i++) {
    const clock = t / 9 + i / 9;
    const age = clock % 1;
    const key = seed + 173 * (i + 9 * Math.floor(clock));
    const x = noise(key) * w, y = noise(key + 1) * 600;
    const hue = noise(key + 2) * 360;
    const size = (110 + 124 * noise(key + 3)) * (1 - Math.exp(-13 * age)) * (1 + .28 * age);
    c.globalAlpha = Math.min(1, age * 18, (1 - age) * 3);
    glow(c, x, y, 1.65 * size, `hsla(${hue},95%,54%,.74)`);
    for (let layer = 0; layer < 6; layer++) {
      c.beginPath();
      for (let j = 0; j < 160; j++) {
        const a = j * tau / 160;
        const r = size * (.94 - layer * .086 + .12 * Math.sin(a * 5 + key + age * 3)
          + .09 * Math.sin(a * 9 - age * 4 + layer * .14) + .055 * Math.sin(a * 21 + key) + .13 * noise(j + key) ** 6);
        c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
      }
      c.fillStyle = `hsla(${hue + layer * 7},96%,52%,.21)`;
      c.fill();
    }
    // Narrow jets stretch into beads as the wet edge spreads.
    for (let j = 0; j < 12; j++) {
      const a = noise(key + j + 65) * tau;
      const dx = size * Math.cos(a), dy = size * Math.sin(a);
      const reach = .85 + noise(key - 39 - j) * .87;
      const color = `hsla(${hue},96%,48%,.65)`;
      polygon(c, color, x+.63*dx-.05*dy,y+.63*dy+.05*dx,
        x+reach*dx,y+reach*dy, x+.63*dx+.05*dy,y+.63*dy-.05*dx);
      dot(c, x+reach*dx, y+reach*dy, size*.018, color);
    }
    for (let j = 0; j < 48; j++) {
      const a = j * 2.4, r = size * (.92 + noise(key + j) * .65);
      dot(c, x + r * Math.cos(a), y + r * Math.sin(a), size * (.005 + .037 * noise(key - j) ** 4), `hsla(${hue},92%,50%,.72)`);
    }
  }
}

export function drawSnow(c: Brush, t: number) {
  const w = view(c);
  sky(c, w, "#204378", "#739ece", "#d1edff");
  glow(c, .74 * w, 131, 115, "#ffffffbd");
  dot(c, .74 * w, 131, 39, "#edfcff");
  ridge(c, w, 395, 85, "#accee8");
  ridge(c, w, 455, 58, "#5277a0");
  ridge(c, w, 526, 38, "#d5edfa");
  for (let i = 0; i < w * .46; i++) {
    const z = noise(i), size = .8 + 4 * z ** 4;
    const y = (noise(i + 517) * 640 + t * (14 + z * 50)) % 640 - 20;
    const x = (noise(i + 1057) * (w + 80) + t * 9) % (w + 80) - 40 + Math.sin(t * .84 + i) * 19;
    c.globalAlpha = .42 + .58 * z;
    if (size < 3.8) dot(c, x, y, size, "#fff");
    else {
      c.beginPath();
      for (let j = 0; j < 6; j++) {
        const a = j * tau / 6 + t * .48;
        const dx = size * Math.cos(a), dy = size * Math.sin(a);
        c.moveTo(x, y);
        c.lineTo(x + dx * 2, y + dy * 2);
        for (const side of [-1, 1]) {
          c.moveTo(x + dx, y + dy);
          c.lineTo(x + 1.47 * dx - side * dy * .55, y + 1.47 * dy + side * dx * .55);
        }
      }
      c.strokeStyle = "#fff";
      c.lineWidth = 1.55;
      c.stroke();
    }
  }
}

export function drawFlight(c: Brush, t: number) {
  const w = view(c);
  sky(c, w, "#2169bf", "#76c9fa", "#ffdbac", "#6286ae", "#163f6a");
  c.translate(w / 2, 258 + 9 * Math.sin(t * .65));
  c.rotate(.055 * Math.sin(t * .42));
  const sunX = .16 * w - 30 * Math.sin(t * .45);
  glow(c, sunX, -72, 163, "#fff7d9");
  dot(c, sunX, -72, 30, "#fffbda");
  // Project strips of terrain into a forward-moving camera. The river
  // and peaks share world coordinates so they stay aligned during banking.
  const focal = 355, camera = t * 2.4;
  const bank = 1.8 * Math.sin(camera * .35) + .32 * Math.sin(t * .45);
  const point = (x: number, z: number): [number, number] => {
    const scale = focal / (z - camera);
    const river = 1.8 * Math.sin(z * .35);
    const hill = Math.max(0, Math.abs(x) - .5) * (.38 + .19 * Math.sin(z * .8 + x * .55) + .09 * Math.cos(x * 3));
    return [(x + river - bank) * scale, (3.3 - Math.min(4.5, hill)) * scale];
  };
  const reach = Math.min(80, Math.ceil(w / 35) + 6);
  for (let z = Math.floor(camera) + 64; z > camera + .75; z--) {
    const edge = Math.min(reach, Math.ceil((z - camera + 1) * (w + 80) / (2 * focal)) + 4);
    let a = point(-edge, z), d = point(-edge, z + 1);
    for (let x = -edge; x < edge; x++) {
      const water = x === -1 || x === 0;
      const b = point(x + 1, z), e = point(x + 1, z + 1);
      const color = water ? "#67d7f6" : `hsl(${167 + 38 * noise(x + z)},42%,${32 + 24 * noise(z * 8 + x)}%)`;
      polygon(c, color, ...a, ...b, ...e, ...d);
      if (!water) polygon(c, "#12205933", ...a, ...e, ...d);
      a = b;
      d = e;
    }
  }
  const haze = c.createLinearGradient(0,-40,0,158);
  haze.addColorStop(0,"#ffe5c500");
  haze.addColorStop(.27,"#ffe5c5ed");
  haze.addColorStop(1,"#ffe5c500");
  c.fillStyle = haze;
  c.fillRect(-w,-40,w*2,198);
  // Clouds expand and pass to either side as the camera approaches.
  for (let i = 0; i < 36; i++) {
    const depth = 35 - (camera + noise(i) * 35) % 35;
    if (depth < .3) continue;
    const s = focal / depth;
    const x = ((i % 2 ? 1 : -1) * (2 + 16 * noise(i + 42)) - Math.sin(t * .45)) * s;
    const y = (noise(i + 144) * 7 - 4) * s;
    if (Math.abs(x) > w / 2 + 4 * s || Math.abs(y) > 400 + 3 * s) continue;
    c.globalAlpha = Math.min(.71, (35 - depth) * .25, (depth - .3) * .55);
    for (let j = 0; j < 6; j++) glow(c, x + (j - 3) * s * .67, y - noise(j + i) * s * .62, s * (.65 + noise(j)), "#ffffff");
  }
}
