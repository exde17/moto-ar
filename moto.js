// Moto 3D procedural + sistema de despiece (explode / assemble)
// Funciona igual con la moto generada aquí o con un modelo .glb real.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ── Colores: cámbialos a tu gusto ──────────────────────────────────────
export const COLORS = {
  body: 0xb5179e,   // tanque y guardabarros trasero
  accent: 0xff7a00, // detalles
  frame: 0x1c1c22,  // chasis
  chrome: 0xdadbe3,
  rubber: 0x0e0e0e,
  seat: 0x202024,
};

function makeMaterials() {
  return {
    body: new THREE.MeshStandardMaterial({ color: COLORS.body, metalness: 0.5, roughness: 0.22 }),
    accent: new THREE.MeshStandardMaterial({ color: COLORS.accent, metalness: 0.35, roughness: 0.3 }),
    frame: new THREE.MeshStandardMaterial({ color: COLORS.frame, metalness: 0.7, roughness: 0.35 }),
    chrome: new THREE.MeshStandardMaterial({ color: COLORS.chrome, metalness: 1, roughness: 0.12 }),
    rubber: new THREE.MeshStandardMaterial({ color: COLORS.rubber, roughness: 0.85 }),
    seat: new THREE.MeshStandardMaterial({ color: COLORS.seat, roughness: 0.75 }),
    light: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c8, emissiveIntensity: 2.2 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff0020, emissiveIntensity: 1.6 }),
  };
}

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

// Cilindro entre dos puntos
function rod(a, b, r, mat, seg = 12) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

function group(name, ...children) {
  const g = new THREE.Group();
  g.name = name;
  children.flat().forEach((c) => g.add(c));
  return g;
}

function wheelParts(name, c, M) {
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.038, 18, 56), M.rubber);
  tire.position.copy(c);

  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.011, 10, 48), M.chrome);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 16), M.chrome);
  hub.rotation.x = Math.PI / 2;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.006, 32), M.accent);
  disc.rotation.x = Math.PI / 2;
  disc.position.z = 0.04;
  const spokes = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    spokes.push(rod(V(0, 0, i % 2 ? 0.02 : -0.02), V(Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0), 0.004, M.chrome, 6));
  }
  const rim = group(name + '-rin', rimRing, hub, disc, spokes);
  rim.position.copy(c);

  return [group(name + '-llanta', tire), rim];
}

// Construye la moto. Eje Y = arriba, X = hacia adelante.
export function buildMoto() {
  const M = makeMaterials();
  const root = new THREE.Group();
  root.name = 'moto';

  const R = V(-0.34, 0.2); // eje trasero
  const F = V(0.37, 0.2);  // eje delantero
  const pivot = V(-0.07, 0.27);
  const headTop = V(0.215, 0.58);
  const headBot = V(0.25, 0.45);

  const parts = [];
  parts.push(...wheelParts('trasera', R, M));
  parts.push(...wheelParts('delantera', F, M));

  // Basculante
  parts.push(group('basculante',
    rod(V(R.x, R.y, 0.055), V(pivot.x, pivot.y, 0.055), 0.014, M.frame),
    rod(V(R.x, R.y, -0.055), V(pivot.x, pivot.y, -0.055), 0.014, M.frame),
    rod(V(pivot.x, pivot.y, -0.06), V(pivot.x, pivot.y, 0.06), 0.016, M.frame)));

  // Chasis
  parts.push(group('chasis',
    rod(headTop, headBot, 0.022, M.frame),
    rod(V(0.22, 0.55, 0.03), V(-0.22, 0.49, 0.03), 0.013, M.frame),
    rod(V(0.22, 0.55, -0.03), V(-0.22, 0.49, -0.03), 0.013, M.frame),
    rod(headBot, V(0.06, 0.16), 0.016, M.frame),
    rod(V(0.06, 0.16), pivot, 0.014, M.frame),
    rod(pivot, V(-0.22, 0.49, 0.03), 0.011, M.frame),
    rod(pivot, V(-0.22, 0.49, -0.03), 0.011, M.frame)));

  // Motor (bloque)
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.12), M.frame);
  block.position.set(0.0, 0.23, 0);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 24), M.chrome);
  cover.rotation.x = Math.PI / 2;
  cover.position.set(-0.04, 0.22, 0.005);
  parts.push(group('motor', block, cover));

  // Cilindros con aletas (en V)
  const cyl = (ang, x) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.14, 18), M.frame));
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.008, 22), M.chrome);
      fin.position.y = -0.05 + i * 0.02;
      g.add(fin);
    }
    g.position.set(x, 0.35, 0);
    g.rotation.z = ang;
    return g;
  };
  parts.push(group('cilindro-1', cyl(-0.45, 0.07)));
  parts.push(group('cilindro-2', cyl(0.45, -0.07)));

  // Tanque
  const tank = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), M.body);
  tank.scale.set(0.16, 0.075, 0.085);
  tank.position.set(0.09, 0.56, 0);
  tank.rotation.z = -0.12;
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.006, 8, 40), M.accent);
  stripe.rotation.y = Math.PI / 2;
  stripe.scale.set(1, 0.9, 1);
  stripe.position.set(0.09, 0.56, 0);
  parts.push(group('tanque', tank, stripe));

  // Asiento
  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.2, 8, 16), M.seat);
  seat.rotation.z = Math.PI / 2 + 0.12;
  seat.scale.set(1, 1, 1.5);
  seat.position.set(-0.15, 0.53, 0);
  parts.push(group('asiento', seat));

  // Paneles laterales
  const panel = (z) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.012), M.accent);
    p.position.set(-0.12, 0.42, z);
    p.rotation.z = 0.15;
    return p;
  };
  parts.push(group('panel-izq', panel(0.065)));
  parts.push(group('panel-der', panel(-0.065)));

  // Guardabarros
  const rearFender = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.022, 8, 36, Math.PI * 0.55), M.body);
  rearFender.position.copy(R);
  rearFender.rotation.z = Math.PI / 3;
  rearFender.scale.z = 2.4;
  parts.push(group('guardabarros-trasero', rearFender));

  const frontFender = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 36, Math.PI * 0.45), M.accent);
  frontFender.position.copy(F);
  frontFender.rotation.z = 0.35;
  frontFender.scale.z = 2.2;
  parts.push(group('guardabarros-delantero', frontFender));

  // Calavera
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.06), M.tail);
  tail.position.set(-0.47, 0.43, 0);
  parts.push(group('calavera', tail));

  // Horquilla
  parts.push(group('horquilla',
    rod(V(F.x, F.y, 0.05), V(0.225, 0.56, 0.05), 0.014, M.chrome),
    rod(V(F.x, F.y, -0.05), V(0.225, 0.56, -0.05), 0.014, M.chrome),
    (() => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.13), M.frame); b.position.set(0.23, 0.53, 0); return b; })()));

  // Manubrio
  const gripL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 12), M.rubber);
  gripL.rotation.x = Math.PI / 2; gripL.position.set(0.17, 0.65, 0.175);
  const gripR = gripL.clone(); gripR.position.z = -0.175;
  parts.push(group('manubrio',
    rod(V(0.2, 0.58), V(0.19, 0.64), 0.012, M.chrome),
    rod(V(0.17, 0.65, -0.2), V(0.19, 0.64, 0), 0.009, M.chrome),
    rod(V(0.17, 0.65, 0.2), V(0.19, 0.64, 0), 0.009, M.chrome),
    gripL, gripR));

  // Espejos
  const mirror = (z) => {
    const s = rod(V(0.18, 0.65, z), V(0.16, 0.73, z * 1.15), 0.005, M.chrome, 6);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.008, 18), M.chrome);
    d.rotation.z = Math.PI / 2; d.position.set(0.16, 0.745, z * 1.15);
    return [s, d];
  };
  parts.push(group('espejo-izq', mirror(0.13)));
  parts.push(group('espejo-der', mirror(-0.13)));

  // Faro
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.06, 24), M.chrome);
  housing.rotation.z = -Math.PI / 2; housing.position.set(0.29, 0.52, 0);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), M.light);
  lens.rotation.y = Math.PI / 2; lens.position.set(0.321, 0.52, 0);
  parts.push(group('faro', housing, lens));

  // Escape
  const pipeCurve = new THREE.CatmullRomCurve3([V(0.08, 0.32, 0.05), V(0.07, 0.17, 0.09), V(-0.1, 0.14, 0.1), V(-0.3, 0.18, 0.1)]);
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 40, 0.016, 10), M.chrome);
  const muffler = rod(V(-0.29, 0.18, 0.1), V(-0.47, 0.25, 0.1), 0.03, M.chrome, 18);
  parts.push(group('escape', pipe, muffler));

  // Estribos
  parts.push(group('estribos', rod(V(-0.04, 0.2, -0.14), V(-0.04, 0.2, 0.14), 0.009, M.frame)));

  parts.forEach((p) => root.add(p));
  parts.forEach(recenter);
  return { root, parts };
}

// Mueve el pivote de un grupo al centro de su contenido (para que gire sobre sí mismo)
function recenter(part) {
  const box = new THREE.Box3().setFromObject(part);
  const c = box.getCenter(new THREE.Vector3());
  part.parent.worldToLocal(c);
  const delta = c.clone().sub(part.position);
  part.children.forEach((ch) => ch.position.sub(delta));
  part.position.add(delta);
}

// Carga un .glb real y usa cada malla como pieza
export async function loadGLBMoto(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  const root = new THREE.Group();
  root.name = 'moto';

  // Normalizar tamaño: largo ≈ 1 unidad, apoyado en y=0, centrado
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const s = 1 / Math.max(size.x, size.z);
  model.scale.multiplyScalar(s);
  box.setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  model.position.sub(V(c.x, box.min.y, c.z));
  root.add(model);
  root.updateMatrixWorld(true);

  const parts = [];
  model.traverse((o) => {
    if (o.isMesh && !o.isSkinnedMesh) {
      // pivote al centro de la geometría
      o.geometry = o.geometry.clone();
      o.geometry.computeBoundingBox();
      const gc = o.geometry.boundingBox.getCenter(new THREE.Vector3());
      o.geometry.translate(-gc.x, -gc.y, -gc.z);
      o.position.add(gc.multiply(o.scale).applyQuaternion(o.quaternion));
      parts.push(o);
    }
  });
  root.updateMatrixWorld(true);
  return { root, parts };
}

// ── Animación de despiece ────────────────────────────────────────────────
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class Exploder {
  /**
   * @param root  grupo que contiene la moto (debe estar sin transformar al crear)
   * @param parts objetos que se separan
   */
  constructor(root, parts, { distance = 0.45, explodeTime = 1.4, assembleTime = 1.9, holdTime = 1.6, idleTime = 2.6 } = {}) {
    this.root = root;
    this.opts = { explodeTime, assembleTime, holdTime, idleTime };
    this.time = 0;
    this.auto = true;
    this.state = 0; // 0 = armada, 1 = desarmada
    this.trans = { start: 0, dur: 0.001, to: 0 };
    this.autoTimer = idleTime;
    this.onAssembled = null;
    this.onPartLanded = null; // se llama cuando cada pieza vuelve a su lugar
    this._assembledFired = true;

    root.updateMatrixWorld(true);
    const center = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
    root.worldToLocal(center);

    this.items = parts.map((obj) => {
      const homeP = obj.position.clone();
      const homeQ = obj.quaternion.clone();
      // centro de la pieza en espacio de root
      const pc = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
      root.worldToLocal(pc);
      const dir = pc.clone().sub(center);
      if (dir.lengthSq() < 1e-6) dir.set(Math.random() - 0.5, 1, Math.random() - 0.5);
      dir.normalize();
      dir.x += (Math.random() - 0.5) * 0.5;
      dir.y += 0.35 + Math.random() * 0.4; // tendencia a volar hacia arriba
      dir.z += (Math.random() - 0.5) * 0.5;
      dir.normalize().multiplyScalar(distance * (0.7 + Math.random() * 0.7));

      // pasar el desplazamiento al espacio local del padre
      const worldA = root.localToWorld(pc.clone());
      const worldB = root.localToWorld(pc.clone().add(dir));
      const parentInv = obj.parent.matrixWorld.clone().invert();
      const offset = worldB.applyMatrix4(parentInv).sub(worldA.applyMatrix4(parentInv));

      const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4));
      return {
        obj, homeP, homeQ,
        outP: homeP.clone().add(offset),
        outQ: homeQ.clone().multiply(spin),
        delay: Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        e: 0, from: 0, landed: true,
      };
    });
  }

  go(to, dur) {
    this.state = to;
    this.trans = { start: this.time, dur, to };
    this.items.forEach((it) => { it.from = it.e; it.landed = to === 1; });
    if (to === 0) this._assembledFired = false;
  }

  explode() { this.go(1, this.opts.explodeTime); }
  assemble() { this.go(0, this.opts.assembleTime); }
  toggle() { this.state ? this.assemble() : this.explode(); }

  setAuto(on) {
    this.auto = on;
    this.autoTimer = 0.4;
  }

  update(dt) {
    this.time += dt;
    const { explodeTime, assembleTime, holdTime, idleTime } = this.opts;

    if (this.auto) {
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) {
        if (this.state === 0) { this.explode(); this.autoTimer = explodeTime + 0.45 + holdTime; }
        else { this.assemble(); this.autoTimer = assembleTime + 0.45 + idleTime; }
      }
    }

    const { start, dur, to } = this.trans;
    let allDone = true;
    for (const it of this.items) {
      const local = clamp01((this.time - start - it.delay) / dur);
      if (local < 1) allDone = false;
      const k = to === 1 ? easeOutCubic(local) : easeInOutCubic(local);
      it.e = it.from + (to - it.from) * k;
      if (to === 0 && !it.landed && local >= 1) {
        it.landed = true;
        this.onPartLanded && this.onPartLanded(it);
      }

      it.obj.position.lerpVectors(it.homeP, it.outP, it.e);
      it.obj.quaternion.slerpQuaternions(it.homeQ, it.outQ, it.e);
      // flotar suavemente mientras está desarmada
      if (it.e > 0.001) {
        it.obj.position.y += Math.sin(this.time * 1.7 + it.phase) * 0.012 * it.e;
      }
    }

    if (to === 0 && allDone && !this._assembledFired) {
      this._assembledFired = true;
      this.onAssembled && this.onAssembled();
    }
  }
}

// Sombra suave bajo la moto
export function makeShadow(size = 1.2) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size * 0.45),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}
