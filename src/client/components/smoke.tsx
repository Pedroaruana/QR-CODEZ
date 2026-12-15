import { useEffect, useRef } from 'react'

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
out vec4 color;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = vec2(uv.x * uRes.x / uRes.y, uv.y) * 2.2;
  float t = uTime * 0.06;
  vec2 q = vec2(fbm(p + vec2(t, -t * 0.6)), fbm(p + vec2(5.2 - t * 0.7, 1.3)));
  float f = fbm(p + 2.4 * q + vec2(0.0, -t * 1.8));
  float reach = smoothstep(0.62, 0.0, uv.y + (q.x - 0.5) * 0.45);
  float density = smoothstep(0.28, 0.85, f) * reach;
  vec3 base = vec3(0.012, 0.016, 0.024);
  vec3 blue = mix(vec3(0.03, 0.09, 0.26), vec3(0.16, 0.34, 0.66), q.y * q.y);
  color = vec4(base + blue * density * 0.75 + (hash(gl_FragCoord.xy) - 0.5) / 160.0, 1.0);
}`

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type)

  if (!shader) throw new Error('could not create shader')

  gl.shaderSource(shader, source)
  gl.compileShader(shader)

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader error')

  return shader
}

const createProgram = (gl: WebGL2RenderingContext) => {
  const program = gl.createProgram()

  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link error')

  return program
}

export const Smoke = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const gl = canvas?.getContext('webgl2')

    if (!canvas || !gl) return

    let frame = 0

    try {
      const program = createProgram(gl)
      const resolution = gl.getUniformLocation(program, 'uRes')
      const time = gl.getUniformLocation(program, 'uTime')
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      let last = 0

      const draw = (now: number) => {
        if (!reducedMotion) frame = requestAnimationFrame(draw)
        if (!reducedMotion && now - last < 33) return

        last = now
        const width = Math.round(window.innerWidth / 2)
        const height = Math.round(window.innerHeight / 2)

        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width
          canvas.height = height
        }

        gl.viewport(0, 0, width, height)
        gl.useProgram(program)
        gl.uniform2f(resolution, width, height)
        gl.uniform1f(time, now / 1000)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }

      frame = requestAnimationFrame(draw)
    } catch (error) {
      console.error('smoke background disabled', error)
    }

    return () => cancelAnimationFrame(frame)
  }, [])

  return <canvas ref={canvasRef} aria-hidden="true" className="fixed inset-0 -z-10 h-screen w-screen" />
}
