/*
 * The glass shader.
 *
 * The optics and the light are a port of the fragment shader of Liquid Glass UI
 * (github.com/bilalgursen/liquid-glass, MIT): bevel height field, rim bend with a
 * corner-safe field, magnified middle, colour split, golden-spiral frost, top
 * reflection, inner shading bands, studio rim light, fresnel, caustic, a two-layer
 * drop shadow, the light of a press and its flash. Cohesion between glasses, the
 * mirrored surroundings and the frost pre-pass were left out.
 *
 * Lengths are in design units: one unit is uUnit device px, and a button is about
 * 120 units tall, so the constants below read the same at every size.
 */

export const VERTEX = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAGMENT = `#version 300 es
precision highp float;

uniform sampler2D uBack;
uniform vec2 uSize;          // canvas, device px
uniform float uUnit;         // device px per design unit
uniform float uDevicePx;     // one device px in design units
uniform vec2 uCenter;        // canvas centre, design units
uniform vec2 uHalf;          // body half size, design units
uniform float uBodyX;        // body centre, from the canvas centre
uniform float uRadius;
uniform float uFieldRadius;  // corners the bend follows (never sharper than the bend is deep)
uniform float uBand;
uniform vec4 uDrop;          // droplet: x, y (from the centre), radius, bridge softness
uniform float uBevel;
uniform float uRefract, uMag, uDisp, uBlurCenter, uBlurEdge, uBlurShift;
uniform float uFrostBlur;    // frost sigma, design units (0 = sharp)
uniform float uFrostCover;   // how much the tint covers what is seen through
uniform float uTinted;       // 1 = glass in its own colour
uniform float uEdgeClear;
uniform vec3 uColor;
uniform float uSaturation, uBendCurve, uEdgeBand;
uniform float uRim, uCaustic, uInner, uTopRefl, uTopBase, uFresnel;
uniform float uShadow, uShadowSoft, uShadowOffset;
uniform vec4 uGlow;          // x, y, reach, amount
uniform vec4 uLight;         // x, y, radius, how white
out vec4 outColor;

vec2 toUv(vec2 d) {
  vec2 q = d * uUnit;
  return clamp(vec2(q.x / uSize.x, 1.0 - q.y / uSize.y), vec2(0.0005), vec2(0.9995));
}
vec3 backdrop(vec2 st, float lod) {
  return textureLod(uBack, st, max(lod, 0.0)).rgb;
}
vec3 frosted(vec2 p, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    float w = exp(-0.5 * r * r / (sigma * sigma));
    sum += backdrop(toUv(p + r * vec2(cos(a), sin(a))), lod) * w;
    total += w;
  }
  return sum / total;
}
vec3 bent(vec2 p, vec2 bend, float split, float lod) {
  return vec3(
    backdrop(toUv(p + bend * (1.0 + split)), lod).r,
    backdrop(toUv(p + bend), lod).g,
    backdrop(toUv(p + bend * (1.0 - split)), lod).b);
}
float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}
float withDrop(vec2 p, float body) {
  if (uDrop.z <= 0.0) return body;
  return melt(length(p - uDrop.xy) - uDrop.z, body, max(uDrop.w, 1e-3));
}
float body(vec2 p) { return roundRect(p - vec2(uBodyX, 0.0), uHalf, uRadius); }
float shape(vec2 p) { return withDrop(p, body(p)); }
float field(vec2 p) { return withDrop(p, roundRect(p - vec2(uBodyX, 0.0), uHalf, uFieldRadius)); }

float dim(float k) { return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2); }
vec3 dim(vec3 k) { return pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2)); }
float height(vec2 p, float bevel) {
  float t = pow(clamp(-shape(p) / bevel, 0.0, 1.0), 1.0 / 1.4);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 local = px / uUnit - uCenter;
  float dist = shape(local);
  float bevel = uBevel;
  float ny = local.y / uHalf.y;
  float nx = (local.x - uBodyX) / uHalf.x;

  // Drop shadow: tight + ambient, kept near the glass, faded before the canvas edge.
  float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
  float outside = smoothstep(-4.0, 14.0, dist);
  float near = 1.0 - smoothstep(-6.0, uShadowSoft, shape(local - vec2(0.0, uShadowOffset)));
  float far = 1.0 - smoothstep(-10.0, uShadowSoft * 1.5, shape(local - vec2(0.0, uShadowOffset * 1.6)));
  float border = min(min(px.x, px.y), min(uSize.x - px.x, uSize.y - px.y));
  float sh = clamp((near + far) * uShadow * vFade * outside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
  vec4 outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dim(1.0 - sh));

  float aa = max(fwidth(dist), 1e-4);
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  if (mask <= 0.0) {
    outColor = outsideCol;
    return;
  }

  // A droplet melted into the body takes none of the body's light: its face stays flat.
  float lit = 1.0;
  if (uDrop.z > 0.0) lit = 1.0 - smoothstep(-2.0, 8.0, body(local)) * 0.65;

  float e = 1.25;
  float h = height(local, bevel);
  vec2 grad = vec2(height(local + vec2(e, 0.0), bevel) - h, height(local + vec2(0.0, e), bevel) - h) / e;
  vec3 normal = normalize(vec3(-grad * 42.0, 1.0));
  float depth = clamp(1.0 - h, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.0, bevel * uEdgeBand, -dist);

  // Directions follow the field: corners at least as round as the bend is deep, so the bend
  // and the shading never break along the diagonals of a large card.
  float fd = field(local);
  vec2 dir = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
  float bendEdge = uBand > 0.0 ? 1.0 - smoothstep(0.0, uBand, -fd) : edge;

  // Refraction: magnify the middle, bend inwards at the rim, split the colours slightly.
  vec2 magnified = vec2(uBodyX, 0.0) + (local - vec2(uBodyX, 0.0)) / (uMag * h + 1.0);
  vec2 bend = -dir * uRefract * pow(bendEdge, uBendCurve);
  float split = uDisp * 0.35;
  float lod = max(mix(uBlurCenter, uBlurEdge, pow(bendEdge, 1.3)) + uBlurShift, 0.0);
  vec2 at = uCenter + magnified;
  vec3 seen = uFrostBlur > 0.0 ? frosted(at + bend, uFrostBlur) : bent(at, bend, split, lod);
  if (uSaturation != 1.0) seen = max(mix(vec3(dot(seen, vec3(0.2126, 0.7152, 0.0722))), seen, uSaturation), 0.0);

  vec3 glass;
  if (uTinted > 0.5) {
    // Glass in its own colour, thinning towards the rim, where what is behind shows through.
    glass = mix(seen, uColor, clamp(uFrostCover, 0.0, 1.0) * (1.0 - edge * uEdgeClear));
  } else {
    glass = seen;
  }

  // Top reflection.
  float top = ((1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase) * lit;
  glass *= dim(1.0 - vec3(1.0, 1.0, 0.72) * top);

  // Clear glass: the tint laid over what is seen through.
  if (uTinted < 0.5) glass = mix(glass, uColor, clamp(uFrostCover, 0.0, 1.0));

  // Inner shading: just inside the rim, a wide band on the left, a deep ring.
  float up = clamp(-dir.y, 0.0, 1.0);
  float right = clamp(dir.x, 0.0, 1.0);
  float left = clamp(-dir.x, 0.0, 1.0);
  float down = clamp(dir.y, 0.0, 1.0);
  float inner = uInner * lit;
  float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
  glass *= dim(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
  float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
  glass *= dim(1.0 - deepBand * left * inner * 2.0);
  float hx = (dist + bevel * 0.45) / (bevel * 0.26);
  float ring = exp(-hx * hx);
  glass *= dim(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

  // Rim light and fresnel, lit from a studio: strong on the right, softer on the left.
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
  float rimW = max(uDevicePx * 1.1, 1.0);
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
  float fall = exp(-(local.y / 30.0) * (local.y / 30.0));
  float studio = right * right * fall * 0.9 + down * down * 0.2 + left * left * 0.55 + up * up * 0.35;
  glass += vec3(1.0) * (rimLine * studio * uRim + fresnel * right * uFresnel * step(0.001, uRim)) * lit;

  // The flash of a press: light let in at one point, lifting the glass evenly.
  if (uGlow.w > 0.0) {
    vec2 gd = (local - uGlow.xy) / max(uGlow.z, 1.0);
    float glowAt = uGlow.w * exp(-dot(gd, gd));
    float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
    glass *= pow(glassL, 1.0 / (1.0 + glowAt)) / glassL;
  }
  // The light of a press: white, strongest where it landed.
  if (uLight.w > 0.0) {
    float white = uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0);
    glass = mix(glass, vec3(1.0), min(white, 1.0));
  }

  // Caustic: warm light gathering inside the bottom edge.
  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * uCaustic * lit;

  outColor = mix(outsideCol, vec4(clamp(glass, 0.0, 1.0), 1.0), mask);
}
`;
