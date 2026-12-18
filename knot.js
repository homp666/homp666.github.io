// A continuous fluted glass loop. The indexed surface stays on the GPU between drags.
const canvas = document.querySelector('#knot');
const figure = canvas.closest('figure');
const limited = navigator.connection?.saveData || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true });
const rings = 360, sides = 96;

const vertex = `#version 300 es
uniform float angle;
out vec3 normal, tangent, position;
out vec2 flute;
out float exposure;

vec3 spine(float t) {
  return vec3(sin(t)+2.*sin(2.*t), cos(t)-2.*cos(2.*t)+.24, -1.08*sin(3.*t));
}
mat2 turn(float a) {
  return mat2(cos(a), sin(a), -sin(a), cos(a));
}
vec3 orient(vec3 p) {
  p.xy = turn(-.29)*p.xy;
  p.yz = turn(.16)*p.yz;
  p.xz = turn(angle-.19)*p.xz;
  return p;
}
void main() {
  float t = 6.2831853*float(gl_VertexID / ${sides})/${rings}.;
  float u = 6.2831853*float(gl_VertexID % ${sides})/${sides}.;
  vec3 c = spine(t);
  vec3 axis = normalize(spine(t+.001)-spine(t-.001));
  vec3 a = normalize(cross(axis,vec3(0,0,1)));
  vec3 b = cross(axis,a);
  vec3 n = cos(u)*a+sin(u)*b;
  vec3 p = c+.72*n;
  // Occlusion from the other strands at the crossings.
  float shade = 0.;
  for (int i=0; i<32; ++i) {
    vec3 d = spine(float(i)*.19634954)-p;
    shade += max(0.,dot(n,normalize(d)))*exp(-1.45*length(d));
  }
  exposure = exp(-.95*shade);
  normal = orient(n);
  tangent = orient(axis);
  position = orient(p);
  position.x -= .28*cos(angle);
  flute = vec2(cos(u+.5*sin(t*3.)),sin(u+.5*sin(t*3.)));
  gl_Position = vec4(position.xy/3.92, -position.z*.18, 1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 normal, tangent, position;
in vec2 flute;
in float exposure;
uniform vec3 tint;
out vec4 color;

float strip(float x, float width) {
  return exp(-(x*x)/(width*width));
}
void main() {
  vec3 n = normalize(normal);
  vec3 side = normalize(cross(tangent,n));
  float phase = atan(flute.y,flute.x)*64.;
  float rib = sin(phase);
  vec3 view = normalize(vec3(-position.xy*.06,1.));
  vec3 r = reflect(-view,normalize(n + .017*rib*side));
  float rim = pow(1.-max(0.,dot(view,n)),2.);
  float band = dot(r,vec3(-.35,.88,.28))+.1*position.y;
  vec3 ice = mix(tint,vec3(.74,.97,1.),.72);
  vec3 dusk = mix(tint,vec3(.48,.27,1.),.63);
  vec3 body = mix(dusk,tint,smoothstep(-2.8,2.6,position.y-.6*position.x));
  float light = .32+.52*smoothstep(-.5,.5,band)+.21*sin(4.*band);
  vec3 glass = body*light;
  glass = mix(glass,ice, .8*strip(band-.84,.32)+.38*strip(band+.62,.15));
  glass += vec3(.75,.9,1.)*(.63*strip(band-.74,.08)+.35*strip(band+.52,.067));
  glass += .28*ice*strip(r.x+.78,.12)+.17*dusk*strip(r.x-.87,.14);
  glass *= .945+.055*cos(phase);
  glass += rim*(.68*ice+.24);
  color = vec4(glass*exposure,1.);
}`;

function start() {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const triangles = [];
  for (let i = 0; i < rings; i++) {
    const row = i * sides, next = (i + 1) % rings * sides;
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      triangles.push(row+j, next+j, next+k, row+j, next+k, row+k);
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
  const rotation = gl.getUniformLocation(program, 'angle');
  const tint = gl.getUniformLocation(program, 'tint');
  const root = document.documentElement;
  const color = () => root.style.getPropertyValue('--accent').slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255);
  let current = color(), from = current, target = current, changed = 0;
  let degrees = 0, drag, frame;
  function draw(time) {
    frame = 0;
    const scale = limited ? Math.min(1.5, devicePixelRatio) : Math.max(1.5, devicePixelRatio);
    const cap = limited ? 640 : 1280;
    const size = Math.min(drag ? cap * .65 : cap, Math.round(canvas.clientWidth * scale)) | 0;
    if (!size) return;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0,0,size,size);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(rotation, degrees*Math.PI/180);
    const progress = changed ? Math.max(0, Math.min(1, (time - changed) / 200)) : 1;
    current = from.map((v, i) => v + (target[i] - v) * progress);
    gl.uniform3fv(tint, current);
    if (progress < 1) refresh();
    gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    canvas.setAttribute('aria-valuenow', Math.round(degrees));
  }
  function refresh() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', start: degrees, width: canvas.clientWidth };
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
    if (drag.touch) {
      const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
      if (Math.max(dx, dy) < 7) return;
      if (dy > dx) { drag = null; return; }
      drag.touch = false;
    }
    degrees = ((drag.start + 270*(e.clientX-drag.x)/drag.width)%360 + 360)%360;
    refresh();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; refresh(); });
  canvas.addEventListener('keydown', e => {
    const changes = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10, Home: -degrees, End: 360-degrees };
    if (!Object.hasOwn(changes,e.key)) return;
    e.preventDefault();
    degrees = Math.min(360, Math.max(0, degrees+changes[e.key]));
    refresh();
  });
  new ResizeObserver(refresh).observe(canvas);
  document.addEventListener('themechange', () => {
    const next = color();
    if (next.every((v, i) => v === target[i])) return;
    from = current;
    target = next;
    changed = limited || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : performance.now();
    refresh();
  });
  canvas.addEventListener('webglcontextlost', () => { figure.classList.add('static-mark'); });
  draw();
}

if (gl) {
  try { start(); }
  catch (error) { figure.classList.add('static-mark'); console.warn('Glass sculpture unavailable', error); }
} else figure.classList.add('static-mark');
