// A shallow extrusion of the same lowercase ligature used in mark.svg.
const canvas = document.querySelector('#knot');
const figure = canvas.closest('figure');
const limited = navigator.connection?.saveData || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
const gl = canvas.getContext('webgl2', { alpha: true, antialias: !limited, preserveDrawingBuffer: true });

function makeMark() {
  const vertices = [];
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
  const unit = (x,y) => [x / Math.hypot(x,y), y / Math.hypot(x,y)];
  // Clip the ears of a counterclockwise profile, including the inside corners of k.
  function cap(points, side) {
    const ring = points.slice();
    while (ring.length >= 3) {
      const idx = ring.findIndex((b,i) => {
        const a = ring.at(i-1), c = ring[(i+1)%ring.length];
        if (cross(a,b,c) <= 0) return false;
        return !ring.some(p => p!==a && p!==b && p!==c &&
          cross(a,b,p)>=0 && cross(b,c,p)>=0 && cross(c,a,p)>=0);
      });
      if (idx < 0) throw Error('Invalid letter profile');
      for (const p of [ring.at(idx-1),ring[idx],ring[(idx+1)%ring.length]]) {
        vertices.push(...p,side*.084,0,0,side);
      }
      ring.splice(idx,1);
    }
  }

  function extrude(points) {
    const normals = points.map(([x,y],i) => {
      const [u,v] = points[(i+1)%points.length];
      return unit(v-y,x-u);
    });
    const inset = points.map(([x,y],i) => {
      const a = normals.at(i-1), b = normals[i];
      const d = .009/(1+a[0]*b[0]+a[1]*b[1]);
      return [x-d*(a[0]+b[0]), y-d*(a[1]+b[1])];
    });
    function vertex(index, normal, theta, side) {
      const [x,y] = points[index], [u,v] = inset[index];
      const c = Math.cos(theta), s = Math.sin(theta);
      return [u+(x-u)*c, v+(y-v)*c, side*(.075+.009*s), normal[0]*c, normal[1]*c, side*s];
    }
    function quad(a,b,c,d) { vertices.push(...a,...b,...c,...c,...d,...a); }
    for (const side of [-1,1]) cap(inset,side);
    normals.forEach((n,i) => {
      const j = (i+1)%points.length;
      quad(vertex(i,n,0,-1),vertex(j,n,0,-1),vertex(j,n,0,1),vertex(i,n,0,1));
      for (const side of [-1,1]) {
        for (let step=0;step<5;step++) {
          const a=step*Math.PI/10, b=(step+1)*Math.PI/10;
          quad(vertex(i,n,a,side),vertex(j,n,a,side),vertex(j,n,b,side),vertex(i,n,b,side));
        }
      }
    });
  }
  // The profile uses the favicon's 136 × 124 coordinate system.
  const profile = points => extrude(points.map(([x,y]) => [(x-68)/80, (62-y)/80]));
  const elbow = radius => Array.from({length: 25}, (_, i) => {
    const t = i * Math.PI / 48;
    return [34 - radius*Math.cos(t), 90 + radius*Math.sin(t)];
  });
  profile([[0,0], ...elbow(34), [39,124], [39,108], ...elbow(18).reverse(), [16,0]]);
  profile([[50,0],[50,124],[66,124],[66,82],[112,124],[136,124],
           [85,78],[132,35],[109,35],[66,74],[66,0]]);
  return new Float32Array(vertices);
}

const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
uniform float angle;
out vec3 n;
out vec3 p;
void main() {
  mat2 yaw = mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  n = normal;
  p = position;
  n.xz = yaw*n.xz;
  p.xz = yaw*p.xz;
  gl_Position = vec4(p.xy*.79, -p.z*.5, 1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 n;
in vec3 p;
uniform vec3 tint;
out vec4 color;
void main() {
  vec3 normal = normalize(n);
  float softLight = dot(normal,normalize(vec3(.28,.57,.82)));
  float diffuse = .53+.53*max(softLight,0.);
  color = vec4(tint*diffuse,1.);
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
  const mesh = makeMark();
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  for (const index of [0,1]) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, 3, gl.FLOAT, false, 24, 12*index);
  }
  gl.enable(gl.DEPTH_TEST);
  const rotation = gl.getUniformLocation(program, 'angle');
  const tint = gl.getUniformLocation(program, 'tint');
  const root = document.documentElement;
  const color = () => root.style.getPropertyValue('--accent').slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255);
  let current = color(), from = current, target = current, changed = 0;
  let degrees = 0, drag, frame;
  function draw(time) {
    frame = 0;
    const scale = limited ? Math.min(1.5, devicePixelRatio) : Math.max(2, devicePixelRatio);
    const cap = limited ? 720 : 1536;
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
    gl.drawArrays(gl.TRIANGLES, 0, mesh.length/6);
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
  for (const button of figure.querySelectorAll('[data-turn]')) {
    button.addEventListener('click', () => {
      degrees = (degrees + Number(button.dataset.turn) + 360) % 360;
      refresh();
    });
  }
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
