import { type Brush, dot, glow, noise, polygon, ridge, sky, tau, view } from "./effect-art";

export function drawStars(c: Brush) {
  const w = view(c);
  sky(c, w, "#040824", "#191746", "#39407e", "#b4719c");
  // A diagonal, broken band of nebulae with a darker dust lane.
  for (let i = 0; i < 90; i++) {
    const x = noise(i) * w;
    const y = 475 - 415 * x / w + 115 * (noise(i + 47) - .5);
    glow(c, x, y, 25 + 120 * noise(i + 63), ["#679cff47","#c357e544","#ffe4ba31"][i % 3]);
  }
  for (let i = 0; i < 2700; i++) {
    const x = w * noise(i);
    const y = i < 1300 ? noise(i + 287) * 600 : 476 - 415 * x / w + (noise(i + 31) - .5) * 148;
    const r = .24 + noise(i + 979) ** 9 * 1.45;
    if (r > 1.57) {
      glow(c, x, y, 10, "#a4dfffaa");
      c.fillStyle = "#ffffffc4";
      c.fillRect(x - .38, y - 5, .76, 10);
      c.fillRect(x - 4, y - .38, 8, .76);
    }
    dot(c, x, y, r, i % 4 ? "#e6f4ffbd" : "#ffe6c4cc");
  }
  ridge(c, w, 503, 73, "#20193c");
  ridge(c, w, 558, 54, "#070b20");
}

export function drawOcean(c: Brush) {
  const w = view(c);
  sky(c, w, "#3e93c9", "#ffcfac", "#f9e6bc", "#239fa9", "#00365f");
  const sun = .63 * w;
  glow(c, sun, 223, 174, "#ffe499");
  dot(c, sun, 223, 37, "#fff9d7");
  for (let i = 0; i < 52; i++) glow(c, noise(i) * w, 55 + 96 * noise(i + 62), 18 + noise(i + 91) * 55, "#fffaff52");
  const sea = c.createLinearGradient(0, 290, 0, 600);
  sea.addColorStop(0, "#317bb5");
  sea.addColorStop(.53, "#16b1b5");
  sea.addColorStop(1, "#064e74");
  c.fillStyle = sea;
  c.fillRect(0, 290, w, 310);
  for (let i = 0; i < 4100; i++) {
    const x = noise(i) * w, p = noise(870 + i);
    const y = 290 + p * 310;
    const reflection = Math.abs(x - sun) < (23 + p * 130) * noise(i + 856);
    c.fillStyle = reflection ? "#ffe6acdb" : i % 2 ? "#ddfff857" : "#06356c4d";
    c.fillRect(x, y, 2 + noise(i + 672) * (6 + 32 * p), .45 + p * 2);
  }
  const x = .29 * w;
  polygon(c, "#153354", x-32,359, x+32,359, x+22,367, x-22,367);
  polygon(c, "#fff8d5", x,356, x,292, x-28,356);
  polygon(c, "#ffb486", x+3,356, x+3,304, x+24,356);
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    for (let j = 0; j <= w + 2; j += 2) {
      c.lineTo(j, 462 + i * 49 + 24 * Math.sin(j / 100 + i * 3) + 4 * Math.sin(j / 9) + noise(j) * 3);
    }
    c.strokeStyle = "#b2fff49e";
    c.lineWidth = 3;
    c.stroke();
    c.lineTo(w,600);
    c.lineTo(0,600);
    c.fillStyle = "#003b7166";
    c.fill();
  }
}

export function drawForest(c: Brush) {
  const w = view(c);
  sky(c, w, "#348488", "#fee9a0", "#76b7a1", "#122f38");
  glow(c, .58*w, 180, 200, "#fffbd4");
  for (let layer = 0; layer < 5; layer++) {
    const color = ["#86aa8d","#538c79","#286461","#134248","#092636"][layer];
    const base = 300 + layer * 85;
    for (let i = 0; i < w / (12 + 6 * layer) + 1; i++) {
      const x = i * (12 + 6 * layer) + 14 * noise(i + layer);
      const y = base + 35 * Math.sin(x / 87 + layer);
      const h = (96 + 92 * layer) * (.25 + noise(i + layer * 110) * Math.abs(x / w - .56) * 2);
      c.fillStyle = color;
      c.fillRect(x - h * .013, y - h, h * .026, h);
      for (let a = 0; a < 10; a++) {
        const r = h * (.035 + .013 * a), top = y - h + a * h * .073;
        polygon(c, color, x,top, x-r,top+h*.21, x,top+h*.17, x+r,top+h*.21);
      }
    }
    ridge(c, w, base - 47, 34, color);
    if (layer === 2) {
      for (let j = 0; j < 11; j++) {
        const x = w * .58 + j * 27;
        polygon(c, "#ffed9b24", x,0, x+12,0, x-317,550, x-365,550);
      }
    }
  }
  for (let i = 0; i < 86; i++) glow(c, w * noise(i), 300 + 300 * noise(i + 120), 5, "#ffe595aa");
}

export function drawWasteland(c: Brush) {
  const w = view(c);
  sky(c, w, "#554352", "#dc7744", "#ffd681", "#995030");
  glow(c, w * .65, 205, 178, "#ffb02f");
  dot(c, w * .65, 205, 83, "#ffeeac");
  ridge(c, w, 330, 80, "#c16e49");
  for (let i = 0; i < w / 31; i++) {
    const x = i * 31;
    const top = 348 - 179 * noise(i) * Math.abs(x / w - .64) * 1.5;
    polygon(c, "#864345", x,400, x,top, x+14,top+11, x+17,top+4, x+28,top+15, x+28,400);
    for (let y = top + 24; y < 394; y += 14) {
      c.fillStyle = "#f59b58";
      c.fillRect(x + 5, y, 5, 7);
      if (noise(y) > .5) c.fillRect(x + 16, y, 5, 7);
    }
  }
  ridge(c, w, 379, 23, "#cc7845");
  const vx = w * .58;
  polygon(c, "#533437", vx-6,375, vx+6,375, vx+157,600, vx-230,600);
  for (let i = 1; i < 10; i++) {
    const y = i * i * 2.7;
    c.fillStyle = "#f9b75d";
    c.fillRect(vx - y * .15, 375+y, y*.04, i*2);
  }
  c.strokeStyle = "#432534";
  for (let side = -1; side <= 1; side += 2) {
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const s = .68 ** i, x = vx + side * w * .35 * s;
      const y = 375 - 159 * s;
      c.fillStyle = "#432534";
      c.fillRect(x, y - 19*s, 10*s, 284*s);
      c.fillRect(x-29*s, y, 70*s, 7*s);
      if (i === 0) c.moveTo(x,y);
      else c.quadraticCurveTo(x + side * .085 * w * s, y + 54*s, x,y);
    }
    c.lineWidth = 2;
    c.stroke();
  }
  ridge(c, w, 583, 37, "#472732");
}

export function drawSteam(c: Brush) {
  const w = view(c);
  sky(c, w, "#38241e", "#9a633e", "#352025", "#171d24");
  for (let x = 30; x < w; x += 123) {
    const pipe = c.createLinearGradient(x,0,x+26,0);
    ["#3e2420","#d68748","#ffda87","#724327","#201616"].forEach((v,i) => pipe.addColorStop(i/4,v));
    c.fillStyle = pipe;
    c.fillRect(x,0,26,600);
    for (let y = 16; y < 600; y += 124) c.fillRect(x-5,y,36,14);
  }
  function gear(x: number, y: number, r: number, teeth: number) {
    c.save();
    c.translate(x, y);
    const metal = c.createLinearGradient(-r,-r,r,r);
    ["#643922","#ffe4a1","#ad6334","#ffbe66","#6d3523"].forEach((v,i) => metal.addColorStop(i/4,v));
    c.fillStyle = metal;
    c.strokeStyle = "#341f1b";
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < teeth * 4; i++) {
      const a = tau * i / (teeth * 4), rr = r * (i%4 < 2 ? 1 : .9);
      c.lineTo(rr*Math.cos(a),rr*Math.sin(a));
    }
    c.closePath();
    c.moveTo(.7*r,0);
    c.arc(0,0,.7*r,0,tau);
    c.fill("evenodd");
    c.stroke();
    for (let i = 0; i < 8; i++) {
      c.rotate(tau/8);
      c.fillStyle = metal;
      c.fillRect(-r*.065,0,r*.13,r*.73);
      dot(c,0,r*.8,r*.026,"#4b2819");
    }
    dot(c,0,0,.27*r,"#47291c");
    dot(c,0,0,.21*r,"#efaa5a");
    dot(c,0,0,.11*r,"#422524");
    c.restore();
  }
  const r = Math.min(w * .27, 172);
  for (let x = 0; x < w + r; x += 3.23 * r) {
    gear(x, 121, r, 26);
    gear(x+1.61*r, 121, .7*r, 18);
    gear(x+.94*r, 473, 1.22*r, 32);
    gear(x+2.55*r, 429, .49*r, 13);
  }
  for (let i = 0; i < 26; i++) glow(c,w*noise(i), 600*noise(i+46),74,"#fff4d22c");
}

export function drawGarden(c: Brush) {
  const w = view(c);
  sky(c, w, "#769ba3", "#ffe1c7", "#d7c6a6", "#428586");
  ridge(c,w,300,87,"#819d97");
  ridge(c,w,355,46,"#486e66");
  const cx = w * .57, r = Math.min(108,w*.23);
  c.fillStyle = "#a1c4b5";
  c.fillRect(0,380,w,220);
  for (let i = 0; i < 700; i++) {
    c.fillStyle = i%2 ? "#417a7966" : "#fff6c6aa";
    c.fillRect(noise(i)*w,382+noise(i+140)*215,noise(i+383)*37,1.6);
  }
  // Curved tiled roofs, red columns and the arch of a stone bridge.
  for (const side of [-1,1]) {
    c.fillStyle = "#9d3933";
    c.fillRect(cx+side*r*.62-5, 279, 10, 112);
  }
  for (let i = 0; i < 2; i++) {
    const y = 277 - 56*i, span = r * (1.18 - i*.39);
    c.beginPath();
    c.moveTo(cx-span,y-17);
    c.quadraticCurveTo(cx-span*.6,y+6,cx,y-66);
    c.quadraticCurveTo(cx+span*.6,y+6,cx+span,y-17);
    c.quadraticCurveTo(cx+span*.8,y+8,cx,y+8);
    c.quadraticCurveTo(cx-span*.8,y+8,cx-span,y-17);
    c.fillStyle = "#273644";
    c.fill();
    dot(c,cx,y-66,6,"#9b4436");
  }
  c.fillStyle = "#9d3933";
  c.fillRect(cx-r*.82,350,r*1.64,7);
  for (const side of [-1,1]) dot(c,cx+side*r*.41,299,11,"#ff6645");
  c.beginPath();
  c.arc(cx,368+r*1.53,r*1.53,Math.PI*1.09,Math.PI*1.91);
  c.lineWidth = 27;
  c.strokeStyle = "#e3cfac";
  c.stroke();
  c.beginPath();
  c.fillStyle = "#47685f";
  c.fillRect(0,372,cx-r*.75,14);
  c.fillRect(cx+r*.75,372,w,14);
  c.moveTo(-15,553);
  c.quadraticCurveTo(9,89,w*.56,94);
  c.strokeStyle = "#483333";
  c.lineWidth = 23;
  c.stroke();
  for (let i = 0; i < 520; i++) {
    const u = noise(i), v = 1-u;
    const x = -15*v*v+18*v*u+w*.56*u*u;
    const y = 553*v*v+178*v*u+94*u*u;
    dot(c,x+noise(i+87)*156-78,y+noise(i+901)*120-65,2+noise(i+23)*8,["#f6a2a1","#ffe4de","#d56a7e"][i%3]);
  }
}
