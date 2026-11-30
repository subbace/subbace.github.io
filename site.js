'use strict';
(() => {
  const track = document.querySelector('.track');
  const stage = track.querySelector('.stage');
  const video = stage.querySelector('video');
  const layer = stage.querySelector('.film-layer');
  const still = stage.querySelector('.entrance-still');
  const opening = stage.querySelector('.opening');
  const closing = stage.querySelector('.closing');
  const display = stage.querySelector('.stage-gallery');
  const glass = display.querySelector('.glass-wrap');
  const glassImage = glass.querySelector('img');
  const projectNo = display.querySelector('.project-number');
  const kind = display.querySelector('.project-kind');
  const title = display.querySelector('.project-title');
  const description = display.querySelector('.project-description');
  const caseLink = display.querySelector('.case-link');
  const chapterNav = stage.querySelector('.stage-nav');
  const count = chapterNav.querySelector('.stage-count');
  const travel = stage.querySelector('#travel-next');
  const travelLabel = travel.querySelector('.scroll-label');
  const travelIcon = travel.querySelector('.scroll-icon');
  const reading = document.querySelector('#reading');
  const dialog = document.querySelector('#reader');
  const sheets = Array.from(reading.querySelectorAll('.read-section'));
  const closeButton = dialog.querySelector('.close-reader');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width:760px)');
  const works = Array.from(document.querySelectorAll('.work-list li'), item => ({
    id: item.id, image: item.dataset.image, category: item.dataset.category,
    title: item.querySelector('strong').textContent, description: item.dataset.description,
    href: item.querySelector('a').getAttribute('href')
  }));
  const stages = [{id:'entrance',name:'Entrance',time:0},
    ...works.map((work,i) => ({id:work.id,name:work.title,time:6.25+i*4})),
    {id:'return',name:'Return',time:32}];
  const clamp = (n,lo=0,hi=1) => Math.min(hi,Math.max(lo,n));
  const ramp = (n,a,b) => {const t=clamp((n-a)/(b-a));return t*t*(3-2*t)};
  const hash = () => window.location.hash.slice(1);
  let frame=0, range=1, trackTop=0, time=0, active=-1, step=-1;
  let monitor=null, loaded=false, triedMedia=false, broken=false, activeSheet=null, restoreY=null, frozenY=null;
  let roleRestore=null;
  const reducedView = () => reduced.matches || navigator.connection?.saveData;
  reduced.addEventListener?.('change',()=>location.reload());
  // The text index, cases and PDF are the normal path when motion is reduced.
  if (reducedView() || typeof dialog.showModal !== 'function') {
    document.querySelector('.scroll-label').textContent='Explore projects';
    return;
  }
  document.documentElement.classList.add('cinema');
  chapterNav.hidden=false;
  stages.forEach((item,i) => {
    const link=document.createElement('a');
    link.href='#'+item.id;
    link.title=item.name;
    link.setAttribute('aria-label',(i+1)+' of '+stages.length+' — '+item.name);
    chapterNav.querySelector('nav').append(link);
  });
  const jumps=Array.from(chapterNav.querySelectorAll('nav a'));
  dialog.querySelector('.sheet-content').append(reading);
  window.history.scrollRestoration='manual';

  function measure() {
    trackTop=track.getBoundingClientRect().top+window.scrollY;
    range=Math.max(1,track.offsetHeight-stage.offsetHeight);
    queue();
  }
  function moveTo(t, smooth=false) {
    const top=trackTop+range*clamp(t/32);
    window.scrollTo({top,behavior:smooth?'smooth':'instant'});
  }
  function loadMedia() {
    if (triedMedia || broken) return;
    triedMedia=true;
    video.preload='auto';
    video.src='assets/film/'+(narrow.matches?'portfolio-mobile.mp4':'portfolio.mp4');
    video.load();
  }
  function seek() {
    if (!loaded || broken || !Number.isFinite(video.duration) || video.seeking) return;
    const target=Math.min(time,Math.max(0,video.duration-.045));
    if (Math.abs(video.currentTime-target)>.024) {
      try {video.currentTime=target} catch (_) { /* A later data event retries. */ }
    }
  }
  function updateMedia() {
    loaded=true;
    if (video.readyState>=2) layer.classList.add('ready');
    seek();
  }
  video.addEventListener('loadedmetadata',updateMedia);
  video.addEventListener('loadeddata',updateMedia);
  video.addEventListener('seeked',updateMedia);
  video.addEventListener('error',()=>{broken=true;layer.classList.remove('ready');queue()});

  function updateProject(index,local) {
    const w=works[index];
    if (active!==index) {
      active=index;
      projectNo.textContent=String(index+1).padStart(2,'0')+' / 06';
      kind.textContent=w.category;title.textContent=w.title;
      description.textContent=w.description;caseLink.href=w.href;
      glassImage.src=w.image;
    }
    if (!monitor && window.PortfolioMonitor) {
      monitor=PortfolioMonitor.create(glass.querySelector('canvas'),works.map(item=>item.image));
    }
    // The plate reaches maximum finger extension at beat +1.04 s.
    const arrival=ramp(local,.80,1.66);
    const leaveStart=index===5?3.48:4.54;
    const leave=ramp(local,leaveStart,leaveStart+.32);
    const phase=.16*arrival+.64*ramp(local,1.66,leaveStart)+.2*leave;
    monitor?.update(index,phase);
    glass.style.opacity=String(Math.min(arrival,1-leave*.85));
    glass.style.transform='translateX('+((1-arrival)*13-leave*13).toFixed(2)+'%)';
    stage.style.setProperty('--gallery-alpha',String(Math.min(ramp(local,.79,1.18),1-ramp(time,27.54,28))));
  }
  function render() {
    frame=0;
    time=clamp((window.scrollY-trackTop)/range)*32;
    if (time>.01) loadMedia();
    seek();
    const isWork=time>=4.76&&time<28;
    const ended=time>=30.85;
    const spot=isWork?clamp(Math.floor((time-4-.87)/4),0,5):-1;
    const newStep=isWork?spot+1:time>=28?7:0;
    const entranceAlpha=1-ramp(time,.25,1.65);
    const exitAlpha=ramp(time,30.85,31.72);
    stage.dataset.view=isWork?'work':ended?'return':'tunnel';
    stage.style.setProperty('--open-alpha',String(entranceAlpha));
    stage.style.setProperty('--open-lift',(-22*(1-entranceAlpha)).toFixed(1)+'px');
    stage.style.setProperty('--close-alpha',String(exitAlpha));
    opening.setAttribute('aria-hidden',String(entranceAlpha<.015));opening.inert=entranceAlpha<.015;
    closing.hidden=!ended;
    display.hidden=!isWork;
    const centerShift=16*(1-ramp(time,.10,3.8))+9*ramp(time,2.0,4.7)*(1-ramp(time,27.7,30))+16*ramp(time,29,32);
    stage.style.setProperty('--film-x',centerShift.toFixed(2)+'%');
    const mobileView=ramp(time,2.1,4.75)*(1-ramp(time,27.72,31.2));
    stage.style.setProperty('--mobile-film-top',(mobileView*24).toFixed(2)+'%');
    stage.style.setProperty('--mobile-film-height',(64-mobileView*12).toFixed(2)+'%');
    stage.style.setProperty('--mobile-focus',(50+mobileView*7).toFixed(2)+'%');
    if (broken) {
      const fallback=isWork?'assets/film/portrait.webp':'assets/film/entrance.webp';
      if (still.getAttribute('src')!==fallback) still.src=fallback;
    }
    if (isWork) updateProject(spot,time-(4+spot*4));
    if (newStep!==step) {
      step=newStep;
      count.textContent='Scene '+String(step+1).padStart(2,'0')+' / 08';
      jumps.forEach((link,i)=>{if(i===step)link.setAttribute('aria-current','step');else link.removeAttribute('aria-current')});
    }
    const last=ended;
    travelLabel.textContent=last?'Replay visit':time<1.6?'Scroll to enter':'Continue scrolling';
    travelIcon.textContent=last?'↺':'↓';
    travel.href=last?'#entrance':'#'+stages[Math.min(step+1,7)].id;
    syncReplayWheel();
  }
  function queue() {if (!frame) frame=requestAnimationFrame(render)}
  function showSheet(section) {
    const open=dialog.open;
    if (!open) {
      frozenY=window.scrollY;
      roleRestore=document.activeElement;
      document.documentElement.classList.add('reader-open');
    }
    sheets.forEach(s=>s.hidden=s!==section);
    activeSheet=section;
    dialog.setAttribute('aria-labelledby',section.querySelector('h2').id);
    if(!open)dialog.showModal();
    dialog.scrollTop=0;
    if(!open)closeButton.focus({preventScroll:true});
  }
  function hideSheet() {
    if(!dialog.open)return;
    dialog.close();
    document.documentElement.classList.remove('reader-open');
    if (frozenY!==null) window.scrollTo({top:frozenY,behavior:'instant'});
    if (roleRestore instanceof HTMLElement && roleRestore.isConnected) roleRestore.focus({preventScroll:true});
    activeSheet=null;roleRestore=null;frozenY=null;
  }
  function route(id, fromLink=false) {
    const section=sheets.find(s=>s.id===id);
    if(section){showSheet(section);return}
    const wasOpen=dialog.open;
    hideSheet();
    if (wasOpen && !fromLink) return;
    const cue=stages.find(s=>s.id===id);
    if(cue){loadMedia();moveTo(cue.time)}
  }
  function closeReader() {
    if (!activeSheet)return;
    if(history.state?.portfolioReader){history.back();return}
    history.replaceState(null,'',location.href.split('#')[0]);
    hideSheet();
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
    const link=event.target.closest('a[href^="#"]');
    if(!link)return;
    const id=link.hash.slice(1);
    if(!stages.some(s=>s.id===id)&&!sheets.some(s=>s.id===id))return;
    event.preventDefault();
    if(link===travel && time<1.6) {loadMedia();moveTo(2.4,true);return}
    const sheet=sheets.some(s=>s.id===id);
    if(hash()!==id){history[dialog.open?'replaceState':'pushState'](sheet?{portfolioReader:true}:null,'','#'+id)}
    route(id,true);
  });
  closeButton.addEventListener('click',closeReader);
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeReader()});
  dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)closeReader()});
  window.addEventListener('popstate',()=>route(hash()));
  window.addEventListener('hashchange',()=>{if(hash() && !dialog.open && !stages.some(s=>s.id===hash()))route(hash())});
  window.addEventListener('scroll',queue,{passive:true});
  // At the last pose a separate, deliberate gesture can start a new visit.
  // Inertial events from the gesture that brought the visitor here leave the contact links in place.
  let lastWheel=-Infinity, touchAtEnd=null, replayTail=false, tailTimer=0, wheelGate=false;
  function replayAtEnd() {
    if(dialog.open || time<31.95)return;
    if(hash())history.replaceState(null,'',location.href.split('#')[0]);
    moveTo(0);
  }
  function syncReplayWheel() {
    const needed=replayTail || time>=31.95;
    if(needed===wheelGate)return;
    wheelGate=needed;
    if(needed)window.addEventListener('wheel',handleReplayWheel,{passive:false,capture:true});
    else window.removeEventListener('wheel',handleReplayWheel,true);
  }
  function handleReplayWheel(event) {
    if(dialog.open || event.ctrlKey || event.deltaY<=0)return;
    const gap=(event.timeStamp || performance.now())-lastWheel;
    if(replayTail && gap>=190) {
      replayTail=false;
      clearTimeout(tailTimer);
      syncReplayWheel();
    }
    const start=!replayTail && time>=31.95 && event.deltaY>12 && gap>450;
    if(!start && !(replayTail && gap<190))return;
    event.preventDefault();
    replayTail=true;
    clearTimeout(tailTimer);
    // Keep interception available when a busy renderer delivers already-timestamped events late.
    tailTimer=setTimeout(()=>{replayTail=false;syncReplayWheel()},1200);
    if(start)replayAtEnd();
  }
  window.addEventListener('wheel',event=>{lastWheel=event.timeStamp || performance.now()},{passive:true});
  window.addEventListener('touchstart',event=>{
    touchAtEnd=time>=31.95 && !dialog.open && event.touches.length===1 ? event.touches[0].clientY : null;
  },{passive:true});
  window.addEventListener('touchend',event=>{
    if(touchAtEnd!==null && touchAtEnd-event.changedTouches[0].clientY>65)replayAtEnd();
    touchAtEnd=null;
  },{passive:true});
  window.addEventListener('resize',measure,{passive:true});
  window.addEventListener('pagehide',()=>{
    try{sessionStorage.setItem('sc-visit-position',JSON.stringify({href:location.href,time}))}catch(_){}
  });
  measure();
  const navigation=performance.getEntriesByType('navigation')[0];
  if(navigation?.type==='back_forward'){
    try{const saved=JSON.parse(sessionStorage.getItem('sc-visit-position'));if(saved?.href===location.href)restoreY=saved.time}catch(_){}
  }
  if(restoreY!==null) moveTo(restoreY);
  if(hash()&&(restoreY===null||sheets.some(s=>s.id===hash()))) route(hash());
  render();
})();
