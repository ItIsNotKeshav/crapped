/**
 * Animated generative background, one WebGL1 fragment shader with four looks:
 *  - halftone: a flowing noise field printed as a rotated dot screen on paper
 *  - orbit:    concentric light-streak rings around a glowing core, with twinkling particles
 *  - glow:     a soft gradient bloom on paper with a faint column grid (Swiss)
 *  - mist:     dusk fog with a burning horizon band, drifting clouds, sparks and film grain
 * Colours, mask band and strength ease toward their targets, so card changes morph smoothly.
 * Falls back to a CSS gradient when WebGL is unavailable.
 */
import { useEffect, useRef, useState } from 'react';
import type { FieldMode } from '../skins';

export interface FieldProps {
  mode: FieldMode;
  bg: string;
  stops: [string, string, string];
  /** [centre y, half height] in 0-1 units, y down. */
  mask: [number, number];
  strength: number;
  /** Logical px between dots (halftone). */
  pitch: number;
  /** Logical width the pitch is measured against (card = 360). */
  logicalWidth?: number;
  /** Beat pulse 0-1, read every frame. */
  pulse?: () => number;
  paused?: boolean;
  seed?: number;
  className?: string;
  /** React to the pointer (default true). */
  interactive?: boolean;
}

const VERT = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uPx, uTime, uPulse, uMode, uPitch, uStrength, uSeed;
uniform vec3 uC1, uC2, uC3, uBg;
uniform vec2 uMask;
uniform vec3 uMouse; // x, y (0-1, y down), strength 0-1

vec3 permute(vec3 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
float snoise(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m; m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
float fbm(vec2 p){
  float s = 0.0; float a = 0.5;
  for (int i = 0; i < 4; i++){ s += a * snoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s;
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float field(vec2 uv){
  vec2 p = vec2(uv.x * uRes.x / uRes.y, uv.y) * 2.1 + uSeed;
  float t = uTime * 0.07;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  float f = fbm(p + 1.7 * q + vec2(t * 0.6, -t * 0.8));
  return clamp(f * 0.8 + 0.5, 0.0, 1.0);
}
vec3 ramp(float f){ return f < 0.5 ? mix(uC1, uC2, f * 2.0) : mix(uC2, uC3, (f - 0.5) * 2.0); }
float near(vec2 uv, float r){
  vec2 d = (uv - uMouse.xy) * vec2(uRes.x / uRes.y, 1.0);
  return exp(-dot(d, d) / (r * r)) * uMouse.z;
}
vec2 push(vec2 uv){
  vec2 d = (uv - uMouse.xy) * vec2(uRes.x / uRes.y, 1.0);
  float k = exp(-dot(d, d) / 0.02) * uMouse.z;
  return uv + normalize(d + 1e-5) * 0.06 * k;
}
float bandMask(float y){ return 1.0 - smoothstep(0.3, 1.0, abs(y - uMask.x) / uMask.y); }

vec3 halftone(vec2 fc){
  float pitch = max(3.0, uPitch * uPx);
  float s = sin(0.42); float c = cos(0.42);
  vec2 g = vec2(c * fc.x - s * fc.y, s * fc.x + c * fc.y);
  vec2 cell = (floor(g / pitch) + 0.5) * pitch;
  vec2 local = g - cell;
  vec2 ctr = vec2(c * cell.x + s * cell.y, -s * cell.x + c * cell.y);
  vec2 cuv = ctr / uRes;
  float f = field(push(cuv));
  float edge = smoothstep(0.14, 0.24, cuv.y);
  float v = clamp(pow(f, 1.25) * bandMask(cuv.y) * edge * uStrength * (1.0 + 0.22 * uPulse) + near(cuv, 0.16) * 0.55 * f * edge, 0.0, 1.0);
  float r = 0.5 * pitch * sqrt(v) * 1.18;
  float a = clamp(r - length(local) + 0.5, 0.0, 1.0);
  vec3 col = mix(uBg, ramp(f), a);
  return col * (1.0 - (hash(fc) - 0.5) * 0.05);
}

vec3 orbit(vec2 fc, vec2 uv){
  vec2 p = push(uv) - vec2(0.5, uMask.x);
  p.x *= uRes.x / uRes.y;
  vec2 e = vec2(p.x, p.y * 3.2);
  float r = length(e);
  float th = atan(e.y, e.x);
  float spin = uTime * 0.12;
  float rings = pow(0.5 + 0.5 * sin(r * 230.0 + snoise(vec2(th * 2.0, r * 6.0)) * 4.0), 5.0);
  float streak = smoothstep(0.05, 0.85, snoise(vec2((th + spin / (r + 0.2)) * 12.0, r * 48.0)) * 0.5 + 0.5);
  float disc = smoothstep(0.035, 0.1, r) * (1.0 - smoothstep(0.32, 1.05, r));
  disc *= (p.y > 0.0) ? 1.0 : 0.6;
  float k = clamp((r - 0.04) / 0.62, 0.0, 1.0);
  vec3 col = k < 0.3 ? mix(uC1, uC2, k / 0.3) : mix(uC2, uC3, (k - 0.3) / 0.7);
  float bright = rings * streak * disc * (1.0 + 0.6 * uPulse) * uStrength;
  float glow = exp(-r * 8.0) * (0.75 + 0.5 * uPulse) * uStrength;
  vec2 sc = floor(fc / (uPx * 2.6));
  float h = hash(sc);
  float h2 = hash(sc + 7.31);
  vec2 cp = vec2(p.x * 1.3, (p.y + 0.16) * 1.5);
  float canopy = (1.0 - smoothstep(0.05, 0.3, length(cp))) * step(p.y, 0.02);
  float tw = step(0.975, h) * (0.45 + 0.55 * sin(uTime * 2.2 + h2 * 40.0)) * canopy * uStrength;
  vec2 dc = floor(fc / (uPx * 4.0));
  float dust = step(0.997, hash(dc)) * 0.35;
  float hot = near(uv, 0.12);
  bright *= 1.0 + 2.5 * hot;
  vec3 outc = uBg + uC2 * hot * 0.08 + col * bright * 1.5 + uC1 * glow + ramp(h2) * max(tw, 0.0) * 1.3 + vec3(dust) * 0.4;
  float vig = 1.0 - smoothstep(0.55, 1.15, length((uv - 0.5) * vec2(1.0, 0.8)));
  return outc * (0.75 + 0.25 * vig);
}

vec3 mist(vec2 fc, vec2 uv){
  float y = uv.y;
  vec3 fog = mix(uC1, uBg, smoothstep(0.0, 1.0, y));
  float n = fbm(vec2(uv.x * 2.4 + uTime * 0.02, y * 3.0 - uTime * 0.025));
  float dx = (uv.x - uMouse.x) * uRes.x / uRes.y;
  float by = uMask.x + n * 0.05;
  by += (uMouse.y - by) * 0.45 * exp(-dx * dx / 0.03) * uMouse.z;
  float d = y - by;
  float band = exp(-pow(d / (0.06 + 0.025 * uPulse), 2.0));
  float flick = 0.5 + 0.5 * fbm(vec2(uv.x * 7.0 - uTime * 0.12, y * 12.0));
  vec3 col = fog * (0.85 + 0.25 * n);
  col += uC2 * band * flick * 1.4 * uStrength;
  col += uC3 * pow(band, 5.0) * 0.7 * uStrength;
  col += uC2 * exp(-abs(d) * 5.0) * 0.18 * uStrength;
  float cloud = smoothstep(0.0, 0.2, d) * (0.45 + 0.55 * fbm(vec2(uv.x * 3.0 + uTime * 0.015, y * 5.0 + 3.0)));
  col = mix(col, uBg * 0.8, clamp(cloud * 0.85, 0.0, 1.0));
  vec2 sc = floor(fc / (uPx * 2.2));
  float h = hash(sc);
  col += uC3 * step(0.993, h) * exp(-abs(d + 0.04) * 10.0) * (0.5 + 0.5 * sin(uTime * 3.5 + h * 60.0)) * uStrength;
  col += uC3 * near(uv, 0.09) * 0.35;
  col += (hash(fc + fract(uTime * 0.37) * 91.0) - 0.5) * 0.07;
  return col;
}

// A soft gradient bloom blended over the paper (works on white and black), with a faint
// 4-column grid and fine grain: Swiss poster style.
vec3 bloom(vec2 fc, vec2 uv){
  float asp = uRes.x / uRes.y;
  vec2 c = vec2(0.5 + 0.08 * sin(uTime * 0.11), uMask.x);
  c += (uMouse.xy - c) * 0.25 * uMouse.z;
  vec2 p = (uv - c) * vec2(asp * 0.55, 1.0);
  float r = length(p) + 0.025 * snoise(uv * 1.3 + vec2(uTime * 0.04, 0.0));
  float w = uMask.y * 0.85 * (1.0 + 0.05 * uPulse);
  float a = exp(-r * r / (w * w)) * uStrength;
  a *= smoothstep(0.07, 0.17, uv.y); // the header strip stays clean paper
  vec3 col = mix(uBg, ramp(0.8 * a), smoothstep(0.0, 0.85, a));
  float lum = dot(uBg, vec3(0.299, 0.587, 0.114));
  vec3 lineCol = vec3(step(lum, 0.5));
  float gx = abs(fract(uv.x * 4.0 + 0.5) - 0.5) * uRes.x / 4.0;
  float line = (1.0 - smoothstep(0.0, uPx, gx)) * step(0.06, uv.x) * step(uv.x, 0.94);
  col = mix(col, lineCol, line * 0.07);
  col += (hash(fc + fract(uTime * 0.21) * 57.0) - 0.5) * 0.035;
  return col;
}

void main(){
  vec2 fc = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 uv = fc / uRes;
  vec3 col;
  if (uMode < 0.5) col = halftone(fc);
  else if (uMode < 1.5) col = orbit(fc, uv);
  else if (uMode < 2.5) col = bloom(fc, uv);
  else col = mist(fc, uv);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const MODE_INDEX: Record<FieldMode, number> = { halftone: 0, orbit: 1, glow: 2, mist: 3 };

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

interface Live {
  c1: number[];
  c2: number[];
  c3: number[];
  bg: number[];
  mask: number[];
  strength: number;
}

function compile(gl: WebGLRenderingContext): { prog: WebGLProgram; loc: (n: string) => WebGLUniformLocation | null } | null {
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  return { prog, loc: (n) => gl.getUniformLocation(prog, n) };
}

export function Field(props: FieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true, alpha: false });
    const built = gl ? compile(gl) : null;
    if (!gl || !built) {
      setFailed(true);
      return;
    }
    const { prog, loc } = built;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const u = {
      res: loc('uRes'),
      px: loc('uPx'),
      time: loc('uTime'),
      pulse: loc('uPulse'),
      mode: loc('uMode'),
      pitch: loc('uPitch'),
      strength: loc('uStrength'),
      seed: loc('uSeed'),
      c1: loc('uC1'),
      c2: loc('uC2'),
      c3: loc('uC3'),
      bg: loc('uBg'),
      mask: loc('uMask'),
      mouse: loc('uMouse'),
    };

    const p0 = propsRef.current;
    const live: Live = {
      c1: hexRgb(p0.stops[0]),
      c2: hexRgb(p0.stops[1]),
      c3: hexRgb(p0.stops[2]),
      bg: hexRgb(p0.bg),
      mask: [...p0.mask],
      strength: p0.strength,
    };

    // pointer (mouse or finger) anywhere over the canvas stirs the field
    const mouse = { x: 0.5, y: 0.5, amt: 0, target: 0, last: 0 };
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      if (x < -0.05 || x > 1.05 || y < -0.05 || y > 1.05) return;
      mouse.x += (x - mouse.x) * (mouse.amt < 0.05 ? 1 : 0.35);
      mouse.y += (y - mouse.y) * (mouse.amt < 0.05 ? 1 : 0.35);
      mouse.target = 1;
      mouse.last = performance.now();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onMove, { passive: true });

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let raf = 0;
    let last = performance.now();
    let time = (p0.seed ?? 0) * 13.1;
    // small preview tiles render at 1x: the dots and rings don't need retina resolution there
    const dpr = (p0.logicalWidth ?? 360) < 300 ? 1 : Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width * dpr));
      const h = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const ease = (cur: number[], target: number[], k: number) => {
      for (let i = 0; i < cur.length; i++) cur[i]! += (target[i]! - cur[i]!) * k;
    };

    const frame = (now: number) => {
      const p = propsRef.current;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!p.paused) time += dt * (reduced ? 0.15 : 1);
      const k = 1 - Math.exp(-dt * 5);
      ease(live.c1, hexRgb(p.stops[0]), k);
      ease(live.c2, hexRgb(p.stops[1]), k);
      ease(live.c3, hexRgb(p.stops[2]), k);
      ease(live.bg, hexRgb(p.bg), k);
      ease(live.mask, p.mask, k);
      live.strength += (p.strength - live.strength) * k;
      if (now - mouse.last > 1400) mouse.target = 0;
      mouse.amt += (mouse.target - mouse.amt) * (1 - Math.exp(-dt * 4));

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.px, canvas.width / (p.logicalWidth ?? 360));
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.pulse, reduced ? 0 : (p.pulse?.() ?? 0));
      gl.uniform1f(u.mode, MODE_INDEX[p.mode]);
      gl.uniform1f(u.pitch, p.pitch);
      gl.uniform1f(u.strength, live.strength);
      gl.uniform1f(u.seed, p.seed ?? 0);
      gl.uniform3fv(u.c1, live.c1);
      gl.uniform3fv(u.c2, live.c2);
      gl.uniform3fv(u.c3, live.c3);
      gl.uniform3fv(u.bg, live.bg);
      gl.uniform2fv(u.mask, live.mask);
      gl.uniform3f(u.mouse, mouse.x, mouse.y, p.interactive === false || reduced ? 0 : mouse.amt);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', onLost);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      canvas.removeEventListener('webglcontextlost', onLost);
      // No loseContext(): StrictMode re-runs this effect on the same canvas, which would then
      // hand back the lost context. Unmounted canvases are reclaimed by the browser.
    };
  }, []);

  if (failed) {
    const [a, b, c] = props.stops;
    return (
      <div
        aria-hidden
        className={props.className}
        style={{
          background: `radial-gradient(80% 40% at 50% ${props.mask[0] * 100}%, ${b} 0%, ${a} 40%, transparent 75%), radial-gradient(60% 30% at 30% ${props.mask[0] * 100 + 10}%, ${c} 0%, transparent 70%), ${props.bg}`,
        }}
      />
    );
  }
  return <canvas ref={canvasRef} aria-hidden className={props.className} style={{ display: 'block' }} />;
}
