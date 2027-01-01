type Brush = CanvasRenderingContext2D;

function line(ctx: Brush, x: number, y: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function drawSound(ctx: Brush, time: number) {
  const { width: w, height: h } = ctx.canvas;
  const ink = ctx.createLinearGradient(0, 0, w, 0);
  ink.addColorStop(0, "#00c8ad");
  ink.addColorStop(0.35, "#0087ff");
  ink.addColorStop(0.7, "#9042ff");
  ink.addColorStop(1, "#ff2e8b");
  ctx.strokeStyle = ink;
  ctx.lineCap = "round";
  const beat = Math.pow(0.5 + Math.cos(time * 10) * 0.5, 4);
  const count = Math.max(40, Math.round(w / 8));
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const x = u * w;
    const pulse = Math.sin(u * 12 + time * 2) * Math.cos(u * 6 - time * 3);
    const level = Math.abs(pulse) * (0.68 + 0.32 * Math.sin(i * 71 + time * 9));
    const amplitude = 2 + h * (0.03 + 0.28 * level + 0.08 * beat) * (0.4 + 0.6 * Math.sin(u * Math.PI));
    ctx.lineWidth = w / count * 0.55;
    line(ctx, x, h / 2 - amplitude, x, h / 2 + amplitude);
  }
  ctx.lineWidth = 1.6;
  for (let j = 0; j < 7; j++) {
    ctx.globalAlpha = 0.7 - j * 0.08;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const u = x / w;
      const y = Math.sin(u * 15 + time * 3 + j * 0.2) * Math.cos(u * 7 - time * 2);
      ctx.lineTo(x, h * (0.5 + (0.25 + 0.08 * beat) * y));
    }
    ctx.stroke();
  }
}

// Each launch has a stable position and velocity throughout its lifetime.
export function drawFireworks(ctx: Brush, time: number) {
  const { width: w, height: h } = ctx.canvas;
  const scale = Math.min(w, h);
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const clock = time + i * 0.86 + 1.65;
    const age = clock % 4.3 - 0.95;
    const seed = i + 5 * Math.floor(clock / 4.3);
    const x = w * (0.12 + (seed * 0.4721 + 0.08) % 0.76);
    const y = h * (0.22 + (seed * 0.317 + 0.06) % 0.4);
    const hue = (seed * 137.5 + 12) % 360;
    ctx.strokeStyle = `hsl(${hue}, 98%, 55%)`;
    ctx.lineWidth = 2.2;
    if (age < 0) {
      const top = y + (h - y) * age ** 2;
      line(ctx, x, top, x, top + 8 + 32 * Math.abs(age));
      continue;
    }
    if (age > 2.65) continue;
    const radius = scale * (0.21 + 0.065 * Math.sin(seed * 19));
    const reach = (t: number) => radius * (1 - Math.exp(-2.5 * t));
    const tail = Math.max(0, age - 0.18);
    const start = reach(tail), end = reach(age);
    for (let j = 0; j < 90; j++) {
      const angle = j * 2.4 + seed;
      const speed = 0.76 + 0.24 * Math.sin(j * 47);
      const dx = Math.cos(angle) * speed, dy = Math.sin(angle) * speed;
      const px = x + dx * end, py = y + dy * end + scale * 0.052 * age ** 2;
      ctx.globalAlpha = Math.max(0, 1 - (age / 2.65) ** 2) * (0.76 + 0.24 * Math.cos(19 * age + j));
      ctx.strokeStyle = `hsl(${hue + j % 3 * 16}, 98%, 54%)`;
      line(ctx, x + dx * start, y + dy * start + scale * 0.052 * tail ** 2, px, py);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawCyber(ctx: Brush, time: number) {
  const { width: w, height: h } = ctx.canvas;
  const horizon = h * 0.65;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#101850");
  sky.addColorStop(0.6, "#8b23cf");
  sky.addColorStop(0.65, "#ff27a4");
  sky.addColorStop(0.72, "#351179");
  sky.addColorStop(1, "#111036");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const radius = Math.min(w, h) * 0.2;
  const sun = ctx.createLinearGradient(0, horizon - 2 * radius, 0, horizon);
  sun.addColorStop(0, "#ffcc62");
  sun.addColorStop(1, "#ff008c");
  ctx.fillStyle = sun;
  for (let i = -radius; i < radius; i += 6) {
    const span = Math.sqrt(radius ** 2 - i ** 2);
    ctx.fillRect(w * 0.5 - span, horizon - radius + i, 2 * span, 4 - i / radius * 2);
  }
  for (let x = 0; x < w; x += 19) {
    const height = (0.06 + 0.36 * Math.abs(Math.sin(x * 17))) * h * Math.abs(2 * x / w - 1);
    ctx.fillStyle = "#100e3e";
    ctx.fillRect(x, horizon - height, 19, height);
    ctx.fillStyle = x % 2 ? "#00edff" : "#ff44cc";
    ctx.fillRect(x, horizon - height, 2, height);
    for (let y = 6; y < height; y += 8) {
      if (Math.sin(x * y + time) > 0) ctx.fillRect(x + 6, horizon - y, 8, 2);
    }
    const drop = (x * 73 + time * (42 + x % 41)) % horizon;
    ctx.fillRect(x, drop, 1.5, 12);
  }
  ctx.strokeStyle = "#21eaff";
  ctx.lineWidth = 1.5;
  for (let i = -15; i <= 15; i++) line(ctx, w / 2 + i * 6, horizon, w / 2 + i * 83, h);
  for (let i = 0; i < 13; i++) {
    const y = horizon + (h - horizon) * (((i + time * 1.6) % 13) / 13) ** 2;
    line(ctx, 0, y, w, y);
  }
}

// Layer coarse patches of oxidation with fine pits and brushed steel grain.
export function drawRust(ctx: Brush) {
  const { width: w, height: h } = ctx.canvas;
  const image = ctx.createImageData(w, h);
  const field = new Float32Array(256 * 256);
  // Fixed grain keeps the oxidation pattern stationary across window resizes.
  let seed = 173;
  for (let i = 0; i < field.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    field[i] = seed / 4294967296 - 0.5;
  }
  const at = (x: number, y: number) => field[(x & 255) + (y & 255) * 256];
  function noise(x: number, y: number) {
    const a = Math.floor(x), b = Math.floor(y);
    const u = x - a, v = y - b;
    return (1 - v) * ((1 - u) * at(a, b) + u * at(a + 1, b))
      + v * ((1 - u) * at(a, b + 1) + u * at(a + 1, b + 1));
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const grain = at(x, y);
      const rough = noise(x / 85, y / 110) + 0.62 * noise(x / 32, y / 37)
        + 0.32 * noise(x / 9, y / 13) + 0.21 * noise(x / 3, y / 3) + grain * 0.19;
      const metal = rough < -0.09;
      const light = grain * 68 + (metal ? at(1, y) * 17 : 47 * Math.sin(rough * 10));
      const offset = (y * w + x) * 4;
      image.data[offset] = (metal ? 65 : 155) + light;
      image.data[offset + 1] = (metal ? 78 : 66) + light * 0.82;
      image.data[offset + 2] = (metal ? 79 : 26) + light * 0.56;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}
