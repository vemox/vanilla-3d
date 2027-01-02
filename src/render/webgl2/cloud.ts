import { CHUNK, type Cloud } from "../../core/cloud.ts";
import { linear, type Rgba } from "../../core/theme.ts";
import type { Scene } from "../scene.ts";

export interface CloudPrograms {
  points: { handle: WebGLProgram; u(name: string): WebGLUniformLocation | null };
  shade: { handle: WebGLProgram; u(name: string): WebGLUniformLocation | null };
}

interface Part {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  count: number;
}

const SLICE = 8;
const FIRST = 2;

const colour = (c: Rgba): [number, number, number] => [linear(c[0]), linear(c[1]), linear(c[2])];

export class CloudPass {
  private parts: Part[] = [];
  private data: Cloud | null = null;
  private staging = new Uint16Array(CHUNK * 4);
  private msaa: WebGLFramebuffer;
  private resolve: WebGLFramebuffer;
  private color: WebGLRenderbuffer;
  private depth: WebGLRenderbuffer;
  private textures: WebGLTexture[] = [];
  private width = 0;
  private height = 0;
  private drawn = 0;
  private key = "";
  private budget = FIRST;
  private last = 0;
  private gl: WebGL2RenderingContext;
  private programs: CloudPrograms;
  private samples: number;

  constructor(gl: WebGL2RenderingContext, programs: CloudPrograms) {
    this.gl = gl;
    this.programs = programs;
    this.samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    this.msaa = gl.createFramebuffer();
    this.resolve = gl.createFramebuffer();
    this.color = gl.createRenderbuffer();
    this.depth = gl.createRenderbuffer();
  }

  draw(scene: Scene, beneath: () => void): void {
    const gl = this.gl;
    const { data, size, fog, shade, ramp } = scene.cloud!;
    const { width, height, background } = scene;
    if (data !== this.data) this.release(data);
    this.fit(width, height);
    const key = [
      ...scene.matrix, ...scene.center, ...scene.scale, ...scene.palette.flat(), ...background, ...(ramp?.flat() ?? []),
      size, fog, ...scene.lines.flatMap((set) => [set.width, ...set.color]),
    ].join();
    const now = performance.now();
    if (this.last && now - this.last < 1500) this.pace(now - this.last, data.chunks);
    this.last = now;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaa);
    gl.viewport(0, 0, width, height);
    gl.scissor(0, 0, width, height);
    gl.enable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    if (key !== this.key) {
      this.key = key;
      this.drawn = 0;
      gl.clearColor(...colour(background), 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      beneath();
    }
    this.points(scene, now + SLICE);
    data.busy = this.drawn < data.chunks;
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    this.present(width, height, shade, scene.matrix[15]!);
  }

  private pace(elapsed: number, chunks: number): void {
    const factor = elapsed > 22 ? Math.max(0.35, 18 / elapsed) : elapsed < 18 ? 1.2 : 1;
    this.budget = Math.min(Math.max(1, chunks), Math.max(1, this.budget * factor));
  }

  private points(scene: Scene, until: number): void {
    const gl = this.gl;
    const { data, size, fog, ramp } = scene.cloud!;
    const program = this.programs.points;
    const low = data.bounds ?? [0, 0, 0, 1, 1, 1];
    const offset = [0, 1, 2].map((a) => (low[a]! - scene.center[a]!) * scene.scale[a]!);
    const span = [0, 1, 2].map((a) => (low[a + 3]! - low[a]!) * scene.scale[a]!);
    gl.useProgram(program.handle);
    gl.uniformMatrix4fv(program.u("matrix"), false, scene.matrix);
    gl.uniform3fv(program.u("offset"), offset);
    gl.uniform3fv(program.u("span"), span);
    gl.uniform3fv(program.u("palette"), scene.palette.flatMap(colour));
    gl.uniform3fv(program.u("ramp"), (ramp ?? scene.palette.slice(0, 3)).flatMap(colour));
    gl.uniform1i(program.u("ramped"), ramp ? 1 : 0);
    gl.uniform1f(program.u("size"), size);
    gl.uniform1f(program.u("fog"), fog);
    gl.uniform3f(program.u("back"), ...colour(scene.background));
    const end = Math.min(data.chunks, this.drawn + Math.round(this.budget));
    for (let chunk = this.drawn; chunk < end; chunk++) {
      let part = this.parts[chunk];
      if (!part) {
        if (chunk > this.drawn && performance.now() > until) break;
        part = this.upload(data, chunk);
      }
      gl.bindVertexArray(part.vao);
      gl.drawArrays(gl.POINTS, 0, part.count);
      this.drawn = chunk + 1;
    }
  }

  private upload(data: Cloud, chunk: number): Part {
    const gl = this.gl;
    const count = data.pack(chunk, this.staging);
    const part = { vao: gl.createVertexArray(), buffer: gl.createBuffer(), count };
    gl.bindVertexArray(part.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, part.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.staging, gl.STATIC_DRAW, 0, count * 4);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 8, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_SHORT, 8, 6);
    return (this.parts[chunk] = part);
  }

  private fit(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    const gl = this.gl;
    this.width = width;
    this.height = height;
    this.key = "";
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.SRGB8_ALPHA8, width, height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.DEPTH_COMPONENT24, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaa);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    for (const texture of this.textures) gl.deleteTexture(texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.resolve);
    this.textures = [[gl.SRGB8_ALPHA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([format, slot]) => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, format!, width, height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, slot!, gl.TEXTURE_2D, texture, 0);
      return texture;
    });
  }

  private present(width: number, height: number, shade: number, distance: number): void {
    const gl = this.gl;
    const program = this.programs.shade;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaa);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.resolve);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const y = gl.drawingBufferHeight - height;
    gl.viewport(0, y, width, height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(program.handle);
    gl.uniform2i(program.u("origin"), 0, y);
    gl.uniform1f(program.u("strength"), shade);
    gl.uniform1f(program.u("near"), 0.1);
    gl.uniform1f(program.u("far"), distance + 20);
    gl.uniform1i(program.u("depths"), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[1]!);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[0]!);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private release(data: Cloud | null): void {
    const gl = this.gl;
    for (const { vao, buffer } of this.parts) {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buffer);
    }
    this.parts = [];
    this.data = data;
    this.key = "";
    this.budget = FIRST;
    this.last = 0;
  }

  destroy(): void {
    const gl = this.gl;
    this.release(null);
    for (const texture of this.textures) gl.deleteTexture(texture);
    gl.deleteFramebuffer(this.msaa);
    gl.deleteFramebuffer(this.resolve);
    gl.deleteRenderbuffer(this.color);
    gl.deleteRenderbuffer(this.depth);
  }
}
