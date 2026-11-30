/* create(canvas, imageURLs, initialChapter?) returns update(chapter, progress) and dispose(). */
(function () {
  "use strict";

  const vertexSource = `
    attribute vec2 corner;
    uniform float viewportRatio;
    uniform float swipe;
    varying vec2 uv;
    varying float side;
    void main() {
      uv = corner;
      float arc = (corner.x * 2.0 - 1.0) * 0.48;
      float x = sin(arc) / sin(0.48);
      float y = (0.5 - corner.y) * 1.125;
      float z = (1.0 - cos(arc)) / sin(0.48);
      float yaw = -0.085 + 0.30 * swipe;
      float rx = cos(yaw) * x + sin(yaw) * z;
      float rz = cos(yaw) * z - sin(yaw) * x;
      float pitch = 0.055;
      float ry = cos(pitch) * y - sin(pitch) * rz;
      float depth = 1.0 - (sin(pitch) * y + cos(pitch) * rz) / 4.0;
      float scale = min(0.83, viewportRatio * 0.83 / 1.77778);
      vec2 fit = vec2(scale * 1.77778 / viewportRatio, scale * 1.77778);
      gl_Position = vec4(vec2(rx + 0.12 * swipe, ry) * fit, 0.0, depth);
      side = sin(arc + yaw);
    }
  `;
  const fragmentSource = `
    precision mediump float;
    uniform sampler2D artwork;
    uniform float imageRatio;
    uniform float feather;
    varying vec2 uv;
    varying float side;
    float roundedBox(vec2 p, vec2 halfSize, float radius) {
      vec2 q = abs(p) - halfSize + radius;
      return min(max(q.x, q.y), 0.0) + length(max(q, vec2(0.0))) - radius;
    }
    void main() {
      const float ratio = 1.77778;
      vec2 halfSize = vec2(ratio, 1.0) * 0.5;
      vec2 p = (uv - 0.5) * vec2(ratio, 1.0);
      float edge = roundedBox(p, halfSize, 0.037);
      float coverage = 1.0 - smoothstep(-feather, 0.0, edge);
      if (coverage <= 0.0) discard;
      vec2 aperture = halfSize - vec2(0.016);
      float inside = 1.0 - smoothstep(-feather, 0.0, roundedBox(p, aperture, 0.022));
      float screenRatio = aperture.x / aperture.y;
      vec2 sampleUV = (p / (2.0 * aperture)) *
        vec2(max(1.0, screenRatio / imageRatio), max(1.0, imageRatio / screenRatio)) + 0.5;
      vec3 screen = vec3(0.016, 0.023, 0.032);
      if (all(greaterThanEqual(sampleUV, vec2(0.0))) && all(lessThanEqual(sampleUV, vec2(1.0)))) {
        screen = texture2D(artwork, sampleUV).rgb * (1.0 - 0.026 * abs(side));
      }
      float rim = smoothstep(-0.006, -0.001, edge);
      vec3 frame = mix(vec3(0.029, 0.043, 0.054), vec3(0.37, 0.47, 0.53), rim);
      gl_FragColor = vec4(mix(frame, screen, inside) * coverage, coverage);
    }
  `;

  function makeProgram(gl) {
    const program = gl.createProgram();
    const shaders = [];
    try {
      [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]].forEach(([type, source]) => {
        const shader = gl.createShader(type);
        shaders.push(shader);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error("Monitor shader");
        gl.attachShader(program, shader);
      });
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error("Monitor program");
      return program;
    } catch (error) {
      gl.deleteProgram(program);
      throw error;
    } finally {
      shaders.forEach(shader => gl.deleteShader(shader));
    }
  }

  function ease(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  }

  function create(canvas, paths, initialChapter = 0) {
    let active = true;
    function chapter(value) {
      return Math.max(0, Math.min(paths.length - 1, Math.trunc(Number(value) || 0)));
    }
    let index = chapter(initialChapter);
    let swipe = 1;
    let frame = 0;
    let idle = 0;
    let lastIndex = -1;
    let lastSwipe = NaN;
    let sizeDirty = true;
    let width = 0, height = 0;
    let gl, program, buffer, uniforms, corner, maxTexture, observer;
    const images = paths.map(() => ({}));
    const segments = 48;
    canvas.hidden = true;

    function schedule() {
      if (active && program && !frame) frame = requestAnimationFrame(draw);
    }

    // Warm at most one neighbour per idle task. The next swipe can bind an
    // existing texture in its first paint instead of uploading the artwork then.
    function warmNeighbour() {
      if (!active || !program || idle) return;
      const neighbour = [images[index + 1], images[index - 1]].find(entry =>
        entry && entry.ready && !entry.texture && !entry.textureFailed
      );
      if (!neighbour) return;
      const warm = () => {
        idle = 0;
        if (!active || !program) return;
        if (neighbour === images[index + 1] || neighbour === images[index - 1]) textureFor(neighbour);
        warmNeighbour();
      };
      idle = window.requestIdleCallback ? window.requestIdleCallback(warm, {timeout: 300}) : setTimeout(warm, 32);
    }

    function cancelWarm() {
      if (idle) {
        if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
        else clearTimeout(idle);
      }
      idle = 0;
    }

    function load(i) {
      const entry = images[i];
      if (!entry || entry.image) return;
      const image = new Image();
      entry.image = image;
      image.decoding = "async";
      function ready() {
        if (!active || !image.naturalWidth) return;
        entry.ready = true;
        if (i === index) schedule();
        else warmNeighbour();
      }
      image.onload = () => {
        if (image.decode) image.decode().then(ready, ready);
        else ready();
      };
      image.src = paths[i];
    }

    function textureFor(entry) {
      if (!entry.ready || entry.texture || entry.textureFailed) return entry.texture;
      const image = entry.image;
      const texture = gl.createTexture();
      try {
        let source = image;
        const scale = Math.min(1, maxTexture / Math.max(image.naturalWidth, image.naturalHeight));
        if (scale < 1) {
          source = document.createElement("canvas");
          source.width = Math.max(1, Math.round(image.naturalWidth * scale));
          source.height = Math.max(1, Math.round(image.naturalHeight * scale));
          source.getContext("2d").drawImage(image, 0, 0, source.width, source.height);
        }
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        if (gl.getError() !== gl.NO_ERROR) throw Error("Monitor texture");
        entry.texture = texture;
      } catch (_) {
        gl.deleteTexture(texture);
        entry.textureFailed = true;
      }
      return entry.texture;
    }

    function sizeChanged() {
      sizeDirty = true;
      schedule();
    }

    function resize() {
      sizeDirty = false;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) { width = height = 0; return; }
      const density = Math.min(window.devicePixelRatio || 1, 1.5, 2048 / Math.max(w, h));
      const nextWidth = Math.max(1, Math.round(w * density)), nextHeight = Math.max(1, Math.round(h * density));
      if (width === nextWidth && height === nextHeight) return;
      width = nextWidth;
      height = nextHeight;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform1f(uniforms.viewportRatio, w / h);
      gl.uniform1f(uniforms.feather, Math.min(0.009, 1.4 / Math.min(width / 1.77778, height)));
      lastIndex = -1;
    }

    function draw() {
      frame = 0;
      if (!active || !program || gl.isContextLost()) return;
      const entry = images[index];
      const texture = entry && textureFor(entry);
      if (!texture) { canvas.hidden = true; lastIndex = -1; return; }
      if (canvas.hidden) {
        canvas.hidden = false;
        sizeDirty = true;
      }
      if (sizeDirty || !width) resize();
      if (!width || (lastIndex === index && lastSwipe === swipe)) return;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (lastIndex !== index) gl.uniform1f(uniforms.imageRatio, entry.image.naturalWidth / entry.image.naturalHeight);
      gl.uniform1f(uniforms.swipe, swipe);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (segments + 1) * 2);
      lastIndex = index;
      lastSwipe = swipe;
      warmNeighbour();
    }

    function setup() {
      try {
        program = makeProgram(gl);
        buffer = gl.createBuffer();
        const points = [];
        for (let i = 0; i <= segments; i++) points.push(i / segments, 0, i / segments, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
        corner = gl.getAttribLocation(program, "corner");
        gl.useProgram(program);
        gl.enableVertexAttribArray(corner);
        gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
        gl.clearColor(0, 0, 0, 0);
        uniforms = {};
        ["viewportRatio", "imageRatio", "feather", "swipe"].forEach(name => {
          uniforms[name] = gl.getUniformLocation(program, name);
        });
        maxTexture = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
        load(index);
        load(index + 1);
        load(index - 1);
        warmNeighbour();
        schedule();
      } catch (_) {
        if (program) gl.deleteProgram(program);
        program = null;
        canvas.hidden = true;
      }
    }

    function lost(event) {
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      cancelWarm();
      canvas.hidden = true;
      program = null;
      buffer = null;
      width = height = 0;
      lastIndex = -1;
      sizeDirty = true;
      images.forEach(entry => { entry.texture = null; entry.textureFailed = false; });
    }

    function update(nextIndex, nextPhase) {
      if (!active || !images.length) return;
      const target = chapter(nextIndex);
      const progress = Math.min(1, Math.max(0, Number(nextPhase) || 0));
      const nextSwipe = 1 - ease(progress / 0.16) - ease((progress - 0.8) / 0.2);
      if (target === index && nextSwipe === swipe && !sizeDirty && width) return;
      const changed = index !== target;
      index = target;
      swipe = nextSwipe;
      if (!program) return;
      if (changed) {
        load(index);
        load(index - 1);
        load(index + 1);
        warmNeighbour();
      }
      // The visitor's scroll driver already calls update in its animation
      // frame. Present a ready image in that paint, including reverse jumps.
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      draw();
    }

    function dispose() {
      if (!active) return;
      active = false;
      cancelAnimationFrame(frame);
      cancelWarm();
      if (observer) observer.disconnect();
      window.removeEventListener("resize", sizeChanged);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", setup);
      images.forEach(entry => {
        if (entry.image) entry.image.onload = entry.image.onerror = null;
        if (entry.texture) gl.deleteTexture(entry.texture);
        entry.image = entry.texture = null;
      });
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      canvas.hidden = true;
    }

    try {
      // The shader antialiases the bezel, so no multisampled drawing buffer is required.
      gl = canvas.getContext("webgl", {alpha:true, antialias:false, depth:false, stencil:false, powerPreference:"low-power"});
    } catch (_) { /* The HTML project image remains available. */ }
    if (gl && images.length) {
      canvas.addEventListener("webglcontextlost", lost);
      canvas.addEventListener("webglcontextrestored", setup);
      if (window.ResizeObserver) {
        observer = new ResizeObserver(sizeChanged);
        observer.observe(canvas);
      }
      window.addEventListener("resize", sizeChanged);
      setup();
    }
    return {update, dispose};
  }

  window.PortfolioMonitor = {create};
})();
