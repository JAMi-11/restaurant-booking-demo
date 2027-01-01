"use client";
import { useEffect, useRef } from "react";

// The photo with moving water in the windows, breathing lamp light and a slight lean toward the pointer.
const VERT = "attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(p, 0., 1.); }";
const FRAG = `precision mediump float;
uniform sampler2D photo, water; uniform vec2 scale, lean; uniform float t; varying vec2 v;
void main(){
  vec2 uv = (v - .5) * scale * .965 + .5 + lean * .012;
  float w = texture2D(water, uv).r;
  float wave = sin(uv.y * 420. - t * 2.2) + sin(uv.y * 190. + uv.x * 40. - t * 1.3);
  vec2 shift = vec2(wave * .0022, sin(uv.x * 90. + t * 1.7) * .0012) * w;
  vec3 c = texture2D(photo, uv + shift).rgb;
  c += w * pow(max(0., wave * .5), 3.) * c * .5;
  float warm = smoothstep(.12, .55, c.r - c.b);
  c += c * warm * (.07 * sin(t * 2.3 + uv.x * 17.) + .05 * sin(t * 5.1 + uv.y * 23.));
  gl_FragColor = vec4(c, 1.);
}`;

export default function Hero() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const gl = canvas.getContext("webgl");
    if (!gl) return;
    const program = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const at = (name: string) => gl.getUniformLocation(program, name);

    const lean = [0, 0], want = [0, 0];
    let frame = 0, ratio = 1.5, seen = true, dead = false;
    const load = (src: string) => new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
    const move = (e: PointerEvent) => { want[0] = e.clientX / innerWidth - 0.5; want[1] = e.clientY / innerHeight - 0.5; };
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    watch.observe(canvas);

    Promise.all([load("/img/hero.webp"), load("/img/hero-water.png")]).then((images) => {
      if (dead) return;
      images.forEach((img, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      });
      ratio = images[0].width / images[0].height;
      gl.uniform1i(at("photo"), 0);
      gl.uniform1i(at("water"), 1);
      addEventListener("pointermove", move, { passive: true });
      const draw = (ms: number) => {
        frame = requestAnimationFrame(draw);
        if (!seen) return;
        const w = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 1.6)), h = Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 1.6));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        const view = w / h;
        gl.uniform2f(at("scale"), view > ratio ? 1 : view / ratio, view > ratio ? ratio / view : 1);
        lean[0] += (want[0] - lean[0]) * 0.04; lean[1] += (want[1] - lean[1]) * 0.04;
        gl.uniform2f(at("lean"), lean[0], lean[1]);
        gl.uniform1f(at("t"), ms / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        canvas.style.opacity = "1";
      };
      frame = requestAnimationFrame(draw);
    }).catch(() => {});
    return () => { dead = true; cancelAnimationFrame(frame); watch.disconnect(); removeEventListener("pointermove", move); };
  }, []);

  return (
    <div className="hero-media">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/img/hero.webp" alt="Nodi's dining room at dusk, with brass lamps and tall windows open to the river" fetchPriority="high" />
      <canvas ref={ref} aria-hidden="true" />
    </div>
  );
}
