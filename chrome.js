// A rippled elliptical tube lit by a virtual studio.
function createChrome(canvas) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const intro = document.querySelector('.intro');
  let frame, visible = false, previous = 0, phase = 0;
  const container = canvas.parentNode;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  function fallback() {
    container.classList.remove('live');
  }
  if (!gl) return fallback();

  const vertex = `
    attribute vec2 angle;
    uniform float time;
    uniform vec2 mouse;
    uniform float focus;
    varying vec3 normal;
    varying vec3 position;
    varying float inner;

    mat2 turn(float t) {
      return mat2(cos(t), sin(t), -sin(t), cos(t));
    }

    vec3 zero(float u, float v) {
      vec2 dir = vec2(cos(u), sin(u));
      float a = 3.0*u + time;
      float r = 0.249 + 0.019*sin(a + 0.6) + focus*0.018*cos(4.0*u-2.0*v-time*3.0)
        + 0.018*sin(2.0*u - 3.0*v - time)
        + 0.011*cos(5.0*u + 2.0*v + time)
        + 0.006*sin(8.0*u - v + 0.5*time);
      vec2 center = dir*vec2(0.433, 0.604);
      vec2 outward = normalize(dir*vec2(0.604, 0.433));
      vec3 p = vec3(center + outward*r*cos(v), r*sin(v) + 0.075*cos(a));
      p.yz = turn(0.12*mouse.y + 0.06*sin(time))*p.yz;
      p.xz = turn(0.24*mouse.x + 0.12*cos(time))*p.xz;
      p.xy = turn(-0.26 + 0.04*sin(time) - mouse.x*0.05)*p.xy;
      p.x *= 0.93;
      return p;
    }

    void main() {
      float u = angle.x;
      float v = angle.y;
      position = zero(u, v);
      vec3 du = zero(u+0.002,v) - zero(u-0.002,v);
      vec3 dv = zero(u,v+0.002) - zero(u,v-0.002);
      normal = normalize(cross(du,dv));
      inner = cos(v);
      gl_Position = vec4(position.xy, -position.z, 1.0);
    }
  `;
  const fragment = `
    precision highp float;
    varying vec3 normal;
    varying vec3 position;
    varying float inner;
    uniform vec2 mouse;

    float strip(float x, float center, float width, float blur) {
      return 1.0 - smoothstep(width, width + blur, abs(x-center));
    }

    void main() {
      vec3 n = normalize(normal);
      if (n.z < 0.) n = -n;
      vec3 r = reflect(normalize(vec3(position.xy * 0.22, -1.0)), n);
      float x = r.x + mouse.x*0.15;
      float y = r.y + mouse.y*0.12;
      float z = r.z;
      float h = y + 0.32*x - 0.24*z;
      float light = 0.025 + 0.12 * (1.0 - z*z);
      // Ceiling softbox and diagonal flags reflected in the metal.
      light += smoothstep(0.01, 0.06, h) * (0.93 - 0.78*smoothstep(0.08, 0.8, h));
      light += 0.85*strip(h, 0.94, 0.035, 0.2);
      light += 0.7*strip(h, -0.16, 0.008, 0.025);
      light += 0.75*strip(h, -0.72, 0.048, 0.21);
      light *= 1.0 - 0.93*strip(x - 0.35*y, 0.53, 0.11, 0.05);
      light *= 1.0 - 0.97*strip(x + 0.25*z, -0.73, 0.12, 0.12);
      light += strip(x + 0.25*z, -0.9, 0.018, 0.04);
      light += strip(x - 0.25*y, 0.92, 0.03, 0.055);
      light += 0.7*strip(y + x*0.48, -0.48, 0.02, 0.05)*smoothstep(0.25, 0.6, z);
      light *= 0.54 + 0.46*smoothstep(-1.0, -0.16, inner);
      light += 0.85*pow(1.0-clamp(n.z,0.0,1.0), 4.0);
      vec3 silver = vec3(light) * vec3(0.95, 0.975, 1.02);
      gl_FragColor = vec4(silver, 1.0);
    }
  `;

  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fallback();
  gl.useProgram(program);

  // One shared grid, with angles wrapping at both seams.
  const rows = 192, cols = 96;
  const points = [], indices = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      points.push(i * 2 * Math.PI / rows, j * 2 * Math.PI / cols);
      const a = i * cols + j, b = (i + 1) % rows * cols + j;
      const next = (j + 1) % cols - j;
      indices.push(a, b, a + next, a + next, b, b + next);
    }
  }
  function buffer(target, data) {
    gl.bindBuffer(target, gl.createBuffer());
    gl.bufferData(target, data, gl.STATIC_DRAW);
  }
  buffer(gl.ARRAY_BUFFER, new Float32Array(points));
  buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices));
  const angles = gl.getAttribLocation(program, 'angle');
  gl.enableVertexAttribArray(angles);
  gl.vertexAttribPointer(angles, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST);
  const time = gl.getUniformLocation(program, 'time');
  const mouse = gl.getUniformLocation(program, 'mouse');
  const focus = gl.getUniformLocation(program, 'focus');
  let intensity = 0, hover = 0;
  let x = 0, y = 0, destX = 0, destY = 0;
  function draw(now) {
    const dt = motion.matches ? 0 : Math.min(now - previous, 50);
    previous = now;
    phase += dt * (.00042 + intensity*.00066);
    const ease = 1 - Math.exp(-dt / 175);
    intensity += (hover-intensity)*ease;
    x += (destX - x) * ease;
    y += (destY - y) * ease;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(time, phase);
    gl.uniform2f(mouse, x, y);
    gl.uniform1f(focus, intensity);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    container.classList.add('live');
    // Sample before WebGL releases the frame, without preserving the whole buffer.
    canvas.dispatchEvent(new Event('surfacepaint'));
    if (!motion.matches) frame = requestAnimationFrame(draw);
  }
  // WebKit can lose the visible WebGL surface when its buffer is resized
  // off screen. Reserve enough pixels for rotation and let CSS fit the view.
  const stableBuffer = /AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)\//.test(navigator.userAgent);
  function resize() {
    if (!canvas.clientWidth) return;
    const minimum = stableBuffer ? 420 : 1;
    const size = Math.min(1200, Math.max(minimum, Math.round(canvas.clientWidth * Math.max(1.5, devicePixelRatio))));
    canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    sync();
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !intro.hasAttribute('data-covering') &&
        !motion.matches && !gl.isContextLost()) frame = requestAnimationFrame(draw);
    else container.classList.remove('live');
  }
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    fallback();
  });
  canvas.addEventListener('pointerenter', () => { hover = 1; });
  canvas.addEventListener('pointerleave', () => { hover = 0; });
  window.addEventListener('pointermove', event => {
    destX = event.clientX / innerWidth * 2 - 1;
    destY = 1 - event.clientY / innerHeight * 2;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { destX = destY = 0; });
  // Hidden panels have no layout until their tab is selected.
  new ResizeObserver(resize).observe(container);
  if (!stableBuffer) window.addEventListener('resize', resize);
  resize();
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(sync).observe(intro, { attributes: true, attributeFilter: ['data-covering'] });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
}
createChrome(document.querySelector('.zero > canvas'));
