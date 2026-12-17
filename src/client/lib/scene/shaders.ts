const HEADER = `#version 300 es
precision highp float;
precision highp int;
`

const CODE_COLOR = `
uniform int uGrid;
uniform sampler2D uPhoto;
uniform highp sampler2D uCode;
uniform vec3 uDark, uPale, uAccent;
uniform float uPhotoMix, uShape;

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 darken(vec3 c, float max_) { return c * min(1.0, max_ / max(luma(c), 0.001)); }
vec3 lighten(vec3 c, float min_) {
  float l = luma(c);
  return l < min_ ? mix(c, vec3(1.0), (min_ - l) / (1.0 - l)) : c;
}

bool outsideCorner(vec2 uv) {
  float r = 1.5 / float(uGrid);
  return length(max(abs(uv - 0.5) - 0.5 + r, 0.0)) > r;
}

vec3 codeColorAt(vec2 uv) {
  ivec2 m = clamp(ivec2(uv * float(uGrid)), ivec2(0), ivec2(uGrid - 1));
  ivec2 c = m - 1;
  int n = uGrid - 2;
  bool finder = c.x >= 0 && c.y >= 0 && c.x < n && c.y < n
    && ((c.x < 7 && c.y < 7) || (c.x >= n - 7 && c.y < 7) || (c.x < 7 && c.y >= n - 7));
  vec3 local = textureLod(uPhoto, (vec2(m) + 0.5) / float(uGrid), log2(1024.0 / float(uGrid))).rgb;
  vec3 vivid = clamp(mix(vec3(luma(local)), local, 1.8), 0.0, 1.0);
  vec3 pale = mix(uPale, lighten(vivid, 0.86), 0.22 * uPhotoMix);
  if (texelFetch(uCode, m, 0).r < 0.5) return pale;
  if (finder) return uAccent;
  float grain = fract(sin(dot(vec2(m), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 dark = darken(mix(uDark * (0.68 + grain * 0.55), darken(vivid, 0.26), 0.22 * uPhotoMix), 0.34);
  if (uShape < 0.5) return dark;
  float d = length(fract(uv * float(uGrid)) - 0.5);
  return mix(darken(dark, 0.22), pale, smoothstep(0.49, 0.56, d));
}
`

export const PHOTO_VERTEX = `${HEADER}
uniform int uColumns;
uniform float uFlip, uBirth, uYaw, uPitch, uZoom, uDrop;
uniform vec2 uCenter, uHalf, uOrigin;
out vec2 vUv;
out float vZ, vFlip;
flat out vec2 vCell;
flat out int vFace;

float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }

void main() {
  int face = gl_VertexID / 6;
  vec2 corners[6] = vec2[](vec2(-1, -1), vec2(1, -1), vec2(-1, 1), vec2(-1, 1), vec2(1, -1), vec2(1, 1));
  vec2 c = corners[gl_VertexID % 6];
  vec3 p;
  if (face == 0) p = vec3(c, 1);
  else if (face == 1) p = vec3(1, c.y, -c.x);
  else if (face == 2) p = vec3(-1, c.y, c.x);
  else if (face == 3) p = vec3(c.x, 1, -c.y);
  else p = vec3(c.x, -1, c.y);
  p *= 0.5;

  int col = gl_InstanceID % uColumns;
  int row = uColumns - 1 - gl_InstanceID / uColumns;
  float side = 2.0 / float(uColumns);
  vec2 center = vec2(-1.0 + (float(col) + 0.5) * side, 1.0 - (float(row) + 0.5) * side);
  vec2 cellUv = (vec2(col, row) + 0.5) / float(uColumns);
  float luck = hash(float(col + row * uColumns));
  float away = distance(cellUv, uOrigin) / 1.414;
  float lt = clamp(uFlip * 2.0 - away * 0.9 - luck * 0.1, 0.0, 1.0);
  float eased = lt * lt * (3.0 - 2.0 * lt);
  float flight = sin(3.14159265 * lt);

  vec2 local = p.xy + 0.5;
  vUv = vec2(float(col) + local.x, float(row) + 1.0 - local.y) / float(uColumns);
  vCell = cellUv;
  vFace = face;
  vFlip = eased;

  float born = smoothstep(0.0, 1.0, clamp(uBirth * 1.8 - distance(cellUv, vec2(0.5)) * 1.1, 0.0, 1.0));
  float top = (1.0 - born) * (luck * 0.3 - 0.05) + flight * (0.08 + luck * luck * 0.42);
  float base = mix(-0.07, top - side * 1.4, smoothstep(0.0, 0.7, flight));
  vZ = p.z > 0.0 || face == 0 ? top : base;

  vec2 around = center - (uOrigin * vec2(2, -2) + vec2(-1, 1));
  vec3 m = vec3(center + p.xy * side * (1.004 - 0.12 * flight), vZ);
  m.xy += vec2(-around.y, around.x) * flight * 0.09;
  m = mat3(cos(uYaw), 0, -sin(uYaw), 0, 1, 0, sin(uYaw), 0, cos(uYaw)) * m;
  m = vec3(m.x, m.y * cos(uPitch) + m.z * sin(uPitch), -m.y * sin(uPitch) + m.z * cos(uPitch));
  m *= uZoom;
  m.y -= uDrop;
  float w = 1.0 - m.z / 3.2;
  gl_Position = vec4(uCenter * w + m.xy * uHalf, -m.z * 0.2 * w, w);
}`

export const PHOTO_FRAGMENT = `${HEADER}
uniform int uColumns;
uniform float uBlend, uPulse, uCutout, uTime, uMotion;
uniform vec2 uBody, uView, uLightDir, uBase;
uniform sampler2D uDepth, uMask, uPlate, uLife;
in vec2 vUv;
in float vZ, vFlip;
flat in vec2 vCell;
flat in int vFace;
out vec4 color;
${CODE_COLOR}

float depthAt(vec2 uv) { return mix(0.5, textureLod(uDepth, uv, 0.0).r, uBlend); }

float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + 1.0), f.x), f.y);
}

// leaves sway with the wind gusts and the subject breathes, both only inside the photo
vec2 living(vec2 uv) {
  vec4 m = textureLod(uLife, uv, 0.0);
  float gust = smoothstep(0.25, 0.8, noise(vec2(uv.x * 2.2 - uTime * 0.6, uv.y * 2.0 + uTime * 0.05)));
  float phase = noise(uv * 9.0) * 6.2831;
  vec2 d = vec2(0.0);
  d.x += sin(uTime * 1.9 + phase + uv.y * 7.0) * 0.005 * m.r * (0.35 + gust);
  d.y += sin(uTime * 1.5 + phase * 1.3) * 0.002 * m.r * (0.35 + gust);
  d -= (uv - uBody) * m.g * sin(uTime * 1.7) * 0.004;
  return uv + d * uMotion;
}

// the subject steps forward a little while the rest of the photo stays behind it
vec3 lifted() {
  float breath = sin(uTime * 1.7) * 0.005 * uMotion;
  vec2 front = uBase + (vUv - uBase) / (1.035 + uPulse * 0.25 + breath) + uView * 0.28;
  vec2 dx = dFdx(vUv), dy = dFdy(vUv);
  float cut = textureGrad(uMask, front, dx, dy).r;
  float inside = step(0.0, front.x) * step(front.x, 1.0) * step(0.0, front.y) * step(front.y, 1.0);
  float subject = smoothstep(0.32, 0.68, cut) * inside;

  vec2 behind = 0.5 + (living(vUv) - 0.5) * 0.97 - uView * 0.1;
  vec3 plate = textureGrad(uPlate, behind, dx, dy).rgb;
  float shade = textureLod(uMask, front + uLightDir * 0.045, 3.2).r;
  plate *= 0.94 * (1.0 - shade * 0.34);

  vec3 photo = textureGrad(uPhoto, front, dx, dy).rgb;
  return mix(plate, photo * 1.02, subject);
}

void main() {
  float turned = smoothstep(0.3, 0.75, vFlip);
  if (turned > 0.5 && outsideCorner(vUv)) discard;

  if (vFace == 0) {
    vec2 point = living(0.5 + (vUv - 0.5) * 0.93);
    vec2 where = point;
    for (int i = 0; i < 7; i++) {
      vec2 margin = smoothstep(0.0, 0.14, point) * smoothstep(0.0, 0.14, 1.0 - point);
      float z = (depthAt(where) - 0.5) * margin.x * margin.y;
      vec2 target = uBody + (point - uBody) / (1.0 + uPulse * z) + uView * z;
      where = mix(where, target, 0.6);
    }

    float near = depthAt(where);
    vec3 photo = textureGrad(uPhoto, where, dFdx(vUv), dFdy(vUv)).rgb;
    float beside = depthAt(where + uLightDir * 0.05);
    float shadow = smoothstep(0.08, 0.5, beside - near);
    float tone = mix(1.0, mix(0.86, 1.05, smoothstep(0.1, 0.9, near)), uBlend);
    float sun = 1.0 + (noise(vUv * 2.4 + vec2(-uTime * 0.2, uTime * 0.08)) - 0.5) * 0.07 * uMotion;
    vec3 scene = photo * tone * sun * (1.0 - shadow * 0.3 * uBlend);
    if (uCutout > 0.0) scene = mix(scene, lifted(), uCutout);

    color = vec4(mix(scene, codeColorAt(vUv), turned), 1.0);
    return;
  }

  vec3 cell = textureLod(uPhoto, vCell, log2(1024.0 / float(uColumns))).rgb;
  float shade = vFace == 4 ? 0.58 : vFace == 1 ? 0.42 : vFace == 2 ? 0.32 : 0.24;
  vec3 side = cell * shade;
  if (vFlip == 0.0) side = mix(vec3(0.07, 0.085, 0.13), vec3(0.16, 0.27, 0.55), smoothstep(-0.02, -0.07, vZ)) * (shade + 0.35);
  color = vec4(mix(side, codeColorAt(vCell), turned), 1.0);
}`

export const PLANE_VERTEX = `${HEADER}
uniform vec2 uCenter, uHalf;
out vec2 vP;

void main() {
  vec2 corners[6] = vec2[](vec2(-1, -1), vec2(1, -1), vec2(-1, 1), vec2(-1, 1), vec2(1, -1), vec2(1, 1));
  vP = corners[gl_VertexID];
  gl_Position = vec4(uCenter + vP * uHalf, 0.0, 1.0);
}`

export const PLANE_FRAGMENT = `${HEADER}
in vec2 vP;
out vec4 color;
${CODE_COLOR}

void main() {
  vec2 uv = vec2(vP.x + 1.0, 1.0 - vP.y) * 0.5;
  float r = 1.5 / float(uGrid);
  float d = length(max(abs(uv - 0.5) - 0.5 + r, 0.0)) - r;
  float a = 1.0 - smoothstep(-fwidth(d), 0.0, d);
  color = vec4(codeColorAt(uv) * a, a);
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

export const LEAF_VERTEX = `${HEADER}
uniform float uTime, uPoint, uYaw, uPitch, uZoom, uDrop, uCutout;
uniform vec2 uCenter, uHalf;
uniform sampler2D uPhoto, uDepth, uMask;
out vec3 vColor;
out float vAlpha, vAngle;

float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }

void main() {
  float i = float(gl_VertexID);
  float a = hash(i + 1.0), b = hash(i + 2.0), c = hash(i + 3.0), d = hash(i + 4.0);
  float x = fract(a + uTime * (0.05 + c * 0.08)) * 2.3 - 1.15;
  float y = fract(b - uTime * (0.015 + d * 0.05)) * 2.2 - 1.1 + sin(uTime * (0.9 + d * 1.4) + i) * 0.08;
  vec3 m = vec3(x, y, 0.05 + c * c * 0.3);
  m = mat3(cos(uYaw), 0, -sin(uYaw), 0, 1, 0, sin(uYaw), 0, cos(uYaw)) * m;
  m = vec3(m.x, m.y * cos(uPitch) + m.z * sin(uPitch), -m.y * sin(uPitch) + m.z * cos(uPitch));
  m *= uZoom;
  m.y -= uDrop;
  float w = 1.0 - m.z / 3.2;

  // the color comes from the photo edges, so the leaves match the scene
  vec2 corner = vec2(hash(i + 7.0) * 0.24 + step(0.5, hash(i + 9.0)) * 0.76, hash(i + 8.0) * 0.55);
  vColor = textureLod(uPhoto, corner, 3.0).rgb * 1.2 + vec3(0.03, 0.05, 0.0);

  vec2 seen = abs(m.xy) / (w * uZoom);
  vec2 uv = vec2(x + 1.0, 1.0 - y) * 0.5;
  float behindSubject = 1.0 - smoothstep(0.42, 0.55, textureLod(uDepth, uv, 0.0).r);
  vAlpha = (1.0 - smoothstep(0.8, 0.95, max(seen.x, seen.y))) * 0.95 * behindSubject;
  vAlpha *= 1.0 - uCutout * textureLod(uMask, uv, 2.0).r;
  vAngle = uTime * (1.4 + d * 3.0) * sign(d - 0.5) + i;
  gl_PointSize = uPoint * (7.0 + c * c * 18.0);
  gl_Position = vec4(uCenter * w + m.xy * uHalf, -m.z * 0.2 * w, w);
}`

export const LEAF_FRAGMENT = `${HEADER}
uniform float uFade;
in vec3 vColor;
in float vAlpha, vAngle;
out vec4 color;

void main() {
  vec2 p = gl_PointCoord - 0.5;
  p = mat2(cos(vAngle), -sin(vAngle), sin(vAngle), cos(vAngle)) * p;
  float width = 0.2 * (1.0 - pow(abs(p.x) * 2.0, 2.0));
  float a = smoothstep(0.0, 0.05, width - abs(p.y)) * vAlpha * uFade;
  vec3 leaf = vColor * (p.y > 0.0 ? 1.12 : 0.82) * (1.0 - 0.3 * smoothstep(0.035, 0.0, abs(p.y)));
  color = vec4(leaf * a, a);
}`
