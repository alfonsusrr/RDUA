const modelCache = new Map();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const vertexSource = `#version 300 es
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
layout(location = 2) in vec3 color;
layout(location = 3) in vec3 offset;
uniform vec3 center;
uniform mat3 view;
uniform vec2 scale;
uniform float depth;
uniform float exploded;
uniform float lift;
flat out vec2 vertexCode;
uniform ivec2 highlight;
out vec3 material;
out vec3 surfaceNormal;
void main() {
  vertexCode = vec2(gl_VertexID & 255, gl_VertexID >> 8) / 255.0;
  vec3 point = view * (position - center + exploded * offset + vec3(0., 0., lift));
  float perspective = 1.0 + point.z * depth * 0.22;
  gl_Position = vec4(point.xy * scale * perspective, -point.z * depth, 1.0);
  bool selected = gl_VertexID >= highlight.x && gl_VertexID < highlight.y;
  // Keep dark joint housings and gripper fingers visible on the navy grid.
  vec3 baseColor = highlight.y > 0 ? max(color, vec3(0.37, 0.54, 0.72)) : color;
  material = selected ? vec3(1.35, 0.64, 0.08) : baseColor;
  surfaceNormal = view * normal;
}`;

const fragmentSource = `#version 300 es
precision mediump float;
in vec3 material;
in vec3 surfaceNormal;
uniform bool picking;
flat in vec2 vertexCode;
out vec4 pixel;
void main() {
  if (picking) {
    pixel = vec4(vertexCode, 0., 1.);
    return;
  }
  vec3 n = normalize(surfaceNormal);
  vec3 light = normalize(vec3(-0.45, 0.75, 0.95));
  float key = max(0.0, dot(n, light));
  float fill = max(0.0, dot(n, vec3(0.8, -0.45, 0.35)));
  float spec = pow(max(0.0, dot(n, normalize(light + vec3(0.0, 0.0, 1.0)))), 21.0);
  float rim = pow(1.0 - abs(n.z), 2.8);
  vec3 lit = material * (0.5 + 0.65 * key + 0.20 * fill);
  lit += vec3(0.63, 0.79, 1.0) * (0.30 * spec + 0.09 * rim);
  pixel = vec4(lit, 1.0);
}`;

function shader(gl, type, source) {
  const item = gl.createShader(type);
  gl.shaderSource(item, source);
  gl.compileShader(item);
  if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(item));
  }
  return item;
}

function buildProgram(gl) {
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  return program;
}

async function loadModel(name) {
  const response = await fetch(`assets/models/${name}.bin.gz`);
  if (!response.ok) throw new Error(`Model fetch failed (${response.status})`);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  // Two counts precede twelve quantized attribute columns and the triangle indices.
  const [count, indexCount] = new Uint32Array(buffer, 0, 2);
  const columns = new Int16Array(buffer, 8, count * 12);
  const indices = new Uint16Array(buffer, 8 + count * 24, indexCount);
  const vertices = new Float32Array(columns.length);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let attribute = 0; attribute < 12; attribute++) {
    const divisor = attribute < 3 || attribute >= 9 ? 10000 : 1000;
    for (let index = 0; index < count; index++) {
      const value = columns[attribute * count + index] / divisor;
      vertices[index * 12 + attribute] = value;
      if (attribute < 3) {
        min[attribute] = Math.min(min[attribute], value);
        max[attribute] = Math.max(max[attribute], value);
      }
    }
  }
  const center = min.map((value, index) => (value + max[index]) / 2);
  const radius = Math.hypot(...min.map((value, index) => max[index] - value)) / 2;
  return { vertices, indices, center, radius };
}

export class ModelViewer {
  constructor(canvas, { spin = false, orbit = true, yaw = -1.17, pitch = 0.56 } = {}) {
    this.canvas = canvas;
    this.spin = spin;
    this.yaw = yaw;
    this.pitch = pitch;
    this.exploded = 0;
    this.goal = 0;
    this.visible = false;

    try {
      this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
      if (this.gl) this.setup();
    } catch (error) {
      console.warn('Unable to initialize 3D view', error);
      this.gl = null;
    }
    if (!this.gl) {
      canvas.dataset.static = '';
      canvas.tabIndex = -1;
      return;
    }

    new ResizeObserver(() => this.schedule()).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (this.visible) this.schedule();
    }).observe(canvas);

    if (!orbit) {
      canvas.addEventListener('click', event => this.pick(event));
      return;
    }

    canvas.addEventListener('pointerdown', event => {
      this.drag = [event.clientX, event.clientY, event.pointerId];
      this.spin = false;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!this.drag || event.pointerId !== this.drag[2]) return;
      this.rotate((event.clientX - this.drag[0]) / 130, (event.clientY - this.drag[1]) / 130);
      this.drag = [event.clientX, event.clientY, event.pointerId];
    });
    canvas.addEventListener('lostpointercapture', () => { this.drag = null; });
    canvas.addEventListener('keydown', event => {
      const directions = { ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, -.16], ArrowDown: [0, .16] };
      if (!directions[event.key]) return;
      event.preventDefault();
      this.spin = false;
      this.rotate(...directions[event.key]);
    });
  }

  pick(event) {
    if (!this.onPick || !this.model || !this.visible) return;
    const { canvas } = this;
    const bounds = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - bounds.left) * canvas.width / bounds.width);
    const y = canvas.height - 1 - Math.floor((event.clientY - bounds.top) * canvas.height / bounds.height);
    const pixel = new Uint8Array(4);
    // Render vertex IDs with the same camera and depth test as the visible mesh.
    this.draw(true);
    this.gl.readPixels(x, y, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, pixel);
    this.draw(false);
    if (pixel[3] === 255) this.onPick(pixel[0] + 256 * pixel[1]);
  }

  setup() {
    const gl = this.gl;
    this.program = buildProgram(gl);
    this.locations = Object.fromEntries(
      ['center', 'view', 'scale', 'depth', 'exploded', 'highlight', 'lift', 'picking'].map(name => [name, gl.getUniformLocation(this.program, name)])
    );
    this.vertexBuffer = gl.createBuffer();
    this.indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
    for (let index = 0; index < 4; index++) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, 3, gl.FLOAT, false, 48, index * 12);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
  }

  async select(name) {
    this.mountStart = undefined;
    if (this.name === name) {
      this.schedule();
      return;
    }
    this.name = name;
    this.canvas.dataset.model = name;
    this.canvas.style.setProperty('--model-poster', `url("assets/models/${name === "door-mount" ? "door" : name}.webp")`);
    this.canvas.classList.remove('rendered');
    if (!this.gl) return;
    this.model = undefined;
    try {
      if (!modelCache.has(name)) {
        modelCache.set(name, loadModel(name).catch(error => {
          modelCache.delete(name);
          throw error;
        }));
      }
      const model = await modelCache.get(name);
      if (this.name !== name) return;
      this.model = model;
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, model.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.indices, gl.STATIC_DRAW);
      this.schedule();
    } catch (error) {
      if (this.name === name) {
        this.name = undefined;
        this.model = undefined;
      }
      console.warn('Unable to load 3D model', error);
    }
  }

  rotate(yaw, pitch) {
    this.yaw += yaw;
    this.pitch = Math.min(1.42, Math.max(-1.42, this.pitch + pitch));
    this.schedule();
  }

  explode(value) {
    this.goal = value ? 1 : 0;
    this.schedule();
  }

  schedule() {
    if (this.gl && !this.frame) this.frame = requestAnimationFrame(time => this.render(time));
  }

  render(time) {
    this.frame = 0;
    const { canvas, gl, model, locations } = this;
    if (!this.visible || !model || !canvas.clientWidth || !canvas.clientHeight) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const animate = !reducedMotion.matches;
    if (this.spin && this.lastTime) this.yaw += Math.min(35, time - this.lastTime) * .00024;
    this.lastTime = time;
    const difference = this.goal - this.exploded;
    this.exploded = animate && Math.abs(difference) > .004 ? this.exploded + difference * .12 : this.goal;

    const cosYaw = Math.cos(this.yaw);
    const sinYaw = Math.sin(this.yaw);
    const cosPitch = Math.cos(this.pitch);
    const sinPitch = Math.sin(this.pitch);
    const view = [
      -sinYaw, -sinPitch * cosYaw, cosPitch * cosYaw,
      cosYaw, -sinPitch * sinYaw, cosPitch * sinYaw,
      0, cosPitch, sinPitch
    ];
    const mounted = this.name === 'door-mount';
    const aspect = width / height;
    const scale = this.name === 'door' ? Math.min(1.42, 1.15 * Math.max(1, aspect)) : 1.15;
    const zoom = mounted ? 1.38 : scale / (model.radius * (1 + this.exploded * .28));

    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);
    gl.uniform3fv(locations.center, mounted ? [0.06, -.18, -.13] : model.center);
    gl.uniformMatrix3fv(locations.view, false, view);
    gl.uniform2f(locations.scale, zoom * Math.min(1, 1 / aspect), zoom * Math.min(1, aspect));
    gl.uniform1f(locations.depth, .56 / model.radius);
    gl.uniform1f(locations.exploded, this.exploded);
    this.mountStart ??= time;
    const elapsed = animate ? time - this.mountStart : 3000;
    this.mountProgress = mounted ? Math.max(0, Math.min(1, (elapsed - 1250) / 1450)) : 1;
    this.draw(false);
    canvas.classList.add('rendered');
    if (this.spin || this.exploded !== this.goal || this.mountProgress < 1) this.schedule();
  }

  draw(picking) {
    const { gl, locations, model } = this;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(locations.picking, picking);
    gl.uniform1f(locations.lift, 0);
    let count = model.indices.length;
    if (this.name === 'door-mount') {
      // The combined mesh stores the arm, then the desk and outline, then the XYZ frame.
      count = 125676;
      gl.uniform2iv(locations.highlight, [0, 0]);
      const progress = this.mountProgress;
      gl.drawElements(gl.TRIANGLES, progress < 0.9 ? 1548 : 1440, gl.UNSIGNED_SHORT, count * 2);
      if (!progress) return;
      gl.uniform1f(locations.lift, .38 * (1 - progress) ** 2);
    }
    gl.uniform2iv(locations.highlight, this.highlight || [0, 0]);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  }
}
