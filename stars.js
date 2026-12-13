// Polished, double-sided stars. Coordinates are in half the shorter viewport axis.
function createStarScene(canvas) {
  const tau = 2 * Math.PI;
  const smooth = t => {
    t = Math.min(1, Math.max(0, t));
    return t * t * (3 - 2 * t);
  };
  const { sin, cos, hypot } = Math;

  // Round each tip and valley with a tangent arc. Carry the outward normal
  // along the profile so the roll from the face to the edge is continuous.
  function makeStar() {
    const outline = [];
    const corners = Array.from({length: 10}, (_, i) => {
      const a = i * tau / 10, r = i % 2 ? .49 : 1.1;
      return [r * sin(a), r * cos(a)];
    });
    const direction = (p, q) => Math.atan2(q[1]-p[1], q[0]-p[0]) + Math.PI/2;
    corners.forEach((p, i) => {
      const a = direction(corners[(i+9)%10], p);
      const b = direction(p, corners[(i+1)%10]);
      const turn = Math.atan2(sin(b-a), cos(b-a));
      const radius = i % 2 ? -.157 : .094;
      const shift = radius / cos(turn/2);
      const cx = p[0] - cos(a+turn/2)*shift, cy = p[1] - sin(a+turn/2)*shift;
      for (let j = 0; j <= 12; j++) {
        const angle = a + turn*j/12;
        const x = cos(angle), y = sin(angle);
        outline.push([cx+x*radius, cy+y*radius, x, y]);
      }
    });
    const contour = [];
    outline.forEach((point, i) => {
      contour.push(point);
      if (i % 13 !== 12) return;
      const next = outline[(i+1)%outline.length];
      for (let j = 1; j < 6; j++) {
        contour.push(point.map((v,k) => v + (next[k]-v)*j/6));
      }
    });
    const vertices = [], indices = [];
    const n = contour.length;
    // Walk from the central seam over the bevel, then across a convex cap.
    for (const side of [-1, 1]) {
      let last = -1;
      function ring(inset, height, cosine, sine, shrink = 1) {
        const row = vertices.length / 6;
        for (const [x,y,nx,ny] of contour) {
          const px = (x-inset*nx)*shrink, py = (y-inset*ny)*shrink;
          const z = height + (height > .05 ? .178*(1-px*px-py*py) : 0);
          vertices.push(px, py, side*z, nx*cosine + .356*px*sine, ny*cosine + .356*py*sine, side*sine);
        }
        if (last >= 0) for (let j=0; j<n; j++) {
          const k = (j+1)%n;
          indices.push(last+j, row+j, row+k, last+j, row+k, last+k);
        }
        last = row;
      }
      ring(.006, 0, 1, 0);
      ring(.006, .007, .91, -.42);
      ring(0, .016, .91, -.42);
      ring(0, .017, 1, 0);
      ring(0, .071, 1, 0);
      for (let j=1; j<=12; j++) {
        const a = Math.PI/2 * j/12;
        ring(.077*(1-cos(a)), .071+.077*sin(a), cos(a), sin(a));
      }
      for (let j=1; j<=16; j++) ring(.077, .148, 0, 1, 1-j/16);
    }
    return {vertices: new Float32Array(vertices), indices: new Uint16Array(indices)};
  }

  function orientation(pitch, yaw, roll) {
    const a=cos(pitch), b=sin(pitch), c=cos(yaw), d=sin(yaw), e=cos(roll), f=sin(roll);
    return [e*c, f*c, -d, e*d*b-f*a, f*d*b+e*a, c*b, e*d*a+f*b, f*d*a-e*b, c*a];
  }

  const vertex = `
    attribute vec3 position, normal;
    uniform vec2 aspect;
    uniform mat3 rotation;
    uniform vec4 object;
    uniform float time, pixelScale;
    varying vec3 P, N;
    void main() {
      if (object.w == 0.) {
        // Dust drifts through a much deeper volume than the five solids.
        float z = position.z;
        vec2 xy = position.xy * (1.15 - z*.24*exp(-time*1.9));
        xy.y += time*.025*z;
        gl_Position = vec4(xy,.95,1.);
        gl_PointSize = (1.6 + 5.*z*z*z) * pixelScale;
        P = position;
        N = vec3(0.);
        return;
      }
      P = rotation * position * object.w + object.xyz;
      N = rotation * normalize(normal);
      gl_Position = vec4(P.xy * aspect * 4., -P.z, 4. - P.z);
    }
  `;
  const fragment = `
    precision highp float;
    varying vec3 P, N;
    uniform float time, silver;
    uniform vec4 object;
    float card(float v, float center, float size, float blur) {
      return 1. - smoothstep(size, size+blur, abs(v-center));
    }
    void main() {
      if (object.w == 0.) {
        float d = length(gl_PointCoord-.5)*2.;
        float light = (.2+.12*cos(12.*P.x+time*1.2))*(1.-.68*P.z);
        gl_FragColor = vec4(1.,.82,.54,1.)*light*(1.-smoothstep(.09,1.,d));
        return;
      }
      vec3 n = normalize(N);
      vec3 eye = normalize(vec3(0.,0.,4.)-P);
      vec3 ray = reflect(-eye,n);
      float facing = max(dot(n,eye),0.);
      float fresnel = pow(1.-facing, 4.);
      float sweep = .48*sin(1.3*time-.84);
      float u = ray.x*cos(sweep) + ray.z*sin(sweep);
      float v = ray.y;
      float w = ray.z*cos(sweep) - ray.x*sin(sweep);
      float x = u - .36*v + .17*w;
      float y = v - .28*u - .15*w + .085*sin(3.2*u+.22*time);
      // Studio light cards reflected in the gold. Dark gaps give the rounded
      // rim, sides and face different moving bands of light.
      float L = .021 + .37*smoothstep(-.18,.83,y);
      L += .48*smoothstep(-.63,.66,w) * (.65+.4*u);
      L += 1.35*card(y,.55,.125,.25) * (.95-.58*x);
      L += 3.65*card(x,-.69,.058,.16)*smoothstep(-.74,.43,w);
      L += 1.28*card(x,-.42,.13,.22);
      L += 6.2*card(y,-.85,.02,.058);
      L += 1.65*card(y,-.58,.042,.15);
      L += 3.6*card(u-.19*w,.89,.071,.125);
      L += 9.2*card(y,.87,.016,.037);
      L += 2.1*card(w+.26*v,-.75,.12,.14);
      L *= 1.-.86*card(y,-.18,.015,.16);
      L *= 1.-.79*card(x,.59,.023,.14);
      L += 15.*pow(max(dot(ray,normalize(vec3(-.55,.62,.57))),0.),74.);
      L += 8.*pow(max(dot(ray,normalize(vec3(.45,-.22,.85))),0.),124.);
      vec3 metal = mix(vec3(1.82,.71,.116),vec3(1.,1.03,1.08),silver);
      metal = mix(metal, vec3(1.25), fresnel*.68);
      vec3 color = sqrt(1.-exp(-L*metal));
      color += vec3(.3,.24,.14)*fresnel;
      color *= mix(.54,1.,smoothstep(-2.45,.06,P.z));
      float grain = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      color += (grain-.5)*.014;
      gl_FragColor = vec4(color,1.);
    }
  `;
  const gl = canvas.getContext('webgl', {alpha:true, antialias:true, powerPreference:'low-power'});
  // Some WebKit compositors drop the WebGL surface on buffer reallocation.
  // Keep its pixels and update only the camera aspect when the phone turns.
  const fixedBuffer = gl && /AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)\//.test(navigator.userAgent);
  let width = 0, height = 0;
  function renderer() {
    function shader(kind, source) {
      const s = gl.createShader(kind);
      gl.shaderSource(s,source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program = gl.createProgram();
    for (const [kind, src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const s = shader(kind,src);
      gl.attachShader(program,s);
      gl.deleteShader(s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const mesh = makeStar();
    const dust = gl.createBuffer(), solid = gl.createBuffer();
    const particles = new Float32Array(140*3);
    for (let i=0; i<particles.length; i++) particles[i] = i%3===2 ? Math.random() : Math.random()*2-1;
    gl.bindBuffer(gl.ARRAY_BUFFER,dust);
    gl.bufferData(gl.ARRAY_BUFFER,particles,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,solid);
    gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    for (const [i,name] of ['position','normal'].entries()) {
      const loc = gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,i*12);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    const loc = name => gl.getUniformLocation(program,name);
    const rotation=loc('rotation'), object=loc('object'), aspect=loc('aspect');
    const time=loc('time'), silver=loc('silver');
    const pixelScale=loc('pixelScale');
    const position = gl.getAttribLocation(program,'position'), normal = gl.getAttribLocation(program,'normal');
    return (stars,t,finish) => {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const unit = Math.min(width,height);
      gl.uniform2f(aspect,unit/width,unit/height);
      gl.uniform1f(time,t);
      gl.uniform1f(silver,finish);
      gl.uniform1f(pixelScale,Math.sqrt(canvas.width*canvas.height/(canvas.clientWidth*canvas.clientHeight)));
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE);
      gl.uniform4f(object,0,0,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,dust);
      gl.vertexAttribPointer(position,3,gl.FLOAT,false,12,0);
      gl.disableVertexAttribArray(normal);
      gl.drawArrays(gl.POINTS,0,particles.length/3);
      gl.bindBuffer(gl.ARRAY_BUFFER,solid);
      gl.vertexAttribPointer(position,3,gl.FLOAT,false,24,0);
      gl.enableVertexAttribArray(normal);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      for (const s of stars) {
        if (s.size < .001) continue;
        gl.uniform4f(object,s.x,s.y,s.z,s.size);
        gl.uniformMatrix3fv(rotation,false,s.rot);
        gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);
      }
    };
  }

  // On devices with WebGL off, project a simpler, faceted solid in 2D.
  function software(ctx) {
    const points = Array.from({length:10}, (_,i) => {
      const r=i%2 ? .47 : 1;
      return [r*sin(i*tau/10),r*cos(i*tau/10)];
    });
    return (stars,t,finish) => {
      ctx.clearRect(0,0,width,height);
      const unit = Math.min(width,height)/2;
      for (const s of stars) {
        if (s.size < .001) continue;
        const m = s.rot;
        function project(x,y,z) {
          const depth = s.z+s.size*(x*m[2]+y*m[5]+z*m[8]);
          const k = 4*unit/(4-depth);
          return [width/2+k*(s.x+s.size*(x*m[0]+y*m[3]+z*m[6])),
                  height/2-k*(s.y+s.size*(x*m[1]+y*m[4]+z*m[7])),depth];
        }
        const faces=[];
        for (let i=0;i<10;i++) {
          const a=points[i], b=points[(i+1)%10];
          for (const sign of [-1,1]) {
            faces.push([project(0,0,sign*.33), project(...a,sign*.1), project(...b,sign*.1)]);
          }
          faces.push([project(...a,.1),project(...a,-.1),project(...b,-.1),project(...b,.1)]);
        }
        const depth = face => face.reduce((z,p)=>z+p[2],0)/face.length;
        faces.sort((a,b)=>depth(a)-depth(b));
        for (const face of faces) {
          const [a,b,c] = face;
          const l = .5+.5*sin(Math.atan2(b[1]-c[1],b[0]-c[0])*2+.5*t);
          const light = 25+47*l+8*sin(3*a[2]);
          ctx.fillStyle = 'hsl('+(37+9*l)+' '+(96-94*finish)+'% '+light+'%)';
          ctx.beginPath();
          for(const p of face) ctx.lineTo(p[0],p[1]);
          ctx.closePath();
          ctx.fill();
        }
      }
    };
  }
  let render;
  if (gl) {
    render = renderer();
    canvas.addEventListener('webglcontextlost', e=>e.preventDefault());
    canvas.addEventListener('webglcontextrestored', ()=>{render=renderer()});
  } else {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    render = software(ctx);
  }

  // Position is in camera space. A negative z places the smaller stars
  // farther from the camera so that the perspective changes as it retreats.
  return function draw(t, target) {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h || gl?.isContextLost()) return;
    const dpr = Math.min(2,devicePixelRatio,Math.sqrt(2200000/(w*h)));
    const resize = !fixedBuffer || !width;
    width = Math.round(w*dpr);
    height = Math.round(h*dpr);
    if (resize && (canvas.width!==width || canvas.height!==height)) {
      canvas.width = width;
      canvas.height = height;
    }
    const unit = Math.min(w,h);
    const settle = 1 - Math.pow(1-Math.min(Math.max(0,t-.12)/1.93,1),2.7);
    const turn = smooth((t-1.52)/2.1);
    const exit = smooth((t-3.88)/1.05);
    const spin = t*.52;
    const stars = [];
    const satellites = [
      [-.68,.44,-.84,.176,1.05], [.75,-.38,-.56,.135,.88],
      [.52,.76,-2.1,.10,-.82], [-.52,-.79,-2.4,.084,1.4]
    ];
    satellites.forEach(([x,y,z,size,angle],i)=>{
      const a = spin + i*2;
      const orbit = 1 + 1.25*(1-settle) + exit*1.35;
      stars.push({
        x:(x*w/unit + .082*cos(a))*orbit, y:(y*h/unit + .15*sin(a))*orbit,
        z:z+.3*sin(a), size:size*(1-exit)*smooth((t-.34)/.82),
        rot:orientation(.37*sin(a),t*(i%2 ? -.74 : .88) + angle, a-.78*t)
      });
    });
    const drift = 1-exit;
    stars.push({
      x: (.19*(1-settle) + .026*sin(spin*2))*drift + target.x*exit,
      y: (-.09*(1-settle) + .018*sin(t*1.6))*drift + target.y*exit,
      z: (1-settle)*.62,
      size: (.53 + .77*(1-settle) + .035*sin(t*1.65))*drift + .096*exit,
      rot: orientation(-.11+.32*cos(t*1.43+.3), -1.29+1.57*settle+2.66*turn+1.81*exit,
                       .62*(1-settle)-.19*cos(t*1.6)-.48*exit)
    });
    render(stars,t,smooth((t-3.92)/.76));
  };
}
