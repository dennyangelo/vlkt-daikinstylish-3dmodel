import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AC_DIMS,
  CINEMA_LOOP_DURATION_SEC,
  computeAcFinishPalette,
  computeCinematicSequenceFrame,
  computeColorLuminance,
  computeDischargeAperture,
  computeFanAngularVelocity,
  computeFrontPanelDecalPlacement,
  computeIdleShowcaseCamera,
  computePanelPose,
  computeStickerDimensions,
  computeStudioLightingForColor,
  computeTargetLouverPitch,
  computeVinylStickerGeometryLayout,
  computeVinylStickerPbr,
  computeWindCurvePoints,
  createInitialSimState,
  DEFAULT_LOGO_TRANSFORM,
  DEFAULT_STICKER_STYLE,
  DEFAULT_STICKER_TRANSFORM,
  stepAcSimulation,
} from './acKinematics';
import { parsePersistedCustomization } from '../utils/stickerPersistence';

test('closed panel pose stays completely flush with zero aperture and zero glow', () => {
  const pose = computePanelPose(0, 0.9, 0);
  const aperture = computeDischargeAperture(pose, 0);
  assert.equal(pose.frontCoverTiltRad, 0);
  assert.equal(pose.frontCoverOffsetZ, 0);
  assert.equal(pose.frontCoverOffsetY, 0);
  assert.equal(pose.louverAngleRad, 0);
  assert.equal(pose.interiorGlow, 0);
  assert.equal(aperture.apertureFactor, 0);
});

test('fully open Daikin Stylish keeps front panel fixed and opens only the bottom Coanda flap', () => {
  const pose = computePanelPose(1, 0.94, 1.0);
  assert.equal(pose.frontCoverTiltRad, 0, 'real Daikin Stylish front panel stays flush during operation');
  assert.equal(pose.frontCoverOffsetZ, 0, 'real Daikin Stylish front panel does not pop outward');
  assert.equal(pose.frontCoverOffsetY, 0, 'real Daikin Stylish front panel does not lift upward');
  assert.ok(pose.louverAngleRad > 0.85, 'bottom Coanda louver should open downward to target angle');
  assert.ok(pose.interiorGlow > 0.15, 'subtle warm discharge tint should appear when open');
});

test('airflow launch tangent physically matches the opened Coanda flap angle at partial and full openings', () => {
  for (const openAmt of [0.25, 0.6, 1.0]) {
    for (const pitch of [0.34, 0.94]) {
      const pose = computePanelPose(openAmt, pitch, 1.0);
      const aperture = computeDischargeAperture(pose, openAmt);
      const pts = computeWindCurvePoints(4, 9, openAmt, pitch, 1.0, 0.8);

      // Origin must stay above the opened flap tip so wind never clips downward through the flap
      assert.ok(
        aperture.originY > aperture.flapTipY,
        `originY (${aperture.originY}) must clear flapTipY (${aperture.flapTipY}) at open=${openAmt}`,
      );

      // Initial launch segment direction must match the physical Coanda flap angle closely
      const dy = pts[1].y - pts[0].y;
      const dz = pts[1].z - pts[0].z;
      const launchAngle = Math.atan2(-dy, dz);
      assert.ok(
        Math.abs(launchAngle - pose.louverAngleRad) < 0.08,
        `launch angle (${launchAngle.toFixed(3)}) must track flap angle (${pose.louverAngleRad.toFixed(3)}) at open=${openAmt}`,
      );
    }
  }
});

test('wind curve points project strictly forward out of the outlet without wall clipping', () => {
  const pts = computeWindCurvePoints(4, 9, 1.0, 0.72, 1.0, 1.5);
  assert.equal(pts.length, 10);
  for (let i = 1; i < pts.length; i++) {
    assert.ok(
      pts[i].z > pts[i - 1].z,
      `wind curve point ${i} should advance strictly in +Z (got ${pts[i].z} <= ${pts[i - 1].z})`,
    );
  }
  assert.ok(pts[pts.length - 1].z > AC_DIMS.louverHingeZ + 1.2, 'airflow should project clearly into the room');
  assert.ok(pts[pts.length - 1].y < pts[0].y, 'airflow should sweep downward from wall-mounted unit');
});

test('simulation opens smoothly at a realistic motorized pace and ramps up wind strength', () => {
  let state = createInitialSimState(0);
  const target = {
    isOpen: true,
    targetOpenAmount: 1,
    intensity: 'turbo' as const,
    airflowMode: 'omlaag' as const,
  };

  // After 1 second, motorized opening must still be gliding smoothly (never snapping)
  for (let i = 0; i < 60; i++) {
    state = stepAcSimulation(state, target, 1 / 60);
  }
  assert.ok(state.openAmount > 0.2 && state.openAmount < 0.55, `1s open should glide calmly, got ${state.openAmount}`);

  // After 4.5 seconds total, fully open with turbo airflow
  for (let i = 0; i < 210; i++) {
    state = stepAcSimulation(state, target, 1 / 60);
  }

  assert.ok(state.openAmount > 0.98, `expected openAmount > 0.98, got ${state.openAmount}`);
  assert.ok(state.windStrength > 1.38, `expected turbo windStrength > 1.38, got ${state.windStrength}`);
  assert.ok(state.fanAngleRad >= 0 && state.fanAngleRad < Math.PI * 2);
});

test('closing simulation glides shut slowly and gently zeros wind strength', () => {
  let state = createInitialSimState(1);
  state.windStrength = 1.2;

  const target = {
    isOpen: false,
    targetOpenAmount: 0,
    intensity: 'normaal' as const,
    airflowMode: 'recht' as const,
  };

  // After 1 second of closing, panel must still be gradually shutting (~73% open)
  for (let i = 0; i < 60; i++) {
    state = stepAcSimulation(state, target, 1 / 60);
  }
  assert.ok(
    state.openAmount > 0.55 && state.openAmount < 0.85,
    `expected slow smooth closing at 1s, got ${state.openAmount}`,
  );

  // After 5.5 seconds total, seated cleanly flush with zero wind
  for (let i = 0; i < 270; i++) {
    state = stepAcSimulation(state, target, 1 / 60);
  }

  assert.ok(state.openAmount < 0.02, `expected closed openAmount < 0.02, got ${state.openAmount}`);
  assert.ok(state.windStrength < 0.03, `expected closed windStrength < 0.03, got ${state.windStrength}`);
  assert.equal(computeFanAngularVelocity(0, 'turbo'), 0);
});

test('swing airflow mode oscillates calmly within safe bounds over a realistic slow cycle', () => {
  const minPitch = computeTargetLouverPitch('swing', -Math.PI / 2);
  const maxPitch = computeTargetLouverPitch('swing', Math.PI / 2);
  assert.ok(minPitch >= 0.3 && minPitch <= 0.4);
  assert.ok(maxPitch >= 0.9 && maxPitch <= 1.05);
  assert.ok(maxPitch > minPitch + 0.5);

  let state = createInitialSimState(1);
  const target = {
    isOpen: true,
    targetOpenAmount: 1,
    intensity: 'normaal' as const,
    airflowMode: 'swing' as const,
  };
  for (let i = 0; i < 120; i++) {
    state = stepAcSimulation(state, target, 1 / 60);
  }
  // Over 2 seconds, swing phase should advance gently (~0.76 rad, >12s full cycle)
  assert.ok(
    state.swingPhase > 0.5 && state.swingPhase < 1.0,
    `expected calm swing phase over 2s, got ${state.swingPhase}`,
  );
});

test('sticker dimensions fit proportionally inside bounds above Daikin logo', () => {
  const wide = computeStickerDimensions(1600, 400, 0.56, 0.36);
  assert.equal(wide.width, 0.56);
  assert.ok(Math.abs(wide.height - 0.14) < 1e-6);

  const tall = computeStickerDimensions(400, 800, 0.56, 0.36);
  assert.equal(tall.height, 0.36);
  assert.ok(Math.abs(tall.width - 0.18) < 1e-6);

  const invalid = computeStickerDimensions(0, -10, 0.56, 0.36);
  assert.ok(invalid.width > 0 && invalid.height > 0);
});

test('custom logo placement stays safely within curved front panel bounds and scales smoothly', () => {
  const base = { width: 0.35, height: 0.088 };
  const def = computeFrontPanelDecalPlacement(base, DEFAULT_LOGO_TRANSFORM, 3.2, 0.92, 0.0685);
  assert.ok(def.x < -1.0, 'default Daikin logo should sit near bottom-left');
  assert.ok(def.y < -0.7, 'default Daikin logo should sit near bottom edge');
  assert.ok(def.rotY < 0, 'left side of convex curved panel angles slightly outward toward -X');

  const centered = computeFrontPanelDecalPlacement(
    base,
    { xPct: 50, yPct: 50, scale: 1.6 },
    3.2,
    0.92,
    0.0685,
  );
  assert.ok(Math.abs(centered.x) < 1e-4, '50% X should center horizontally');
  assert.ok(Math.abs(centered.rotY) < 1e-4, 'center of curved panel has zero yaw tilt');
  assert.ok(centered.width > def.width * 1.4, 'scale > 1 should enlarge logo');

  const rightTop = computeFrontPanelDecalPlacement(
    base,
    { xPct: 100, yPct: 100, scale: 1.2 },
    3.2,
    0.92,
    0.0685,
  );
  assert.ok(rightTop.x + rightTop.width / 2 < 1.6, 'logo must stay inside right edge of panel');
  assert.ok(rightTop.y + rightTop.height / 2 < 0, 'logo must stay below upper seam of panel');
});

test('AC finish palette and studio lighting adapt realistically for white polymer, deep matte black, and custom colors', () => {
  const black = computeAcFinishPalette('#101217');
  assert.equal(black.isLight, false);
  assert.ok(computeColorLuminance(black.shellHex) < 0.1, 'Matzwart must stay deep obsidian black');
  assert.ok(black.sheen <= 0.18, 'Matzwart sheen stays restrained so blacks do not wash out');

  const white = computeAcFinishPalette('#f0f0ee');
  assert.equal(white.isLight, true);
  assert.equal(white.metalness, 0, 'White ABS polymer must have zero metalness for authentic shading');
  assert.ok(white.clearcoat >= 0.18, 'White ABS polymer should carry subtle satin clearcoat rolloff');
  const whiteAlb = computeColorLuminance(white.shellHex);
  assert.ok(whiteAlb >= 0.72 && whiteAlb <= 0.85, `White PBR albedo should leave highlight headroom (got ${whiteAlb.toFixed(2)})`);

  const darkRig = computeStudioLightingForColor('#101217');
  const lightRig = computeStudioLightingForColor('#f0f0ee');
  assert.ok(lightRig.rimIntensity < darkRig.rimIntensity * 0.25, 'White finish must restrain rim intensity to prevent blown-out edges');
  assert.ok(lightRig.hemiIntensity <= 0.25, 'White finish keeps low hemisphere ambient so curved bevels show real 3D shadow contrast');
  assert.ok(lightRig.studioSpotIntensity > 4, 'White finish enables localized studio spotlight for authentic spatial gradient rolloff');
  assert.equal(darkRig.studioSpotIntensity, 0, 'Matzwart keeps studio spotlight off to preserve deep obsidian contrast');
  assert.ok(lightRig.warmGlowScale < 0.6, 'White finish scales warm orange bounce light so louvers stay sculptural');

  const customSage = computeAcFinishPalette('#2f5d50');
  assert.equal(customSage.shellHex, '#2f5d50');
  assert.equal(customSage.isLight, false);
});

test('default logo and sticker hug the left edge cleanly without overlap', () => {
  const usableW = AC_DIMS.width - 0.086 * 1.45;
  const panelH = 0.949;
  const logoBase = { width: 0.28, height: 0.066 };
  const logoPos = computeFrontPanelDecalPlacement(logoBase, DEFAULT_LOGO_TRANSFORM, usableW, panelH, 0.378);
  const logoTop = logoPos.y + logoPos.height / 2;
  const logoLeft = logoPos.x - logoPos.width / 2;

  assert.ok(
    logoLeft > -1.46 && logoLeft < -1.32,
    `Daikin logo should sit cleanly inset right of the left rounded corner, got ${logoLeft.toFixed(3)}`,
  );

  for (const [imgW, imgH] of [
    [1200, 400],
    [800, 800],
    [400, 800],
  ]) {
    const stickerBounds = computeStickerDimensions(imgW, imgH, 0.56, 0.34);
    const stickerPos = computeFrontPanelDecalPlacement(
      stickerBounds,
      DEFAULT_STICKER_TRANSFORM,
      usableW,
      panelH,
      0.378,
    );
    const stickerBottom = stickerPos.y - stickerPos.height / 2;
    const stickerLeft = stickerPos.x - stickerPos.width / 2;

    assert.ok(
      stickerBottom > logoTop + 0.025,
      `sticker bottom (${stickerBottom.toFixed(3)}) must clear Daikin logo top (${logoTop.toFixed(3)}) for ${imgW}x${imgH}`,
    );
    assert.ok(
      Math.abs(stickerLeft - logoLeft) < 0.02,
      `sticker left edge (${stickerLeft.toFixed(3)}) should align strictly with Daikin logo left (${logoLeft.toFixed(3)})`,
    );
  }
});

test('idle showcase camera smoothly pans from left to right centered on the logo/sticker focal point', () => {
  const focus = { x: -1.18, y: 0.35, z: 0.38 };
  const leftPose = computeIdleShowcaseCamera(0, focus, true);
  const midPose = computeIdleShowcaseCamera(Math.PI / (2 * 0.35), focus, true);
  const rightPose = computeIdleShowcaseCamera(Math.PI / 0.35, focus, true);

  assert.ok(leftPose.position.x < midPose.position.x - 1.2, 'starts clearly on the left side');
  assert.ok(rightPose.position.x > midPose.position.x + 1.2, 'pans smoothly across to the right side');
  assert.ok(leftPose.position.z > 2.5 && rightPose.position.z > 2.5, 'stays well in front of studio wall');
  assert.ok(leftPose.target.x < -0.5, 'target stays centered toward the logo/sticker zone');
});

test('cinematic landing-page loop glides continuously with zero hard cuts, zero black fades, and seamless 36s wrap', () => {
  const focus = { x: -1.18, y: 0.35, z: 0.38 };
  const sampleTimes = [0.5, 9.5, 18.5, 27.5];
  const frames = sampleTimes.map((t) => computeCinematicSequenceFrame(t, focus, false));

  assert.deepEqual(
    frames.map((f) => f.shotId),
    ['hero-left', 'shoulder-glide', 'front-sweep', 'upper-right-arc'],
  );

  // Verify smooth continuous motion across the entire 36s loop (zero teleports, zero black fade flashes)
  let prev = computeCinematicSequenceFrame(0, focus, true);
  for (let t = 0.25; t <= CINEMA_LOOP_DURATION_SEC; t += 0.25) {
    const f = computeCinematicSequenceFrame(t, focus, true);
    assert.ok(f.position.z >= 2.35, `camera stays well in front of studio wall at t=${t}, got z=${f.position.z}`);
    assert.ok(f.fov >= 29 && f.fov <= 35, `FOV stays refined and calm (29..35 deg), got ${f.fov}`);
    assert.ok(Math.abs(f.rollRad) <= 0.015, `gimbal roll stays ultra-subtle, got ${f.rollRad}`);
    assert.equal(f.cutFadeBlack, 0, 'landing-page cinema loop must never flash black');

    const stepDist = Math.hypot(
      f.position.x - prev.position.x,
      f.position.y - prev.position.y,
      f.position.z - prev.position.z,
    );
    assert.ok(stepDist < 0.32, `camera must glide smoothly without hard cuts at t=${t}, got step=${stepDist.toFixed(3)}`);
    prev = f;
  }

  // Seamless periodic loop closure between t=0 and t=CINEMA_LOOP_DURATION_SEC
  const startF = computeCinematicSequenceFrame(0, focus, false);
  const endF = computeCinematicSequenceFrame(CINEMA_LOOP_DURATION_SEC - 0.01, focus, false);
  const wrapGap = Math.hypot(
    startF.position.x - endF.position.x,
    startF.position.y - endF.position.y,
    startF.position.z - endF.position.z,
  );
  assert.ok(wrapGap < 0.05, `36s loop must wrap seamlessly back to start, got gap=${wrapGap.toFixed(4)}`);
});

test('vinyl sticker layout and PBR specs adapt cleanly to corner radius, border thickness, and finish', () => {
  const mat = computeVinylStickerPbr('mat', false);
  const satijn = computeVinylStickerPbr('satijn', false);
  const glans = computeVinylStickerPbr('glans', false);

  assert.ok(mat.roughness > satijn.roughness && satijn.roughness > glans.roughness, 'roughness decreases Mat -> Satijn -> Glans');
  assert.ok(mat.clearcoat < satijn.clearcoat && satijn.clearcoat < glans.clearcoat, 'clearcoat increases Mat -> Satijn -> Glans');

  const borderless = computeVinylStickerGeometryLayout(1200, 800, {
    ...DEFAULT_STICKER_STYLE,
    cornerRadiusPct: 0,
    borderWidthPct: 0,
  });
  assert.equal(borderless.outerRadius, 0, '0% corner radius produces sharp corners');
  assert.equal(borderless.strokePx, 0, '0% border width removes stroke completely');
  assert.equal(borderless.innerW, borderless.drawW);

  const thickRounded = computeVinylStickerGeometryLayout(1200, 800, {
    ...DEFAULT_STICKER_STYLE,
    cornerRadiusPct: 50,
    borderWidthPct: 100,
  });
  assert.ok(thickRounded.outerRadius >= Math.floor(thickRounded.drawH / 2) - 1, '50% corner radius creates full capsule curve');
  assert.ok(thickRounded.strokePx > 40, '100% border creates prominent die-cut vinyl border');
  assert.ok(thickRounded.innerW > 0 && thickRounded.innerH > 0, 'inner graphic bounds remain strictly positive');
  assert.equal(thickRounded.innerRadius, Math.max(0, thickRounded.outerRadius - thickRounded.strokePx));
  assert.equal(DEFAULT_STICKER_STYLE.finish, 'glans', 'default vinyl sticker finish should be Glans');
});

test('sticker persistence defaults to active glossy sticker and restores custom user uploads cleanly', () => {
  const fresh = parsePersistedCustomization(null);
  assert.equal(fresh.stickerMode, 'default', 'fresh session starts with glossy vinyl sticker active');
  assert.equal(fresh.stickerStyle.finish, 'glans');

  const saved = parsePersistedCustomization(
    JSON.stringify({
      stickerMode: 'custom',
      customStickerDataUrl: 'data:image/png;base64,AAAA',
      customStickerName: 'mijn-sticker.png',
      stickerTransform: { xPct: 12, yPct: 30, scale: 1.4 },
      stickerStyle: { cornerRadiusPct: 24, borderWidthPct: 20, borderColor: '#f97316', finish: 'glans' },
      acColor: '#f0f0ee',
    }),
  );
  assert.equal(saved.stickerMode, 'custom');
  assert.equal(saved.customStickerName, 'mijn-sticker.png');
  assert.equal(saved.stickerTransform.scale, 1.4);
  assert.equal(saved.stickerStyle.borderColor, '#f97316');
  assert.equal(saved.acColor, '#f0f0ee');

  // Guard against corrupted or missing image payload in custom mode
  const recovered = parsePersistedCustomization(JSON.stringify({ stickerMode: 'custom', customStickerDataUrl: 'invalid' }));
  assert.equal(recovered.stickerMode, 'default');
  assert.equal(recovered.customStickerDataUrl, null);
});
