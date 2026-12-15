// Decide cómo colocar la escena según el ángulo con que la cámara ve la tarjeta.
//  · mesa  (0): la tarjeta se ve inclinada → la moto se para "saliendo" de la tarjeta
//  · pared (1): la tarjeta mira de frente a la cámara → la moto se para sobre su borde de abajo
import * as THREE from 'three';

const Q_TABLE = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
const Q_WALL = new THREE.Quaternion();
const ZERO = new THREE.Vector3();

// cos del ángulo entre la normal de la tarjeta y la dirección hacia la cámara:
// > 0.82 (menos de ~35°) = de frente; < 0.70 (más de ~45°) = inclinada. En medio se mantiene (histéresis).
const FRONT_IN = 0.82;
const FRONT_OUT = 0.7;

export function createPlacer(anchorGroup, orient, camera, {
  forced = null,                  // 'mesa' | 'pared' | null
  wallOffset = new THREE.Vector3(0, -0.36, 0),
  onBlend = null,                 // (m) => {} para mover otras cosas (p. ej. el holograma)
} = {}) {
  let mode = forced === 'pared' ? 1 : 0;
  let m = mode;
  let decided = !!forced;
  const n = new THREE.Vector3(), toCam = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion();

  function facing() {
    anchorGroup.getWorldQuaternion(q);
    n.set(0, 0, 1).applyQuaternion(q);
    camera.getWorldPosition(toCam).sub(anchorGroup.getWorldPosition(p)).normalize();
    return n.dot(toCam);
  }

  function apply() {
    orient.quaternion.slerpQuaternions(Q_TABLE, Q_WALL, m);
    orient.position.lerpVectors(ZERO, wallOffset, m);
    onBlend && onBlend(m);
  }
  apply();

  return {
    get mode() { return mode; },
    get blend() { return m; },
    facing,
    update(dt) {
      if (!forced && anchorGroup.visible) {
        const c = facing();
        if (c > FRONT_IN) mode = 1;
        else if (c < FRONT_OUT) mode = 0;
        if (!decided) { decided = true; m = mode; } // la primera vez se coloca sin animación
      }
      m += (mode - m) * Math.min(1, dt * 4);
      if (Math.abs(mode - m) < 0.001) m = mode;
      apply();
    },
  };
}
