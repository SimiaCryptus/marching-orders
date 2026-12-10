/**
 * games/marching-orders/catalog-display.js
 * Custom 3D catalog backdrop for Marching Orders:
 * Voxel fortress battlements with miniature glowing soldiers marching in column
 * past floating directional arrow signs.
 */

export function createCatalogDisplay({ THREE, group, accentColor }) {
  const walkwayY = 3.2;
  const walkwayZ = -5.4;

  // Voxel fortress battlement ledge across the upper backdrop
  const blockGeo = new THREE.BoxGeometry(0.7, 0.7, 0.7);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x3a4258,
    roughness: 0.75,
    metalness: 0.15,
    transparent: true,
    opacity: 0.75,
  });
  const wallGroup = new THREE.Group();
  for (let i = -10; i <= 10; i++) {
    const base = new THREE.Mesh(blockGeo, stoneMat);
    base.position.set(i * 0.76, walkwayY - 0.5, walkwayZ);
    wallGroup.add(base);
    if (i % 2 === 0) {
      const crenel = new THREE.Mesh(blockGeo, stoneMat);
      crenel.scale.set(0.85, 0.45, 0.85);
      crenel.position.set(i * 0.76, walkwayY - 0.05, walkwayZ - 0.2);
      wallGroup.add(crenel);
    }
  }
  group.add(wallGroup);

  // Marching voxel troops
  const bodyGeo = new THREE.BoxGeometry(0.32, 0.44, 0.26);
  const headGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  const troopMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.65,
    roughness: 0.3,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffd166,
    emissiveIntensity: 0.35,
  });

  const soldiers = [];
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, troopMat);
    body.position.y = 0.22;
    const head = new THREE.Mesh(headGeo, helmetMat);
    head.position.y = 0.56;
    s.add(body, head);
    s.position.set(-8.4 + i * 1.45, walkwayY, walkwayZ + 0.05);
    s.userData = { phase: i * 0.9, speed: 1.45 };
    group.add(s);
    soldiers.push(s);
  }

  // Floating glowing directional arrow signs
  const arrowGeo = new THREE.ConeGeometry(0.34, 0.62, 4);
  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0x3ee69a,
    transparent: true,
    opacity: 0.8,
  });
  const signs = [-6.2, 0, 6.2].map((x, i) => {
    const cone = new THREE.Mesh(arrowGeo, arrowMat);
    cone.rotation.z = -Math.PI / 2;
    cone.position.set(x, walkwayY + 1.5, walkwayZ);
    cone.userData = { baseY: walkwayY + 1.5, phase: i * 1.2 };
    group.add(cone);
    return cone;
  });

  return {
    update(dt, t) {
      for (const s of soldiers) {
        s.position.x += s.userData.speed * dt;
        if (s.position.x > 8.6) s.position.x = -8.6;
        s.position.y = walkwayY + Math.abs(Math.sin(t * 7.0 + s.userData.phase)) * 0.16;
        s.rotation.z = Math.sin(t * 7.0 + s.userData.phase) * 0.12;
      }
      for (const sign of signs) {
        sign.position.y = sign.userData.baseY + Math.sin(t * 2.2 + sign.userData.phase) * 0.22;
      }
    },
  };
}
