// A trefoil swept with a circular section. Draw only on interaction or resize.
const canvas = document.querySelector('#knot');
const figure = canvas.closest('figure');
// The glass can sample the last frame while Home scrolls, even when the knot is still.
const limited = navigator.connection?.saveData || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
const gl = canvas.getContext('webgl2', { alpha: true, antialias: !limited, preserveDrawingBuffer: true });

const vertex = `#version 300 es
precision highp float;
uniform float angle;
out vec3 normal, tangent, position;
out float rib, shadow;

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}
vec3 curve(float t) {
  vec3 p = vec3(sin(t)+2.*sin(2.*t), cos(t)-2.*cos(2.*t), -1.04*sin(3.*t));
  p.xy = rot(-.65)*p.xy;
  p.yz = rot(.14)*p.yz;
  p.xz = rot(angle-.16)*p.xz;
  return p;
}
void main() {
  // Each strip connects two successive sections of the closed curve.
  float u = float(gl_InstanceID + gl_VertexID%2)/384.;
  float t = u*6.2831853;
  float v = float(gl_VertexID/2)*6.2831853/80.;
  vec3 p = curve(t), a = curve(t-.006), b = curve(t+.006);
  tangent = normalize(b-a);
  vec3 side = normalize(cross(tangent,b+a-2.*p));
  vec3 up = cross(side,tangent);
  normal = side*cos(v)+up*sin(v);
  position = p + normal*.75;
  rib = u*288.;
  shadow = 1.;
  // Attenuate the inside of the knot where two strands nearly touch.
  for(int i=0;i<24;i++) {
    vec3 delta = curve(float(i)*.2617994)-position;
    float dist = length(delta);
    shadow -= max(dot(delta,normal),0.)*.25/(dist*dist*dist);
  }
  gl_Position = vec4(position.xy/3.88, -position.z/5., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 normal, tangent, position;
in float rib, shadow;
uniform vec3 tint;
out vec4 color;
void main() {
  vec3 n = normalize(normal);
  float phase = rib*6.2831853;
  float detail = 1.-smoothstep(.18,.65,fwidth(rib));
  vec3 brushed = normalize(n+.075*normalize(tangent)*sin(phase)*detail);
  vec3 reflection = reflect(vec3(0.,0.,-1.),brushed);
  float edge = pow(1.-abs(n.z),3.);
  float light = .5+.5*dot(brushed,normalize(vec3(-.7,1.,.3)));
  float band = dot(reflection,normalize(vec3(.18,1.,.23)));
  float softbox = exp(-18.*pow(abs(band-.48),2.));
  float shine = exp(-135.*pow(abs(band+.56),2.));
  float glint = pow(max(0.,dot(reflection,normalize(vec3(.85,.22,.32)))),10.);
  vec3 metal = tint*(.09+.62*light) + .07*reflection.z;
  metal *= .66+.34*smoothstep(-.15,.18,band);
  metal += vec3(.78,.85,.91)*(.58*softbox+.6*shine+.72*glint);
  metal += edge*.48;
  float groove = pow(.5+.5*cos(phase),4.);
  metal *= mix(.91,1.-.68*groove,detail);
  metal *= clamp(shadow,.32,1.)*smoothstep(-5.,.35,position.z)*.67+.33;
  color = vec4(metal,1.);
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
  const rotation = gl.getUniformLocation(program, 'angle');
  const tint = gl.getUniformLocation(program, 'tint');
  const root = document.documentElement;
  const color = () => root.style.getPropertyValue('--accent').slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255);
  let current = color(), from = current, target = current, changed = 0;
  let degrees = 0, drag, frame;
  function draw(time) {
    frame = 0;
    const scale = limited ? Math.min(1.5, devicePixelRatio) : Math.max(1.5, devicePixelRatio);
    const size = Math.min(limited ? 720 : 1440, Math.round(canvas.clientWidth * scale));
    if (!size) return;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0,0,size,size);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(rotation, degrees*Math.PI/180);
    const progress = changed ? Math.max(0, Math.min(1, (time - changed) / 200)) : 1;
    current = from.map((v, i) => v + (target[i] - v) * progress);
    gl.uniform3fv(tint, current);
    if (progress < 1) refresh();
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 162, 384);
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
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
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
  canvas.addEventListener('webglcontextlost', () => { figure.hidden = true; });
  draw();
}

if (gl) {
  try { start(); }
  catch (error) { figure.hidden = true; console.warn('Trefoil unavailable', error); }
} else figure.hidden = true;
