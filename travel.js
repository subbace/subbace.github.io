'use strict';

// Two short, native HD clips cover the trip to the gallery in either direction.
// Inside the gallery the browser displays one photograph. Scroll only moves the exhibits.
window.createPortfolioCamera = function createPortfolioCamera(layer) {
  const [arrival, departure] = layer.querySelectorAll('video');
  const portrait = layer.querySelector('.locked-portrait');
  const well = layer.querySelector('.entrance-still');
  const setVisible = (node, visible) => { if (node.hidden === visible) node.hidden = !visible; };
  const failed = new Set();
  const pending = new Set();
  const playback=window.PortfolioPlayback;
  if (playback.requestUHD) {
    for (const img of [well,portrait]) img.sizes='3840px';
  }
  let clip = null, depth = 0, direction = 1, speed = 1;
  let endpoint;
  let lastInput = 0, stopTimer = 0, pendingPlay = false, inTransit = false;
  let lastSeek = -Infinity;

  function showBoundary(atGallery) {
    for (const video of [arrival,departure]) {
      if (!video.paused) video.pause();
      setVisible(video,false);
    }
    setVisible(portrait,atGallery);
  }
  async function load(video) {
    if (video.hasAttribute('src') || failed.has(video) || pending.has(video)) return;
    pending.add(video);
    try {
      const profile=await playback.select();
      video.dataset.fps=String(profile.fps);
      video.dataset.width=String(profile.width);
      video.preload='auto';
      video.src=video.dataset.src.replace('.mp4',profile.suffix+'.mp4');
    } finally {pending.delete(video)}
  }
  function reconcile(settle=false) {
    const video=clip;
    if (!inTransit || !video || !Number.isFinite(video.duration) || failed.has(video)) return;
    const end=Math.max(0,video.duration-1/(Number(video.dataset.fps)||25));
    const position=depth*Math.min(end,endpoint??end);
    const target=video===arrival ? position : end-position;
    const error=target-video.currentTime;
    const now=performance.now();
    // Let the gallery own the lateral motion that follows the cut.
    settle ||= endpoint!==undefined && depth>.92 && direction>0;
    if (settle && !video.paused) video.pause();
    const tolerance=settle ? .55/(Number(video.dataset.fps)||25) : .24;
    if (!video.seeking && Math.abs(error)>tolerance && (settle || now-lastSeek>80)) {
      lastSeek=now;
      video.currentTime=target;
      return;
    }
    if (video.readyState<2 || video.seeking || Math.abs(error)>.28) return;
    setVisible(portrait,false);
    setVisible(video===arrival?departure:arrival,false);
    setVisible(video,true);
    if (!settle && !pendingPlay && now-lastInput<90 && video.paused) {
      pendingPlay=true;
      video.play().catch(()=>{}).finally(()=>{
        pendingPlay=false;
        if (clip!==video || !inTransit || performance.now()-lastInput>=90) video.pause();
      });
    }
  }
  for (const video of [arrival,departure]) {
    for (const name of ['loadedmetadata','loadeddata','seeked']) {
      video.addEventListener(name,()=>{
        if (video===clip) reconcile(performance.now()-lastInput>=90);
      });
    }
    video.addEventListener('error',()=>{
      if (video.getAttribute('src')!==video.dataset.src) {
        video.dataset.fps='25';
        video.dataset.width='1920';
        video.src=video.dataset.src;
        return;
      }
      failed.add(video);
      if (video===clip && inTransit) showBoundary(depth>=.5);
    });
  }
  function repairStill(image, name) {
    image.addEventListener('error',()=>{
      if (image.hasAttribute('srcset')) { image.removeAttribute('srcset'); return; }
      if (!image.src.endsWith('/film/'+name+'.webp')) image.src='assets/film/'+name+'.webp';
    });
  }
  repairStill(portrait,'portrait');
  repairStill(well,'entrance');

  function draw(next, nextEndpoint) {
    const now=performance.now();
    const change=next-depth;
    if (next<=0 || next>=1) {
      if (clip || next!==depth || !layer.dataset.shot) {
        clearTimeout(stopTimer);
        clip=null;
        inTransit=false;
        showBoundary(next>=1);
        layer.dataset.shot=next>=1?'gallery':'well';
      }
      depth=next;
      return;
    }
    if (Math.abs(change)<.00001 && inTransit) return;
    const dt=Math.max(12,Math.min(150,now-lastInput));
    direction=change===0?direction:Math.sign(change);
    speed=Math.max(.5,Math.min(3.5,Math.abs(change)*4920/dt));
    const wanted=direction>0?arrival:departure;
    const switched=wanted!==clip;
    if (switched) {
      if (clip) clip.pause();
      clip=wanted;
      lastSeek=-Infinity;
    }
    depth=next;
    endpoint=nextEndpoint;
    inTransit=true;
    layer.dataset.shot='travel';
    lastInput=now;
    if (failed.has(wanted)) {showBoundary(depth>=.5);return}
    load(wanted);
    if (Math.abs(wanted.playbackRate-speed)>.15) wanted.playbackRate=speed;
    reconcile();
    clearTimeout(stopTimer);
    stopTimer=setTimeout(()=>reconcile(true),95);
  }
  return {draw,preload:()=>load(arrival)};
};
