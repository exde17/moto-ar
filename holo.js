// Holograma de video + proyector + reproductor del anuncio (voz, subtítulos y coreografía).
import * as THREE from 'three';

// El video viene "apilado": mitad de arriba = imagen, mitad de abajo = máscara (blanco = persona).
// Así la transparencia funciona igual en Android y en iPhone con un solo .mp4.
const vert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const frag = /* glsl */ `
  uniform sampler2D map;
  uniform float time;
  uniform float opacity;
  uniform float reveal;
  uniform vec3 tint;
  varying vec2 vUv;
  void main() {
    vec3 col = texture2D(map, vec2(vUv.x, 0.5 + vUv.y * 0.5)).rgb;
    float a = texture2D(map, vec2(vUv.x, vUv.y * 0.5)).r;
    a = smoothstep(0.12, 0.6, a);

    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 c = mix(col, tint * (lum * 1.35 + 0.12), 0.42);
    c *= 0.86 + 0.14 * sin(vUv.y * 320.0 - time * 7.0);                       // líneas de escaneo
    float sweep = 1.0 - smoothstep(0.0, 0.035, abs(fract(vUv.y - time * 0.22) - 0.5));
    c += tint * sweep * 0.22;                                                  // barrido de luz
    float rim = smoothstep(0.05, 0.45, a) * (1.0 - smoothstep(0.45, 0.95, a));
    c += tint * rim * 0.9;                                                     // borde brillante

    float flick = 0.93 + 0.07 * sin(time * 41.0) * sin(time * 13.0);
    float fadeBottom = smoothstep(0.0, 0.2, vUv.y);                            // se funde con el haz de luz
    fadeBottom *= smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x); // hombros suaves a los lados
    float rev = smoothstep(reveal - 0.06, reveal, 1.0 - vUv.y);                // aparece de abajo hacia arriba
    rev = 1.0 - rev;
    gl_FragColor = vec4(c, a * opacity * flick * fadeBottom * rev);
  }
`;

export function createHologram(video, { height = 0.9, tint = 0x6fe8ff } = {}) {
  const tex = new THREE.VideoTexture(video);
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;

  const aspect = 540 / 960;
  const geo = new THREE.PlaneGeometry(height * aspect, height);
  geo.translate(0, height / 2 + 0.06, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: tex },
      time: { value: 0 },
      opacity: { value: 0 },
      reveal: { value: 0 },
      tint: { value: new THREE.Color(tint) },
    },
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const person = new THREE.Mesh(geo, mat);
  person.renderOrder = 2;

  // Proyector: base + anillo + haz de luz
  const group = new THREE.Group();
  const puck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.04, 40),
    new THREE.MeshStandardMaterial({ color: 0x15151a, metalness: 0.8, roughness: 0.3 }));
  puck.position.y = 0.02;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.008, 8, 48),
    new THREE.MeshBasicMaterial({ color: tint }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.041;

  const beamMat = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(tint) }, opacity: { value: 0 }, time: { value: 0 } },
    vertexShader: vert,
    fragmentShader: /* glsl */ `
      uniform vec3 tint; uniform float opacity; uniform float time; varying vec2 vUv;
      void main() {
        float a = (1.0 - vUv.y) * 0.35 * opacity;
        a *= 0.8 + 0.2 * sin(vUv.x * 40.0 + time * 3.0);
        gl_FragColor = vec4(tint, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const beamH = 0.32;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.09, beamH, 40, 1, true), beamMat);
  beam.position.y = 0.04 + beamH / 2;

  const turn = new THREE.Group(); // gira para mirar siempre a la cámara
  turn.add(person);
  group.add(puck, ring, beam, turn);

  let target = 0, current = 0;
  const api = {
    group,
    video,
    show() { target = 1; },
    hide() { target = 0; },
    get visible() { return current > 0.01; },
    tick(dt, camera) {
      current += (target - current) * Math.min(1, dt * 3.5);
      mat.uniforms.time.value += dt;
      beamMat.uniforms.time.value += dt;
      mat.uniforms.opacity.value = Math.min(1, current * 1.2);
      mat.uniforms.reveal.value = current * 1.1;
      beamMat.uniforms.opacity.value = current;
      ring.material.color.setScalar(0).lerp(new THREE.Color(tint), 0.3 + 0.7 * current);
      person.visible = beam.visible = current > 0.005;
      if (camera) {
        const p = camera.getWorldPosition(new THREE.Vector3());
        group.worldToLocal(p);
        turn.rotation.y = Math.atan2(p.x, p.z);
      }
    },
  };
  return api;
}

// Reproduce el anuncio y dispara las acciones en el momento justo del guion.
export class AdPlayer {
  constructor(video, script, { onCue, onSubtitle, onEnd } = {}) {
    this.video = video;
    this.script = script;
    this.onCue = onCue;
    this.onSubtitle = onSubtitle;
    this.onEnd = onEnd;
    this.playing = false;
    this.fired = new Set();
    this.sub = '';
    video.addEventListener('ended', () => this._end());
  }

  start() {
    this.fired.clear();
    this.video.currentTime = 0;
    this.playing = true;
    return this.video.play();
  }

  pause() { if (this.playing) this.video.pause(); }
  resume() { if (this.playing) this.video.play().catch(() => {}); }

  _end() {
    if (!this.playing) return;
    this.playing = false;
    this._setSub('');
    this.onEnd && this.onEnd();
  }

  _setSub(t) {
    if (t !== this.sub) { this.sub = t; this.onSubtitle && this.onSubtitle(t); }
  }

  update() {
    if (!this.playing) return;
    const t = this.video.currentTime;
    let sub = '';
    this.script.phrases.forEach((p, i) => {
      if (t >= p.start && !this.fired.has(i)) {
        this.fired.add(i);
        p.cue && this.onCue && this.onCue(p.cue);
      }
      if (t >= p.start - 0.05 && t < p.end + 0.25) sub = p.text;
    });
    this._setSub(sub);
  }
}
