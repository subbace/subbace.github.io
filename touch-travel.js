'use strict';

window.createTouchCamera = function createTouchCamera(layer, refresh) {
  const poses = window.PortfolioTouchTravel;
  const screen = layer.querySelector('.touch-travel');
  if (!poses || !screen) return null;

  const poster = layer.querySelector('.entrance-still');
  const portrait = layer.querySelector('.locked-portrait');
  if (window.PortfolioPlayback?.requestUHD) {
    poster.sizes = portrait.sizes = '3840px';
  }
  const {preview,detail} = poses.variants;
  let base, ready = false, expired = false, painting = '';
  let previousDepth = 0, direction = 1;
  const detailCache = new Map();
  const source = 'assets/film/touch-travel/';

  function loadSheet(sheet, priority) {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = priority;
    return new Promise((resolve,reject)=>{
      image.onload = () => {
        image.onload = image.onerror = null;
        const done = () => resolve(image);
        image.decode ? image.decode().then(done,done) : done();
      };
      image.onerror = reject;
      image.src = source + sheet.src;
    });
  }
  function preload() {
    if (!base) {
      let timeout;
      const downloads = Promise.allSettled(preview.sheets.map(sheet =>
        loadSheet(sheet,'high').then(image=>{ sheet.image=image; })
      )).then(results=>{
        ready = results.every(result=>result.status==='fulfilled');
        if (ready && !expired) {
          const index = Math.round(previousDepth*(poses.frames-1));
          keepDetail(index);
        }
        refresh();
      });
      base = Promise.race([downloads, new Promise(resolve=>{
        timeout = setTimeout(resolve,4800);
      })]).then(()=>{
        expired = true;
        clearTimeout(timeout);
        refresh();
      });
    }
    return base;
  }
  function keepDetail(index) {
    const position = detail.sheets.findIndex(s=>index>=s.start && index<s.start+s.count);
    const adjacent = [position,position+direction,position-direction]
      .filter(i=>i>=0 && i<detail.sheets.length);
    for (const key of detailCache.keys()) {
      if (!adjacent.includes(key)) detailCache.delete(key);
    }
    for (const key of adjacent.slice(0,2)) {
      if (detailCache.has(key)) continue;
      const entry = {};
      detailCache.set(key,entry);
      loadSheet(detail.sheets[key],'low').then(image=>{
        if (detailCache.get(key)!==entry) return;
        entry.image=image;
        refresh();
      }).catch(()=>{});
    }
    return position;
  }
  function paint(sheet,image,index,variant) {
    const key = sheet.src + '@' + index;
    if (painting === key) return;
    const [width,height] = variant.tile;
    const cell = index-sheet.start;
    if (screen.firstElementChild!==image) {
      image.alt='';
      image.style.width=(100*image.naturalWidth/width)+'%';
      image.style.height=(100*image.naturalHeight/height)+'%';
      screen.replaceChildren(image);
    }
    image.style.transform='translate3d('+
      (-100*(cell%variant.columns)*width/image.naturalWidth)+'%,'+
      (-100*Math.floor(cell/variant.columns)*height/image.naturalHeight)+'%,0)';
    painting=key;
    screen.dataset.frame=variant.indices[index];
    screen.dataset.quality=variant===detail?'detail':'preview';
  }
  function draw(depth, lastSecond) {
    poster.hidden=false;
    const difference = depth-previousDepth;
    if (difference) direction=Math.sign(difference);
    previousDepth=depth;
    if (depth===0 || depth===1) {
      screen.hidden=true;
      portrait.hidden=depth===0;
      layer.dataset.shot=depth===0?'well':'gallery';
      if (depth===1 && ready && detailCache.size) keepDetail(poses.frames-1);
      return;
    }
    preload();
    layer.dataset.shot='travel';
    if (!ready) {
      portrait.hidden=depth<.5;
      screen.hidden=true;
      return;
    }
    const end = lastSecond===undefined ? poses.frames-1 :
      poses.sourceFrames.findIndex(frame=>frame>=poses.sourceFrames[0]+Math.round(lastSecond*25));
    const frame = Math.round(depth*end);
    const detailIndex = keepDetail(frame);
    const detailed = detailCache.get(detailIndex)?.image;
    if (detailed) paint(detail.sheets[detailIndex],detailed,frame,detail);
    else {
      const nearest = preview.indices.reduce((best,value,i,list)=>
        Math.abs(value-frame)<Math.abs(list[best]-frame)?i:best,0);
      const sheet = preview.sheets.find(item=>nearest>=item.start && nearest<item.start+item.count);
      paint(sheet,sheet.image,nearest,preview);
    }
    portrait.hidden=true;
    screen.hidden=false;
  }
  return {draw,preload,get pending(){return !ready && !expired;}};
};
