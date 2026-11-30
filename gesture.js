'use strict';

// Keep the photographed arm registered to the same object-fit crop as the portrait.
window.createPortfolioGesture = function createPortfolioGesture(layer, refresh) {
  const portrait = layer.querySelector('.locked-portrait');
  const canvas = layer.querySelector('.hand-patch');
  const ctx = canvas.getContext('2d');
  const poses = window.PortfolioHandPoses;
  if (!ctx || !poses) return {preload() {}, hide() {}, draw(phase) { return phase; }};
  const variant = poses.variants[matchMedia('(pointer:coarse)').matches || innerWidth < 800 ? 'mobile' : 'desktop'];
  const [tileWidth, tileHeight] = variant.tile;
  canvas.width = tileWidth;
  canvas.height = tileHeight;
  const [masterWidth, masterHeight] = poses.canvas;
  const [x, y, width, height] = poses.rect;
  const last = poses.tipX.length - 1;
  const sheets = [];
  let loading, ready = false, failed = false, previous = -1;

  function align() {
    const w = layer.clientWidth, h = layer.clientHeight;
    const scale = Math.max(w / masterWidth, h / masterHeight);
    const pos = getComputedStyle(portrait).objectPosition.split(' ').map(parseFloat);
    canvas.style.left = ((w - masterWidth * scale) * pos[0] / 100 + x * scale) + 'px';
    canvas.style.top = ((h - masterHeight * scale) * pos[1] / 100 + y * scale) + 'px';
    canvas.style.width = width * scale + 'px';
    canvas.style.height = height * scale + 'px';
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(align).observe(layer);
  window.addEventListener('resize', align, {passive:true});

  function preload() {
    if (loading) return loading;
    loading = Promise.all(variant.sheets.map(async sheet => {
      const image = new Image();
      image.decoding = 'async';
      image.src = 'assets/film/gesture/' + sheet.src;
      await image.decode();
      return {...sheet, image};
    })).then(decoded => {
      sheets.push(...decoded);
      align();
      ready = true;
      refresh();
    }).catch(() => {
      failed = true;
      refresh();
    });
    return loading;
  }
  function hide() {
    previous = -1;
    canvas.hidden = true;
  }
  function draw(phase) {
    preload();
    const position = phase * last;
    const frame = Math.round(position);
    if (ready && frame !== previous) {
      if (frame === last) hide();
      else {
        const sheet = sheets.find(item => frame >= item.start && frame < item.start + item.count);
        const cell = frame - sheet.start;
        const sx = cell % variant.columns * tileWidth;
        const sy = Math.floor(cell / variant.columns) * tileHeight;
        ctx.clearRect(0, 0, tileWidth, tileHeight);
        ctx.drawImage(sheet.image, sx, sy, tileWidth, tileHeight, 0, 0, tileWidth, tileHeight);
        canvas.hidden = false;
      }
      previous = frame;
      canvas.dataset.pose = frame;
    }
    // Interpolate the tracked fingertip for a continuous panel transform between photographed poses.
    const a = Math.floor(position), b = Math.min(last, a + 1);
    const tip = poses.tipX[a] + (poses.tipX[b] - poses.tipX[a]) * (position - a);
    return Math.max(0, Math.min(1, (tip - poses.tipX[0]) / (poses.tipX[last] - poses.tipX[0])));
  }
  return {preload, hide, draw, get pending() { return !ready && !failed; }};
};
