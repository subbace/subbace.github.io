'use strict';
window.PortfolioPlayback = (() => {
  const parameters = new URLSearchParams(location.search);
  const requestUHD = parameters.get('quality') === '4k';
  const denseScreen = window.innerWidth * (window.devicePixelRatio || 1) >= 2400;
  const wantsUHD = requestUHD || (denseScreen && !matchMedia('(pointer:coarse)').matches);
  let measuredHz = 60;
  const base = {width:1920,height:1080,fps:25,suffix:''};
  function measureRefresh() {
    return new Promise(resolve=>{
      let previous=0, finished=false, handle=0;
      const gaps=[];
      const finish=()=>{
        if (finished) return;
        finished=true;
        cancelAnimationFrame(handle);
        clearTimeout(timeout);
        if (gaps.length>=4) {
          gaps.sort((a,b)=>a-b);
          measuredHz=Math.round(1000/gaps[Math.floor(gaps.length/2)]);
        }
        resolve(measuredHz);
      };
      const tick=now=>{
        if (previous>0 && now>previous) gaps.push(now-previous);
        previous=now;
        if (gaps.length>=10) finish();
        else handle=requestAnimationFrame(tick);
      };
      const timeout=setTimeout(finish,420);
      handle=requestAnimationFrame(tick);
    });
  }
  async function canDecode(profile) {
    if (!navigator.mediaCapabilities?.decodingInfo) return profile.fps<=60 && profile.width===1920;
    try {
      const info=await navigator.mediaCapabilities.decodingInfo({type:'file',video:{
        contentType:'video/mp4; codecs="'+profile.codec+'"',width:profile.width,height:profile.height,
        bitrate:profile.bitrate,framerate:profile.fps}});
      return info.supported && info.smooth;
    } catch { return false; }
  }
  let choice;
  async function select() {
    const hz=await measureRefresh();
    const net=navigator.connection;
    if (!requestUHD && parameters.get('fps')!=='120' &&
        (net?.saveData || ['slow-2g','2g','3g'].includes(net?.effectiveType))) return base;
    const high=parameters.get('fps')==='120' || hz>=90;
    const candidates=[];
    function offer(width,fps,suffix,codec,bitrate) {
      candidates.push({width,height:width===3840?2160:1080,fps,suffix,codec,bitrate});
    }
    if (wantsUHD && high) offer(3840,120,'-4k-120','avc1.64003C',41000000);
    if (high) offer(1920,120,'-120','avc1.640033',19600000);
    if (wantsUHD) offer(3840,60,'-4k-60','avc1.640034',30000000);
    if (wantsUHD) offer(3840,25,'-4k','avc1.640033',26000000);
    offer(1920,60,'-60','avc1.64002A',16000000);
    for (const profile of candidates) {
      if (await canDecode(profile)) return profile;
    }
    return base;
  }
  return {
    requestUHD,base,get hz(){return measuredHz;},
    select(){return choice || (choice=select());}
  };
})();
