type Brush = CanvasRenderingContext2D;

function line(ctx: Brush, x: number, y: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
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
