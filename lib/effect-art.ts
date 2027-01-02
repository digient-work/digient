export type Brush = CanvasRenderingContext2D;
export const tau = 2 * Math.PI;

// Use a fixed vertical coordinate system and extend the view on wide screens.
export function view(c: Brush) {
  const scale = c.canvas.height / 600;
  c.scale(scale, scale);
  return c.canvas.width / scale;
}

export function sky(c: Brush, w: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, 0, 0, 600);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  c.fillStyle = g;
  c.fillRect(0, 0, w, 600);
}

export function glow(c: Brush, x: number, y: number, radius: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  // Preserve the hue at zero alpha so white clouds don't acquire dark rims.
  g.addColorStop(1, color.startsWith("#") ? color.slice(0, 7) + "00" : color.replace(/,[.\d]+\)$/, ",0)"));
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

export function dot(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}

export function polygon(c: Brush, color: string, ...points: number[]) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

// Stable spatial samples keep details attached to their scene between frames.
export function noise(i: number) {
  const n = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function ridge(c: Brush, w: number, base: number, amplitude: number, color: string) {
  c.beginPath();
  c.moveTo(0, 600);
  for (let x = 0; x <= w + 3; x += 3) {
    const a = x / 57 + base;
    c.lineTo(x, base + amplitude * (.56 * Math.sin(a) + .23 * Math.sin(2.7 * a) + .12 * Math.sin(7 * a) + .09 * noise(x)));
  }
  c.lineTo(w, 600);
  c.fillStyle = color;
  c.fill();
}
