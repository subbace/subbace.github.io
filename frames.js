'use strict';

// Each image contains multiple neighbouring poses. The small, complete atlas
// stays decoded so reversing or jumping to another project never waits for a seek.
window.PortfolioSequence = function createSequence(canvas, compact, invalidate, onFailure) {
  const manifest = window.PortfolioFrames;
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!manifest || !ctx) return null;

  const base = 'assets/film/scroll/';
  const variant = manifest.variants[compact ? 'mobile' : 'desktop'];
  const sheets = new Map();
  const failed = new Set();
  const pending = new Set();
  const capacity = compact ? 4 : 5;
  const tiles = manifest.framesPerAtlas;
  const previewLayout = manifest.preview;
  let preview, previewFailed = false;
  let lastImage = -1, lastQuality = '', lastFrame = 0, direction = 1;
  let desired = [], started = false, didFail = false;

  canvas.width = variant.width;
  canvas.height = variant.height;
  canvas.portfolioFrame = 0;
  function loadImage(file, priority) {
    const img = new Image();
    img.decoding = 'async';
    img.fetchPriority = priority;
    return new Promise((resolve, reject) => {
      img.onload = () => {
        const ready = img.decode ? img.decode() : Promise.resolve();
        ready.then(() => resolve(img), reject);
      };
      img.onerror = reject;
      img.src = base + file;
    });
  }
  function pump() {
    for (const id of desired) {
      if (pending.size >= 2) break;
      if (sheets.has(id) || pending.has(id) || failed.has(id)) continue;
      pending.add(id);
      const file = variant.prefix + '-' + String(id).padStart(3, '0') + '.webp';
      loadImage(file, id === desired[0] ? 'high' : 'low').then(image => {
        sheets.set(id, image);
        while (sheets.size > capacity) {
          const victim = Array.from(sheets.keys()).find(key => !desired.includes(key));
          sheets.delete(victim ?? sheets.keys().next().value);
        }
      }, () => { failed.add(id); }).finally(() => {
        pending.delete(id);
        if (previewFailed && failed.has(desired[0]) && !didFail) {
          didFail = true;
          onFailure();
        }
        invalidate();
        pump();
      });
    }
  }
  function start() {
    if (started) return;
    started = true;
    loadImage(previewLayout.file, 'high').then(img => {
      preview = img;
      invalidate();
    }, () => {
      previewFailed = true;
      if (failed.has(desired[0]) && !didFail) { didFail = true; onFailure(); }
    });
  }
  function draw(frame) {
    start();
    const map = manifest.frameMap;
    const imageId = map[frame];
    const sheet = Math.floor(imageId / tiles);
    if (frame !== lastFrame) direction = Math.sign(frame - lastFrame);
    lastFrame = frame;
    desired = [sheet];
    for (const offset of [2, 5, 9, -2]) {
      const next = Math.max(0, Math.min(map.length - 1, frame + direction * offset));
      const neighbour = Math.floor(map[next] / tiles);
      if (!desired.includes(neighbour) && desired.length < 3) desired.push(neighbour);
    }
    pump();
    const detail = sheets.get(sheet);
    // Keep the full-size entrance poster on first paint until the sharp frame arrives.
    if (frame === 0 && !detail && lastImage === -1) return 0;
    const image = detail || preview;
    if (!image) return canvas.portfolioFrame;
    const quality = detail ? 'detail' : 'preview';
    if (imageId !== lastImage || quality !== lastQuality) {
      const tile = detail ? imageId % tiles : imageId;
      const {width, height} = detail ? variant : previewLayout;
      const cols = detail ? manifest.columns : previewLayout.columns;
      ctx.drawImage(image, (tile % cols)*width, Math.floor(tile/cols)*height,
        width, height, 0, 0, canvas.width, canvas.height);
      if (lastImage === -1) canvas.hidden = false;
      lastImage = imageId;
      lastQuality = quality;
      canvas.portfolioImage = imageId;
      canvas.portfolioQuality = quality;
    }
    canvas.portfolioFrame = frame;
    return frame;
  }
  return {draw, start};
};
