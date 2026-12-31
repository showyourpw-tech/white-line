import * as THREE from 'three';
import { createFabricTextures } from './shader.js';

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Smoothly curved twin-rocker freeride ski with rounded shovel tip and gentle taper.
 */
function buildFreerideSkiGeometry(length = 2.02, width = 0.135) {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  const halfLen = length * 0.5;
  shape.moveTo(-hw * 0.85, halfLen - 0.14);
  shape.quadraticCurveTo(-hw * 0.92, halfLen, 0, halfLen + 0.02);
  shape.quadraticCurveTo(hw * 0.92, halfLen, hw * 0.85, halfLen - 0.14);
  shape.lineTo(hw, -halfLen + 0.36);
  shape.quadraticCurveTo(hw * 0.94, -halfLen - 0.04, 0, -halfLen - 0.08);
  shape.quadraticCurveTo(-hw * 0.94, -halfLen - 0.04, -hw, -halfLen + 0.36);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 10
  });
  // Rotate flat onto XZ plane with tip pointing -Z
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, 0.02, -0.04);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const y = pos.getY(i);
    // Upturned front shovel rocker (-Z)
    if (z < -length * 0.24) {
      const t = (-z - length * 0.24) / (length * 0.30);
      pos.setY(i, y + t * t * 0.24);
    } else if (z > length * 0.28) {
      const t = (z - length * 0.28) / (length * 0.24);
      pos.setY(i, y + t * t * 0.075);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Anatomical rounded alpine freeride skier — zero boxy body parts!
 * Uses smooth CapsuleGeometry, SphereGeometry, TorusGeometry, curved panoramic goggles,
 * contoured boots, freeride skis with bindings, procedural fabric texture, and realistic
 * crouch/tuck + inside pole-plant + counter-rotation carving animation.
 */
export class SkierModel {
  constructor(scene, terrain = null) {
    this.scene = scene;
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    // Procedural CanvasTexture ripstop fabric bump & roughness maps (zero plastic sheen)
    const fabricTex = createFabricTextures();
    const jacketMat = new THREE.MeshStandardMaterial({
      color: '#D94E28',
      roughness: 0.72,
      metalness: 0.02,
      bumpMap: fabricTex.bumpMap || undefined,
      bumpScale: 0.018,
      roughnessMap: fabricTex.roughnessMap || undefined
    });
    const jacketShadeMat = new THREE.MeshStandardMaterial({
      color: '#B03616',
      roughness: 0.76,
      metalness: 0.02,
      bumpMap: fabricTex.bumpMap || undefined,
      bumpScale: 0.018,
      roughnessMap: fabricTex.roughnessMap || undefined
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: '#182A4C',
      roughness: 0.82,
      metalness: 0.02,
      bumpMap: fabricTex.bumpMap || undefined,
      bumpScale: 0.016,
      roughnessMap: fabricTex.roughnessMap || undefined
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: '#202630',
      roughness: 0.34,
      metalness: 0.22
    });
    const packMat = new THREE.MeshStandardMaterial({
      color: '#222832',
      roughness: 0.68,
      metalness: 0.08
    });
    const helmetMat = new THREE.MeshStandardMaterial({
      color: '#1D222B',
      roughness: 0.30,
      metalness: 0.18
    });
    const gaiterMat = new THREE.MeshStandardMaterial({
      color: '#181C23',
      roughness: 0.85
    });
    const goggleMat = new THREE.MeshStandardMaterial({
      color: '#F2A33C',
      emissive: '#8A420C',
      emissiveIntensity: 0.28,
      roughness: 0.08,
      metalness: 0.92,
      side: THREE.DoubleSide
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: '#191D24',
      roughness: 0.72
    });
    const skiBaseMat = new THREE.MeshStandardMaterial({
      color: '#262C36',
      roughness: 0.28,
      metalness: 0.16
    });
    const skiTopWhite = new THREE.MeshStandardMaterial({
      color: '#F0F5FC',
      roughness: 0.25,
      metalness: 0.12
    });
    const skiAccentMat = new THREE.MeshStandardMaterial({
      color: '#E05226',
      roughness: 0.26,
      metalness: 0.14
    });
    const poleMat = new THREE.MeshStandardMaterial({
      color: '#2E343D',
      roughness: 0.28,
      metalness: 0.78
    });

    this.rootPivot = new THREE.Group();
    this.group.add(this.rootPivot);

    // ===== Curved Freeride Skis + Bindings =====
    this.skisGroup = new THREE.Group();
    this.rootPivot.add(this.skisGroup);

    const skiGeo = buildFreerideSkiGeometry(2.04, 0.138);
    const makeSki = (side) => {
      const ski = new THREE.Mesh(skiGeo, skiBaseMat);
      ski.position.set(side * 0.20, 0.025, 0);
      ski.castShadow = true;

      // Top graphic overlay + vermilion tip accent
      const binding = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.18, 4, 8), helmetMat);
      binding.rotation.x = Math.PI * 0.5;
      binding.scale.set(1.2, 1.0, 0.72);
      binding.position.set(0, 0.045, 0.06);
      ski.add(binding);

      const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.78, 3, 6), skiAccentMat);
      stripe.rotation.x = Math.PI * 0.5;
      stripe.scale.set(1.35, 1.0, 0.3);
      stripe.position.set(0, 0.036, -0.34);
      ski.add(stripe);

      const topTrim = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.42, 3, 6), skiTopWhite);
      topTrim.rotation.x = Math.PI * 0.5;
      topTrim.scale.set(1.15, 1.0, 0.25);
      topTrim.position.set(0, 0.031, -0.62);
      ski.add(topTrim);

      return ski;
    };

    this.leftSki = makeSki(-1);
    this.rightSki = makeSki(1);
    this.skisGroup.add(this.leftSki, this.rightSki);

    // ===== Articulated Rounded Body =====
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 0.05, 0);
    this.rootPivot.add(this.bodyPivot);

    // Smooth rounded pelvis
    this.hips = new THREE.Group();
    this.hips.position.set(0, 0.80, 0.06);
    this.bodyPivot.add(this.hips);

    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), pantsMat);
    pelvis.scale.set(1.12, 0.78, 0.78);
    pelvis.castShadow = true;
    this.hips.add(pelvis);

    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.155, -0.05, 0);

      // Sculpted rounded thigh
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.30, 6, 10), pantsMat);
      thigh.position.set(0, -0.22, 0);
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.42, 0);
      hip.add(knee);

      // Soft rounded knee cap contour
      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), pantsMat);
      kneeCap.scale.set(0.95, 0.92, 1.05);
      kneeCap.castShadow = true;
      knee.add(kneeCap);

      // Tapered athletic calf
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.28, 6, 10), pantsMat);
      calf.position.set(0, -0.19, 0);
      calf.castShadow = true;
      knee.add(calf);

      // Contoured alpine ski boot (tapered cuff + rounded toe shell + vermilion buckle)
      const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.086, 0.18, 10), bootMat);
      bootCuff.position.set(0, -0.34, 0.0);
      bootCuff.castShadow = true;
      knee.add(bootCuff);

      const bootFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.18, 6, 10), bootMat);
      bootFoot.rotation.x = Math.PI * 0.5;
      bootFoot.position.set(0, -0.41, -0.07);
      bootFoot.castShadow = true;
      knee.add(bootFoot);

      const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 6, 12), skiAccentMat);
      buckle.rotation.x = Math.PI * 0.5;
      buckle.position.set(0, -0.30, 0);
      knee.add(buckle);

      // Ice Skate Blade assembly (shown automatically on GLACIER RIVER)
      const skateMat = new THREE.MeshStandardMaterial({
        color: '#DCEAF5',
        roughness: 0.14,
        metalness: 0.92
      });
      const bladeGroup = new THREE.Group();
      bladeGroup.visible = false;
      const holder = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.30), skiTopWhite);
      holder.position.set(0, -0.47, -0.05);
      bladeGroup.add(holder);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.42), skateMat);
      blade.position.set(0, -0.505, -0.06);
      blade.castShadow = true;
      bladeGroup.add(blade);
      const bladeTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), skateMat);
      bladeTip.scale.set(0.5, 1.0, 2.2);
      bladeTip.position.set(0, -0.495, -0.27);
      bladeGroup.add(bladeTip);
      knee.add(bladeGroup);

      this.hips.add(hip);
      return { hip, knee, bladeGroup };
    };

    this.leftLeg = makeLeg(-1);
    this.rightLeg = makeLeg(1);

    // ===== Sculpted Rounded Torso (Vermilion Orange Shell Jacket) =====
    this.torsoPivot = new THREE.Group();
    this.torsoPivot.position.set(0, 0.08, 0);
    this.hips.add(this.torsoPivot);

    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.225, 0.34, 8, 14), jacketMat);
    chest.scale.set(1.08, 1.0, 0.72);
    chest.position.set(0, 0.29, -0.01);
    chest.castShadow = true;
    this.torsoPivot.add(chest);

    // Subtle shaded waist belt contour & insulated chest yoke
    const waistBand = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.11, 12), jacketShadeMat);
    waistBand.scale.set(1.05, 1.0, 0.72);
    waistBand.position.set(0, 0.09, -0.01);
    this.torsoPivot.add(waistBand);

    // Broad athletic rounded shoulders (deltoids)
    const lDelt = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), jacketShadeMat);
    lDelt.position.set(-0.24, 0.48, -0.01);
    lDelt.castShadow = true;
    const rDelt = lDelt.clone();
    rDelt.position.x = 0.24;
    this.torsoPivot.add(lDelt, rDelt);

    // Insulated rounded ski hood / collar tucked behind neck
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.048, 8, 14), jacketShadeMat);
    collar.rotation.x = Math.PI * 0.46;
    collar.position.set(0, 0.56, 0.01);
    this.torsoPivot.add(collar);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), jacketMat);
    hood.scale.set(1.05, 0.72, 0.92);
    hood.position.set(0, 0.54, 0.11);
    hood.castShadow = true;
    this.torsoPivot.add(hood);

    // Sleek contoured alpine freeride backpack (rounded capsule + straps)
    const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.22, 7, 12), packMat);
    packBody.scale.set(1.12, 1.0, 0.56);
    packBody.position.set(0, 0.30, 0.19);
    packBody.castShadow = true;
    this.torsoPivot.add(packBody);

    const lStrap = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 5, 12, Math.PI * 0.72), packMat);
    lStrap.rotation.y = Math.PI * 0.5;
    lStrap.rotation.z = -0.3;
    lStrap.position.set(-0.12, 0.36, 0.04);
    const rStrap = lStrap.clone();
    rStrap.position.x = 0.12;
    this.torsoPivot.add(lStrap, rStrap);

    // ===== Rounded Helmet & Curved Panoramic Amber-Gold Goggles =====
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.62, -0.02);
    this.torsoPivot.add(this.headPivot);

    const gaiter = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.11, 10), gaiterMat);
    gaiter.position.set(0, 0.03, 0);
    this.headPivot.add(gaiter);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.162, 16, 12), helmetMat);
    helmet.scale.set(0.96, 0.98, 1.12);
    helmet.position.set(0, 0.14, 0);
    helmet.castShadow = true;
    this.headPivot.add(helmet);

    // Curved wrap-around panoramic goggles hugging helmet front (-Z)
    const goggleLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.156, 0.156, 0.088, 16, 1, true, Math.PI - 0.78, 1.56),
      goggleMat
    );
    goggleLens.scale.set(0.98, 1.0, 1.10);
    goggleLens.position.set(0, 0.125, -0.008);
    this.headPivot.add(goggleLens);

    const goggleStrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.162, 0.162, 0.038, 16, 1, true),
      gaiterMat
    );
    goggleStrap.scale.set(0.97, 1.0, 1.11);
    goggleStrap.position.set(0, 0.125, 0);
    this.headPivot.add(goggleStrap);

    // ===== Rounded Arms, Gloves & Tapered Graphite Poles =====
    const makeArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.26, 0.47, -0.01);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.23, 6, 10), jacketMat);
      upper.position.set(0, -0.15, 0);
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.29, 0);
      shoulder.add(elbow);

      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.21, 6, 10), jacketShadeMat);
      fore.position.set(0, -0.14, 0);
      fore.castShadow = true;
      elbow.add(fore);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.054, 0.07, 10), gloveMat);
      cuff.position.set(0, -0.25, 0);
      elbow.add(cuff);

      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), gloveMat);
      glove.scale.set(0.92, 1.05, 1.08);
      glove.position.set(0, -0.30, -0.01);
      elbow.add(glove);

      const pole = new THREE.Group();
      pole.position.set(0, -0.30, 0);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 1.28, 6), poleMat);
      shaft.position.set(0, 0, 0.56);
      shaft.rotation.x = Math.PI * 0.5;
      pole.add(shaft);

      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.01, 10), skiAccentMat);
      basket.position.set(0, 0, 1.12);
      basket.rotation.x = Math.PI * 0.5;
      pole.add(basket);

      elbow.add(pole);
      this.torsoPivot.add(shoulder);
      return { shoulder, elbow, pole };
    };

    this.leftArm = makeArm(-1);
    this.rightArm = makeArm(1);

    // ===== Dedicated FPV Rig (forearm cuffs, gloves, pole grips & curved ski tips) =====
    this.fpvRig = new THREE.Group();
    this.fpvRig.visible = false;

    const fpvSkiMat = skiTopWhite.clone();
    fpvSkiMat.depthTest = false;
    const fpvAccentMat = skiAccentMat.clone();
    fpvAccentMat.depthTest = false;
    const fpvBaseMat = skiBaseMat.clone();
    fpvBaseMat.depthTest = false;
    const fpvPoleMat = poleMat.clone();
    fpvPoleMat.depthTest = false;
    const fpvGloveMat = gloveMat.clone();
    fpvGloveMat.depthTest = false;
    const fpvCuffMat = jacketMat.clone();
    fpvCuffMat.depthTest = false;

    const fpvSkiGeo = buildFreerideSkiGeometry(2.15, 0.145);
    const makeFpvSki = () => {
      const ski = new THREE.Mesh(fpvSkiGeo, fpvBaseMat);
      ski.renderOrder = 20;
      const whiteDeck = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.85, 4, 8), fpvSkiMat);
      whiteDeck.rotation.x = Math.PI * 0.5;
      whiteDeck.scale.set(1.18, 1.0, 0.25);
      whiteDeck.position.set(0, 0.032, -0.32);
      whiteDeck.renderOrder = 21;
      ski.add(whiteDeck);

      const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 1.15, 4, 8), fpvAccentMat);
      stripe.rotation.x = Math.PI * 0.5;
      stripe.scale.set(1.3, 1.0, 0.25);
      stripe.position.set(0, 0.036, -0.10);
      stripe.renderOrder = 22;
      ski.add(stripe);
      return ski;
    };

    this.fpvLeftSki = makeFpvSki();
    this.fpvRightSki = makeFpvSki();

    const makeFpvPole = (side) => {
      const grp = new THREE.Group();
      const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.12, 5, 8), fpvGloveMat);
      grip.renderOrder = 23;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.011, 1.15, 6), fpvPoleMat);
      shaft.position.set(0, -0.58, 0);
      shaft.renderOrder = 22;

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), fpvGloveMat);
      hand.scale.set(1.05, 0.95, 1.15);
      hand.position.set(side * 0.02, -0.02, 0.02);
      hand.renderOrder = 24;

      const armCuff = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.26, 6, 10), fpvCuffMat);
      armCuff.rotation.set(0.35, 0, side * 0.72);
      armCuff.position.set(side * 0.17, -0.09, 0.09);
      armCuff.renderOrder = 23;

      grp.add(grip, shaft, hand, armCuff);
      return grp;
    };

    this.fpvLeftPole = makeFpvPole(-1);
    this.fpvRightPole = makeFpvPole(1);

    this.fpvRig.add(this.fpvLeftSki, this.fpvRightSki, this.fpvLeftPole, this.fpvRightPole);

    // Heroic 3rd-person presence & prevent any animated limb from ever being frustum-culled
    this.group.scale.setScalar(1.18);
    this.group.traverse((obj) => {
      obj.frustumCulled = false;
    });

    // Pose animation state
    this.equipmentMode = 'ski';
    this._skatePhase = 0;
    this._tuckBlend = 0;
    this._slideBlend = 0;
    this._airBlend = 0;
    this._grabBlend = 0;
    this._lean = 0;
    this._leftPlant = 0;
    this._rightPlant = 0;
    this._plantPhase = 0;
    this._compress = 0;
    this._compressVel = 0;
    this._time = 0;
    this._upVec = new THREE.Vector3(0, 1, 0);
    this._fwdVec = new THREE.Vector3();
    this._negFwdVec = new THREE.Vector3();
    this._rightVec = new THREE.Vector3();
    this._lookMat = new THREE.Matrix4();
    this._targetQuat = new THREE.Quaternion();
  }

  attachFpvRigToCamera(camera) {
    camera.add(this.fpvRig);
  }

  setEquipmentMode(mode) {
    this.equipmentMode = mode === 'skate' ? 'skate' : 'ski';
    const isSkate = this.equipmentMode === 'skate';
    this.skisGroup.visible = !isSkate;
    this.leftArm.pole.visible = !isSkate;
    this.rightArm.pole.visible = !isSkate;
    this.leftLeg.bladeGroup.visible = isSkate;
    this.rightLeg.bladeGroup.visible = isSkate;
    this.fpvLeftSki.visible = !isSkate;
    this.fpvRightSki.visible = !isSkate;
    this.fpvLeftPole.visible = !isSkate;
    this.fpvRightPole.visible = !isSkate;
  }

  setViewMode(mode) {
    const isFpv = mode === 'FPV';
    this.group.visible = !isFpv;
    this.fpvRig.visible = isFpv && this.equipmentMode === 'ski';
  }

  triggerLandingCompression(intensity) {
    this._compressVel -= Math.min(intensity * 0.22, 2.8);
  }

  update(state, dt) {
    this._time += dt;
    const groundY = this.terrain ? this.terrain.getHeight(state.x, state.z) : state.y;
    const safeY = Math.max(state.y, groundY + 0.06);
    this.group.position.set(state.x, safeY, state.z);

    // Damped landing compression spring
    const k = 95;
    const c = 14;
    this._compressVel += (-k * this._compress - c * this._compressVel) * dt;
    this._compress += this._compressVel * dt;
    this._compress = Math.max(-0.34, Math.min(0.08, this._compress));

    // Align base orientation to heading & slope normal
    const targetNormal = state.grounded ? state.normal : this._upVec;
    this._fwdVec.set(-Math.sin(state.heading), 0, -Math.cos(state.heading));
    const dotNF = this._fwdVec.dot(targetNormal);
    this._fwdVec.addScaledVector(targetNormal, -dotNF);
    if (this._fwdVec.lengthSq() > 0.0001) {
      this._fwdVec.normalize();
    } else {
      this._fwdVec.set(0, 0, -1);
    }
    this._rightVec.crossVectors(this._fwdVec, targetNormal).normalize();
    this._negFwdVec.copy(this._fwdVec).negate();
    this._lookMat.makeBasis(this._rightVec, targetNormal, this._negFwdVec);

    this._targetQuat.setFromRotationMatrix(this._lookMat);
    if (state.grounded) {
      this.group.quaternion.slerp(this._targetQuat, 1 - Math.exp(-14 * dt));
    } else {
      this.group.quaternion.slerp(this._targetQuat, 1 - Math.exp(-3.2 * dt));
    }

    // Smooth pose blends
    this._tuckBlend = damp(this._tuckBlend, state.isTucking && state.grounded ? 1 : 0, 10, dt);
    this._slideBlend = damp(this._slideBlend, state.isSliding && state.grounded ? 1 : 0, 11, dt);
    this._airBlend = damp(this._airBlend, state.grounded ? 0 : 1, 9, dt);
    this._lean = damp(this._lean, state.edgeAngle, 12, dt);

    // Pole plant triggers on inside turning arm (A = left turn, D = right turn)
    const wantLeftPlant = state.grounded && this._lean < -0.12 ? Math.min(1, (-this._lean - 0.12) / 0.75) : 0;
    const wantRightPlant = state.grounded && this._lean > 0.12 ? Math.min(1, (this._lean - 0.12) / 0.75) : 0;
    this._leftPlant = damp(this._leftPlant, wantLeftPlant, 9.5, dt);
    this._rightPlant = damp(this._rightPlant, wantRightPlant, 9.5, dt);
    if (wantLeftPlant > 0 || wantRightPlant > 0) {
      this._plantPhase += dt * 7.2;
    }

    if (state.crashed) {
      // Always show skier cleanly on top of the snow on the crash result screen
      this.group.visible = true;
      this.fpvRig.visible = false;
      this._grabBlend = 0;
      this.skisGroup.position.set(0, 0, 0);
      this.skisGroup.rotation.set(0, 0, 0);
      const t = Math.min(state.crashTime, 0.55);
      const frac = t / 0.55;
      const easeOut = 1 - Math.pow(1 - frac, 3);
      const spinDir = state.crashSpin || 1;
      this.rootPivot.rotation.set(
        easeOut * 0.72 * spinDir,
        easeOut * 0.95 * spinDir,
        easeOut * 1.15 * spinDir
      );
      this.rootPivot.position.y = Math.max(0.42, Math.sin(frac * Math.PI) * 1.1 + 0.42 * easeOut);
      this.leftSki.rotation.set(0.28, 0.48, 0.35);
      this.rightSki.rotation.set(-0.22, -0.52, -0.32);
      return;
    }

    // Center-of-mass trick rotations (360/720 Spin & Backflip) or sketchy landing wobble
    const trickAx = !state.grounded ? (state.trickAngleX || 0) : 0;
    const trickAy = !state.grounded ? (state.trickAngleY || 0) : 0;
    if (!state.grounded && (Math.abs(trickAx) > 0.001 || Math.abs(trickAy) > 0.001)) {
      const pivotY = 0.92;
      this.rootPivot.rotation.set(trickAx, trickAy, 0);
      this.rootPivot.position.set(0, pivotY * (1 - Math.cos(trickAx)), -pivotY * Math.sin(trickAx));
    } else {
      this.rootPivot.position.set(0, 0, 0);
      const wobbleRoll = (state.wobbleTimer || 0) > 0
        ? Math.sin(this._time * 28.0) * Math.min(1, state.wobbleTimer / 0.65) * 0.34
        : 0;
      this.rootPivot.rotation.set(0, 0, wobbleRoll);
    }

    // Stylish midair Grab blend (Shift + W / Up)
    const wantGrab = !state.grounded ? (state.trickGrabBlend || 0) : 0;
    this._grabBlend = damp(this._grabBlend, wantGrab, 14, dt);

    const absLean = Math.abs(this._lean);
    if (this.equipmentMode === 'skate') {
      // ===== Athletic Ice-Skating Stride, Aero Tuck & Deep Edge Carve =====
      const strideSpeed = state.grounded && !state.isTucking && !state.isSliding
        ? Math.min(state.speed / 12, 2.2) * Math.max(0, 1 - absLean * 1.4)
        : 0;
      this._skatePhase += dt * (4.6 + Math.min(state.speed * 0.12, 3.8));
      const stride = Math.sin(this._skatePhase) * strideSpeed * 0.55;
      const pushLift = Math.max(0, Math.cos(this._skatePhase)) * strideSpeed;
      const pushLiftR = Math.max(0, -Math.cos(this._skatePhase)) * strideSpeed;

      const skateRoll = -this._lean * (0.58 + this._slideBlend * 0.16);
      this.bodyPivot.rotation.z = skateRoll;
      this.bodyPivot.position.x = -Math.sin(this._skatePhase) * strideSpeed * 0.05;

      const crouch =
        0.26 +
        this._tuckBlend * 0.22 +
        this._slideBlend * 0.14 +
        absLean * 0.16 -
        this._compress +
        this._grabBlend * 0.12;
      this.hips.position.y = 0.84 - crouch;

      const baseKnee =
        0.98 +
        this._tuckBlend * 0.45 +
        this._airBlend * 0.26 +
        absLean * 0.28 +
        Math.max(0, -this._compress) * 1.35 +
        this._grabBlend * 0.88;
      this.leftLeg.hip.rotation.set(
        -baseKnee * 0.58 + stride * 0.55,
        0,
        -this._lean * 0.26 - pushLift * 0.16
      );
      this.leftLeg.knee.rotation.x = baseKnee * 1.04 - pushLift * 0.28;
      this.rightLeg.hip.rotation.set(
        -baseKnee * 0.58 - stride * 0.55,
        0,
        -this._lean * 0.26 + pushLiftR * 0.16
      );
      this.rightLeg.knee.rotation.x = baseKnee * 1.04 - pushLiftR * 0.28;

      const torsoX = -(
        0.74 +
        this._tuckBlend * 0.38 +
        this._slideBlend * 0.06 -
        this._airBlend * 0.24 +
        this._grabBlend * 0.40
      );
      this.torsoPivot.rotation.x = torsoX;
      this.torsoPivot.rotation.y =
        this._lean * 0.26 + stride * 0.14 - this._grabBlend * 0.18;
      this.torsoPivot.rotation.z = this._lean * 0.18;
      this.headPivot.rotation.x = Math.min(1.08, -torsoX * 0.9);
      this.headPivot.rotation.y = -this.torsoPivot.rotation.y * 0.4;

      // Sweeping speed-skater arms (tucked behind back on W, low & wide balance on carve)
      const tuckArms = this._tuckBlend;
      const lCarveReach = Math.max(0, -this._lean);
      const rCarveReach = Math.max(0, this._lean);

      const lShX = (0.35 - stride * 0.95) * (1 - tuckArms) + 1.05 * tuckArms + lCarveReach * 0.55 - this._airBlend * 0.2;
      const lElX = (0.72 + Math.max(0, stride) * 0.28) * (1 - tuckArms) + 1.15 * tuckArms - lCarveReach * 0.35;
      const lShZ = -(0.32 + rCarveReach * 0.65 + this._airBlend * 0.38 + this._grabBlend * 0.72) * (1 - tuckArms * 0.65);

      const rShX = (0.35 + stride * 0.95) * (1 - tuckArms) + 1.05 * tuckArms + rCarveReach * 0.55 + this._grabBlend * 1.15 - this._airBlend * 0.2;
      const rElX = (0.72 + Math.max(0, -stride) * 0.28) * (1 - tuckArms) + 1.15 * tuckArms - rCarveReach * 0.35 - this._grabBlend * 0.4;
      const rShZ = (0.32 + lCarveReach * 0.65 + this._airBlend * 0.38 - this._grabBlend * 0.32) * (1 - tuckArms * 0.65);

      this.leftArm.shoulder.rotation.set(lShX, 0, lShZ);
      this.leftArm.elbow.rotation.set(lElX, 0, 0);
      this.rightArm.shoulder.rotation.set(rShX, 0, rShZ);
      this.rightArm.elbow.rotation.set(rElX, 0, 0);
    } else {
      this.bodyPivot.position.x = 0;

      // 1. Dynamic lower-body carving lean, deep knee angulation & crisp ski edge roll
      const carveRoll = -this._lean * (0.48 + this._slideBlend * 0.18);
      this.bodyPivot.rotation.z = carveRoll;
      if (this._grabBlend > 0.001) {
        this.skisGroup.position.set(0, this._grabBlend * 0.24, 0);
        this.skisGroup.rotation.set(
          this._grabBlend * 0.24,
          this._slideBlend * (this._lean >= 0 ? -0.78 : 0.78),
          this._grabBlend * 0.16
        );
      } else {
        this.skisGroup.position.set(0, 0, 0);
        this.skisGroup.rotation.set(0, this._slideBlend * (this._lean >= 0 ? -0.78 : 0.78), 0);
      }
      this.leftSki.rotation.set(0, 0, -this._lean * 0.62);
      this.rightSki.rotation.set(0, 0, -this._lean * 0.62);

      // Deeper athletic crouch (even while cruising; ultra-compact in W tuck & midair grab)
      const crouch =
        0.20 +
        this._tuckBlend * 0.26 +
        this._slideBlend * 0.10 +
        absLean * 0.12 -
        this._compress +
        this._grabBlend * 0.12;
      this.hips.position.y = 0.84 - crouch;

      const kneeBend =
        0.88 +
        this._tuckBlend * 0.58 +
        this._airBlend * 0.30 +
        absLean * 0.22 +
        Math.max(0, -this._compress) * 1.4 +
        this._grabBlend * 0.88;
      this.leftLeg.hip.rotation.set(-kneeBend * 0.58, 0, -this._lean * 0.24);
      this.leftLeg.knee.rotation.x = kneeBend * 1.05;
      this.rightLeg.hip.rotation.set(-kneeBend * 0.58, 0, -this._lean * 0.24);
      this.rightLeg.knee.rotation.x = kneeBend * 1.05;

      // 2. Forward downhill torso + subtle upper-body counter-rotation facing down the fall line
      const torsoX = -(
        0.68 +
        this._tuckBlend * 0.42 +
        this._slideBlend * 0.05 -
        this._airBlend * 0.22 +
        this._grabBlend * 0.42
      );
      this.torsoPivot.rotation.x = torsoX;
      this.torsoPivot.rotation.y =
        this._lean * 0.30 -
        this._slideBlend * (this._lean >= 0 ? -0.35 : 0.35) +
        this._grabBlend * 0.28;
      this.torsoPivot.rotation.z = this._lean * 0.24 - this._grabBlend * 0.14; // Counter-level shoulders toward horizon
      this.headPivot.rotation.x = Math.min(1.05, -torsoX * 0.88);
      this.headPivot.rotation.y = -this.torsoPivot.rotation.y * 0.45;

      // 3. Arms & Poles — ZERO skyward V-poles!
      // Right-hand rule reminder:
      //  - Forearm (0,-1,0) bends FORWARD (-Z) with POSITIVE elbow.rotation.x
      //  - Pole shaft (0,0,+1) tilts BACKWARD-AND-DOWN (-Y, +Z) when cumulative X rotation is POSITIVE (> 0)
      const plantTap = Math.sin(this._plantPhase) * 0.12;
      const baseShoulderX = 0.28 + this._tuckBlend * 0.42 - this._airBlend * 0.24;
      const baseElbowX = 0.85 + this._tuckBlend * 0.35 - this._airBlend * 0.25;
      const baseSpread = 0.26 - this._tuckBlend * 0.14 + this._airBlend * 0.36 + this._slideBlend * 0.18;

      // Left arm (inside pole plant on left turn, balance arm on right turn, wide style arm on Grab)
      const lPlant = this._leftPlant * (1 - this._tuckBlend * 0.72);
      const lBalance = this._rightPlant;
      const lShoulderX = baseShoulderX + lPlant * (0.62 + plantTap) - lBalance * 0.10 - this._grabBlend * 0.22;
      const lElbowX = baseElbowX - lPlant * 0.38 - lBalance * 0.20 - this._grabBlend * 0.28;
      const lShoulderZ = -(baseSpread - lPlant * 0.12 + lBalance * 0.56 + this._grabBlend * 0.82);
      // Desired cumulative pole pitch: low & tucked back-down (+0.48..+0.58), plunging down (+1.22) on pole plant!
      const lDesiredPoleWorldX = (0.56 - this._tuckBlend * 0.10) + lPlant * (0.68 + plantTap * 0.4) + lBalance * 0.22 + this._grabBlend * 0.18;
      const lPoleX = lDesiredPoleWorldX - (torsoX + lShoulderX + lElbowX);
      this.leftArm.shoulder.rotation.set(lShoulderX, 0, lShoulderZ);
      this.leftArm.elbow.rotation.set(lElbowX, 0, 0);
      this.leftArm.pole.rotation.set(lPoleX, 0, 0.08 * (1 - lPlant));

      // Right arm (inside pole plant on right turn, reaches down-forward to grab ski edge during Grab)
      const rPlant = this._rightPlant * (1 - this._tuckBlend * 0.72);
      const rBalance = this._leftPlant;
      const rShoulderX = baseShoulderX + rPlant * (0.62 + plantTap) - rBalance * 0.10 + this._grabBlend * 1.18;
      const rElbowX = baseElbowX - rPlant * 0.38 - rBalance * 0.20 - this._grabBlend * 0.42;
      const rShoulderZ = baseSpread - rPlant * 0.12 + rBalance * 0.56 - this._grabBlend * 0.32;
      const rDesiredPoleWorldX = (0.56 - this._tuckBlend * 0.10) + rPlant * (0.68 + plantTap * 0.4) + rBalance * 0.22 + this._grabBlend * 0.35;
      const rPoleX = rDesiredPoleWorldX - (torsoX + rShoulderX + rElbowX);
      this.rightArm.shoulder.rotation.set(rShoulderX, 0, rShoulderZ);
      this.rightArm.elbow.rotation.set(rElbowX, 0, 0);
      this.rightArm.pole.rotation.set(rPoleX, 0, -0.08 * (1 - rPlant));
    }

    // ===== Update FPV Rig (Ski Tips + Gloves/Cuffs/Poles) =====
    if (this.fpvRig.visible) {
      const bob = state.grounded
        ? Math.sin(this._time * (6 + state.speed * 0.35)) * 0.012 * Math.min(state.speedKmh / 90, 1)
        : 0;
      const airLift = this._airBlend * 0.14;
      const tuckDrop = this._tuckBlend * 0.09;
      const compOffset = this._compress * 0.16;

      this.fpvLeftSki.position.set(
        -0.21 - this._lean * 0.06,
        -0.66 + airLift * 0.6 - tuckDrop * 0.5 + compOffset * 0.55 + bob,
        -0.96
      );
      this.fpvRightSki.position.set(
        0.21 - this._lean * 0.06,
        -0.66 + airLift * 0.6 - tuckDrop * 0.5 + compOffset * 0.55 - bob,
        -0.96
      );
      const skiYaw = this._slideBlend * (this._lean >= 0 ? -0.52 : 0.52);
      const skiPitch = 0.09 + this._airBlend * 0.15;
      this.fpvLeftSki.rotation.set(skiPitch, skiYaw, -this._lean * 0.32);
      this.fpvRightSki.rotation.set(skiPitch, skiYaw, -this._lean * 0.32);

      const pY = -0.34 - this._tuckBlend * 0.18 + this._airBlend * 0.05 + compOffset * 0.45;
      const pZ = -0.68 + this._tuckBlend * 0.18;
      this.fpvLeftPole.position.set(-0.52 - this._airBlend * 0.06, pY, pZ);
      this.fpvRightPole.position.set(0.52 + this._airBlend * 0.06, pY, pZ);
      this.fpvLeftPole.rotation.set(0.48 - this._tuckBlend * 0.36 + this._airBlend * 0.18, 0.22, -0.38 + this._tuckBlend * 0.14);
      this.fpvRightPole.rotation.set(0.48 - this._tuckBlend * 0.36 + this._airBlend * 0.18, -0.22, 0.38 - this._tuckBlend * 0.14);
    }
  }
}
