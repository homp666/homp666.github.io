// Extruded lowercase “lk” from the littlekit mark. Draw only on demand.
const canvas = document.querySelector('#knot');
const figure = canvas.closest('figure');
// The glass can sample the last frame while Home scrolls, even when the knot is still.
const limited = navigator.connection?.saveData || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, preserveDrawingBuffer: true });

const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(uv, 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform float angle;
uniform vec3 tint;
out vec4 color;

mat2 rotation(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}
float stroke(vec2 p, vec2 a, vec2 b) {
  vec2 segment = b-a;
  return length(p-a-segment*clamp(dot(p-a,segment)/dot(segment,segment),0.,1.));
}
float joinStrokes(float a, float b) {
  float overlap = max(.11-abs(a-b),0.);
  return min(a,b) - overlap*overlap/.44;
}
float shape(vec3 p) {
  // Round the foot of the l through a quarter circle into its terminal.
  vec2 ql = p.xy - vec2(-.455,-.42);
  float elbow = ql.y > 0. ? length(vec2(ql.x+.18, max(ql.y-1.02,0.)))
              : ql.x < 0. ? abs(length(ql)-.18) : length(ql-vec2(0.,-.18));
  float stem = length(vec2(p.x+.01, max(abs(p.y)-.60,0.)));
  float arm = stroke(p.xy,vec2(.086,-.126),vec2(.586,.34));
  float leg = stroke(p.xy,vec2(.232,.01),vec2(.65,-.60));
  float outline = min(elbow,joinStrokes(stem,joinStrokes(arm,leg)))-.162;
  // Roll the rim into the side walls, retaining a gently convex face.
  float bend = clamp(outline+.162,0.,.162);
  vec2 q = vec2(outline,abs(p.z)-.16 + .49*bend*bend)+.083;
  return min(max(q.x,q.y),0.)+length(max(q,0.))-.083;
}
vec3 normalAt(vec3 p) {
  vec2 d = vec2(.0007,0.);
  return normalize(vec3(
    shape(p+d.xyy)-shape(p-d.xyy),
    shape(p+d.yxy)-shape(p-d.yxy),
    shape(p+d.yyx)-shape(p-d.yyx)));
}
float softbox(float x, float center, float width) {
  float d = (x-center)/width;
  return exp(-d*d);
}

void main() {
  // Rotate the viewing rays rather than each point of the letterforms.
  mat2 yaw = rotation(angle-.29), pitch = rotation(.15);
  vec3 ray = normalize(vec3(uv*.16,-1.));
  vec3 p = vec3(uv*.81,1.1);
  p.yz = pitch*p.yz;
  ray.yz = pitch*ray.yz;
  p.xz = yaw*p.xz;
  ray.xz = yaw*ray.xz;
  float dist = 1.;
  for (int i=0;i<46;i++) {
    dist = shape(p);
    if (dist < .00045 || dist > 2.1) break;
    p += (.91*dist)*ray;
  }
  if (dist>.002) discard;
  vec3 n = normalAt(p);
  vec3 r = reflect(ray,n);
  r.xz = transpose(yaw)*r.xz;
  r.yz = transpose(pitch)*r.yz;
  float band = dot(r,vec3(.32,.92,.24)) + .26*p.y - .07*p.x;
  float edge = pow(1.-max(0.,dot(-ray,n)),3.);
  float face = abs(n.z);
  float reflection = .19+.32*smoothstep(-.32,.16,band)
                   + .42*softbox(band,.62,.37)
                   + .27*softbox(band,-.47,.17);
  float highlight = .65*softbox(band,.88,.067)+.48*softbox(band,-.59,.042)
                  + .60*softbox(r.x,-.87,.09)+.32*softbox(r.x,.81,.12);
  float ao = clamp(shape(p+n*.14)/.14,.35,1.);
  vec3 metal = tint*reflection*(.74+.31*face);
  metal += vec3(.87,.94,1.)*(highlight+.58*edge);
  color = vec4(metal*ao,1.);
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
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(rotation, degrees*Math.PI/180);
    const progress = changed ? Math.max(0, Math.min(1, (time - changed) / 200)) : 1;
    current = from.map((v, i) => v + (target[i] - v) * progress);
    gl.uniform3fv(tint, current);
    if (progress < 1) refresh();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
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
  catch (error) { figure.classList.add('static-mark'); console.warn('Monogram unavailable', error); }
} else figure.classList.add('static-mark');
