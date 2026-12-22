/**
 * GLSL shader sources for the landing scene. Kept intentionally compact and
 * standard (no external noise libraries) to minimise runtime compile risk.
 * three.js auto-injects the usual uniforms (modelMatrix, viewMatrix,
 * projectionMatrix, modelViewMatrix, normalMatrix, cameraPosition).
 */

// --- Glowing knowledge cube: Fresnel rim + gentle pulse ---------------------
export const cubeVertex = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const cubeFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uColorCore;
  uniform vec3 uColorRim;
  uniform float uTime;
  uniform float uOpacity;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    float f = pow(1.0 - clamp(dot(normalize(vNormalW), normalize(vViewDir)), 0.0, 1.0), 2.4);
    vec3 col = mix(uColorCore, uColorRim, f);
    float pulse = 0.82 + 0.18 * sin(uTime * 1.4);
    float alpha = uOpacity * (0.12 + 0.55 * f);
    gl_FragColor = vec4(col * pulse, alpha);
  }
`;

// --- Displaced topology plane: layered sine ridges, blue height rim ----------
export const terrainVertex = /* glsl */ `
  uniform float uTime;
  varying float vH;
  varying vec2 vUv;
  float ridge(vec2 p) {
    return sin(p.x * 3.0 + uTime * 0.18) * 0.5
         + sin(p.y * 2.0 - uTime * 0.13) * 0.5
         + sin((p.x + p.y) * 1.5 + uTime * 0.07) * 0.32;
  }
  void main() {
    vUv = uv;
    vec3 pos = position;
    float h = ridge(uv * 6.2);
    pos.z += h * 0.9;
    vH = h;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const terrainFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform vec3 uGlow;
  varying float vH;
  varying vec2 vUv;
  void main() {
    float edge = smoothstep(0.15, 1.1, vH);
    vec3 col = mix(uColor, uGlow, edge * 0.7);
    float fade = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
    gl_FragColor = vec4(col, 0.85 * fade + 0.1);
  }
`;

// --- Particle ribbon: static points along a curve, with a travelling glow ----
export const ribbonVertex = /* glsl */ `
  attribute float aAlong;
  attribute float aRand;
  uniform float uTime;
  uniform float uReveal;
  uniform float uSize;
  varying float vBright;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // repeating pulse travelling along the curve
    float f = fract(aAlong * 3.0 - uTime * 0.4);
    float band = smoothstep(0.0, 0.18, f) * smoothstep(0.5, 0.18, f);
    // reveal points progressively as uReveal grows
    float reveal = smoothstep(aAlong - 0.03, aAlong + 0.03, uReveal);
    vBright = (0.16 + 0.5 * band) * reveal * (0.5 + 0.5 * aRand);
    // modest perspective attenuation (keep points small; avoids white blowout)
    gl_PointSize = uSize * (0.5 + aRand) * (26.0 / max(0.4, -mv.z));
  }
`;

export const ribbonFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform vec3 uColorHot;
  varying float vBright;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = smoothstep(0.5, 0.0, d) * vBright * 0.6;
    vec3 col = mix(uColor, uColorHot, clamp(vBright * 0.7, 0.0, 1.0));
    gl_FragColor = vec4(col, a);
  }
`;
