import * as THREE from "three";

export function createMarbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Warm ivory-cream marble base
    ctx.fillStyle = "#F2EAE0";
    ctx.fillRect(0, 0, 512, 512);

    // Subtle warm-gold & taupe marble veins
    for (let i = 0; i < 22; i++) {
      ctx.beginPath();
      let x = Math.random() * 512;
      let y = Math.random() * 512;
      ctx.moveTo(x, y);
      for (let s = 0; s < 10; s++) {
        x += (Math.random() - 0.35) * 70;
        y += (Math.random() - 0.35) * 70;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        i % 3 === 0
          ? "rgba(217, 185, 130, 0.24)"
          : "rgba(165, 145, 125, 0.16)";
      ctx.lineWidth = 1 + Math.random() * 2.5;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGoldJaliTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#3D3025";
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "#D9B982";
    ctx.lineWidth = 3;
    for (let y = 0; y <= 256; y += 32) {
      for (let x = 0; x <= 256; x += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 16, y);
        ctx.lineTo(x + 16, y);
        ctx.moveTo(x, y - 16);
        ctx.lineTo(x, y + 16);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, "#6E4325");
    grad.addColorStop(0.5, "#875633");
    grad.addColorStop(1, "#623B1F");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle wood grain streaks
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,220,175,0.045)" : "rgba(35,18,8,0.07)";
      ctx.fillRect(0, Math.random() * 512, 512, 1 + Math.random() * 2);
    }

    // Hardwood plank seams
    ctx.strokeStyle = "rgba(38, 20, 10, 0.32)";
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let x = 0; x < 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 6);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Warm champagne-taupe luxury carpet (brighter & richer than dark brown)
    ctx.fillStyle = "#6E5A49";
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = "rgba(245, 224, 182, 0.22)";
    ctx.lineWidth = 2;
    for (let y = 0; y <= 512; y += 64) {
      for (let x = 0; x <= 512; x += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 24, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x + 32, y + 32, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    for (let i = 0; i < 5000; i++) {
      const rx = Math.random() * 512;
      const ry = Math.random() * 512;
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,245,230,0.05)" : "rgba(45,32,20,0.06)";
      ctx.fillRect(rx, ry, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 10);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDanceFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, "#E8DEC8");
    grad.addColorStop(0.5, "#F6EFE2");
    grad.addColorStop(1, "#DFD2BC");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle marble veining on dance floor
    ctx.strokeStyle = "rgba(185, 160, 120, 0.22)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * 512, 0);
      ctx.bezierCurveTo(
        Math.random() * 512,
        170,
        Math.random() * 512,
        340,
        Math.random() * 512,
        512
      );
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createClothBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, "#666666");
      grad.addColorStop(0.5, "#B0B0B0");
      grad.addColorStop(1, "#666666");
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 16, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}
