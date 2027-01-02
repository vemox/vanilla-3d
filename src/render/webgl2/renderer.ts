import { linear, type Rgba } from "../../core/theme.ts";
import type { PointStore } from "../../core/store.ts";
import type { Renderer, Scene } from "../scene.ts";
import { CloudPass, type CloudPrograms } from "./cloud.ts";
import { FLAT, floor, FLOOR_SHADERS, type Floor } from "./floor.ts";
import { PLAIN, setLight } from "./light.ts";
import { CLOUD_FS, CLOUD_VS, COPY_FS, COPY_VS, SHADE_FS, LINE_FS, LINE_VS, POINT_FS, POINT_VS } from "./shaders.ts";

interface Program {
  handle: WebGLProgram;
  u(name: string): WebGLUniformLocation | null;
}

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
  const handle = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(handle, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error(`shader link failed: ${gl.getProgramInfoLog(handle)}`);
  const cache = new Map<string, WebGLUniformLocation | null>();
  return {
    handle,
    u(name) {
      let location = cache.get(name);
      if (location === undefined) cache.set(name, (location = gl.getUniformLocation(handle, name)));
      return location;
    },
  };
}

/** Programs, quad and render target of one context. Shared by every plot that draws with it. */
class Gpu {
  readonly points: Program;
  readonly lines: Program;
  readonly copy: Program;
  readonly quad: WebGLBuffer;
  readonly floor: Floor;
  readonly limit: number;
  private msaa: WebGLFramebuffer;
  private resolve: WebGLFramebuffer;
  private color: WebGLRenderbuffer;
  private depth: WebGLRenderbuffer;
  private texture: WebGLTexture | null = null;
  private width = 0;
  private height = 0;
  private samples: number;
  readonly gl: WebGL2RenderingContext;
  private clouds: CloudPrograms | null = null;

  get cloud(): CloudPrograms {
    return (this.clouds ??= {
      points: compile(this.gl, CLOUD_VS, CLOUD_FS),
      shade: compile(this.gl, COPY_VS, SHADE_FS),
    });
  }

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.points = compile(gl, POINT_VS, POINT_FS);
    this.lines = compile(gl, LINE_VS, LINE_FS);
    this.copy = compile(gl, COPY_VS, COPY_FS);
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.msaa = gl.createFramebuffer();
    this.resolve = gl.createFramebuffer();
    this.color = gl.createRenderbuffer();
    this.depth = gl.createRenderbuffer();
    this.samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    this.limit = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number;
    this.floor = floor(gl, compile(gl, ...FLOOR_SHADERS).handle);
  }

  /** The target only grows, so plots of different sizes do not reallocate it every frame. */
  target(width: number, height: number): void {
    const gl = this.gl;
    if (width > this.width || height > this.height) {
      this.width = Math.max(width, this.width);
      this.height = Math.max(height, this.height);
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.color);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.SRGB8_ALPHA8, this.width, this.height);
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.DEPTH_COMPONENT24, this.width, this.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaa);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.color);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
      gl.deleteTexture(this.texture);
      this.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, this.width, this.height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.resolve);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaa);
  }

  /** Resolve the samples and write sRGB into the canvas, with its top-left corner as origin. */
  present(width: number, height: number, wide: number, tall: number): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaa);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.resolve);
    gl.blitFramebuffer(0, 0, wide, tall, 0, 0, wide, tall, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const y = gl.drawingBufferHeight - height;
    gl.viewport(0, y, width, height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.copy.handle);
    gl.uniform2f(this.copy.u("offset"), 0, y);
    gl.uniform2f(this.copy.u("ratio"), wide / width / this.width, tall / height / this.height);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** GPU buffers of one plot. Only changed ranges of the store are uploaded. */
class Buffers {
  private vao: WebGLVertexArrayObject;
  private position: WebGLBuffer;
  private size: WebGLBuffer;
  private meta: WebGLBuffer;
  private lineVao: WebGLVertexArrayObject;
  /** One buffer per line array, so unchanged geometry is uploaded once. */
  private lineBuffers = new Map<Float32Array, WebGLBuffer>();
  private capacity = 0;
  private gpu: Gpu;
  private cloud: CloudPass | null = null;

  constructor(gpu: Gpu) {
    this.gpu = gpu;
    const gl = gpu.gl;
    this.vao = gl.createVertexArray();
    this.lineVao = gl.createVertexArray();
    this.position = gl.createBuffer();
    this.size = gl.createBuffer();
    this.meta = gl.createBuffer();
  }

  private quad(vao: WebGLVertexArrayObject): void {
    const gl = this.gpu.gl;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.gpu.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  private instance(location: number): void {
    const gl = this.gpu.gl;
    gl.enableVertexAttribArray(location);
    gl.vertexAttribDivisor(location, 1);
  }

  sync(store: PointStore): void {
    const gl = this.gpu.gl;
    let ranges = store.takeDirty();
    const grown = store.capacity !== this.capacity;
    if (grown) {
      this.capacity = store.capacity;
      this.quad(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.position);
      gl.bufferData(gl.ARRAY_BUFFER, this.capacity * 12, gl.DYNAMIC_DRAW);
      this.instance(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.size);
      gl.bufferData(gl.ARRAY_BUFFER, this.capacity * 4, gl.DYNAMIC_DRAW);
      this.instance(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.meta);
      gl.bufferData(gl.ARRAY_BUFFER, this.capacity * 2, gl.DYNAMIC_DRAW);
      this.instance(3);
      gl.vertexAttribIPointer(3, 2, gl.UNSIGNED_BYTE, 0, 0);
      ranges = store.used ? [[0, store.used]] : [];
    }
    for (const [from, to] of ranges) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.position);
      gl.bufferSubData(gl.ARRAY_BUFFER, from * 12, store.positions, from * 3, (to - from) * 3);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.size);
      gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, store.sizes, from, to - from);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.meta);
      gl.bufferSubData(gl.ARRAY_BUFFER, from * 2, store.meta, from * 2, (to - from) * 2);
    }
  }

  draw(scene: Scene): void {
    const gl = this.gpu.gl;
    const { width, height } = scene;
    if (scene.cloud) {
      this.cloud ??= new CloudPass(gl, this.gpu.cloud);
      this.cloud.draw(scene, () => {
        this.content(scene);
        gl.depthMask(true);
      });
      return;
    }
    this.cloud?.destroy();
    this.cloud = null;
    const heavy = (scene.points?.used ?? 0) > MANY || scene.layers?.some((layer) => layer.heavy);
    const samples = heavy ? 1 : Math.max(1, Math.min(2, Math.sqrt(PIXELS / (width * height)), this.gpu.limit / Math.max(width, height)));
    const wide = Math.round(width * samples), tall = Math.round(height * samples);
    const look = scene.look ?? PLAIN;
    if (scene.points) this.sync(scene.points);
    this.gpu.target(wide, tall);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const glow = !heavy && look["floor-glow"] > 0;
    if (glow) {
      const size = this.gpu.floor.size;
      const below: Scene = { ...scene, matrix: FLAT, width: size * 2, height: size * 2, samples: 0.5, rings: [] };
      this.gpu.floor.capture(() => this.content(below));
    }
    this.gpu.target(wide, tall);
    gl.viewport(0, 0, wide, tall);
    gl.scissor(0, 0, wide, tall);
    gl.enable(gl.SCISSOR_TEST);
    gl.depthMask(true);
    const bg = scene.background;
    gl.clearColor(linear(bg[0]), linear(bg[1]), linear(bg[2]), 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    if (glow) this.gpu.floor.paint(scene.matrix, look["floor-glow"], bg[0] + bg[1] + bg[2] > 1.5);
    this.content({ ...scene, samples });
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    this.gpu.present(width, height, wide, tall);
  }

  private content(scene: Scene): void {
    const gl = this.gpu.gl;
    const { width, height } = scene;
    const look = scene.look ?? PLAIN;
    const bg = scene.background;
    const flat = scene.matrix === FLAT;

    const lines = this.gpu.lines;
    gl.useProgram(lines.handle);
    gl.uniformMatrix4fv(lines.u("matrix"), false, scene.matrix);
    gl.uniform2f(lines.u("viewport"), width, height);
    this.quad(this.lineVao);
    const used = new Set<Float32Array>();
    for (const set of scene.lines) {
      if (set.width <= 0 || !set.data.length) continue;
      used.add(set.data);
      if (flat && !set.solid) continue;
      let buffer = this.lineBuffers.get(set.data);
      if (!buffer) {
        this.lineBuffers.set(set.data, (buffer = gl.createBuffer()));
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, set.data, gl.STATIC_DRAW);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      this.instance(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 0);
      this.instance(2);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 24, 12);
      gl.uniform1f(lines.u("width"), set.width);
      gl.uniform1f(lines.u("cap"), set.solid ? 1 : 0);
      gl.uniform4f(lines.u("color"), ...toLinear(set.color));
      for (let pass = 0; pass < (set.solid ? 2 : 1); pass++) {
        gl.uniform1i(lines.u("pass"), pass);
        gl.depthMask(!!set.solid && pass === 0);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, set.data.length / 6);
      }
    }
    for (const [data, buffer] of this.lineBuffers) {
      if (used.has(data)) continue;
      gl.deleteBuffer(buffer);
      this.lineBuffers.delete(data);
    }

    for (const layer of scene.layers ?? []) {
      gl.depthMask(true);
      layer.gl(gl, scene);
    }

    if (!scene.points) return;
    const points = this.gpu.points;
    gl.useProgram(points.handle);
    gl.bindVertexArray(this.vao);
    gl.uniformMatrix4fv(points.u("matrix"), false, scene.matrix);
    gl.uniform2f(points.u("viewport"), width, height);
    gl.uniform3f(points.u("center"), ...scene.center);
    gl.uniform3f(points.u("scale"), ...scene.scale);
    gl.uniform3fv(points.u("palette"), scene.palette.flatMap((c) => toLinear(c).slice(0, 3)));
    gl.uniform1f(points.u("pointSize"), scene.pointSize);
    gl.uniform1f(points.u("dim"), scene.dim);
    gl.uniform1f(points.u("ringWidth"), scene.ringWidth);
    gl.uniform1i(points.u("ring"), 0);
    gl.uniform1f(points.u("rim"), scene.rim);
    gl.uniform3f(points.u("rimColor"), linear(bg[0]), linear(bg[1]), linear(bg[2]));
    setLight(gl, points.handle, scene.matrix, look);
    if (scene.points.used) {
      for (let pass = 0; pass < 2; pass++) {
        gl.uniform1i(points.u("pass"), pass);
        gl.depthMask(pass === 0);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, scene.points.used);
      }
    }
    if (scene.rings.length) {
      gl.disable(gl.DEPTH_TEST);
      gl.uniform1i(points.u("ring"), 1);
      // One instance per ring: move the attribute pointers to its slot.
      for (const ring of scene.rings) {
        this.pointTo(ring.slot);
        gl.uniform4f(points.u("ringColor"), ...toLinear(ring.color));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
      }
      this.pointTo(0);
    }
  }

  private pointTo(slot: number): void {
    const gl = this.gpu.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.position);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, slot * 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.size);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, slot * 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meta);
    gl.vertexAttribIPointer(3, 2, gl.UNSIGNED_BYTE, 0, slot * 2);
  }

  destroy(): void {
    const gl = this.gpu.gl;
    this.cloud?.destroy();
    for (const buffer of [this.position, this.size, this.meta, ...this.lineBuffers.values()]) gl.deleteBuffer(buffer);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.lineVao);
  }
}

const PIXELS = 3_500_000;
const MANY = 200_000;

const toLinear = (c: Rgba): Rgba => [linear(c[0]), linear(c[1]), linear(c[2]), c[3]];

const ATTRIBUTES: WebGLContextAttributes = { antialias: false, depth: false, alpha: false, preserveDrawingBuffer: false };

/** The one context of the page. `generation` rises after a context loss so plots rebuild. */
let shared: { canvas: OffscreenCanvas; gpu: Gpu | null; generation: number; users: number } | null = null;

function sharedContext(): NonNullable<typeof shared> | null {
  if (shared) return shared;
  if (typeof OffscreenCanvas !== "function") return null;
  const canvas = new OffscreenCanvas(1, 1);
  if (!canvas.getContext("webgl2", ATTRIBUTES)) return null;
  const state = { canvas, gpu: null as Gpu | null, generation: 0, users: 0 };
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    canvas.dispatchEvent(new Event("v3d-lost"));
  });
  canvas.addEventListener("webglcontextrestored", () => {
    state.gpu = null;
    state.generation++;
    canvas.dispatchEvent(new Event("v3d-restored"));
  });
  return (shared = state);
}

/**
 * Renderer for one plot, or null without WebGL2. `own` gives the plot a private
 * context; otherwise it draws with the shared one and copies the result 1:1.
 */
export function webglRenderer(
  canvas: HTMLCanvasElement,
  own: boolean,
  onLost: () => void,
  onRestore: () => void,
): Renderer | null {
  if (own) {
    const gl = canvas.getContext("webgl2", ATTRIBUTES);
    if (!gl) return null;
    let gpu = new Gpu(gl);
    let buffers: Buffers | null = null;
    const abort = new AbortController();
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        onLost();
      },
      { signal: abort.signal },
    );
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        gpu = new Gpu(gl);
        buffers = null;
        onRestore();
      },
      { signal: abort.signal },
    );
    return {
      kind: "webgl2-own",
      render(scene) {
        if (gl.isContextLost()) return;
        (buffers ??= new Buffers(gpu)).draw(scene);
      },
      destroy() {
        abort.abort();
        buffers?.destroy();
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      },
    };
  }
  const state = sharedContext();
  const target = canvas.getContext("2d", { alpha: false });
  if (!state || !target) return null;
  state.users++;
  let buffers: Buffers | null = null;
  let generation = -1;
  state.canvas.addEventListener("v3d-lost", onLost);
  state.canvas.addEventListener("v3d-restored", onRestore);
  return {
    kind: "webgl2-shared",
    render(scene) {
      const gl = state.canvas.getContext("webgl2")!;
      if (gl.isContextLost()) return;
      const { width, height } = scene;
      if (width > state.canvas.width) state.canvas.width = width;
      if (height > state.canvas.height) state.canvas.height = height;
      state.gpu ??= new Gpu(gl);
      if (generation !== state.generation) {
        generation = state.generation;
        buffers = null;
      }
      (buffers ??= new Buffers(state.gpu)).draw(scene);
      target.drawImage(state.canvas, 0, 0, width, height, 0, 0, width, height);
    },
    destroy() {
      state.canvas.removeEventListener("v3d-lost", onLost);
      state.canvas.removeEventListener("v3d-restored", onRestore);
      buffers?.destroy();
      // Release the context with the last plot.
      if (--state.users === 0) {
        state.canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
        shared = null;
      }
    },
  };
}
