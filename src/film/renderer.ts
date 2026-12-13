/**
 * Draws film frames to a canvas. WebGL2 path blends two neighbouring frames and
 * adds speed-reactive lens effects; the 2D path is a plain cover-fit fallback.
 */

export type FrameInput = { index: number; bitmap: ImageBitmap };

export type DrawParams = {
  a: FrameInput;
  b: FrameInput | null;
  mix: number;
  /** Normalised travel speed, -1..1. */
  velocity: number;
  time: number;
  /** Horizontal focus point of the subject in the frame, 0..1. */
  focus: number;
  pointerX: number;
  pointerY: number;
};

export type FilmRenderer = {
  kind: "webgl" | "2d";
  draw(params: DrawParams): void;
  resize(): void;
  dispose(): void;
};

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMix;
uniform float uVel;
uniform float uTime;
uniform float uFocus;
uniform vec2 uRes;
uniform vec2 uImg;
uniform vec2 uPtr;
in vec2 vUv;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 coverUv(vec2 uv) {
  float screenAspect = uRes.x / uRes.y;
  float imageAspect = uImg.x / uImg.y;
  vec2 span = screenAspect > imageAspect
    ? vec2(1.0, imageAspect / screenAspect)
    : vec2(screenAspect / imageAspect, 1.0);
  vec2 centre = vec2(uFocus, 0.5);
  centre = clamp(centre, span * 0.5, 1.0 - span * 0.5);
  return centre + (uv - 0.5) * span;
}

vec3 film(vec2 uv) {
  vec2 c = coverUv(uv);
  return mix(texture(uA, c).rgb, texture(uB, c).rgb, uMix);
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float speed = clamp(abs(uVel), 0.0, 1.0);
  // Slight overscan leaves room for pointer parallax and the speed push-in.
  float zoom = 1.035 + 0.02 * speed;
  vec2 p = (uv - 0.5) / zoom + 0.5 + uPtr * 0.008;
  vec2 d = p - 0.5;
  float spread = 0.010 * speed * (0.4 + dot(d, d) * 3.0);
  vec3 color = vec3(
    film(p + d * spread).r,
    film(p).g,
    film(p - d * spread).b
  );
  // Radial streak while moving.
  if (speed > 0.04) {
    vec3 streak = film(p - d * 0.02 * speed) + film(p - d * 0.04 * speed);
    color = mix(color, (color + streak) / 3.0, 0.55 * speed);
  }
  float vignette = smoothstep(1.25, 0.35, length(d * vec2(1.0, 1.15)) * 1.55);
  color *= mix(0.72, 1.0, vignette);
  float grain = hash(uv * uRes + fract(uTime) * 91.7) - 0.5;
  color += grain * 0.035;
  outColor = vec4(color, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? "shader compile failed");
  }
  return shader;
}

function sizeCanvas(canvas: HTMLCanvasElement) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  let width = Math.round(canvas.clientWidth * ratio);
  let height = Math.round(canvas.clientHeight * ratio);
  const budget = 2560 * 1440;
  if (width * height > budget) {
    const scale = Math.sqrt(budget / (width * height));
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = Math.max(2, width);
    canvas.height = Math.max(2, height);
  }
}

function createWebGL(canvas: HTMLCanvasElement): FilmRenderer | null {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  let program: WebGLProgram;
  try {
    program = gl.createProgram() as WebGLProgram;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  } catch {
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const makeTexture = (unit: number) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  };
  // Two texture slots; `held` remembers which frame each one currently contains.
  const textures = [makeTexture(0), makeTexture(1)];
  const held = [-1, -1];
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uA = uniform("uA");
  const uB = uniform("uB");
  const uMix = uniform("uMix");
  const uVel = uniform("uVel");
  const uTime = uniform("uTime");
  const uFocus = uniform("uFocus");
  const uRes = uniform("uRes");
  const uImg = uniform("uImg");
  const uPtr = uniform("uPtr");

  const upload = (slot: number, frame: FrameInput) => {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, textures[slot]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame.bitmap);
    held[slot] = frame.index;
  };
  const slotFor = (frame: FrameInput, avoid: number) => {
    const existing = held.indexOf(frame.index);
    if (existing !== -1) return existing;
    const slot = avoid === 0 ? 1 : 0;
    upload(slot, frame);
    return slot;
  };

  let lost = false;
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
  };
  const onRestored = () => window.location.reload();
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  return {
    kind: "webgl",
    resize() {
      sizeCanvas(canvas);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw({ a, b, mix, velocity, time, focus, pointerX, pointerY }) {
      if (lost) return;
      // Keep whichever frame is already on the GPU and only upload the new one.
      let slotA = held.indexOf(a.index);
      let slotB = b ? held.indexOf(b.index) : -1;
      if (slotA === -1) slotA = slotFor(a, slotB);
      if (b && slotB === -1) slotB = slotFor(b, slotA);
      if (!b) slotB = slotA;
      gl.uniform1i(uA, slotA);
      gl.uniform1i(uB, slotB);
      gl.uniform1f(uMix, b ? mix : 0);
      gl.uniform1f(uVel, velocity);
      gl.uniform1f(uTime, time);
      gl.uniform1f(uFocus, focus);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uImg, a.bitmap.width, a.bitmap.height);
      gl.uniform2f(uPtr, pointerX, pointerY);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      textures.forEach((texture) => gl.deleteTexture(texture));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function create2D(canvas: HTMLCanvasElement): FilmRenderer {
  const context = canvas.getContext("2d", { alpha: false }) as CanvasRenderingContext2D;
  const cover = (bitmap: ImageBitmap, focus: number) => {
    const screenAspect = canvas.width / canvas.height;
    const imageAspect = bitmap.width / bitmap.height;
    let sw = bitmap.width;
    let sh = bitmap.height;
    if (screenAspect > imageAspect) sh = bitmap.width / screenAspect;
    else sw = bitmap.height * screenAspect;
    const sx = Math.min(bitmap.width - sw, Math.max(0, bitmap.width * focus - sw / 2));
    const sy = (bitmap.height - sh) / 2;
    context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  };
  return {
    kind: "2d",
    resize() {
      sizeCanvas(canvas);
    },
    draw({ a, b, mix, focus }) {
      context.globalAlpha = 1;
      cover(a.bitmap, focus);
      if (b && mix > 0.01) {
        context.globalAlpha = mix;
        cover(b.bitmap, focus);
        context.globalAlpha = 1;
      }
    },
    dispose() {},
  };
}

export function createRenderer(canvas: HTMLCanvasElement): FilmRenderer {
  const renderer = createWebGL(canvas) ?? create2D(canvas);
  renderer.resize();
  return renderer;
}
