'use strict';
(() => {
  const track = document.querySelector('.track');
  const stage = track.querySelector('.stage');
  const layer = stage.querySelector('.film-layer');
  const opening = stage.querySelector('.opening');
  const closing = stage.querySelector('.closing');
  const display = stage.querySelector('.stage-gallery');
  const glass = display.querySelector('.glass-wrap');
  const glassImage = glass.querySelector('img');
  const exhibit = glass.querySelector('.exhibit-film');
  const projectNo = display.querySelector('.project-number');
  const kind = display.querySelector('.project-kind');
  const title = display.querySelector('.project-title');
  const description = display.querySelector('.project-description');
  const caseLink = display.querySelector('.case-link');
  const chapterNav = stage.querySelector('.stage-nav');
  const caption = display.querySelector('.caption');
  const count = chapterNav.querySelector('.stage-count');
  const travel = stage.querySelector('#travel-next');
  const travelLabel = travel.querySelector('.scroll-label');
  const travelIcon = travel.querySelector('.scroll-icon');
  const reading = document.querySelector('#reading');
  const dialog = document.querySelector('#reader');
  const sheets = Array.from(reading.querySelectorAll('.read-section'));
  const closeButton = dialog.querySelector('.close-reader');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width:760px), (max-width:1100px) and (max-aspect-ratio:1/1)');
  const nativeTouch = matchMedia('(pointer:coarse)');
  const swipeDuration = 1.02;
  // The cut joins the camera approach to pose 0 of the registered swipe.
  const approachSeconds = (209-98)/25;
  const retinaArt=window.innerWidth*(window.devicePixelRatio || 1)>2150 || window.PortfolioPlayback?.requestUHD;
  const works = Array.from(document.querySelectorAll('.work-list li'), item => ({
    id: item.id, image: retinaArt ? item.dataset.image.replace('work/','work/retina/') : item.dataset.image,
    original: item.dataset.image,
    film: narrow.matches ? (item.dataset.mobileFilm || item.dataset.film) : item.dataset.film,
    category: item.dataset.category,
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
  let monitor=null, activeSheet=null, restoreY=null, frozenY=null;
  let playhead=0, goal=0, lastTick=0, painted=-1, jump=false;
  let lastScrollAt=0, sparseTouch=false;
  let roleRestore=null;
  const reducedView = () => reduced.matches || navigator.connection?.saveData;
  reduced.addEventListener?.('change',()=>location.reload());
  // The text index, cases and PDF are the normal path when motion is reduced.
  if (reducedView() || typeof dialog.showModal !== 'function') {
    document.querySelector('.scroll-label').textContent='Explore projects';
    return;
  }
  if (!window.createPortfolioCamera || !layer.querySelector('.locked-portrait')) return;
  const touchCamera = nativeTouch.matches || navigator.maxTouchPoints > 1 && narrow.matches;
  const refreshScene = () => { painted=-1;queue(); };
  const mobileCamera = touchCamera ? window.createTouchCamera?.(layer,refreshScene) : null;
  const camera = mobileCamera || window.createPortfolioCamera(layer);
  const hand=window.createPortfolioGesture(layer,()=>{painted=-1;queue()});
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
  glassImage.addEventListener('error',()=>{
    if (active>=0 && glassImage.getAttribute('src')!==works[active].original) glassImage.src=works[active].original;
    else glassImage.hidden=true;
  });
  glassImage.addEventListener('load',()=>{glassImage.hidden=false});

  function measure() {
    trackTop=track.getBoundingClientRect().top+window.scrollY;
    range=Math.max(1,track.offsetHeight-stage.offsetHeight);
    queue();
  }
  // Keep the entire screen above the caption even if a title wraps or the
  // visitor enlarges the type. This runs on layout changes, outside scrolling.
  function fitMonitor() {
    if (display.hidden) return;
    const height = caption.offsetTop - glass.offsetTop - 14;
    glass.style.setProperty('--reading-width', Math.max(1, Math.floor(height * 16 / 9)) + 'px');
  }
  if (typeof ResizeObserver === 'function') {
    const fit = new ResizeObserver(fitMonitor);
    fit.observe(caption);
    fit.observe(stage);
  }
  function moveTo(t, smooth=false) {
    if (!smooth) jump=true;
    const top=trackTop+range*clamp(t/32);
    window.scrollTo({top,behavior:smooth?'smooth':'instant'});
    queue();
  }
  const values = new Map();
  function styleValue(element,name,value) {
    if (values.get(name)===value) return;
    values.set(name,value);
    element.style.setProperty(name,value);
  }
  function prepareMonitor(index) {
    if (!monitor && !nativeTouch.matches && window.PortfolioMonitor) {
      monitor=PortfolioMonitor.create(glass.querySelector('canvas'),works.map(item=>item.image),index);
    }
  }
  function showExhibit(visible) {
    if (!visible || !works[active]?.film || document.hidden || dialog.open) {
      exhibit.pause();
      exhibit.hidden=true;
      return;
    }
    if (!exhibit.hasAttribute('src')) exhibit.src=works[active].film;
    exhibit.play().catch(()=>{exhibit.hidden=true});
  }
  exhibit.addEventListener('playing',()=>{
    exhibit.hidden=!(stage.dataset.view==='work' && works[active]?.film && !document.hidden && !dialog.open);
  });
  document.addEventListener('visibilitychange',()=>showExhibit(stage.dataset.view==='work'));
  dialog.addEventListener('close',()=>showExhibit(stage.dataset.view==='work'));
  function updateProject(index, elapsed) {
    const work=works[index];
    if (active!==index) {
      active=index;
      projectNo.textContent=String(index+1).padStart(2,'0')+' / 06';
      kind.textContent=work.category;
      title.textContent=work.title;
      description.textContent=work.description;
      caseLink.href=work.href;
      if(glassImage.getAttribute('src')!==work.image) glassImage.src=work.image;
      prepareMonitor(index);
      monitor?.update(index,.5);
      showExhibit(true);
    }
    const entering=clamp(elapsed/swipeDuration);
    const recovery=ramp(elapsed,3.18,4);
    const handPhase=index<works.length-1 && elapsed>=3.18 ? 1-recovery : entering;
    const travelFraction=hand.draw(handPhase);
    const arrival=entering<1 ? travelFraction : 1;
    const leave=index===works.length-1 ? ramp(elapsed,3.54,4) : recovery;
    const opacity=Math.min(ramp(entering,0,.32)*(.64+.36*ramp(arrival,0,.40)),1-leave);
    const x=(1-arrival)*43-leave*22;
    const turn=(1-arrival)*-10+leave*7;
    styleValue(glass,'opacity',opacity.toFixed(3));
    styleValue(glass,'transform','perspective(1100px) translate3d('+x.toFixed(2)+'%,0,0) rotateY('+turn.toFixed(2)+'deg)');
    styleValue(display,'--caption-alpha',Math.min(ramp(arrival,.12,.87),1-leave).toFixed(3));
  }
  function updateScene(t) {
    time=t;
    const isWork=t>=4 && t<28;
    const spot=isWork?Math.min(5,Math.floor((t-4)/4)):-1;
    const ended=t>=30.85;
    const newStep=isWork?spot+1:t>=28?7:0;
    const entranceAlpha=1-ramp(t,.25,1.65);
    const exitAlpha=ramp(t,30.85,31.72);
    const view=isWork?'work':ended?'return':'tunnel';
    if(stage.dataset.view!==view) {
      stage.dataset.view=view;
      if(!isWork) {hand.hide();showExhibit(false)}
      else if(active===spot) showExhibit(true);
    }
    styleValue(opening,'--open-alpha',entranceAlpha.toFixed(3));
    styleValue(opening,'--open-lift',(-22*(1-entranceAlpha)).toFixed(1)+'px');
    styleValue(closing,'--close-alpha',exitAlpha.toFixed(3));
    if (opening.inert!==(entranceAlpha<.015)) {
      opening.inert=entranceAlpha<.015;
      opening.setAttribute('aria-hidden',String(opening.inert));
    }
    if(closing.hidden===ended) closing.hidden=!ended;
    if(display.hidden===isWork) display.hidden=!isWork;
    // Only the registered arm patch moves over the locked plate in the exhibition.
    const depth=t<4 ? t/4 : t<=28 ? 1 : clamp((32-t)/4);
    const framing=ramp(depth,0,1);
    if (narrow.matches) {
      styleValue(layer,'--mobile-film-top',(framing*31.5).toFixed(2)+'%');
      styleValue(layer,'--mobile-film-height',(64-framing*16).toFixed(2)+'%');
    } else styleValue(layer,'--art-left',(16+framing*17).toFixed(2)+'%');
    camera.draw(depth,t<4 ? approachSeconds : undefined);
    if (isWork) updateProject(spot,t-4-spot*4);
    if (newStep!==step) {
      step=newStep;
      count.textContent='Scene '+String(step+1).padStart(2,'0')+' / 08';
      jumps.forEach((link,i)=>{if(i===step)link.setAttribute('aria-current','step');else link.removeAttribute('aria-current')});
    }
    const last=ended;
    const label=last?'Replay visit':time<1.6?'Scroll to enter':'Continue scrolling';
    if (travelLabel.textContent!==label) {
      travelLabel.textContent=label;
      travelIcon.textContent=last?'↺':'↓';
    }
    const href=last?'#entrance':'#'+stages[Math.min(step+1,7)].id;
    if (travel.getAttribute('href')!==href) travel.setAttribute('href',href);
  }
  function followTouchJourney(from, to, elapsed) {
    // A fling can move the native scroll position across an entire shot in a
    // single event. Carry the image through that shot before catching up.
    const reverse = to < from;
    const intervals = reverse ? [[28,32],[0,4]] : [[0,4+swipeDuration+.28],[28,32]];
    for (const [low,high] of intervals) {
      if (Math.min(from,to)>=high || Math.max(from,to)<=low) continue;
      const start = clamp(from,low,high);
      if (mobileCamera.pending) {
        mobileCamera.preload();
        return start;
      }
      const limit = elapsed * .0052;
      return reverse ? Math.max(to,low,start-limit) : Math.min(to,high,start+limit);
    }
    return null;
  }
  function render(now=performance.now()) {
    frame=0;
    goal=clamp((window.scrollY-trackTop)/range)*32;
    const dt=lastTick ? clamp(now-lastTick,1,50) : 16;
    const distance=goal-playhead;
    // Smooth wheel notches. A navigation link or scrollbar jump reaches its destination directly.
    const touch=nativeTouch.matches;
    const fillRefreshGap=touch && window.PortfolioPlayback.hz>=90 && time>=4 && time<28;
    const inGallery = goal >= 4 && goal < 28;
    const journey = mobileCamera && !jump && Math.abs(distance)>=.004 ? followTouchJourney(playhead,goal,dt) : null;
    if (journey !== null) playhead=journey;
    else if (jump || Math.abs(distance)>6 || Math.abs(distance)<.004) playhead=goal;
    else {
      const directTouch = touch && !sparseTouch && !fillRefreshGap;
      const remainder = directTouch ? 0 : Math.min((touch?3:6)/25,Math.abs(distance)*Math.exp(-dt/(fillRefreshGap?12:touch?20:32)));
      const advance = Math.abs(distance)-remainder;
      // Spread coarse wheel/touch bursts over display frames. The arm and bezel
      // always use this same clock, including when direction reverses mid-swipe.
      playhead += Math.sign(distance)*(inGallery ? Math.min(advance,dt*.0068) : advance);
    }
    // Wait at the gallery boundary on cold loads, after completing the approach.
    // Bound the wait by the same decoder result used by the hand renderer.
    const waitingForHand = !jump && hand.pending && playhead>=4 && playhead<28;
    if (waitingForHand) {
      hand.preload();
      playhead=distance>=0 ? 3.999 : 28;
    }
    const waitingForTravel = journey !== null && mobileCamera.pending;
    jump=false;
    if (playhead!==painted) { updateScene(playhead); painted=playhead; }
    syncReplayWheel();
    if (!waitingForHand && !waitingForTravel && Math.abs(goal-playhead)>.0001) { lastTick=now; queue(); }
    else lastTick=0;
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
    showExhibit(false);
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
    if(cue)moveTo(cue.time);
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
    if(link===travel && time<1.6) {moveTo(2.4,true);return}
    const sheet=sheets.some(s=>s.id===id);
    if(hash()!==id){history[dialog.open?'replaceState':'pushState'](sheet?{portfolioReader:true}:null,'','#'+id)}
    if(link===travel && time<30.85) {moveTo(stages.find(s=>s.id===id).time,true);return}
    route(id,true);
  });
  closeButton.addEventListener('click',closeReader);
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeReader()});
  dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)closeReader()});
  window.addEventListener('popstate',()=>route(hash()));
  window.addEventListener('hashchange',()=>{if(hash() && !dialog.open && !stages.some(s=>s.id===hash()))route(hash())});
  window.addEventListener('scroll',event=>{
    const at=event.timeStamp||performance.now();
    sparseTouch=at-lastScrollAt>26;
    lastScrollAt=at;
    queue();
  },{passive:true});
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
  window.addEventListener('resize',()=>{painted=-1; measure()},{passive:true});
  window.addEventListener('pagehide',()=>{
    try{sessionStorage.setItem('sc-visit-position',JSON.stringify({href:location.href,time}))}catch(_){}
  });
  const warmMonitor=()=>{
    hand.preload();
    const initial=Math.max(0,works.findIndex(work=>work.id===hash()));
    if(active<0) glassImage.src=works[initial].image;
    if (!nativeTouch.matches) {
      const portal=document.getElementById('entry-portal');
      if (portal && !portal.hidden) {
        window.addEventListener('portfolio:entrance-revealed',()=>{
          // Give the portal time to release its WebGL context before compiling the monitor.
          window.setTimeout(()=>{if(!document.hidden) prepareMonitor(initial)},100);
        },{once:true});
      } else prepareMonitor(initial);
    }
    window.PortfolioPlayback.select();
    if (!hash() && time<4) camera.preload();
  };
  if (!hash()) {
    const poster=layer.querySelector('.entrance-still');
    Promise.allSettled([poster.decode(), mobileCamera?.preload()]).then(()=>{
      document.documentElement.dataset.entranceReady='true';
      window.dispatchEvent(new Event('portfolio:entrance-ready'));
    });
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(warmMonitor,{timeout:1500});
  else window.setTimeout(warmMonitor,350);
  measure();
  const navigation=performance.getEntriesByType('navigation')[0];
  if(navigation?.type==='back_forward'){
    try{const saved=JSON.parse(sessionStorage.getItem('sc-visit-position'));if(saved?.href===location.href)restoreY=saved.time}catch(_){}
  }
  if(restoreY!==null) moveTo(restoreY);
  if(hash()&&(restoreY===null||sheets.some(s=>s.id===hash()))) route(hash());
  queue();
})();
