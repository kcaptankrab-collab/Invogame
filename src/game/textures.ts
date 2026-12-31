import * as THREE from 'three';

export interface ProceduralTextures {
  snowAlbedo: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  windowGlow: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lanternPool: THREE.CanvasTexture;
  garageFloor: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const textures: THREE.CanvasTexture[] = [];

  const register = (tex: THREE.CanvasTexture, isColor: boolean, repeatX = 1, repeatY = 1) => {
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };

  // 1. Crisp alpine snow surface with gentle cool-blue variation & micro-drifts
  const [snowC, sCtx] = makeCanvas(256, 256);
  const [snowBC, sbCtx] = makeCanvas(256, 256);
  const sr = seededRand(101);
  sCtx.fillStyle = '#d3e1ee';
  sCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = sr() * 256;
    const y = sr() * 256;
    const r = 6 + sr() * 22;
    const g = sCtx.createRadialGradient(x, y, 0, x, y, r);
    const bright = sr() > 0.42;
    g.addColorStop(0, bright ? 'rgba(244,249,255,0.52)' : 'rgba(164,190,216,0.42)');
    g.addColorStop(1, 'rgba(211,225,238,0)');
    sCtx.fillStyle = g;
    sCtx.fillRect(x - r, y - r, r * 2, r * 2);

    const bg = sbCtx.createRadialGradient(x, y, 0, x, y, r);
    bg.addColorStop(0, bright ? 'rgba(195,195,195,0.5)' : 'rgba(75,75,75,0.45)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    sbCtx.fillStyle = bg;
    sbCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 240; i++) {
    sCtx.fillStyle = sr() > 0.25 ? 'rgba(255,255,255,0.85)' : 'rgba(160,198,236,0.7)';
    sCtx.fillRect(sr() * 256, sr() * 256, 2, 2);
  }
  const snowAlbedo = register(new THREE.CanvasTexture(snowC), true, 12, 12);
  const snowBump = register(new THREE.CanvasTexture(snowBC), false, 12, 12);

  // 2. Rich wet-slate cobblestone alpine asphalt road (high contrast against snow!)
  const [aspC, aCtx] = makeCanvas(256, 256);
  const [aspBC, abCtx] = makeCanvas(256, 256);
  const ar = seededRand(202);
  aCtx.fillStyle = '#1b242d';
  aCtx.fillRect(0, 0, 256, 256);
  abCtx.fillStyle = '#606060';
  abCtx.fillRect(0, 0, 256, 256);
  // Crisp cobblestone blocks so plowed roads feel warm & hand-crafted
  const rows = 8;
  const cols = 6;
  const rw = 256 / cols;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : rw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const shade = 38 + Math.floor(ar() * 20);
      const blue = shade + 12 + Math.floor(ar() * 8);
      aCtx.fillStyle = `rgb(${shade}, ${shade + 6}, ${blue})`;
      const x = c * rw + offset + 2;
      const y = r * rh + 2;
      aCtx.fillRect(x, y, rw - 4, rh - 4);

      const bs = 145 + Math.floor(ar() * 65);
      abCtx.fillStyle = `rgb(${bs},${bs},${bs})`;
      abCtx.fillRect(x, y, rw - 4, rh - 4);
    }
  }
  for (let i = 0; i < 650; i++) {
    aCtx.fillStyle = ar() > 0.55 ? 'rgba(200,220,240,0.08)' : 'rgba(10,14,20,0.18)';
    aCtx.fillRect(ar() * 256, ar() * 256, 2, 2);
  }
  const asphaltAlbedo = register(new THREE.CanvasTexture(aspC), true, 16, 16);
  const asphaltBump = register(new THREE.CanvasTexture(aspBC), false, 16, 16);

  // 3. Warm alpine timber planks
  const [woodC, wCtx] = makeCanvas(256, 256);
  const [woodBC, wbCtx] = makeCanvas(256, 256);
  const wr = seededRand(303);
  wCtx.fillStyle = '#7c5338';
  wCtx.fillRect(0, 0, 256, 256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const y = p * 32;
    const tone = (wr() - 0.5) * 20;
    wCtx.fillStyle = `rgb(${124 + tone}, ${83 + tone * 0.7}, ${56 + tone * 0.5})`;
    wCtx.fillRect(0, y + 1, 256, 30);
    wCtx.fillStyle = '#4e3322';
    wCtx.fillRect(0, y, 256, 2);
    wbCtx.fillStyle = '#303030';
    wbCtx.fillRect(0, y, 256, 2);
    for (let g = 0; g < 18; g++) {
      wCtx.fillStyle = 'rgba(55,32,18,0.14)';
      wCtx.fillRect(0, y + 2 + wr() * 28, 256, 1);
    }
  }
  const woodAlbedo = register(new THREE.CanvasTexture(woodC), true, 2, 2);
  const woodBump = register(new THREE.CanvasTexture(woodBC), false, 2, 2);

  // 4. Warm cozy mullioned window glow
  const [winC, winCtx] = makeCanvas(128, 128);
  const wg = winCtx.createLinearGradient(0, 0, 0, 128);
  wg.addColorStop(0, '#ffe49e');
  wg.addColorStop(0.55, '#f5b449');
  wg.addColorStop(1, '#d97e2a');
  winCtx.fillStyle = wg;
  winCtx.fillRect(0, 0, 128, 128);
  // Subtle curtain glow
  winCtx.fillStyle = 'rgba(255, 250, 224, 0.45)';
  winCtx.beginPath();
  winCtx.arc(64, 68, 42, 0, Math.PI * 2);
  winCtx.fill();
  // Dark timber mullions
  winCtx.fillStyle = '#452b1d';
  winCtx.fillRect(0, 0, 128, 10);
  winCtx.fillRect(0, 118, 128, 10);
  winCtx.fillRect(0, 0, 10, 128);
  winCtx.fillRect(118, 0, 10, 128);
  winCtx.fillRect(59, 0, 10, 128);
  winCtx.fillRect(0, 59, 128, 10);
  const windowGlow = new THREE.CanvasTexture(winC);
  windowGlow.colorSpace = THREE.SRGBColorSpace;
  windowGlow.anisotropy = maxAnisotropy;
  textures.push(windowGlow);

  // 5. Clock tower face
  const [clkC, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#fdf4df';
  cCtx.beginPath();
  cCtx.arc(128, 128, 122, 0, Math.PI * 2);
  cCtx.fill();
  cCtx.lineWidth = 12;
  cCtx.strokeStyle = '#364952';
  cCtx.stroke();
  cCtx.lineWidth = 4;
  cCtx.strokeStyle = '#b98837';
  cCtx.beginPath();
  cCtx.arc(128, 128, 102, 0, Math.PI * 2);
  cCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x1 = 128 + Math.sin(a) * 82;
    const y1 = 128 - Math.cos(a) * 82;
    const x2 = 128 + Math.sin(a) * 96;
    const y2 = 128 - Math.cos(a) * 96;
    cCtx.lineWidth = i % 3 === 0 ? 8 : 5;
    cCtx.strokeStyle = '#25333b';
    cCtx.beginPath();
    cCtx.moveTo(x1, y1);
    cCtx.lineTo(x2, y2);
    cCtx.stroke();
  }
  // Cozy clock hands at 10:10
  cCtx.lineCap = 'round';
  cCtx.lineWidth = 10;
  cCtx.strokeStyle = '#1e2a30';
  cCtx.beginPath();
  cCtx.moveTo(128, 128);
  cCtx.lineTo(86, 98);
  cCtx.stroke();
  cCtx.lineWidth = 7;
  cCtx.beginPath();
  cCtx.moveTo(128, 128);
  cCtx.lineTo(174, 88);
  cCtx.stroke();
  cCtx.fillStyle = '#c94132';
  cCtx.beginPath();
  cCtx.arc(128, 128, 9, 0, Math.PI * 2);
  cCtx.fill();
  const clockFace = new THREE.CanvasTexture(clkC);
  clockFace.colorSpace = THREE.SRGBColorSpace;
  clockFace.anisotropy = maxAnisotropy;
  textures.push(clockFace);

  // 6. Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const shG = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  shG.addColorStop(0, 'rgba(18, 30, 48, 0.58)');
  shG.addColorStop(0.55, 'rgba(18, 30, 48, 0.25)');
  shG.addColorStop(1, 'rgba(18, 30, 48, 0)');
  shCtx.fillStyle = shG;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shC);
  textures.push(contactShadow);

  // 7. Warm lantern ground pool
  const [lnC, lnCtx] = makeCanvas(128, 128);
  const lnG = lnCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  lnG.addColorStop(0, 'rgba(255, 206, 118, 0.55)');
  lnG.addColorStop(0.45, 'rgba(255, 188, 92, 0.22)');
  lnG.addColorStop(1, 'rgba(255, 180, 80, 0)');
  lnCtx.fillStyle = lnG;
  lnCtx.fillRect(0, 0, 128, 128);
  const lanternPool = new THREE.CanvasTexture(lnC);
  lanternPool.colorSpace = THREE.SRGBColorSpace;
  textures.push(lanternPool);

  // 8. Garage service bay pad decal
  const [gfC, gfCtx] = makeCanvas(256, 256);
  gfCtx.fillStyle = 'rgba(245, 179, 42, 0.14)';
  gfCtx.fillRect(0, 0, 256, 256);
  gfCtx.strokeStyle = '#f5b32a';
  gfCtx.lineWidth = 10;
  gfCtx.setLineDash([22, 16]);
  gfCtx.strokeRect(14, 14, 228, 228);
  gfCtx.setLineDash([]);
  gfCtx.fillStyle = '#fdf8ef';
  gfCtx.font = 'bold 34px sans-serif';
  gfCtx.textAlign = 'center';
  gfCtx.textBaseline = 'middle';
  gfCtx.fillText('GARAGE', 128, 114);
  gfCtx.fillStyle = '#ffd166';
  gfCtx.font = 'bold 24px sans-serif';
  gfCtx.fillText('PRESS E', 128, 152);
  const garageFloor = new THREE.CanvasTexture(gfC);
  garageFloor.colorSpace = THREE.SRGBColorSpace;
  garageFloor.anisotropy = maxAnisotropy;
  textures.push(garageFloor);

  return {
    snowAlbedo,
    snowBump,
    asphaltAlbedo,
    asphaltBump,
    woodAlbedo,
    woodBump,
    windowGlow,
    clockFace,
    contactShadow,
    lanternPool,
    garageFloor,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
