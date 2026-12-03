import * as THREE from 'three';
import type { BoatId, FishColorId, HumanRarity, MapId, TrinketId, WorkerId } from './types';
import { HUMAN_TYPES, WORKERS, getTrinketDef } from './data';
import { getFishColorOption } from './mpShared';

export interface PlayerFishRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  finMat: THREE.MeshStandardMaterial;
  tailPivot: THREE.Group;
  finLeftPivot: THREE.Group;
  finRightPivot: THREE.Group;
  rodPivot: THREE.Group;
  rodTip: THREE.Object3D;
  hatGroup: THREE.Group;
  eyelidLeft: THREE.Mesh;
  eyelidRight: THREE.Mesh;
  mouthMesh: THREE.Mesh;
  towedNetGroup: THREE.Group;
  towedNetDome: THREE.Mesh;
  capturedAnchor: THREE.Group;
}

export interface HumanRig {
  root: THREE.Group;
  body: THREE.Group;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  floatie: THREE.Mesh;
}

export interface WorkerFishRig {
  root: THREE.Group;
  tailPivot: THREE.Group;
  netMesh: THREE.Mesh;
}

export interface BoatRig {
  root: THREE.Group;
  hullGroup: THREE.Group;
  dropoffRing: THREE.Mesh;
  beaconBeam: THREE.Mesh;
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function createPlayerFish(fishColor: FishColorId = 'orange'): PlayerFishRig {
  const colorOpt = getFishColorOption(fishColor);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const orangeMat = new THREE.MeshStandardMaterial({
    color: colorOpt.hex,
    roughness: fishColor === 'gold' ? 0.18 : 0.32,
    metalness: fishColor === 'gold' ? 0.85 : 0.05,
  });
  const whiteStripeMat = new THREE.MeshStandardMaterial({
    color: 0xfff8f0,
    roughness: 0.4,
    metalness: 0.02,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: colorOpt.finHex,
    roughness: 0.42,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.15,
    metalness: 0.2,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.12,
  });

  // 1. Primary sculpted body (egg-shaped cartoon fish)
  const bodyGeo = new THREE.SphereGeometry(0.95, 24, 18);
  bodyGeo.scale(0.85, 0.92, 1.32);
  const bodyMesh = new THREE.Mesh(bodyGeo, orangeMat);
  bodyGroup.add(bodyMesh);

  // 2. Clownfish-style white belly/body stripe
  const stripeGeo = new THREE.TorusGeometry(0.78, 0.13, 12, 24);
  stripeGeo.scale(0.96, 1.04, 1.0);
  const stripeMesh = new THREE.Mesh(stripeGeo, whiteStripeMat);
  stripeMesh.position.set(0, 0, 0.12);
  bodyGroup.add(stripeMesh);

  // 3. Cute cheeks / lips
  const lipGeo = new THREE.TorusGeometry(0.18, 0.06, 10, 18);
  const mouthMesh = new THREE.Mesh(lipGeo, new THREE.MeshStandardMaterial({ color: 0xff8566, roughness: 0.35 }));
  mouthMesh.position.set(0, -0.14, 1.22);
  bodyGroup.add(mouthMesh);

  // 4. Big expressive cartoon eyes + blinking eyelids
  const eyeGeo = new THREE.SphereGeometry(0.24, 16, 14);
  const pupilGeo = new THREE.SphereGeometry(0.12, 12, 12);
  const lidGeo = new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);

  const eyeLeft = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  eyeLeft.position.set(-0.44, 0.28, 0.85);
  const pupilLeft = new THREE.Mesh(pupilGeo, darkMat);
  pupilLeft.position.set(-0.04, 0.02, 0.18);
  eyeLeft.add(pupilLeft);
  const eyelidLeft = new THREE.Mesh(lidGeo, orangeMat);
  eyelidLeft.rotation.x = -Math.PI * 0.65;
  eyeLeft.add(eyelidLeft);
  bodyGroup.add(eyeLeft);

  const eyeRight = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  eyeRight.position.set(0.44, 0.28, 0.85);
  const pupilRight = new THREE.Mesh(pupilGeo, darkMat);
  pupilRight.position.set(0.04, 0.02, 0.18);
  eyeRight.add(pupilRight);
  const eyelidRight = new THREE.Mesh(lidGeo, orangeMat);
  eyelidRight.rotation.x = -Math.PI * 0.65;
  eyeRight.add(eyelidRight);
  bodyGroup.add(eyeRight);

  // 5. Dorsal Fin (top fin)
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0, 0);
  dorsalShape.quadraticCurveTo(0.25, 0.65, -0.45, 0.55);
  dorsalShape.quadraticCurveTo(-0.55, 0.2, -0.45, 0);
  const dorsalGeo = new THREE.ExtrudeGeometry(dorsalShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  dorsalGeo.rotateY(Math.PI / 2);
  const dorsalMesh = new THREE.Mesh(dorsalGeo, finMat);
  dorsalMesh.position.set(-0.04, 0.72, 0.15);
  bodyGroup.add(dorsalMesh);

  // 6. Tail Fin Pivot
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -1.12);
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.quadraticCurveTo(-0.3, 0.68, -0.95, 0.78);
  tailShape.quadraticCurveTo(-0.65, 0, -0.95, -0.78);
  tailShape.quadraticCurveTo(-0.3, -0.68, 0, 0);
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  tailGeo.rotateY(-Math.PI / 2);
  const tailMesh = new THREE.Mesh(tailGeo, finMat);
  tailMesh.position.set(0.04, 0, 0);
  tailPivot.add(tailMesh);
  bodyGroup.add(tailPivot);

  // 7. Side Pectoral Fins
  const pecGeo = new THREE.SphereGeometry(0.38, 12, 10);
  pecGeo.scale(0.18, 0.62, 1.1);

  const finLeftPivot = new THREE.Group();
  finLeftPivot.position.set(-0.78, -0.1, 0.2);
  const finLeftMesh = new THREE.Mesh(pecGeo, finMat);
  finLeftMesh.position.set(-0.18, 0, -0.2);
  finLeftMesh.rotation.y = 0.45;
  finLeftPivot.add(finLeftMesh);
  bodyGroup.add(finLeftPivot);

  const finRightPivot = new THREE.Group();
  finRightPivot.position.set(0.78, -0.1, 0.2);
  const finRightMesh = new THREE.Mesh(pecGeo, finMat);
  finRightMesh.position.set(0.18, 0, -0.2);
  finRightMesh.rotation.y = -0.45;
  finRightPivot.add(finRightMesh);
  bodyGroup.add(finRightPivot);

  // 8. Straw Fisherman Hat (Iconic Reverse-Fisherman Look!)
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.88, 0.35);
  hatGroup.rotation.x = -0.15;

  const strawMat = new THREE.MeshStandardMaterial({
    color: 0xf4d35e,
    roughness: 0.78,
    metalness: 0.02,
  });
  const hatBandMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.5,
  });
  const hookMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.9,
  });

  const brimGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.07, 24);
  const brim = new THREE.Mesh(brimGeo, strawMat);
  hatGroup.add(brim);

  const crownGeo = new THREE.CylinderGeometry(0.48, 0.56, 0.48, 20);
  const crown = new THREE.Mesh(crownGeo, strawMat);
  crown.position.y = 0.25;
  hatGroup.add(crown);

  const bandGeo = new THREE.CylinderGeometry(0.54, 0.56, 0.13, 20);
  const band = new THREE.Mesh(bandGeo, hatBandMat);
  band.position.y = 0.09;
  hatGroup.add(band);

  // Tiny metallic fishhook emblem tucked into the hat band
  const pinGeo = new THREE.TorusGeometry(0.1, 0.022, 8, 16, Math.PI * 1.4);
  const pin = new THREE.Mesh(pinGeo, hookMat);
  pin.position.set(0.55, 0.12, 0.12);
  pin.rotation.y = Math.PI / 2;
  hatGroup.add(pin);
  bodyGroup.add(hatGroup);

  // 9. Articulated Fishing Rod & Net Launcher mounted on right side
  const rodPivot = new THREE.Group();
  rodPivot.position.set(0.68, 0.12, 0.38);

  const rodHandleMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65 });
  const rodShaftMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.65 });
  const reelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.85 });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.45, 10), rodHandleMat);
  handle.rotation.x = Math.PI / 3;
  handle.position.set(0.05, 0.15, 0.2);
  rodPivot.add(handle);

  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 14), reelMat);
  reel.rotation.z = Math.PI / 2;
  reel.position.set(0.14, 0.24, 0.35);
  rodPivot.add(reel);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.06, 1.85, 10), rodShaftMat);
  shaft.rotation.x = Math.PI * 0.28;
  shaft.position.set(0.05, 0.82, 0.92);
  rodPivot.add(shaft);

  const rodTip = new THREE.Object3D();
  rodTip.position.set(0.05, 1.4, 1.65);
  rodPivot.add(rodTip);
  bodyGroup.add(rodPivot);

  // 10. Towed Oversized Cartoon Net behind the fish (holds caught humans!)
  const towedNetGroup = new THREE.Group();
  towedNetGroup.position.set(0, 0.1, -2.8);

  const netRopeMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.8,
    wireframe: true,
    transparent: true,
    opacity: 0.82,
  });
  const netRimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.5,
  });

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 8, 20), netRimMat);
  rim.position.z = 1.05;
  towedNetGroup.add(rim);

  const towedNetDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 12, 10),
    netRopeMat,
  );
  towedNetDome.scale.set(1.0, 0.85, 1.4);
  towedNetGroup.add(towedNetDome);

  const capturedAnchor = new THREE.Group();
  towedNetGroup.add(capturedAnchor);
  towedNetGroup.visible = false;
  root.add(towedNetGroup);

  enableShadows(root, true, true);

  return {
    root,
    bodyGroup,
    bodyMat: orangeMat,
    finMat,
    tailPivot,
    finLeftPivot,
    finRightPivot,
    rodPivot,
    rodTip,
    hatGroup,
    eyelidLeft,
    eyelidRight,
    mouthMesh,
    towedNetGroup,
    towedNetDome,
    capturedAnchor,
  };
}

export function createHumanModel(rarity: HumanRarity): HumanRig {
  const def = HUMAN_TYPES[rarity];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const isGold = rarity === 'golden';
  const skinMat = new THREE.MeshStandardMaterial({
    color: isGold ? 0xfacc15 : 0xfdcb9e,
    roughness: isGold ? 0.16 : 0.6,
    metalness: isGold ? 0.92 : 0.02,
  });
  const outfitMat = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: isGold ? 0.18 : 0.55,
    metalness: isGold ? 0.9 : 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accent,
    roughness: 0.25,
    metalness: rarity === 'legendary' || isGold ? 0.85 : 0.2,
  });

  // 1. Floatie / Inflatable Tube around waist
  const floatieGeo = new THREE.TorusGeometry(0.72, 0.26, 12, 24);
  floatieGeo.rotateX(Math.PI / 2);
  const floatie = new THREE.Mesh(
    floatieGeo,
    new THREE.MeshStandardMaterial({
      color: rarity === 'tourist' ? 0xf472b6 : rarity === 'legendary' ? 0x38bdf8 : def.accent,
      roughness: 0.24,
      metalness: isGold ? 0.85 : 0.1,
    }),
  );
  floatie.position.y = 0.05;
  root.add(floatie);

  // 2. Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.78, 12), outfitMat);
  torso.position.y = 0.35;
  body.add(torso);

  // 3. Head + Face + Eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), skinMat);
  head.position.y = 0.96;
  body.add(head);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
  const eL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
  eL.position.set(-0.11, 0.04, 0.28);
  const eR = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
  eR.position.set(0.11, 0.04, 0.28);
  head.add(eL, eR);

  // Surprised 'O' mouth
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.02, 8, 12),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.4 }),
  );
  mouth.position.set(0, -0.1, 0.29);
  head.add(mouth);

  // 4. Rarity-specific funny accessories!
  if (rarity === 'normal') {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.33, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 }),
    );
    hair.position.y = 0.04;
    head.add(hair);
  } else if (rarity === 'tourist') {
    // Sunglasses + Sun Hat + Duck beak on floatie
    const glasses = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.11, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1, metalness: 0.8 }),
    );
    glasses.position.set(0, 0.05, 0.28);
    head.add(glasses);

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.05, 16), accentMat);
    visor.position.y = 0.25;
    head.add(visor);
  } else if (rarity === 'rich') {
    // Top Hat & Gold Chain
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16), eyeMat);
    brim.position.y = 0.26;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.42, 16), eyeMat);
    top.position.y = 0.48;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.08, 16), accentMat);
    band.position.y = 0.32;
    head.add(brim, top, band);
  } else if (rarity === 'golden') {
    // Gleaming halo ring above golden human
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.045, 10, 24),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.7,
        metalness: 0.9,
        roughness: 0.1,
      }),
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.55;
    head.add(halo);
  } else if (rarity === 'legendary') {
    // Royal Crown + Cape + Glowing Aura
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.42, 6),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        metalness: 0.95,
        roughness: 0.12,
      }),
    );
    crown.position.y = 0.42;
    head.add(crown);

    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.85, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.5 }),
    );
    cape.position.set(0, 0.36, -0.3);
    cape.rotation.x = 0.2;
    body.add(cape);
  }

  // 5. Animated Waving Arms
  const armGeo = new THREE.CapsuleGeometry(0.09, 0.46, 4, 8);
  const armLeft = new THREE.Group();
  armLeft.position.set(-0.38, 0.62, 0);
  const armLeftMesh = new THREE.Mesh(armGeo, skinMat);
  armLeftMesh.position.set(-0.18, 0.18, 0);
  armLeftMesh.rotation.z = 0.75;
  armLeft.add(armLeftMesh);
  body.add(armLeft);

  const armRight = new THREE.Group();
  armRight.position.set(0.38, 0.62, 0);
  const armRightMesh = new THREE.Mesh(armGeo, skinMat);
  armRightMesh.position.set(0.18, 0.18, 0);
  armRightMesh.rotation.z = -0.75;
  armRight.add(armRightMesh);
  body.add(armRight);

  // 6. Kicking Legs underwater
  const legGeo = new THREE.CapsuleGeometry(0.1, 0.44, 4, 8);
  const legL = new THREE.Mesh(legGeo, skinMat);
  legL.position.set(-0.16, -0.24, 0.05);
  const legR = new THREE.Mesh(legGeo, skinMat);
  legR.position.set(0.16, -0.24, -0.05);
  body.add(legL, legR);

  root.scale.setScalar(def.radius);
  enableShadows(root, true, true);

  return { root, body, armLeft, armRight, floatie };
}

export function createBoatModel(boatId: BoatId, woodTex: THREE.CanvasTexture): BoatRig {
  const root = new THREE.Group();
  const hullGroup = new THREE.Group();
  root.add(hullGroup);

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.75,
    metalness: 0.05,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.1 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.75 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.3,
    transparent: true,
    opacity: 0.72,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.18,
    metalness: 0.94,
  });

  if (boatId === 'wooden') {
    // Tapered wooden hull using ExtrudeGeometry
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, 3.6);
    hullShape.quadraticCurveTo(2.1, 1.5, 1.8, -3.2);
    hullShape.lineTo(-1.8, -3.2);
    hullShape.quadraticCurveTo(-2.1, 1.5, 0, 3.6);
    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 1.5,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.2,
      bevelSegments: 2,
    });
    hullGeo.rotateX(-Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, woodMat);
    hull.position.y = -0.35;
    hullGroup.add(hull);

    // Cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), whiteMat);
    cabin.position.set(0, 1.8, -1.0);
    hullGroup.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.25, 2.5), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }));
    roof.position.set(0, 2.65, -1.0);
    hullGroup.add(roof);

    // Mast + Lantern + Flag
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.2, 10), woodMat);
    mast.position.set(0, 3.2, 0.8);
    hullGroup.add(mast);

    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.65, 1.2), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }));
    flag.position.set(0, 4.9, 0.2);
    hullGroup.add(flag);

    // Fish Crate on deck
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), woodMat);
    crate.position.set(0.6, 1.4, 1.1);
    hullGroup.add(crate);
  } else if (boatId === 'speedboat') {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.22, metalness: 0.35 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 8.2), whiteMat);
    hull.position.y = 0.45;
    hullGroup.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.2, 4), redMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.1, 1.0, 0.45);
    bow.position.set(0, 0.55, 5.2);
    hullGroup.add(bow);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.32, 7.6), redMat);
    stripe.position.y = 0.75;
    hullGroup.add(stripe);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.6), glassMat);
    windshield.position.set(0, 1.4, 1.2);
    windshield.rotation.x = -0.35;
    hullGroup.add(windshield);

    // Twin Outboard Motors
    const motorL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.2, 0.85), darkMetal);
    motorL.position.set(-0.9, 0.9, -4.3);
    const motorR = motorL.clone();
    motorR.position.x = 0.9;
    hullGroup.add(motorL, motorR);
  } else if (boatId === 'industrial') {
    const orangeHull = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.4 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.0, 10.5), darkMetal);
    hull.position.y = 0.65;
    hullGroup.add(hull);

    const rim = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.45, 10.7), orangeHull);
    rim.position.y = 1.65;
    hullGroup.add(rim);

    // Bridge tower
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.0), whiteMat);
    bridge.position.set(0, 3.1, -2.5);
    hullGroup.add(bridge);

    const windows = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.8, 2.2), glassMat);
    windows.position.set(0, 3.8, -2.1);
    hullGroup.add(windows);

    // Smokestack
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.0, 12), orangeHull);
    stack.position.set(0, 4.9, -3.2);
    hullGroup.add(stack);

    // Trawler Crane Boom
    const craneBase = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.6, 10), goldMat);
    craneBase.position.set(1.2, 2.9, 2.2);
    const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 4.5), goldMat);
    craneBoom.position.set(0.4, 4.4, 3.5);
    craneBoom.rotation.x = -0.45;
    craneBoom.rotation.y = 0.35;
    hullGroup.add(craneBase, craneBoom);
  } else if (boatId === 'yacht') {
    const tealAccent = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.2, metalness: 0.5 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.1, 12.6), whiteMat);
    hull.position.y = 0.7;
    hullGroup.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.2, 4), whiteMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.15, 1, 0.48);
    bow.position.set(0, 0.8, 7.6);
    hullGroup.add(bow);

    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 7.2), whiteMat);
    deck1.position.set(0, 2.6, -1.0);
    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.9, 6.8), glassMat);
    glassBand.position.set(0, 2.7, -0.8);
    const flybridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 4.0), whiteMat);
    flybridge.position.set(0, 4.1, -1.5);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.35, 12.6), tealAccent);
    strip.position.y = 1.65;
    hullGroup.add(deck1, glassBand, flybridge, strip);

    // Helipad at stern
    const helipad = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.15, 24), darkMetal);
    helipad.position.set(0, 1.85, -4.4);
    hullGroup.add(helipad);
  } else {
    // Legendary Golden Ship
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      roughness: 0.15,
      metalness: 0.5,
    });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.4, 13.5), goldMat);
    hull.position.y = 0.85;
    hullGroup.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(3.5, 4.6, 4), goldMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.15, 1, 0.5);
    bow.position.set(0, 1.0, 8.2);
    hullGroup.add(bow);

    const palace = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.3, 5.2), goldMat);
    palace.position.set(0, 3.1, -2.5);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.4, 5.6), rubyMat);
    roof.position.set(0, 4.35, -2.5);
    hullGroup.add(palace, roof);

    // Tall Golden Mast & Royal Sail
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 7.2, 12), goldMat);
    mast.position.set(0, 5.4, 1.5);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 0.16), rubyMat);
    sail.position.set(0, 5.8, 1.65);
    const crownTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), goldMat);
    crownTop.position.set(0, 9.2, 1.5);
    hullGroup.add(mast, sail, crownTop);
  }

  // Dropoff Zone Ring on the water surface around the boat
  const ringGeo = new THREE.RingGeometry(5.2, 6.2, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const dropoffRing = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  dropoffRing.position.y = 0.18;
  root.add(dropoffRing);

  // Subtle translucent beacon column above boat
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 1.6, 12, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beaconBeam.position.y = 6.5;
  root.add(beaconBeam);

  enableShadows(hullGroup, true, true);
  return { root, hullGroup, dropoffRing, beaconBeam };
}

export function createWorkerFishModel(workerId: WorkerId): WorkerFishRig {
  const def = WORKERS.find((w) => w.id === workerId) ?? WORKERS[0];
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: workerId === 'koi' ? 0.18 : 0.35,
    metalness: workerId === 'koi' ? 0.85 : 0.08,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });

  const scale = workerId === 'shark' ? 1.35 : workerId === 'koi' ? 1.25 : workerId === 'shrimp' ? 0.78 : 1.0;

  const bodyGeo = new THREE.SphereGeometry(0.62, 16, 12);
  bodyGeo.scale(0.8, 0.88, 1.38);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  root.add(body);

  // Eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), eyeMat);
    eye.position.set(side * 0.3, 0.18, 0.56);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), pupilMat);
    p.position.z = 0.11;
    eye.add(p);
    root.add(eye);
  }

  // Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.78);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.72, 4), finMat);
  tail.rotation.x = -Math.PI / 2;
  tail.scale.set(0.25, 1, 1);
  tail.position.z = -0.32;
  tailPivot.add(tail);
  root.add(tailPivot);

  // Worker Hat / Accessory
  const hat = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({
      color: workerId === 'koi' ? 0xfacc15 : 0x38bdf8,
      roughness: 0.3,
      metalness: workerId === 'koi' ? 0.9 : 0.1,
    }),
  );
  hat.position.set(0, 0.42, 0.1);
  root.add(hat);

  // Swordfish nose or Shark dorsal fin
  if (workerId === 'swordfish') {
    const sword = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.95, 8), finMat);
    sword.rotation.x = Math.PI / 2;
    sword.position.set(0, 0, 1.15);
    root.add(sword);
  } else if (workerId === 'shark') {
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 4), bodyMat);
    dorsal.position.set(0, 0.65, -0.1);
    dorsal.rotation.x = -0.25;
    root.add(dorsal);
  }

  // Carried mini-net
  const netMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    }),
  );
  netMesh.position.set(0, 0.15, -1.45);
  netMesh.visible = false;
  root.add(netMesh);

  root.scale.setScalar(scale);
  enableShadows(root, true, false);
  return { root, tailPivot, netMesh };
}

export function buildMapScenery(mapId: MapId, seabedColor: number): THREE.Group {
  const group = new THREE.Group();

  // Underwater Seabed Terrain with undulating bumps visible beneath translucent water
  const seabedGeo = new THREE.PlaneGeometry(340, 340, 48, 48);
  seabedGeo.rotateX(-Math.PI / 2);
  const pos = seabedGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    const ripple = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 1.4 + Math.sin(x * 0.21 + z * 0.17) * 0.45;
    // Gently rise near outer perimeter reefs
    const rimRise = Math.max(0, (dist - 88) * 0.14);
    pos.setY(i, -6.2 + ripple + rimRise);
  }
  seabedGeo.computeVertexNormals();
  const seabedMat = new THREE.MeshStandardMaterial({
    color: seabedColor,
    roughness: 0.92,
    metalness: 0.02,
  });
  const seabed = new THREE.Mesh(seabedGeo, seabedMat);
  seabed.receiveShadow = true;
  group.add(seabed);

  // Perimeter Natural Islands / Landmarks (6 scenic islands encircling the ocean)
  const islandAngles = [0.3, 1.35, 2.45, 3.45, 4.5, 5.55];
  const sandMat = new THREE.MeshStandardMaterial({
    color: mapId === 'frozen' ? 0xe2e8f0 : mapId === 'deepsea' ? 0x312e81 : 0xfde68a,
    roughness: 0.88,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: mapId === 'frozen' ? 0x93c5fd : mapId === 'treasure' ? 0x92400e : 0x64748b,
    roughness: 0.72,
    flatShading: true,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: mapId === 'frozen' ? 0x0f766e : mapId === 'deepsea' ? 0x818cf8 : 0x22c55e,
    roughness: 0.6,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.18, metalness: 0.92 });

  islandAngles.forEach((angle, idx) => {
    const dist = 74 + (idx % 2) * 14;
    const ix = Math.cos(angle) * dist;
    const iz = Math.sin(angle) * dist;
    const island = new THREE.Group();
    island.position.set(ix, -0.8, iz);

    const baseScale = 6.5 + (idx % 3) * 2.5;
    const mound = new THREE.Mesh(new THREE.ConeGeometry(baseScale, 4.8, 9), sandMat);
    mound.position.y = 1.6;
    island.add(mound);

    // Coastal boulders
    for (let r = 0; r < 3; r++) {
      const ra = angle + r * 2.1;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 + (r % 2) * 0.8, 0), rockMat);
      rock.position.set(Math.cos(ra) * (baseScale * 0.7), 0.7, Math.sin(ra) * (baseScale * 0.7));
      island.add(rock);
    }

    if (mapId === 'frozen') {
      // Iceberg spires + snow pine
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8.5, 5), rockMat);
      spire.position.set(1.2, 4.5, -0.5);
      island.add(spire);
      const pine = new THREE.Mesh(new THREE.ConeGeometry(1.8, 5.2, 7), leafMat);
      pine.position.set(-1.5, 4.4, 1.0);
      island.add(pine);
    } else if (mapId === 'deepsea') {
      // Glowing bioluminescent crystals
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.2,
        roughness: 0.2,
      });
      for (let c = 0; c < 3; c++) {
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.1 + c * 0.35, 0), glowMat);
        crystal.scale.set(0.7, 2.2, 0.7);
        crystal.position.set((c - 1) * 1.8, 3.6, (c % 2) * 1.2);
        crystal.rotation.z = (c - 1) * 0.28;
        island.add(crystal);
      }
    } else {
      // Curved Palm Trees
      for (let t = 0; t < 2; t++) {
        const palm = new THREE.Group();
        palm.position.set((t === 0 ? -1.4 : 1.5), 3.0, t === 0 ? 0.6 : -1.0);
        palm.rotation.z = t === 0 ? 0.18 : -0.22;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 5.2, 8), trunkMat);
        trunk.position.y = 2.4;
        palm.add(trunk);

        for (let f = 0; f < 5; f++) {
          const frond = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.2, 5), leafMat);
          frond.rotation.z = Math.PI / 2.2;
          frond.rotation.y = (f / 5) * Math.PI * 2;
          frond.position.set(Math.cos((f / 5) * Math.PI * 2) * 1.1, 4.9, Math.sin((f / 5) * Math.PI * 2) * 1.1);
          palm.add(frond);
        }
        island.add(palm);
      }

      if (mapId === 'treasure') {
        // Giant Pirate Treasure Chest + Gold Coin Stacks
        const chest = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 1.6), trunkMat);
        chest.position.set(0, 3.5, 1.6);
        const chestGold = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 1.7), goldMat);
        chestGold.position.set(0, 4.1, 1.6);
        island.add(chest, chestGold);
      }
    }

    enableShadows(island, true, true);
    group.add(island);
  });

  // Instanced Underwater Coral / Rocks across the seabed for rich depth
  const coralCount = 48;
  const coralGeo = new THREE.DodecahedronGeometry(1.1, 0);
  const coralMat = new THREE.MeshStandardMaterial({
    color: mapId === 'frozen' ? 0x60a5fa : mapId === 'deepsea' ? 0xa855f7 : 0xfb7185,
    roughness: 0.65,
    flatShading: true,
  });
  const coralInst = new THREE.InstancedMesh(coralGeo, coralMat, coralCount);
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  for (let i = 0; i < coralCount; i++) {
    const a = (i / coralCount) * Math.PI * 2 + (i % 3) * 0.4;
    const r = 14 + ((i * 19) % 58);
    dummy.position.set(Math.cos(a) * r, -5.0 + (i % 3) * 0.3, Math.sin(a) * r);
    dummy.rotation.set(i * 0.5, i * 1.1, 0);
    const s = 0.7 + (i % 5) * 0.35;
    dummy.scale.set(s, s * 1.35, s);
    dummy.updateMatrix();
    coralInst.setMatrixAt(i, dummy.matrix);
    cColor.setHSL(((i * 0.13) % 1), 0.72, 0.58);
    coralInst.setColorAt(i, cColor);
  }
  coralInst.instanceMatrix.needsUpdate = true;
  if (coralInst.instanceColor) coralInst.instanceColor.needsUpdate = true;
  coralInst.computeBoundingSphere();
  group.add(coralInst);

  // Floating Navigation Buoys marking the playable ocean boundary
  const buoyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
  const buoyWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    const buoy = new THREE.Group();
    buoy.position.set(Math.cos(ba) * 58, 0, Math.sin(ba) * 58);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 1.0, 12), buoyMat);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 10), buoyWhite);
    top.position.y = 0.95;
    buoy.add(base, top);
    group.add(buoy);
  }

  return group;
}

export interface TrinketRig {
  root: THREE.Group;
  charmGroup: THREE.Group;
  haloRing: THREE.Mesh;
}

export function createTrinketModel(trinketId: TrinketId): TrinketRig {
  const def = getTrinketDef(trinketId);
  const root = new THREE.Group();
  const charmGroup = new THREE.Group();
  root.add(charmGroup);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.35,
    metalness: 0.92,
    roughness: 0.16,
  });

  const gemMat = new THREE.MeshStandardMaterial({
    color: def.color,
    emissive: def.color,
    emissiveIntensity: 0.55,
    metalness: 0.25,
    roughness: 0.14,
  });

  // 1. Floating Life-Preserver / Beacon Ring on water surface
  const ringGeo = new THREE.RingGeometry(1.05, 1.45, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const haloRing = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: def.color,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  haloRing.position.y = 0.14;
  root.add(haloRing);

  // 2. Ornate Medallion Frame
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.11, 10, 24), goldMat);
  frame.position.y = 1.05;
  charmGroup.add(frame);

  // 3. Centerpiece Gem / Charm (shape varies by trinket type)
  let core: THREE.Mesh;
  if (trinketId === 'clover_bobber') {
    core = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), gemMat);
  } else if (trinketId === 'sirens_conch') {
    core = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 8), gemMat);
  } else if (trinketId === 'golden_hook') {
    core = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 18, Math.PI * 1.45), goldMat);
  } else {
    core = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 14), gemMat);
  }
  core.position.y = 1.05;
  charmGroup.add(core);

  // 4. Orbiting Sparkle Crown
  const starTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
  starTop.position.y = 1.95;
  charmGroup.add(starTop);

  enableShadows(charmGroup, true, false);
  return { root, charmGroup, haloRing };
}

export function createNameplateSprite(
  name: string,
  level: number,
  accentCss: string,
  emoteText?: string,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (emoteText) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(126, 8, 260, 52, 22);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 28px Inter, system-ui, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoteText, 256, 35);
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(56, 78, 400, 66, 20);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 28px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = `Lv.${level} · ${name}`;
    ctx.fillText(label.slice(0, 22), 256, 112);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.8, 1.5, 1);
  return sprite;
}

