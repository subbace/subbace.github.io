'use strict';

(() => {
  const portal = document.getElementById('entry-portal');
  if (!portal) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = performance.getEntriesByType('navigation')[0];
  const cameFromPortfolio = () => {
    if (!document.referrer) return false;
    try {
      const from = new URL(document.referrer);
      return from.origin === location.origin && from.pathname.endsWith('/cases.html');
    } catch { return false; }
  };
  if (location.hash || reduced.matches || navigator.connection?.saveData ||
      navigation?.type === 'back_forward' || cameFromPortfolio() || window.scrollY > 0) return;
  if (navigation?.type === 'reload') {
    try {
      const saved = JSON.parse(sessionStorage.getItem('sc-visit-position'));
      if (saved?.href === location.href && saved.time > 0.05) return;
    } catch { /* Storage is optional. */ }
  }

  // This is an art-directed lens. Accretion bands and the compressed secondary
  // image of the disk are drawn analytically; the flight has no simulation dependency.
  const vertexSource = 'attribute vec2 corner;void main(){gl_Position=vec4(corner,0.,1.);}';
  const fragmentSource = [
    'precision highp float;',
    'uniform vec2 viewport, origin;',
    'uniform float unit, journey, clock, blur;',
    'const float PI=3.14159265;',
    'mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}',
    'float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
    'float current(float r,float angle,float t){',
    '  float rotation=t*(.8+1.9/(r+.32));',
    '  float wind=angle*3.-rotation+r*2.9;',
    '  float flow=sin(wind)*.42+sin(wind*2. +sin(r*2.-t))*.22;',
    '  float filaments=.5+.5*sin(r*51.+flow*8.+sin(angle*8.+r*8.-rotation)*.52);',
    '  float knots=noise(vec2(r*3.1+sin(wind)*.34,cos(wind)*2.+sin(wind)*1.3));',
    '  return .11+.53*knots+.66*pow(filaments,2.5)+.22*pow(.5+.5*sin(r*111.+flow*6.-t*.7),5.);',
    '}',
    'float stars(vec2 p,float advance,float streak,float seed){',
    '  float r=max(length(p),.018),angle=atan(p.y,p.x);',
    '  float bands=82.+seed*25.;',
    '  vec2 grid=vec2(fract(angle/(2.*PI)+.5+.009/(r+.12)+seed)*bands,log(r)*3.9-advance*(1.+seed*.3)+seed*31.);',
    '  vec2 cell=floor(grid),uv=fract(grid)-.5;',
    '  float ident=hash(cell+seed),side=hash(cell.yx+seed+8.);',
    '  vec2 shift=vec2(side-.5,hash(cell+3.1)-.5)*.54;',
    '  vec2 d=uv-shift;',
    '  float width=(.033+.04*ident)/max(.55,sqrt(r));',
    '  float tail=.028+.53*streak*(.45+ident);',
    '  float kernel=exp(-d.x*d.x/(width*width)-pow(d.y/tail,2.));',
    '  return kernel*smoothstep(.71,.99,ident)*(.65+.35*side);',
    '}',
    'void main(){',
    '  vec2 screen=(gl_FragCoord.xy-origin)/min(viewport.x,viewport.y);',
    '  vec2 q=rotate(-.22-.21*journey)*screen/unit;',
    '  float r=max(length(q),.001),a=atan(q.y,q.x);',
    '  float speed=journey*journey,advance=.14*clock+5.8*journey*journey*journey;',
    '  vec2 sky=rotate(.028*clock+.35*speed)*screen;',
    '  float wind=stars(sky,advance,speed,.11)+stars(sky*1.52,advance*.75,speed,.69)*.68;',
    '  vec3 space=vec3(.008,.015,.037)+vec3(.02,.041,.09)*exp(-length(screen)*1.1);',
    '  float neb=noise(sky*3.1+vec2(.4,.26))*.5+noise(sky*7.0)*.24;',
    '  space+=vec3(.024,.024,.065)*neb+vec3(.64,.77,1.)*wind;',
    '  float shadow=smoothstep(.93,1.015,r);',
    '  vec3 col=mix(vec3(.002,.003,.009),space,shadow);',
    '  vec2 disk=vec2(q.x,q.y/(.190+.022*sin(q.x*1.6-clock*.8)));',
    '  float d=max(length(disk),.001),theta=atan(disk.y,disk.x);',
    '  float direct=smoothstep(.94,1.23,d)*(1.-smoothstep(2.4,4.35,d));',
    '  direct*=mix(1.,shadow,smoothstep(-.03,.04,q.y));',
    '  float heat=(.85+.45*cos(theta+2.7)) * exp(-.31*max(0.,d-1.));',
    '  float fil=current(d,theta,clock);',
    '  vec3 fog=vec3(.18,.29,.61);',
    '  vec3 gas=mix(vec3(.33,.51,.97),vec3(1.,.80,.65),.37+.28*cos(theta+1.35));',
    '  col+=direct*heat*(gas*fil+vec3(.42,.57,.83)*pow(fil,4.)*.52);',
    '  float upper=smoothstep(-.08,.24,q.y);',
    '  float beam=.70+.30*cos(a-2.6);',
    '  float dz=r-(1.+.045*sin(a+.7));',
    '  float lace=current(1.+max(dz,0.)*4.3,a,clock);',
    '  float arch=exp(-pow((dz-.082)/.145,2.))*(.12+upper*.85);',
    '  col+=gas*arch*beam*(.28+lace*.54);',
    '  float lens=exp(-abs(r-.986)*63.)+exp(-abs(r-1.015)*101.)*.42;',
    '  col+=vec3(.91,.91,1.)*lens*beam*(.34+upper*.54);',
    '  col+=fog*beam*exp(-abs(r-1.02)*6.)*.37;',
    '  float slit=exp(-abs(q.y)*22./(1.+.36*d))*exp(-abs(q.x)*.83);',
    '  col+=vec3(.41,.50,.78)*slit*.62;',
    '  col=1.-exp(-col*1.42);',
    '  float iris=smoothstep(.58,.92,journey);',
    '  float alpha=mix(1.,smoothstep(.0,.93,r),iris);',
    '  alpha*=1.-smoothstep(.89,1.,journey);',
    '  gl_FragColor=vec4(col,alpha);',
    '}'
  ].join('\n');

  function makeRenderer() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', {alpha:true,antialias:false,depth:false,stencil:false,
      premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
    if (!gl) return null;
    const scoped = [];
    function shader(type, source) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      scoped.push(s);
      return s;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    const valid = gl.getProgramParameter(program, gl.LINK_STATUS);
    for (const s of scoped) gl.deleteShader(s);
    if (!valid) {gl.deleteProgram(program);return null;}
    gl.useProgram(program);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
    const u = {};
    for (const id of ['viewport','origin','unit','journey','clock']) u[id] = gl.getUniformLocation(program,id);
    canvas.className = 'portal-flight';
    portal.prepend(canvas);
    let lastWidth=0, lastHeight=0, active=true;
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      active=false;
      delete portal.dataset.renderer;
    },{once:true});
    function render(x,y,scale,progress,seconds) {
      if (!active) return;
      const w = portal.clientWidth, h = portal.clientHeight;
      if (w!==lastWidth || h!==lastHeight) {
        const density = Math.min(1.20, Math.sqrt(420000/Math.max(1,w*h)));
        canvas.width = Math.max(2,Math.round(w*density));
        canvas.height = Math.max(2,Math.round(h*density));
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.uniform2f(u.viewport,canvas.width,canvas.height);
        lastWidth=w; lastHeight=h;
      }
      gl.uniform2f(u.origin,x*canvas.width,(1-y)*canvas.height);
      gl.uniform1f(u.unit,scale);
      gl.uniform1f(u.journey,progress);
      gl.uniform1f(u.clock,seconds);
      gl.drawArrays(gl.TRIANGLES,0,3);
      portal.dataset.renderer='webgl';
    }
    function dispose(){
      gl.deleteBuffer(buf);gl.deleteProgram(program);
      canvas.remove();
      const loss=gl.getExtension('WEBGL_lose_context');
      loss?.loseContext();
    }
    return {render,dispose};
  }

  const poster = document.querySelector('.entrance-still');
  let target = [.5,.48];
  function align() {
    if (!poster) return;
    const r = poster.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // The central blue shaft is at (49.6%, 49.4%) in the 16:9 master.
    const magnification = Math.max(r.width/1920,r.height/1080);
    const pos = getComputedStyle(poster).objectPosition.split(' ').map(parseFloat);
    const x = r.x+(r.width-1920*magnification)*pos[0]/100+1920*.496*magnification;
    const y = r.y+(r.height-1080*magnification)*pos[1]/100+1080*.494*magnification;
    target = [x/portal.clientWidth,y/portal.clientHeight];
  }
  const inputs = ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide'];
  let field = null, frame = 0, closed = false, begun, ready = false, crossing = null;
  let hardTimer = 0;
  function clearPortal() {
    if (closed) return;
    closed = true;
    portal.hidden = true;
    cancelAnimationFrame(frame);
    clearTimeout(hardTimer);
    field?.dispose();
    window.removeEventListener('portfolio:entrance-ready', release);
    document.removeEventListener('portfolio:entrance-ready', release);
    window.removeEventListener('resize',align);
    for(const input of inputs) window.removeEventListener(input,clearPortal,true);
    reduced.removeEventListener?.('change',clearPortal);
    window.dispatchEvent(new Event('portfolio:entrance-revealed'));
  }
  function release() { ready=true;align(); }
  function smooth(a,b,t){const n=Math.max(0,Math.min(1,(t-a)/(b-a)));return n*n*(3-2*n);}
  function draw(now) {
    if (closed) return;
    if (begun===undefined) {begun=now;align();}
    const elapsed=now-begun;
    // Drift until the real entrance is ready, then make one continuous dive.
    // The deadline keeps navigation available even if a poster fails on a slow network.
    if (crossing===null && ((ready&&elapsed>=440)||elapsed>=1060)) crossing=now;
    const flight=crossing===null?0:Math.min(1,(now-crossing)/1370);
    const progress=crossing===null?.14*Math.min(1,elapsed/440):.14+.86*flight;
    const steer=smooth(.14,.81,progress);
    const x=.5+(target[0]-.5)*steer;
    const y=.47+(target[1]-.47)*steer;
    const scale=.104+.063*progress+.15*progress*progress+2.45*Math.pow(progress,6);
    portal.style.setProperty('--origin-x',x*100+'%');
    portal.style.setProperty('--origin-y',y*100+'%');
    portal.style.setProperty('--lens-zoom',String(scale/.104));
    portal.style.setProperty('--portal-label',String(1-smooth(.16,.47,progress)));
    if (field) field.render(x,y,scale,progress,elapsed/1000);
    if (portal.dataset.renderer!=='webgl') {
      portal.style.opacity=String(1-smooth(.75,1,progress));
    }
    if (flight>=1) clearPortal();
    else frame=requestAnimationFrame(draw);
  }

  portal.hidden=false;
  for (const event of inputs) window.addEventListener(event,clearPortal,{capture:true,passive:true});
  reduced.addEventListener?.('change',clearPortal);
  window.addEventListener('resize',align,{passive:true});
  window.addEventListener('portfolio:entrance-ready',release,{once:true});
  document.addEventListener('portfolio:entrance-ready',release,{once:true});
  hardTimer=setTimeout(clearPortal,2700);
  ready=document.documentElement.dataset.entranceReady==='true';
  try { field=makeRenderer(); } catch { /* The CSS lens uses the same camera path. */ }
  frame=requestAnimationFrame(draw);
})();
