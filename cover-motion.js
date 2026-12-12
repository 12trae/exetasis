'use strict';

function drawRotatedDetail(ctx, image, x, y, radius, angle) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(image, -x, -y, 600, 380);
  ctx.restore();
}

function traceOutline(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
}

// Draw in the same 600 × 380 design coordinates as the existing illustrations.
const coverEffects = {
  hvac(ctx, image, amount, phase) {
    ctx.beginPath();
    ctx.arc(270, 206, 79, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(270, 206);
    ctx.rotate(phase * Math.PI * 2);
    ctx.drawImage(image, -270, -206, 600, 380);
  },
  cooking(ctx, image, amount) {
    // The lid and its handle sit above the bowl, on the blueprint grid.
    ctx.beginPath();
    ctx.rect(190, 62, 210, 82);
    ctx.clip();
    ctx.fillStyle = '#201e18';
    ctx.fillRect(190, 62, 210, 82);
    ctx.lineWidth = .65;
    for (let x = 192; x <= 400; x += 16) {
      ctx.strokeStyle = x % 64 === 0 ? '#3a3325' : '#302c22';
      ctx.beginPath(); ctx.moveTo(x, 62); ctx.lineTo(x, 144); ctx.stroke();
    }
    for (let y = 64; y < 144; y += 16) {
      ctx.strokeStyle = y % 64 === 0 ? '#3a3325' : '#302c22';
      ctx.beginPath(); ctx.moveTo(190, y); ctx.lineTo(400, y); ctx.stroke();
    }
    const lift = 12 * amount;
    ctx.drawImage(image, 380, 148, 420, 140, 190, 74 - lift, 210, 70);
  },
  'electric-lifts'(ctx, image, amount) {
    const left = 213, middle = 307, top = 122, height = 194, width = 94;
    const opening = 33 * amount;
    ctx.beginPath();
    ctx.rect(left, top, width * 2, height);
    ctx.clip();
    ctx.fillStyle = '#161410';
    ctx.fillRect(left, top, width * 2, height);
    ctx.strokeStyle = '#6e5c3c';
    ctx.strokeRect(middle - 27, top + 25, 54, height - 44);
    ctx.drawImage(image, left * 2, top * 2, width * 2, height * 2, left - opening, top, width, height);
    ctx.drawImage(image, middle * 2, top * 2, width * 2, height * 2, middle + opening, top, width, height);
  },
  logistics(ctx, image, amount, phase) {
    const x = 223 + phase * 26;
    ctx.globalAlpha = amount;
    ctx.fillStyle = '#efc379';
    ctx.fillRect(x, 164, 2, 22);
    ctx.globalAlpha = amount * .24;
    ctx.fillRect(x - 2, 164, 6, 22);
  },
  'auto-electric'(ctx, image, amount, phase) {
    for (const x of [210, 474]) {
      drawRotatedDetail(ctx, image, x, 246, 26, phase * Math.PI * 2);
    }
  },
  hotel(ctx, image, amount, phase) {
    // The top-row windows open one after another and close in the same order.
    for (const [i, x] of [232, 287, 342, 396].entries()) {
      const progress = Math.max(0, Math.min(1, phase * 1.55 - i * .15));
      const width = 32 - 24 * Math.sin(Math.PI * progress);
      ctx.fillStyle = '#5c482b';
      ctx.fillRect(x + 2, 136, 33, 35);
      ctx.drawImage(image, (x + 2) * 2, 272, 66, 70, x + 2, 136, width, 35);
      ctx.fillStyle = '#c19b5c';
      ctx.fillRect(x + 1 + width, 136, 1, 35);
    }
  },
  jewelry(ctx, image, amount, phase) {
    traceOutline(ctx, [[251, 115], [283, 79], [405, 79], [438, 115], [345, 197]]);
    ctx.clip();
    ctx.save();
    ctx.translate(345, 122);
    ctx.rotate(.1 * amount);
    ctx.drawImage(image, -345, -122, 600, 380);
    ctx.restore();
    const x = 225 + phase * 240;
    const gleam = ctx.createLinearGradient(x, 77, x + 49, 101);
    gleam.addColorStop(0, 'transparent');
    gleam.addColorStop(.52, '#fff0bd');
    gleam.addColorStop(1, 'transparent');
    ctx.globalAlpha = amount * .7;
    ctx.fillStyle = gleam;
    ctx.fillRect(245, 76, 201, 125);
  },
  metal(ctx, image, amount, phase) {
    // The larger plate lifts forward as all four bolt heads turn.
    const plate = [[402, 173], [472, 140], [472, 231], [402, 264]];
    const shift = amount * 12;
    traceOutline(ctx, plate);
    ctx.fillStyle = '#211b13';
    ctx.fill();
    ctx.save();
    ctx.translate(-shift, shift / 2);
    ctx.save();
    traceOutline(ctx, plate);
    ctx.clip();
    ctx.drawImage(image, 0, 0, 600, 380);
    for (const [x, y] of [[416, 183], [453, 165], [416, 241], [453, 223]]) {
      drawRotatedDetail(ctx, image, x, y, 7.5, phase * Math.PI * 2);
    }
    ctx.restore();
    traceOutline(ctx, plate);
    ctx.strokeStyle = '#c19b5c';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  },
  gas(ctx, image, amount) {
    ctx.beginPath();
    ctx.arc(419, 213, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#33291b';
    ctx.fill();
    ctx.translate(419, 213);
    ctx.rotate(-amount * 1.7);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, -8);
    ctx.strokeStyle = '#efc379';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = '#c19b5c';
    ctx.fill();
  },
  machinery(ctx, image, amount) {
    const bucket = [[487, 231], [496, 208], [504, 205], [530, 207], [544, 229],
      [559, 235], [554, 255], [521, 260], [498, 250]];
    ctx.save();
    traceOutline(ctx, bucket);
    ctx.clip();
    // Use the unmarked grid along the left edge, aligned to its original spacing.
    ctx.drawImage(image, 0, 0, 304, 760, 448, 0, 152, 380);
    ctx.restore();
    ctx.translate(504, 211);
    ctx.rotate(-amount * .63);
    ctx.translate(-504, -211);
    traceOutline(ctx, bucket);
    ctx.clip();
    ctx.drawImage(image, 0, 0, 600, 380);
  },
  bakery(ctx, image, amount) {
    // Lift the drawn scoring tool off the loaf and set it back down.
    const blade = [[258, 145], [286, 125], [459, 65], [471, 69], [448, 91], [306, 143], [258, 151]];
    ctx.save();
    traceOutline(ctx, blade);
    ctx.clip();
    ctx.drawImage(image, 768, 2, 432, 182, 256, 65, 216, 91);
    ctx.restore();
    ctx.translate(12 * amount, -19 * amount);
    traceOutline(ctx, blade);
    ctx.clip();
    ctx.drawImage(image, 0, 0, 600, 380);
  },
  woodworking(ctx, image, amount) {
    const x = 186, y = 139, w = 265, h = 37;
    const depth = 22 * amount;
    ctx.fillStyle = '#171510';
    ctx.fillRect(x, y, w, h);
    traceOutline(ctx, [[x, y], [x + w, y], [x + w - depth / 2, y + depth], [x - depth / 2, y + depth]]);
    ctx.fillStyle = '#3c3120';
    ctx.fill();
    ctx.strokeStyle = '#a8864e';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.drawImage(image, x * 2, y * 2, w * 2, h * 2, x - depth / 2, y + depth, w, h);
  }
};

async function animateCover(button, item) {
  const effect = coverEffects[item.id];
  if (!effect || button.dataset.playing || document.body.classList.contains('low-effects') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  button.dataset.playing = item.id;
  const image = new Image();
  image.src = item.art;
  try { await image.decode(); } catch {
    if (button.dataset.playing === item.id) delete button.dataset.playing;
    return;
  }
  if (button.dataset.playing !== item.id) return;
  const canvas = button.querySelector('canvas'), ctx = canvas.getContext('2d');
  const width = button.clientWidth, height = button.clientHeight;
  if (!width || !height) { delete button.dataset.playing; return; }
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.hidden = false;
  const background = getComputedStyle(button).backgroundSize;
  const parts = background.split(' ');
  const artWidth = parts[0] === 'auto' ? height * parseFloat(parts[1]) / 100 * 600 / 380
    : width * parseFloat(parts[0]) / 100;
  const artHeight = artWidth * 380 / 600;
  let started;
  function draw(now) {
    if (button.dataset.playing !== item.id) return;
    started ??= now;
    const phase = Math.min(1, (now - started) / 860);
    if (phase === 1 || button.clientWidth !== width || button.clientHeight !== height) {
      canvas.hidden = true;
      delete button.dataset.playing;
      return;
    }
    const amount = Math.sin(Math.PI * phase);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.translate(width - artWidth, (height - artHeight) / 2);
    ctx.scale(artWidth / 600, artHeight / 380);
    ctx.drawImage(image, 0, 0, 600, 380);
    ctx.save();
    effect(ctx, image, amount, phase);
    ctx.restore();
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
