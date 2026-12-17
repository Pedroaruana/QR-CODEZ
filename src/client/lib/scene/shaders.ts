const HEADER = `#version 300 es
precision highp float;
precision highp int;
`

export const PHOTO_VERTEX = `${HEADER}
uniform float uYaw, uPitch, uZoom, uDrop;
uniform vec2 uCenter, uHalf;
out vec2 vUv;

void main() {
  vec2 corners[6] = vec2[](vec2(-1, -1), vec2(1, -1), vec2(-1, 1), vec2(-1, 1), vec2(1, -1), vec2(1, 1));
  vec2 corner = corners[gl_VertexID];
  vUv = vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5;

  vec3 m = vec3(corner, 0.0);
  m = mat3(cos(uYaw), 0, -sin(uYaw), 0, 1, 0, sin(uYaw), 0, cos(uYaw)) * m;
  m = vec3(m.x, m.y * cos(uPitch) + m.z * sin(uPitch), -m.y * sin(uPitch) + m.z * cos(uPitch));
  m *= uZoom;
  m.y -= uDrop;
  float w = 1.0 - m.z / 3.2;
  gl_Position = vec4(uCenter * w + m.xy * uHalf, 0.0, w);
}`

export const PHOTO_FRAGMENT = `${HEADER}
uniform sampler2D uPhoto;
in vec2 vUv;
out vec4 color;

void main() {
  color = vec4(texture(uPhoto, vUv).rgb, 1.0);
}`

export const HALO_VERTEX = `${HEADER}
uniform vec2 uCenter, uHalf;
out vec2 vP;

void main() {
  vec2 corners[6] = vec2[](vec2(-1, -1), vec2(1, -1), vec2(-1, 1), vec2(-1, 1), vec2(1, -1), vec2(1, 1));
  vP = corners[gl_VertexID];
  gl_Position = vec4(uCenter + (vP * vec2(1.5, 0.5) + vec2(0.0, -0.62)) * uHalf, 0.0, 1.0);
}`

export const HALO_FRAGMENT = `${HEADER}
uniform float uFade;
in vec2 vP;
out vec4 color;

void main() {
  float a = pow(max(0.0, 1.0 - length(vP)), 2.2) * 0.42 * uFade;
  color = vec4(vec3(0.12, 0.3, 0.75) * a, a);
}`

export const DUST_VERTEX = `${HEADER}
uniform float uTime, uPoint;
uniform vec2 uCenter, uHalf;
out float vStrength;

float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }

void main() {
  float i = float(gl_VertexID);
  float a = hash(i + 1.0), b = hash(i + 2.0), c = hash(i + 3.0);
  vec2 p = vec2(a * 2.8 - 1.4, fract(b + uTime * (0.006 + c * 0.012)) * 2.6 - 1.3);
  p.x += sin(uTime * (0.2 + c * 0.3) + i) * 0.05;
  vStrength = (0.12 + c * c * 0.55) * (1.0 - smoothstep(0.8, 1.3, abs(p.y))) * (0.6 + 0.4 * sin(uTime * (0.6 + a) + i));
  gl_PointSize = uPoint * (1.0 + c * c * 3.0);
  gl_Position = vec4(uCenter + p * uHalf, 0.0, 1.0);
}`

export const DUST_FRAGMENT = `${HEADER}
uniform float uFade;
in float vStrength;
out vec4 color;

void main() {
  float a = smoothstep(0.5, 0.0, distance(gl_PointCoord, vec2(0.5))) * vStrength * uFade;
  color = vec4(vec3(0.62, 0.75, 1.0) * a, a);
}`
