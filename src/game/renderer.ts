import {
  ARMORY_ITEMS,
  HORIZON_Y,
  LOGICAL_HEIGHT,
  PALETTE,
  PICKUP_LABELS,
  RARITY_COLORS,
  TANK_INTERACT_RADIUS,
  UNIT_STATS,
  WORLD_WIDTH,
  getRoadCenterY,
  getRoadHalfWidth,
  toRoman,
} from './constants';
import type {
  BarracksState,
  CallInBeacon,
  CampState,
  CorpseProp,
  FloatingText,
  GroundDecal,
  Particle,
  PickupEntity,
  PickupRarity,
  PlayerState,
  ProjectileEntity,
  RenderState,
  SceneryProp,
  SoldierEntity,
  TankEntity,
  WeaponId,
} from './types';

export type { RenderState } from './types';

interface DrawableItem {
  sortY: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

export class GameRenderer {
  public render(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { viewW, viewH, cameraX, shakeX, shakeY } = state;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Sky + Drifting Clouds + Parallax Hills
    this.drawSkyAndHills(ctx, state);

    // World space transform
    ctx.save();
    ctx.translate(Math.round(-cameraX + shakeX), Math.round(shakeY));

    // 2. Ground meadow + winding dirt road
    this.drawMeadowAndRoad(ctx, cameraX, viewW, viewH, state.worldWidth);

    // 3. Ground decals (scorch craters, tank tracks, stuck arrows)
    this.drawDecals(ctx, state.decals, cameraX, viewW);

    // 4. Ground scenery (grass tufts, rocks, pebbles, dirt patches)
    this.drawScenery(ctx, state.scenery, cameraX, viewW);

    // 4b. Call-In drop zone tactical target rings on the road
    this.drawBeaconRings(ctx, state.beacons, cameraX, viewW, state.time);

    // 5. Collect depth-sorted 2.5D entities (Y-sorted)
    const drawables: DrawableItem[] = [];

    // Historical Conquered Allied Outposts behind the front
    for (const b of state.conqueredBases) {
      if (b.x + 260 > cameraX && b.x - 240 < cameraX + viewW) {
        drawables.push({
          sortY: b.y + 40,
          draw: (c) =>
            this.drawAlliedCamp(
              c,
              { x: b.x, y: b.y, hp: 1, ghostHp: 1, maxHp: 1, hitFlash: 0, flagPhase: 0 },
              state.time,
              b.name,
              false
            ),
        });
      }
    }

    // Active Allied Camp / Forward Command Post
    if (state.alliedCamp.x + 260 > cameraX && state.alliedCamp.x - 240 < cameraX + viewW) {
      drawables.push({
        sortY: state.alliedCamp.y + 40,
        draw: (c) =>
          this.drawAlliedCamp(
            c,
            state.alliedCamp,
            state.time,
            state.sector > 1 ? `ALLIED OUTPOST ${toRoman(state.sector - 1)}` : 'ALLIED CAMP',
            true
          ),
      });
    }

    // Active Enemy Barracks
    if (state.enemyBarracks) {
      const eb = state.enemyBarracks;
      if (eb.x + 260 > cameraX && eb.x - 260 < cameraX + viewW) {
        drawables.push({
          sortY: eb.y + 35,
          draw: (c) => this.drawEnemyCamp(c, eb, state.time),
        });
      }
    }

    // Corpses / defeated props
    for (const corpse of state.corpses) {
      if (corpse.x < cameraX - 100 || corpse.x > cameraX + viewW + 100) continue;
      drawables.push({
        sortY: corpse.y - 4,
        draw: (c) => this.drawCorpse(c, corpse),
      });
    }

    // Call-In Drop Zone Flares & Vertical Signal Beams
    for (const beacon of state.beacons) {
      if (beacon.x < cameraX - 160 || beacon.x > cameraX + viewW + 160) continue;
      drawables.push({
        sortY: beacon.y + 1,
        draw: (c) => this.drawBeaconFlare(c, beacon, state.time),
      });
    }

    // Supply Crates / Pickups
    const isTouchMode = !state.showCrosshair && state.touchReticle !== null;
    for (const p of state.pickups) {
      if (p.x < cameraX - 120 || p.x > cameraX + viewW + 120) continue;
      const isSwapCandidate = state.swapCandidateId === p.id;
      drawables.push({
        sortY: p.y,
        draw: (c) => this.drawPickup(c, p, state.time, isSwapCandidate, isTouchMode),
      });
    }

    // Tanks
    for (const tank of state.tanks) {
      if (tank.x < cameraX - 180 || tank.x > cameraX + viewW + 180) continue;
      const outOfAmmo = tank.shells <= 0 && tank.mgAmmo <= 0;
      const nearPlayer =
        state.player.alive &&
        state.player.inTankId === null &&
        !outOfAmmo &&
        tank.parachuteZ <= 2 &&
        Math.hypot(state.player.x - tank.x, state.player.y - tank.y) <= TANK_INTERACT_RADIUS;
      drawables.push({
        sortY: tank.y + 4,
        draw: (c) => this.drawTank(c, tank, state.time, nearPlayer),
      });
    }

    // Soldiers (Allies & Enemies)
    for (const s of state.soldiers) {
      if (s.x < cameraX - 120 || s.x > cameraX + viewW + 120) continue;
      drawables.push({
        sortY: s.y,
        draw: (c) => this.drawSoldier(c, s, state.time),
      });
    }

    // Player (when on foot)
    if (state.player.alive && state.player.inTankId === null) {
      drawables.push({
        sortY: state.player.y + 1,
        draw: (c) => this.drawPlayer(c, state.player, state.time),
      });
    }

    // Sort back-to-front by Y
    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawables) {
      item.draw(ctx);
    }

    // 6. Tactical aim guide, lock-on reticle & live grenade blast ring
    this.drawAimGuide(ctx, state);
    if (state.grenadePreview) {
      this.drawGrenadePreview(ctx, state);
    }

    // 7. Projectiles (bullets, tracers, arrows, grenades, rockets, tank shells)
    this.drawProjectiles(ctx, state.projectiles, cameraX, viewW, state.time);

    // 7. Particles (explosions, smoke, muzzle flashes, shell casings, wood splinters, slashes)
    this.drawParticles(ctx, state.particles, cameraX, viewW);

    // 8. World-space floating score/callout text
    this.drawFloatingTexts(ctx, state.floatingTexts);

    ctx.restore(); // end world transform

    // 9. Offscreen indicators (for parachuting crates, uncrewed tank, or Boss incoming)
    this.drawOffscreenIndicators(ctx, state);

    // 10. Crisp Golden Aiming Crosshair / Touch-to-Shoot Reticle
    if (state.showCrosshair) {
      this.drawCrosshair(ctx, state.mouseScreenX, state.mouseScreenY, state.recoilBloom, state.player.inTankId !== null);
    } else if (state.touchReticle) {
      this.drawTouchReticle(
        ctx,
        state.touchReticle.x,
        state.touchReticle.y,
        state.touchReticle.firing,
        state.touchReticle.inTank,
        state.recoilBloom,
        state.time
      );
    }

    ctx.restore();
  }

  private drawSkyAndHills(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { viewW, cameraX } = state;

    // Soft overcast painterly sky gradient matching reference artwork
    const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 35);
    skyGrad.addColorStop(0, '#b5cad7');
    skyGrad.addColorStop(0.52, '#d6e3ea');
    skyGrad.addColorStop(1, '#eef2f1');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, viewW, HORIZON_Y + 40);

    // Soft wispy painterly drifting clouds (no sharp arc-join artifacts!)
    for (const cl of state.clouds) {
      const span = viewW + 520;
      const sx = (((cl.x - cameraX * 0.08) % span) + span) % span - 260;
      this.drawCloud(ctx, sx, cl.y, cl.scale, cl.variant);
    }

    // Far misty blue-grey ridge (parallax 0.14)
    this.drawHillBand(ctx, viewW, cameraX * 0.14, HORIZON_Y - 46, 36, 0.0022, '#a7b6b2', 0.88);

    // Mid atmospheric sage-olive hills (parallax 0.28)
    this.drawHillBand(ctx, viewW, cameraX * 0.28, HORIZON_Y - 22, 28, 0.0031, '#92a18c', 0.96);

    // Near grassy rolling horizon ridge (parallax 0.50)
    this.drawHillBand(ctx, viewW, cameraX * 0.5, HORIZON_Y + 6, 19, 0.0044, '#7d8a66', 1.0, 'rgba(85, 96, 67, 0.55)');
  }

  private drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, variant: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const puffs: [number, number, number, number][] =
      variant % 2 === 0
        ? [
            [-68, 8, 56, 17],
            [-14, -4, 72, 22],
            [52, 6, 60, 18],
            [14, 12, 86, 16],
          ]
        : [
            [-58, 10, 52, 16],
            [6, -2, 68, 20],
            [64, 9, 48, 15],
            [-8, 13, 78, 15],
          ];

    // Soft cool overcast underside shadow
    ctx.fillStyle = 'rgba(176, 194, 206, 0.34)';
    for (const [px, py, rx, ry] of puffs) {
      ctx.beginPath();
      ctx.ellipse(px, py + 7, rx * 1.04, ry * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Painterly sunlit cream-white cloud body
    ctx.fillStyle = 'rgba(246, 250, 252, 0.62)';
    for (const [px, py, rx, ry] of puffs) {
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawHillBand(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    scrollX: number,
    baseY: number,
    amp: number,
    freq: number,
    fill: string,
    alpha: number,
    stroke?: string
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-10, LOGICAL_HEIGHT);
    const step = 24;
    for (let sx = -10; sx <= viewW + step; sx += step) {
      const wx = sx + scrollX;
      const y =
        baseY +
        Math.sin(wx * freq) * amp +
        Math.cos(wx * freq * 1.9 + 1.4) * (amp * 0.42) +
        Math.sin(wx * freq * 0.45) * (amp * 0.35);
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(viewW + 10, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMeadowAndRoad(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    viewW: number,
    viewH: number,
    worldWidth = WORLD_WIDTH
  ): void {
    const startX = Math.max(-40, Math.floor(cameraX / 32) * 32 - 64);
    const endX = Math.min(worldWidth + 60, cameraX + viewW + 96);
    const bottomY = Math.max(LOGICAL_HEIGHT, viewH) + 32;

    // Grass meadow gradient
    const grassGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, bottomY);
    grassGrad.addColorStop(0, '#858e67');
    grassGrad.addColorStop(0.22, PALETTE.grassBase);
    grassGrad.addColorStop(0.68, '#737c57');
    grassGrad.addColorStop(1, PALETTE.grassDark);
    ctx.fillStyle = grassGrad;
    ctx.fillRect(startX, HORIZON_Y + 8, endX - startX, bottomY - HORIZON_Y);

    // Subtle horizontal darker meadow contour bands for depth
    ctx.fillStyle = 'rgba(72, 80, 52, 0.14)';
    ctx.beginPath();
    ctx.moveTo(startX, 550);
    for (let x = startX; x <= endX; x += 64) {
      ctx.lineTo(x, 548 + Math.sin(x * 0.005) * 16);
    }
    ctx.lineTo(endX, bottomY);
    ctx.lineTo(startX, bottomY);
    ctx.closePath();
    ctx.fill();

    // Winding dirt road — layered organic hand-drawn ribbon
    const step = 28;
    const drawRoadRibbon = (
      widthScale: number,
      yOffset: number,
      fillStyle: string,
      strokeStyle?: string,
      lineWidth = 2
    ) => {
      ctx.beginPath();
      let first = true;
      for (let x = startX; x <= endX; x += step) {
        const cy = getRoadCenterY(x) + yOffset;
        const hw = getRoadHalfWidth(x) * widthScale + Math.sin(x * 0.023) * 4.5;
        if (first) {
          ctx.moveTo(x, cy - hw);
          first = false;
        } else {
          ctx.lineTo(x, cy - hw);
        }
      }
      for (let x = endX; x >= startX; x -= step) {
        const cy = getRoadCenterY(x) + yOffset;
        const hw = getRoadHalfWidth(x) * widthScale + Math.cos(x * 0.019) * 5;
        ctx.lineTo(x, cy + hw);
      }
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      if (strokeStyle) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    };

    // Outer earthy shoulder
    drawRoadRibbon(1.09, 2, PALETTE.roadEdge, 'rgba(66, 52, 34, 0.55)', 2);
    // Main ochre dirt track
    drawRoadRibbon(0.95, 0, PALETTE.roadFill);
    // Inner worn warm center path
    drawRoadRibbon(0.56, -2, PALETTE.roadCenter);

    // Subtle hand-inked rut lines inside the dirt road (signature comic detail from image.png)
    ctx.strokeStyle = 'rgba(116, 91, 60, 0.42)';
    ctx.lineWidth = 1.6;
    for (const laneMul of [-0.42, 0.36]) {
      ctx.beginPath();
      for (let x = startX; x <= endX; x += 32) {
        const cy = getRoadCenterY(x) + getRoadHalfWidth(x) * laneMul + Math.sin(x * 0.016) * 5;
        if (x === startX) ctx.moveTo(x, cy);
        else ctx.lineTo(x, cy);
      }
      ctx.stroke();
    }
  }

  private drawDecals(ctx: CanvasRenderingContext2D, decals: GroundDecal[], cameraX: number, viewW: number): void {
    for (const d of decals) {
      if (d.x < cameraX - 120 || d.x > cameraX + viewW + 120) continue;
      const fade = Math.min(1, d.life / Math.min(4, d.maxLife * 0.35));
      ctx.save();
      ctx.globalAlpha = d.alpha * fade;
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);

      if (d.kind === 'crater') {
        ctx.scale(1, 0.55);
        // Outer dirt ejecta ring
        ctx.fillStyle = '#5a4630';
        ctx.beginPath();
        ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
        ctx.fill();
        // Dark blast scorch interior
        ctx.fillStyle = '#2b241d';
        ctx.beginPath();
        ctx.arc(0, 0, d.radius * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1b1713';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (d.kind === 'scorch') {
        ctx.scale(1, 0.55);
        ctx.fillStyle = '#2d2620';
        ctx.beginPath();
        ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'track') {
        ctx.fillStyle = 'rgba(62, 49, 34, 0.5)';
        ctx.fillRect(-5, -13, 10, 5);
        ctx.fillRect(-5, 8, 10, 5);
      } else if (d.kind === 'arrow_stuck') {
        ctx.strokeStyle = '#5c3c22';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-14, -7);
        ctx.stroke();
        // Feather fletch
        ctx.strokeStyle = '#e5e0d5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-12, -6);
        ctx.lineTo(-16, -9);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawScenery(ctx: CanvasRenderingContext2D, scenery: SceneryProp[], cameraX: number, viewW: number): void {
    for (const s of scenery) {
      if (s.x < cameraX - 80 || s.x > cameraX + viewW + 80) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.scale, s.scale);

      if (s.kind === 'dirt_patch') {
        ctx.fillStyle = 'rgba(136, 114, 82, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 9, 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === 'grass') {
        ctx.strokeStyle = '#485233';
        ctx.lineWidth = 1.6;
        const blades = s.variant % 2 === 0 ? [-7, -2, 3, 8] : [-5, 0, 6];
        for (let i = 0; i < blades.length; i++) {
          const bx = blades[i];
          const bh = 8 + ((i + s.variant) % 3) * 3.5;
          ctx.beginPath();
          ctx.moveTo(bx * 0.45, 0);
          ctx.quadraticCurveTo(bx * 0.8, -bh * 0.6, bx, -bh);
          ctx.stroke();
        }
      } else if (s.kind === 'rock') {
        // Soft ground shadow
        ctx.fillStyle = 'rgba(26, 30, 20, 0.28)';
        ctx.beginPath();
        ctx.ellipse(2, 4, 15, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Comic fieldstone
        ctx.fillStyle = s.variant % 2 === 0 ? '#918c7d' : '#858074';
        ctx.strokeStyle = '#332f28';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-13, 2);
        ctx.quadraticCurveTo(-12, -9, -1, -10);
        ctx.quadraticCurveTo(11, -10, 14, 1);
        ctx.quadraticCurveTo(12, 6, -2, 6);
        ctx.quadraticCurveTo(-12, 6, -13, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Top highlight facet
        ctx.fillStyle = 'rgba(222, 218, 205, 0.42)';
        ctx.beginPath();
        ctx.ellipse(-3, -5, 6, 2.8, -0.15, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === 'pebbles') {
        const coords = [
          [-10, 1, 3.2],
          [-3, -2, 2.4],
          [4, 2, 3.6],
          [11, -1, 2.2],
          [1, 5, 2.5],
        ];
        for (const [px, py, r] of coords) {
          ctx.fillStyle = '#a09884';
          ctx.strokeStyle = '#3c372f';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(px, py, r, r * 0.62, 0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  private drawBeaconRings(
    ctx: CanvasRenderingContext2D,
    beacons: CallInBeacon[],
    cameraX: number,
    viewW: number,
    time: number
  ): void {
    for (const beacon of beacons) {
      if (beacon.x < cameraX - 160 || beacon.x > cameraX + viewW + 160) continue;
      const fade =
        beacon.maxLife > 0 ? Math.min(1, beacon.life / Math.min(0.28, beacon.maxLife * 0.25)) : 1;
      if (fade <= 0.01) continue;

      const itemDef = ARMORY_ITEMS[beacon.itemId];
      const isVehicle = itemDef.superCategory === 'special_weapon';
      const baseR = isVehicle ? 64 : 38;
      const pulse = 1 + Math.sin(time * 9 + beacon.id) * 0.06;

      ctx.save();
      ctx.translate(beacon.x, beacon.y);
      ctx.scale(1, 0.46);

      // Soft translucent drop-zone disc on the dirt road
      ctx.fillStyle = this.hexToRgba(beacon.color, 0.16 * fade);
      ctx.beginPath();
      ctx.arc(0, 0, baseR * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Rotating dashed outer tactical target ellipse
      ctx.save();
      ctx.rotate(time * 1.35 + beacon.id);
      ctx.strokeStyle = `rgba(20, 22, 16, ${0.72 * fade})`;
      ctx.lineWidth = 4.6;
      ctx.setLineDash([11, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, baseR * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = beacon.color;
      ctx.globalAlpha = fade;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, baseR * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Secondary counter-rotating ring for heavy Armored Vehicle call-ins
      if (isVehicle) {
        ctx.save();
        ctx.rotate(-time * 0.95);
        ctx.strokeStyle = this.hexToRgba(beacon.color, 0.65 * fade);
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 0.7 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Glowing inner bullseye + crosshairs
      ctx.globalAlpha = fade;
      ctx.strokeStyle = 'rgba(20, 22, 16, 0.72)';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.arc(0, 0, 12 * pulse, 0, Math.PI * 2);
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.moveTo(0, -18);
      ctx.lineTo(0, 18);
      ctx.stroke();

      ctx.strokeStyle = '#fff7c2';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, 12 * pulse, 0, Math.PI * 2);
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.moveTo(0, -18);
      ctx.lineTo(0, 18);
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawBeaconFlare(ctx: CanvasRenderingContext2D, beacon: CallInBeacon, time: number): void {
    const fade =
      beacon.maxLife > 0 ? Math.min(1, beacon.life / Math.min(0.28, beacon.maxLife * 0.25)) : 1;
    if (fade <= 0.01) return;

    const itemDef = ARMORY_ITEMS[beacon.itemId];
    const beamH = itemDef.superCategory === 'special_weapon' ? 215 : 175;

    ctx.save();
    ctx.translate(beacon.x, beacon.y);

    // 1. Rising translucent vertical signal beam fade
    const outerGrad = ctx.createLinearGradient(0, 0, 0, -beamH);
    outerGrad.addColorStop(0, this.hexToRgba(beacon.color, 0.34 * fade));
    outerGrad.addColorStop(0.55, this.hexToRgba(beacon.color, 0.11 * fade));
    outerGrad.addColorStop(1, this.hexToRgba(beacon.color, 0));
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-24, -beamH);
    ctx.lineTo(24, -beamH);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();

    const coreGrad = ctx.createLinearGradient(0, 0, 0, -beamH * 0.8);
    coreGrad.addColorStop(0, `rgba(255, 252, 224, ${0.62 * fade})`);
    coreGrad.addColorStop(0.45, this.hexToRgba(beacon.color, 0.28 * fade));
    coreGrad.addColorStop(1, this.hexToRgba(beacon.color, 0));
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(-3.5, 0);
    ctx.lineTo(-6.5, -beamH * 0.8);
    ctx.lineTo(6.5, -beamH * 0.8);
    ctx.lineTo(3.5, 0);
    ctx.closePath();
    ctx.fill();

    // 2. Small tactical flare canister on the ground
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(18, 22, 14, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 2.5, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, 1);
    ctx.rotate(-0.26);
    ctx.fillStyle = '#484f45';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.8;
    this.roundRect(ctx, -4, -10, 8, 12, 2.5);
    ctx.fill();
    ctx.stroke();

    // Color-coded flare band
    ctx.fillStyle = beacon.color;
    ctx.fillRect(-3.2, -6, 6.4, 3.5);
    ctx.restore();

    // Flickering flare spark at nozzle
    const flicker = 0.85 + Math.sin(time * 30 + beacon.id * 2.3) * 0.22;
    ctx.fillStyle = this.hexToRgba(beacon.color, 0.72 * fade);
    ctx.beginPath();
    ctx.arc(2.2, -8.5, 7.2 * flicker, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fffde0';
    ctx.beginPath();
    ctx.arc(2.2, -8.5, 3.4 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // 3. Crisp outlined label `▼ ${beacon.label} INBOUND` above the flare
    const labelY = -44 + Math.sin(time * 7.5 + beacon.id) * 2.2;
    const text = `▼ ${beacon.label} INBOUND`;
    ctx.font = '900 10.5px "Trebuchet MS", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#141712';
    ctx.strokeText(text, 0, labelY);
    ctx.fillStyle = beacon.color;
    ctx.fillText(text, 0, labelY);

    ctx.restore();
  }

  private drawSandbag(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    flash: boolean,
    rot = 0
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = flash ? '#fff4cf' : '#cbb682';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.9;
    this.roundRect(ctx, -w / 2, -h / 2, w, h, h * 0.45);
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#a6905c';
      ctx.beginPath();
      ctx.ellipse(0, h * 0.2, w * 0.42, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 250, 235, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-w * 0.1, -h * 0.22, w * 0.28, h * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawHedgehog(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(20, 24, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const beams: [number, number, number, number][] = [
      [-14, 8, 14, -15],
      [14, 8, -14, -15],
      [-2, 10, 2, -18],
    ];
    for (const [x1, y1, x2, y2] of beams) {
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#5a616b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBrazier(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, seed = 0): void {
    ctx.save();
    ctx.translate(x, y);

    // Tripod legs & iron bowl
    ctx.fillStyle = '#38383d';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-7, 6);
    ctx.lineTo(-4, -8);
    ctx.lineTo(4, -8);
    ctx.lineTo(7, 6);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(10, -14);
    ctx.lineTo(7, -6);
    ctx.lineTo(-7, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm radial flame glow
    const flick = Math.sin(time * 14 + seed) * 2.2;
    const g = ctx.createRadialGradient(0, -18, 2, 0, -18, 24);
    g.addColorStop(0, 'rgba(255, 190, 55, 0.52)');
    g.addColorStop(1, 'rgba(255, 100, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -18, 24, 0, Math.PI * 2);
    ctx.fill();

    // Outer flame tongue
    ctx.fillStyle = '#ff6d1f';
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.quadraticCurveTo(-8, -26, flick * 0.6, -32 - Math.abs(flick));
    ctx.quadraticCurveTo(8, -26, 7, -14);
    ctx.closePath();
    ctx.fill();

    // Bright yellow core
    ctx.fillStyle = '#ffe15c';
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.quadraticCurveTo(-3, -22, flick * 0.4, -25);
    ctx.quadraticCurveTo(4, -22, 4, -14);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawBarricadeBanner(
    ctx: CanvasRenderingContext2D,
    poleX: number,
    poleTopY: number,
    poleH: number,
    faction: 'ally' | 'enemy',
    time: number,
    flagPhase: number,
    tilt: number,
    tattered: boolean
  ): void {
    const dir = faction === 'ally' ? 1 : -1;
    const w1 = Math.sin(time * 5.4 + flagPhase) * 5.2;
    const w2 = Math.cos(time * 6.7 + flagPhase) * 7;

    ctx.save();
    ctx.translate(poleX, poleTopY + poleH);
    ctx.rotate(tilt);
    ctx.translate(-poleX, -(poleTopY + poleH));

    // Waving cloth swallowtail banner
    ctx.fillStyle = faction === 'ally' ? PALETTE.allyBlue : PALETTE.enemyRed;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(poleX + dir * 3, poleTopY + 8);
    ctx.quadraticCurveTo(poleX + dir * 36, poleTopY + 17 + w1, poleX + dir * 72, poleTopY + 27 + w2);
    ctx.lineTo(poleX + dir * (tattered ? 44 : 50), poleTopY + 38 + w1 * 0.7);
    ctx.lineTo(poleX + dir * (tattered ? 58 : 68), poleTopY + 51 + w2 * 0.85);
    ctx.quadraticCurveTo(poleX + dir * 32, poleTopY + 46 + w1 * 0.5, poleX + dir * 3, poleTopY + 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Banner fold shadow
    ctx.fillStyle = faction === 'ally' ? PALETTE.allyBlueDark : PALETTE.enemyRedDark;
    ctx.beginPath();
    ctx.moveTo(poleX + dir * 6, poleTopY + 32);
    ctx.quadraticCurveTo(poleX + dir * 29, poleTopY + 36 + w1 * 0.5, poleX + dir * 48, poleTopY + 38 + w1 * 0.7);
    ctx.lineTo(poleX + dir * 31, poleTopY + 44 + w1 * 0.4);
    ctx.lineTo(poleX + dir * 6, poleTopY + 42);
    ctx.closePath();
    ctx.fill();

    // Faction emblem on banner
    ctx.fillStyle = faction === 'ally' ? '#f5f8fc' : '#1e1b17';
    ctx.font = '900 13px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(faction === 'ally' ? '★' : '⚔', poleX + dir * 28, poleTopY + 33 + w1 * 0.45);

    // Flagpole timber/iron
    ctx.fillStyle = faction === 'ally' ? '#734222' : '#473024';
    ctx.fillRect(poleX - 3.2, poleTopY, 6.4, poleH);
    ctx.strokeRect(poleX - 3.2, poleTopY, 6.4, poleH);

    // Finial knob
    ctx.fillStyle = faction === 'ally' ? '#d4a843' : '#6c717a';
    ctx.beginPath();
    ctx.arc(poleX, poleTopY - 2.5, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawBarricadeDamageFX(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    hpRatio: number,
    time: number,
    seed: number
  ): void {
    const dmg = 1 - hpRatio;
    if (dmg < 0.3) return;

    ctx.save();
    ctx.translate(x, y);

    // Embedded arrows / projectile impacts (< 70% HP)
    const arrows = dmg > 0.6 ? 4 : 2;
    for (let i = 0; i < arrows; i++) {
      const ax = -26 + i * 18;
      const ay = -20 - ((i * 13) % 24);
      ctx.strokeStyle = '#4f331c';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + (seed > 0 ? -12 : 12), ay - 7);
      ctx.stroke();

      ctx.strokeStyle = '#e8e3d8';
      ctx.beginPath();
      ctx.moveTo(ax + (seed > 0 ? -10 : 10), ay - 6);
      ctx.lineTo(ax + (seed > 0 ? -14 : 14), ay - 9);
      ctx.stroke();
    }

    // Rising dark smoke plumes (< 42% HP)
    if (hpRatio < 0.42) {
      const puffs = hpRatio < 0.2 ? 6 : 3;
      for (let i = 0; i < puffs; i++) {
        const cycle = (time * 0.55 + i * 0.31 + Math.abs(seed)) % 1;
        const sx = -24 + ((i * 23) % 52) + Math.sin(time * 2 + i) * 7;
        const sy = -36 - cycle * 66;
        const r = 7 + cycle * 15;
        ctx.fillStyle = `rgba(42, 40, 38, ${(1 - cycle) * 0.42})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Flickering flames along the rampart (< 28% HP)
    if (hpRatio < 0.28) {
      const fires = hpRatio < 0.16 ? 3 : 2;
      for (let i = 0; i < fires; i++) {
        const fx = -24 + i * 24;
        const fy = -26 + (i % 2) * 10;
        const flick = Math.sin(time * 16 + i * 2.1 + seed) * 3;
        ctx.fillStyle = '#ff5a1f';
        ctx.beginPath();
        ctx.moveTo(fx - 9, fy);
        ctx.quadraticCurveTo(fx - 8, fy - 16, fx + flick, fy - 24 - Math.abs(flick));
        ctx.quadraticCurveTo(fx + 9, fy - 15, fx + 9, fy);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffe566';
        ctx.beginPath();
        ctx.moveTo(fx - 4.5, fy);
        ctx.quadraticCurveTo(fx - 3, fy - 10, fx + flick * 0.5, fy - 15);
        ctx.quadraticCurveTo(fx + 4.5, fy - 10, fx + 4.5, fy);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawBarricadeCrestBar(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    barY: number,
    label: string,
    faction: 'ally' | 'enemy',
    hp: number,
    ghostHp: number,
    maxHp: number,
    flash: boolean,
    time: number,
    showHpBar: boolean
  ): void {
    const isAlly = faction === 'ally';
    const hpRatio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    const ghostRatio = Math.max(hpRatio, Math.min(1, ghostHp / Math.max(1, maxHp)));
    const isCritical = showHpBar && hpRatio < 0.25;
    const pulse = isCritical ? 0.55 + 0.45 * Math.sin(time * 10) : 0;

    ctx.save();
    ctx.font = '800 10.5px "Trebuchet MS", "Arial Black", sans-serif';
    const labelW = ctx.measureText(label).width;
    const hpText = `${Math.ceil(hp)}`;
    ctx.font = '700 10px monospace';
    const hpTextW = showHpBar ? ctx.measureText(hpText).width : 0;

    const barW = Math.max(138, Math.ceil(labelW + hpTextW + (showHpBar ? 26 : 18)));
    const barH = 12;
    const bx = centerX - barW * 0.5 + 8;
    const by = barY;

    // Tactical dark nameplate backing
    ctx.fillStyle = 'rgba(20, 23, 27, 0.88)';
    ctx.strokeStyle = isCritical ? `rgba(255, 86, 66, ${0.7 + pulse * 0.3})` : PALETTE.outline;
    ctx.lineWidth = 2.1;
    this.roundRect(ctx, bx - 16, by - 20, barW + 22, showHpBar ? 37 : 32, 7);
    ctx.fill();
    ctx.stroke();

    // Heraldic faction shield crest on left
    const cx = bx - 8;
    const cy = by - 2;
    ctx.fillStyle = isAlly ? PALETTE.allyBlue : PALETTE.enemyRed;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 10.5, cy - 11.5);
    ctx.lineTo(cx + 10.5, cy - 11.5);
    ctx.lineTo(cx + 10.5, cy + 1.5);
    ctx.lineTo(cx, cy + 12.5);
    ctx.lineTo(cx - 10.5, cy + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isAlly ? '★' : '♜', cx, cy + 3.5);

    // Label + Numeric HP
    ctx.font = '800 10.5px "Trebuchet MS", "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = isAlly ? '#cfe3ff' : flash ? '#fff08a' : '#ffb4ae';
    ctx.fillText(label, bx + 7, by - 7);

    if (showHpBar) {
      ctx.textAlign = 'right';
      ctx.fillStyle = isCritical ? '#ff7d6b' : '#f0efe6';
      ctx.font = '700 10px monospace';
      ctx.fillText(hpText, bx + barW + 1, by - 7);

      // Bar track
      ctx.fillStyle = '#111419';
      this.roundRect(ctx, bx + 7, by - 1, barW - 6, barH, 3);
      ctx.fill();

      const innerW = barW - 8;
      // Trailing gold damage-ghost drain bar
      if (ghostRatio > hpRatio + 0.002) {
        ctx.fillStyle = '#ffd966';
        this.roundRect(ctx, bx + 8, by, Math.max(4, innerW * ghostRatio), barH - 2, 2);
        ctx.fill();
      }

      // Main HP fill gradient
      const fillGrad = ctx.createLinearGradient(0, by, 0, by + barH);
      if (isAlly) {
        fillGrad.addColorStop(0, isCritical ? '#ff7361' : '#6cb8ff');
        fillGrad.addColorStop(1, isCritical ? '#d63229' : '#2e6fe6');
      } else {
        fillGrad.addColorStop(0, flash ? '#fff08a' : '#ff5e66');
        fillGrad.addColorStop(1, flash ? '#f0a828' : '#b81d29');
      }
      ctx.fillStyle = fillGrad;
      if (hpRatio > 0.005) {
        this.roundRect(ctx, bx + 8, by, Math.max(4, innerW * hpRatio), barH - 2, 2);
        ctx.fill();
      }

      // 25% segmented armor notch ticks
      ctx.strokeStyle = 'rgba(18, 20, 24, 0.58)';
      ctx.lineWidth = 1.3;
      for (const q of [0.25, 0.5, 0.75]) {
        const tx = bx + 8 + innerW * q;
        ctx.beginPath();
        ctx.moveTo(tx, by);
        ctx.lineTo(tx, by + barH - 2);
        ctx.stroke();
      }

      // Pulsing critical alert tag
      if (isCritical) {
        ctx.font = '900 10px "Trebuchet MS", "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#14171c';
        const alertText = isAlly ? '⚠ UNDER SIEGE' : '★ BREACH!';
        ctx.strokeText(alertText, centerX + 4, by - 25);
        ctx.fillStyle = `rgba(255, 92, 68, ${0.78 + pulse * 0.22})`;
        ctx.fillText(alertText, centerX + 4, by - 25);
      }
    } else {
      ctx.font = '800 9.5px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd54f';
      ctx.fillText('★ SECURED BASE', bx + 7, by + 6);
    }

    ctx.restore();
  }

  private drawAlliedCamp(
    ctx: CanvasRenderingContext2D,
    camp: CampState,
    time: number,
    label = 'ALLIED CAMP',
    showHpBar = true
  ): void {
    const hpRatio = showHpBar ? Math.max(0, camp.hp / Math.max(1, camp.maxHp)) : 1;
    const flash = camp.hitFlash > 0;

    ctx.save();
    ctx.translate(camp.x, camp.y);

    // Concept 1: 1945 WWII Forward Outpost (Command Tent, Radio Mast, Steel Panels, Sandbags & Czech Hedgehogs)
    ctx.save();
    ctx.scale(1.16, 1.16);

    // Ground contact shadow
    ctx.fillStyle = 'rgba(18, 22, 14, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-18, 12, 94, 34, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // 1. Back Layer: WWII Olive Canvas Command Tent
    ctx.fillStyle = flash ? '#eef5d0' : '#5f6f44';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-102, -4);
    ctx.lineTo(-94, -56);
    ctx.lineTo(-52, -74);
    ctx.lineTo(-14, -52);
    ctx.lineTo(-18, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sunlit tent roof ridge
    ctx.fillStyle = flash ? '#f4f8dc' : '#738552';
    ctx.beginPath();
    ctx.moveTo(-94, -56);
    ctx.lineTo(-52, -74);
    ctx.lineTo(-14, -52);
    ctx.lineTo(-52, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark interior canvas flap
    ctx.fillStyle = '#262b1f';
    ctx.beginPath();
    ctx.moveTo(-48, -42);
    ctx.lineTo(-32, -42);
    ctx.lineTo(-30, -2);
    ctx.lineTo(-50, -2);
    ctx.closePath();
    ctx.fill();

    // Steel field radio antenna mast + blinking amber beacon
    ctx.strokeStyle = '#363b42';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-78, -58);
    ctx.lineTo(-78, -112);
    ctx.moveTo(-88, -94);
    ctx.lineTo(-68, -94);
    ctx.moveTo(-84, -104);
    ctx.lineTo(-72, -104);
    ctx.stroke();

    const blink = Math.sin(time * 7) > 0.1;
    ctx.fillStyle = blink ? '#ffca3a' : '#705820';
    ctx.beginPath();
    ctx.arc(-78, -113, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Waving Blue Swallowtail Banner (tilts & tatters below 25% HP)
    this.drawBarricadeBanner(
      ctx,
      -28,
      -126,
      116,
      'ally',
      time,
      camp.flagPhase,
      hpRatio < 0.2 ? 0.16 : 0,
      hpRatio < 0.25
    );

    // 2. Mid Layer: Munitions Crate Stack + Sloped Steel Bunker Shield Panels
    ctx.fillStyle = PALETTE.crateGreen;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.9;
    this.roundRect(ctx, -68, -22, 26, 20, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.crateLatch;
    ctx.fillRect(-62, -14, 14, 3);

    const panels = [
      { px: -44, py: -34, broken: hpRatio < 0.38 },
      { px: -16, py: -18, broken: false },
      { px: 10, py: -2, broken: hpRatio < 0.2 },
    ];
    for (const pn of panels) {
      ctx.save();
      ctx.translate(pn.px, pn.py);
      if (pn.broken) ctx.rotate(0.14);
      ctx.fillStyle = flash ? '#fff3cc' : '#546151';
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 2.1;
      this.roundRect(ctx, -14, -22, 28, 38, 3);
      ctx.fill();
      ctx.stroke();

      // Blue allied tactical stripe & rivets
      ctx.fillStyle = PALETTE.allyBlue;
      ctx.fillRect(-12, -16, 24, 6);
      ctx.fillStyle = '#9aa698';
      ctx.fillRect(-10, 6, 3, 3);
      ctx.fillRect(7, 6, 3, 3);
      ctx.restore();
    }

    // 3. Foreground Layer: 3-Tier Curved Burlap Sandbag Bunker Wall
    const bagRows: [number, number][] = [
      [-64, -2],
      [-44, 8],
      [-24, 18],
      [-4, 28],
      [16, 36],
      [-58, -11],
      [-38, -1],
      [-18, 9],
      [2, 19],
      [20, 26],
      [-48, -19],
      [-28, -9],
      [-8, 1],
      [12, 10],
    ];
    bagRows.forEach(([bx, by], idx) => {
      if (hpRatio < 0.35 && (idx === 12 || idx === 8)) return;
      this.drawSandbag(ctx, bx, by, 24, 11, flash, 0.38);
    });

    // 4. Road-Edge Steel Czech Hedgehogs (Anti-Tank Traps)
    this.drawHedgehog(ctx, 42, 42, 0.84);
    this.drawHedgehog(ctx, -20, -44, 0.74);

    // 5. Progressive 4-Stage Damage FX
    this.drawBarricadeDamageFX(ctx, -10, 0, hpRatio, time, 1);

    ctx.restore();

    // 6. Anchored Tactical Crest HP Bar
    this.drawBarricadeCrestBar(
      ctx,
      -18,
      -114,
      label,
      'ally',
      camp.hp,
      camp.ghostHp,
      camp.maxHp,
      flash,
      time,
      showHpBar
    );

    ctx.restore();
  }

  private drawEnemyCamp(ctx: CanvasRenderingContext2D, camp: BarracksState, time: number): void {
    const hpRatio = Math.max(0, camp.hp / Math.max(1, camp.maxHp));
    const flash = camp.hitFlash > 0;

    ctx.save();
    ctx.translate(camp.x, camp.y);

    // Concept 1: 1345 Medieval Siege Gatehouse (Stone Plinth, Arched Portcullis, Spikes, Shields & Braziers)
    ctx.save();
    ctx.scale(1.18, 1.18);

    // Ground shadow
    ctx.fillStyle = 'rgba(18, 16, 14, 0.36)';
    ctx.beginPath();
    ctx.ellipse(22, 14, 96, 36, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Crimson Tattered War Banner waving left (tilts & tatters below 25% HP)
    this.drawBarricadeBanner(
      ctx,
      46,
      -134,
      120,
      'enemy',
      time,
      camp.flagPhase,
      hpRatio < 0.2 ? -0.15 : 0,
      hpRatio < 0.25
    );

    // 1. Main Dark-Timber & Stone Fortified Gatehouse Body
    ctx.fillStyle = flash ? '#fff2cc' : '#544a42';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-26, 26);
    ctx.lineTo(-26, -64);
    ctx.lineTo(74, -84);
    ctx.lineTo(86, -72);
    ctx.lineTo(86, 12);
    ctx.lineTo(-14, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cut-stone foundation plinth
    ctx.fillStyle = flash ? '#fff2cc' : '#8a887f';
    ctx.beginPath();
    ctx.moveTo(-28, 28);
    ctx.lineTo(88, 12);
    ctx.lineTo(88, -12);
    ctx.lineTo(-28, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Timber crenellations (battlement teeth) along rampart
    for (let i = 0; i < 5; i++) {
      if (hpRatio < 0.35 && i === 2) continue;
      const cx = -24 + i * 21;
      const cy = -64 - i * 4.2;
      ctx.fillStyle = flash ? '#fff2cc' : i % 2 === 0 ? '#684431' : '#573727';
      this.roundRect(ctx, cx, cy - 16, 15, 18, 2);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Arched Iron Portcullis Gate (where red troops visibly emerge!)
    ctx.fillStyle = '#1b1614';
    ctx.beginPath();
    ctx.moveTo(-4, 24);
    ctx.lineTo(-4, -22);
    ctx.quadraticCurveTo(18, -42, 40, -24);
    ctx.lineTo(40, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Raised iron portcullis grill bars
    ctx.strokeStyle = '#6c727a';
    ctx.lineWidth = 2.2;
    for (let gx = 4; gx <= 32; gx += 7) {
      ctx.beginPath();
      ctx.moveTo(gx, -30);
      ctx.lineTo(gx, -6);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-2, -16);
    ctx.lineTo(38, -18);
    ctx.moveTo(-2, -8);
    ctx.lineTo(38, -10);
    ctx.stroke();

    // Mounted crimson war shields on gatehouse flanks
    const shieldCoords: [number, number][] = [
      [-14, -34],
      [58, -44],
    ];
    for (const [sx, sy] of shieldCoords) {
      ctx.fillStyle = PALETTE.enemyRed;
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx - 8, sy - 9);
      ctx.lineTo(sx + 8, sy - 9);
      ctx.lineTo(sx + 7, sy + 4);
      ctx.lineTo(sx, sy + 11);
      ctx.lineTo(sx - 7, sy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3. Sharpened wooden cheval-de-frise spikes in front
    const spikeCoords: [number, number][] = [
      [-38, 32],
      [-24, 40],
      [52, 26],
    ];
    for (const [kx, ky] of spikeCoords) {
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(kx + 12, ky + 4);
      ctx.lineTo(kx - 10, ky - 14);
      ctx.stroke();

      ctx.strokeStyle = '#7d5030';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(kx + 12, ky + 4);
      ctx.lineTo(kx - 10, ky - 14);
      ctx.stroke();
    }

    // 4. Twin flickering fire braziers
    this.drawBrazier(ctx, -20, 26, time, 0.4);
    this.drawBrazier(ctx, 56, 18, time, 2.1);

    // 5. Progressive 4-Stage Damage FX
    this.drawBarricadeDamageFX(ctx, 20, -10, hpRatio, time, -1);

    ctx.restore();

    // 6. Anchored Tactical Crest HP Bar
    this.drawBarricadeCrestBar(
      ctx,
      26,
      -124,
      camp.name || 'ENEMY BARRACKS',
      'enemy',
      camp.hp,
      camp.ghostHp,
      camp.maxHp,
      flash,
      time,
      true
    );

    ctx.restore();
  }

  private drawTank(
    ctx: CanvasRenderingContext2D,
    tank: TankEntity,
    time: number,
    nearPlayer: boolean
  ): void {
    ctx.save();
    ctx.translate(tank.x, tank.y);

    const outOfAmmo = tank.shells <= 0 && tank.mgAmmo <= 0;

    // Parachute if air-dropping!
    if (tank.parachuteZ > 0.5) {
      const shadowScale = Math.max(0.35, 1 - tank.parachuteZ / 500);
      ctx.fillStyle = 'rgba(20, 24, 16, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 56 * shadowScale, 20 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const sway = Math.sin(tank.parachuteSway) * 14;
      ctx.translate(sway, -tank.parachuteZ);

      // Triple heavy military parachutes
      for (const ox of [-38, 0, 38]) {
        const cy = -112 - (ox === 0 ? 14 : 0);
        ctx.strokeStyle = '#33362e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ox - 24, cy + 8);
        ctx.lineTo(-16, -24);
        ctx.moveTo(ox + 24, cy + 8);
        ctx.lineTo(16, -24);
        ctx.stroke();

        ctx.fillStyle = ox === 0 ? '#8c9c56' : '#758554';
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ox, cy + 10, 28, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // Dashed golden interaction circle (hidden once tank ordnance is completely spent)
      if (!tank.occupied && !outOfAmmo) {
        ctx.save();
        ctx.scale(1, 0.44);
        ctx.rotate(time * (nearPlayer ? 0.9 : 0.3));
        ctx.strokeStyle = nearPlayer ? '#ffe259' : 'rgba(240, 198, 52, 0.72)';
        ctx.lineWidth = nearPlayer ? 3.5 : 2.5;
        ctx.setLineDash([11, 8]);
        ctx.beginPath();
        ctx.arc(0, 16, 76, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Ground contact shadow
      ctx.fillStyle = 'rgba(18, 22, 14, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 58, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle chassis bounce when driving or firing
    const bounceY = Math.sin(tank.chassisBounce) * 1.8;
    ctx.translate(0, bounceY);

    const flash = tank.hitFlash > 0;
    const f = tank.facing;

    // 1. Far-side tread (subtle peek behind hull)
    ctx.save();
    ctx.scale(f, 1);

    // Back track block
    ctx.fillStyle = '#2d312e';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.4;
    this.roundRect(ctx, -40, -18, 86, 22, 10);
    ctx.fill();
    ctx.stroke();

    // Main sloped tank chassis / hull (matches olive-green comic mini-tank in image.png!)
    ctx.fillStyle = flash ? '#eef8cc' : PALETTE.tankGreen;
    ctx.beginPath();
    ctx.moveTo(-48, -12);
    ctx.lineTo(-42, -32);
    ctx.lineTo(-16, -38);
    ctx.lineTo(28, -36);
    ctx.lineTo(50, -18);
    ctx.lineTo(48, -4);
    ctx.lineTo(-44, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shaded lower hull plate
    ctx.fillStyle = flash ? '#dff0b0' : PALETTE.tankGreenDark;
    ctx.beginPath();
    ctx.moveTo(-44, -15);
    ctx.lineTo(46, -15);
    ctx.lineTo(48, -4);
    ctx.lineTo(-44, -4);
    ctx.closePath();
    ctx.fill();

    // Sunlit top deck highlight
    ctx.fillStyle = PALETTE.tankGreenLight;
    ctx.beginPath();
    ctx.moveTo(-38, -30);
    ctx.lineTo(-14, -35);
    ctx.lineTo(24, -33);
    ctx.lineTo(36, -24);
    ctx.lineTo(-36, -24);
    ctx.closePath();
    ctx.fill();

    // Rear engine grill vents & small white star emblem
    ctx.strokeStyle = '#364a17';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-36 + i * 6, -28);
      ctx.lineTo(-32 + i * 6, -21);
      ctx.stroke();
    }

    // Near-side foreground caterpillar treads (tilted perspective like image.png!)
    ctx.fillStyle = '#3b403c';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.5;
    this.roundRect(ctx, -48, -11, 90, 23, 11);
    ctx.fill();
    ctx.stroke();

    // Inner track dark recess
    ctx.fillStyle = '#252926';
    this.roundRect(ctx, -42, -6, 78, 13, 6);
    ctx.fill();

    // Animated spinning road wheels inside treads
    const wheelXs = [-32, -14, 4, 22, 34];
    for (const wx of wheelXs) {
      ctx.save();
      ctx.translate(wx, 0.5);
      ctx.rotate(tank.treadOffset * 0.14);
      ctx.fillStyle = '#6c7a52';
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 5.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#262926';
      ctx.fillRect(-1.5, -4, 3, 8);
      ctx.restore();
    }

    // Animated tread notches around bottom/top
    ctx.fillStyle = '#1b1d1b';
    const notchPhase = ((tank.treadOffset % 12) + 12) % 12;
    for (let nx = -40 + notchPhase; nx <= 36; nx += 12) {
      ctx.fillRect(nx, 9.5, 4, 3);
      ctx.fillRect(-nx - 4, -12, 4, 2.5);
    }

    ctx.restore(); // end facing flip for chassis

    // 2. Turret & Rotating Main Cannon
    const turretX = f * -4;
    const turretY = -44;

    ctx.save();
    ctx.translate(turretX, turretY);

    // Cannon barrel aiming smoothly toward turretAngle
    ctx.save();
    ctx.rotate(tank.turretAngle);
    const kick = -tank.cannonRecoil;

    // Barrel shaft
    ctx.fillStyle = flash ? '#eef8cc' : PALETTE.tankGreen;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.4;
    ctx.fillRect(10 + kick, -6, 46, 12);
    ctx.strokeRect(10 + kick, -6, 46, 12);

    // Barrel top highlight
    ctx.fillStyle = PALETTE.tankGreenLight;
    ctx.fillRect(12 + kick, -4.5, 42, 3.5);

    // Muzzle collar
    ctx.fillStyle = PALETTE.tankGreenDark;
    ctx.fillRect(50 + kick, -7.5, 8, 15);
    ctx.strokeRect(50 + kick, -7.5, 8, 15);
    ctx.restore();

    // Rounded cartoon tank turret dome
    ctx.fillStyle = flash ? '#eef8cc' : PALETTE.tankGreen;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Turret highlight
    ctx.fillStyle = PALETTE.tankGreenLight;
    ctx.beginPath();
    ctx.ellipse(-4, -5, 16, 7, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Commander Hatch / Cupola
    ctx.fillStyle = PALETTE.tankGreenDark;
    ctx.beginPath();
    ctx.ellipse(-5, -13, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // If occupied, show commander goggles peeking slightly or closed hatch star!
    if (tank.occupied) {
      // Cute player commander cap & goggles peeking out top hatch!
      ctx.fillStyle = '#738547';
      ctx.beginPath();
      ctx.arc(-5, -17, 7, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a4d3e3';
      ctx.fillRect(-10, -19, 4.5, 3);
      ctx.fillRect(-4, -19, 4.5, 3);
    }

    ctx.restore(); // end turret

    // 3. World-space Tank Label, Green HP Bar & Dual-Segment Ordnance Readout
    const barW = 86;
    const barH = 10;
    const barX = -barW * 0.5;
    const barY = -82;
    const hpRatio = Math.max(0, tank.hp / tank.maxHp);

    const label = outOfAmmo
      ? 'TANK [EMPTY]'
      : tank.occupied
        ? `TANK • 75MM:${tank.shells} MG:${tank.mgAmmo}`
        : nearPlayer
          ? 'PRESS [E] ENTER'
          : `TANK [E] • ${tank.shells} SH`;

    ctx.font = '900 11px "Trebuchet MS", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#151814';
    ctx.strokeText(label, 0, barY - 5);
    ctx.fillStyle = outOfAmmo ? '#ff8b66' : nearPlayer ? '#ffe96b' : '#f4f7f2';
    ctx.fillText(label, 0, barY - 5);

    ctx.fillStyle = '#1d211a';
    ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
    ctx.fillStyle = hpRatio > 0.35 ? '#75e038' : hpRatio > 0.18 ? '#f2b830' : '#eb473b';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(barX, barY, barW * hpRatio, barH * 0.38);
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.7;
    ctx.strokeRect(barX - 1, barY - 1, barW + 2, barH + 2);

    // Dual-segment ordnance micro-bar (Left: 75mm shells, Right: coax MG)
    if (!outOfAmmo) {
      const ordY = barY + barH + 3;
      const ordH = 4;
      const segW = barW * 0.48;
      const leftX = barX;
      const rightX = barX + barW - segW;
      const shellRatio = tank.maxShells > 0 ? Math.max(0, Math.min(1, tank.shells / tank.maxShells)) : 0;
      const mgRatio = tank.maxMgAmmo > 0 ? Math.max(0, Math.min(1, tank.mgAmmo / tank.maxMgAmmo)) : 0;

      // Left half: 75mm Shells
      ctx.fillStyle = '#191d17';
      ctx.fillRect(leftX - 1, ordY - 1, segW + 2, ordH + 2);
      if (tank.occupied && tank.cannonCooldown > 0 && tank.shells > 0) {
        ctx.fillStyle = 'rgba(245, 203, 56, 0.32)';
        ctx.fillRect(leftX, ordY, segW * shellRatio, ordH);
        const reloadRatio = 1 - Math.min(1, tank.cannonCooldown / 1.15);
        ctx.fillStyle = Math.floor(time * 16) % 2 === 0 ? '#fff078' : '#e0961f';
        ctx.fillRect(leftX, ordY, segW * shellRatio * reloadRatio, ordH);
      } else {
        ctx.fillStyle = '#f5cb38';
        ctx.fillRect(leftX, ordY, segW * shellRatio, ordH);
      }

      // Right half: Coax MG
      ctx.fillStyle = '#191d17';
      ctx.fillRect(rightX - 1, ordY - 1, segW + 2, ordH + 2);
      ctx.fillStyle = '#ff9636';
      ctx.fillRect(rightX, ordY, segW * mgRatio, ordH);
    }

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState, time: number): void {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Invulnerability flicker after taking damage
    if (p.invulnTimer > 0 && p.dodgeTimer <= 0 && Math.floor(time * 20) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }

    // Ground contact shadow
    ctx.fillStyle = 'rgba(20, 24, 16, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 17, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle heroic golden floor ring beneath player so you never lose yourself in huge battles!
    ctx.strokeStyle = 'rgba(245, 203, 56, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, 21, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Combat roll rotation
    if (p.dodgeTimer > 0) {
      const rollProgress = 1 - p.dodgeTimer / 0.28;
      ctx.translate(0, -18);
      ctx.rotate(rollProgress * Math.PI * 2 * p.facing);
      ctx.translate(0, 18);
    }

    const moving = Math.hypot(p.vx, p.vy) > 12;
    const stride = moving ? Math.sin(p.walkPhase) : 0;
    const bob = moving ? Math.abs(Math.cos(p.walkPhase)) * 3.5 : Math.sin(time * 3.2) * 0.8;
    const flash = p.hitFlash > 0;

    ctx.save();
    ctx.scale(p.facing, 1);

    // Back leg
    this.drawBootLeg(ctx, -4 - stride * 7, -13, -6 - stride * 8, 1, '#4c544d', '#2b2d30');
    // Front leg
    this.drawBootLeg(ctx, 5 + stride * 7, -13, 6 + stride * 8, 2, '#5c665d', '#33363a');

    // Khaki/tan WWII-modern field jacket torso (exact color & pouches from image.png!)
    ctx.translate(0, -bob);
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.khaki;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.3;
    this.roundRect(ctx, -13, -36, 26, 25, 7);
    ctx.fill();
    ctx.stroke();

    // Jacket collar & chest pocket
    ctx.fillStyle = PALETTE.khakiDark;
    ctx.fillRect(-11, -24, 9, 7);
    ctx.strokeRect(-11, -24, 9, 7);
    // Gold/orange medal ribbon on chest (visible in image.png!)
    ctx.fillStyle = '#e8962e';
    ctx.fillRect(2, -31, 6, 3.5);
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(2, -31, 6, 3.5);

    // Dark brown leather utility belt with ammo pouches
    ctx.fillStyle = '#5e4025';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.fillRect(-13.5, -18, 27, 6);
    ctx.strokeRect(-13.5, -18, 27, 6);
    // Pouches
    ctx.fillStyle = '#755231';
    ctx.fillRect(-10, -19, 6, 8);
    ctx.strokeRect(-10, -19, 6, 8);
    ctx.fillRect(3, -19, 6, 8);
    ctx.strokeRect(3, -19, 6, 8);

    // Head (charming cartoon face with mustache!)
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.skin;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(1, -46, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy cheek
    ctx.fillStyle = 'rgba(224, 118, 102, 0.32)';
    ctx.beginPath();
    ctx.arc(7, -43, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Determined eyes
    ctx.fillStyle = '#181512';
    ctx.beginPath();
    ctx.arc(5, -47, 1.8, 0, Math.PI * 2);
    ctx.arc(10.5, -47, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Iconic brown mustache (straight from image.png!!)
    ctx.fillStyle = '#5c3920';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, -41.5);
    ctx.quadraticCurveTo(6, -44.5, 11.5, -41.5);
    ctx.quadraticCurveTo(9, -39, 6, -40.2);
    ctx.quadraticCurveTo(3.5, -39.2, 2, -41.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Olive WWII helmet/cap with Aviator Goggles!
    ctx.fillStyle = '#6f8245';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -50, 13.2, Math.PI * 1.04, Math.PI * 1.96);
    ctx.lineTo(15, -49);
    ctx.lineTo(-13, -49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Goggle strap
    ctx.fillStyle = '#473624';
    ctx.fillRect(-12, -55, 24, 3.5);

    // Aviator Goggle Lenses on brow
    ctx.fillStyle = '#d4c373';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(2, -54, 4.5, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(10, -54, 4.2, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9dd4e6';
    ctx.beginPath();
    ctx.ellipse(2, -54, 2.8, 2, 0, 0, Math.PI * 2);
    ctx.ellipse(10, -54, 2.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end facing flip before drawing world-angled weapon arm!

    // Aimed Weapon + Arm
    ctx.save();
    ctx.translate(0, -28 - bob);
    let localAngle = p.aimAngle;
    const flipped = Math.cos(localAngle) < 0;
    ctx.rotate(localAngle);
    if (flipped) {
      ctx.scale(1, -1);
    }

    const recoil = -p.weaponRecoil;
    // Khaki sleeve & hand gripping weapon
    ctx.fillStyle = PALETTE.khaki;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.1;
    this.roundRect(ctx, -2 + recoil * 0.4, -4, 15, 8.5, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath();
    ctx.arc(13 + recoil * 0.5, 0.5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    this.drawModernWeapon(ctx, p.activeWeapon, recoil, p.muzzleFlashTimer > 0, time);

    ctx.restore();
    ctx.restore();
  }

  private drawModernWeapon(
    ctx: CanvasRenderingContext2D,
    weapon: WeaponId,
    recoil: number,
    muzzleFlash: boolean,
    time: number
  ): void {
    ctx.save();
    ctx.translate(recoil, 0);
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;

    let muzzleX = 26;
    let muzzleY = -3;

    if (weapon === 'pistol') {
      ctx.fillStyle = '#3b4048';
      ctx.fillRect(11, -6, 15, 5.5);
      ctx.strokeRect(11, -6, 15, 5.5);
      ctx.fillStyle = '#5c4028';
      ctx.fillRect(11, -1, 5, 7);
      ctx.strokeRect(11, -1, 5, 7);
      muzzleX = 27;
      muzzleY = -3.5;
    } else if (weapon === 'shotgun') {
      // Wood stock + long steel barrel + pump forend
      ctx.fillStyle = '#7c4c28';
      ctx.fillRect(0, -2, 13, 6.5);
      ctx.strokeRect(0, -2, 13, 6.5);
      ctx.fillStyle = '#42474f';
      ctx.fillRect(11, -6, 23, 5.2);
      ctx.strokeRect(11, -6, 23, 5.2);
      ctx.fillStyle = '#8d5930';
      ctx.fillRect(18, -1, 10, 4.2);
      ctx.strokeRect(18, -1, 10, 4.2);
      muzzleX = 35;
      muzzleY = -3.5;
    } else if (weapon === 'rifle') {
      // Tactical assault rifle with curved mag & sight
      ctx.fillStyle = '#30343a';
      ctx.fillRect(1, -4, 10, 6);
      ctx.strokeRect(1, -4, 10, 6);
      ctx.fillStyle = '#484e57';
      ctx.fillRect(10, -6.5, 20, 7);
      ctx.strokeRect(10, -6.5, 20, 7);
      // Carry handle sight
      ctx.fillRect(13, -9.5, 11, 3);
      ctx.strokeRect(13, -9.5, 11, 3);
      // Barrel
      ctx.fillStyle = '#2a2e33';
      ctx.fillRect(30, -5, 9, 3.5);
      ctx.strokeRect(30, -5, 9, 3.5);
      // Curved magazine
      ctx.fillStyle = '#383d45';
      ctx.beginPath();
      ctx.moveTo(19, 0.5);
      ctx.lineTo(24, 0.5);
      ctx.lineTo(26, 10);
      ctx.lineTo(20, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      muzzleX = 40;
      muzzleY = -3.2;
    } else if (weapon === 'minigun') {
      // Heavy rotary multi-barrel gatling cannon
      ctx.fillStyle = '#3c4248';
      this.roundRect(ctx, 2, -7, 17, 13, 3);
      ctx.fill();
      ctx.stroke();
      // Spinning multi-barrels
      ctx.fillStyle = '#606870';
      ctx.fillRect(19, -5.5, 22, 9.5);
      ctx.strokeRect(19, -5.5, 22, 9.5);
      // Barrel lines shifting rapidly
      const shift = Math.floor(time * 40) % 2;
      ctx.strokeStyle = '#23272b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(19, -2.5 + shift);
      ctx.lineTo(41, -2.5 + shift);
      ctx.moveTo(19, 1 + shift);
      ctx.lineTo(41, 1 + shift);
      ctx.stroke();
      // Barrel clamp band
      ctx.fillStyle = '#c4962c';
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.6;
      ctx.fillRect(33, -6.5, 4, 11.5);
      ctx.strokeRect(33, -6.5, 4, 11.5);
      muzzleX = 43;
      muzzleY = -1;
    } else if (weapon === 'rocket') {
      // Olive shoulder RPG/Bazooka launcher
      ctx.fillStyle = '#5c6e3b';
      ctx.fillRect(-10, -7, 42, 10);
      ctx.strokeRect(-10, -7, 42, 10);
      // Rear exhaust cone
      ctx.fillStyle = '#3f4d29';
      ctx.beginPath();
      ctx.moveTo(-10, -7);
      ctx.lineTo(-16, -9.5);
      ctx.lineTo(-16, 5.5);
      ctx.lineTo(-10, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Red warhead nose cone peeking out front
      ctx.fillStyle = '#d43d32';
      ctx.beginPath();
      ctx.moveTo(32, -7.5);
      ctx.lineTo(40, -2);
      ctx.lineTo(32, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      muzzleX = 40;
      muzzleY = -2;
    }

    // Comic Star Muzzle Flash
    if (muzzleFlash) {
      ctx.save();
      ctx.translate(muzzleX, muzzleY);
      const scale = weapon === 'shotgun' || weapon === 'rocket' ? 1.45 : 1.0;
      ctx.scale(scale, scale);
      ctx.fillStyle = '#ff9d26';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 15 : 5.5;
        const px = Math.cos(a) * r + 5;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff9c4';
      ctx.beginPath();
      ctx.arc(4, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawEliteCrest(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);

    // Veteran golden chevron wings beneath star
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-7.5, 1.5);
    ctx.lineTo(0, 5);
    ctx.lineTo(7.5, 1.5);
    ctx.stroke();

    ctx.strokeStyle = '#f5b82e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-7.5, 1.5);
    ctx.lineTo(0, 5);
    ctx.lineTo(7.5, 1.5);
    ctx.stroke();

    // Comic 5-point golden star
    ctx.fillStyle = '#ffd242';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 5.8 : 2.6;
      const px = Math.cos(ang) * r;
      const py = -1.5 + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright glint dot
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.arc(-0.8, -2.5, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawSoldier(ctx: CanvasRenderingContext2D, s: SoldierEntity, time: number): void {
    ctx.save();
    ctx.translate(s.x, s.y);

    if (s.kind === 'siege_ram') {
      this.drawSiegeRam(ctx, s);
      ctx.restore();
      return;
    }

    if (s.kind === 'cavalry') {
      this.drawCavalry(ctx, s, time);
      ctx.restore();
      return;
    }

    const stats = UNIT_STATS[s.kind];
    const isAlly = s.faction === 'ally';
    const isBoss = s.kind === 'warlord';
    const isElite = !isAlly && s.elite && !isBoss;
    const scale = isBoss ? 1.42 : s.kind === 'knight' ? 1.18 : 1.0;

    // Warm golden-crimson ground veteran ring beneath shadow for Elite enemies
    if (isElite) {
      const elitePulse = 0.92 + Math.sin(time * 6 + s.bobSeed) * 0.08;
      ctx.fillStyle = 'rgba(204, 47, 57, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 2.5, 19.5 * scale * elitePulse, 7.2 * scale * elitePulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 196, 56, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 2.5, 19.5 * scale * elitePulse, 7.2 * scale * elitePulse, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(18, 22, 14, 0.30)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 15 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    const moving = Math.hypot(s.vx, s.vy) > 10;
    const stride = moving ? Math.sin(s.walkPhase) : 0;
    const bob = moving ? Math.abs(Math.cos(s.walkPhase)) * 3 : Math.sin(time * 3 + s.bobSeed) * 0.6;
    const flash = s.hitFlash > 0;

    ctx.save();
    ctx.scale(s.facing * scale, scale);

    // Warlord billowing cloak behind body
    if (isBoss) {
      const capeWave = Math.sin(time * 7 + s.bobSeed) * 4;
      ctx.fillStyle = '#7d1620';
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -34);
      ctx.quadraticCurveTo(-24, -18 + capeWave, -22, -2);
      ctx.lineTo(-4, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Animated legs with brown leather boots
    const pantColor = s.kind === 'knight' || isBoss ? '#464c56' : '#656970';
    const bootColor = s.kind === 'knight' || isBoss ? '#30353d' : '#734828';
    this.drawBootLeg(ctx, -4 - stride * 7, -12, -6 - stride * 8, 1, pantColor, bootColor);
    this.drawBootLeg(ctx, 4 + stride * 7, -12, 6 + stride * 8, 1.5, pantColor, bootColor);

    ctx.translate(0, -bob);

    // Back-hand weapon / shield setup
    const swing = s.attackAnim > 0 ? Math.sin(s.attackAnim * Math.PI) : 0;

    // Torso / Tunic / Plate Armor
    const tunicMain = flash
      ? '#ffffff'
      : s.kind === 'knight'
        ? isAlly
          ? '#8c99ad'
          : '#5a606c'
        : isBoss
          ? '#3a343b'
          : isAlly
            ? PALETTE.allyBlue
            : PALETTE.enemyRed;
    const tunicTrim = isBoss || isElite ? '#d9a834' : isAlly ? PALETTE.allyBlueDark : PALETTE.enemyRedDark;

    ctx.fillStyle = tunicMain;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.2;
    this.roundRect(ctx, -11, -34, 22, 23, 6);
    ctx.fill();
    ctx.stroke();

    // Belt or Armor Tabard Trim (gilded for Boss & Elite)
    ctx.fillStyle = isBoss || isElite ? '#d4a02c' : '#573a22';
    ctx.fillRect(-11, -17, 22, 4.5);
    ctx.strokeRect(-11, -17, 22, 4.5);

    if (s.kind === 'knight' || isBoss) {
      // Shoulder pauldron
      ctx.fillStyle = isBoss ? '#4d464f' : isElite ? '#c7a446' : '#adb8c7';
      ctx.beginPath();
      ctx.arc(-9, -30, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tunic sash
      ctx.fillStyle = tunicTrim;
      ctx.fillRect(-4, -33, 8, 16);
    }

    // Quiver on back for Archers
    if (s.kind === 'archer') {
      ctx.fillStyle = '#754c29';
      ctx.beginPath();
      ctx.moveTo(-14, -36);
      ctx.lineTo(-9, -37);
      ctx.lineTo(-7, -21);
      ctx.lineTo(-13, -21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Head
    ctx.fillStyle = flash ? '#ffffff' : PALETTE.skin;
    ctx.beginPath();
    ctx.arc(1, -43, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute expressive face (matching image.png!)
    if (s.kind !== 'knight' && !isBoss) {
      ctx.fillStyle = '#1b1815';
      ctx.beginPath();
      ctx.arc(4.5, -43.5, 1.6, 0, Math.PI * 2);
      ctx.arc(9.5, -43.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Small smile / determined expression
      ctx.strokeStyle = '#1b1815';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (isAlly) {
        ctx.arc(7, -40, 2.4, 0.15, Math.PI - 0.15);
      } else {
        ctx.moveTo(4.5, -39);
        ctx.lineTo(9.5, -39.5);
      }
      ctx.stroke();
    }

    // Helmet / Headgear
    if (isBoss) {
      // Horned dark iron great helm
      ctx.fillStyle = '#33363d';
      ctx.beginPath();
      ctx.arc(1, -45, 12, Math.PI * 0.9, Math.PI * 2.1);
      ctx.lineTo(12, -37);
      ctx.lineTo(-10, -37);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing eye slit
      ctx.fillStyle = '#ff6a33';
      ctx.fillRect(3, -44, 7, 2.5);
      // Curved Viking/Warlord Horns
      ctx.fillStyle = '#e5d8b8';
      ctx.beginPath();
      ctx.moveTo(-7, -51);
      ctx.quadraticCurveTo(-18, -58, -14, -67);
      ctx.quadraticCurveTo(-10, -59, -3, -54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7, -51);
      ctx.quadraticCurveTo(18, -58, 16, -67);
      ctx.quadraticCurveTo(11, -59, 4, -54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (s.kind === 'knight') {
      // Visored Great Helm with colored plume
      ctx.fillStyle = isAlly ? '#aeb9c7' : '#4a505c';
      this.roundRect(ctx, -10, -55, 22, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1c1f24';
      ctx.fillRect(1, -46, 10, 3);
      // Plume (gilded for Elite Knight)
      ctx.fillStyle = isAlly ? PALETTE.allyBlue : isElite ? '#f5cb38' : PALETTE.enemyRed;
      ctx.beginPath();
      ctx.moveTo(-2, -55);
      ctx.quadraticCurveTo(-16, -65, -18, -50);
      ctx.quadraticCurveTo(-9, -51, -2, -55);
      ctx.fill();
      ctx.stroke();
    } else if (s.kind === 'archer') {
      // Hooded cap
      ctx.fillStyle = isAlly ? '#2845b8' : '#8f1e26';
      ctx.beginPath();
      ctx.arc(0, -47, 12, Math.PI * 0.95, Math.PI * 2.02);
      ctx.lineTo(-13, -44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isElite) {
        ctx.strokeStyle = '#f5cb38';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-11, -45.5);
        ctx.lineTo(11.5, -47);
        ctx.stroke();
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 2.2;
      }
    } else {
      // Classic Medieval Kettle/Dome Steel Helmet (exact look from image.png!)
      ctx.fillStyle = isAlly ? '#a6b1bd' : '#434954';
      ctx.beginPath();
      ctx.arc(0, -47, 12.2, Math.PI, 0);
      ctx.lineTo(14.5, -45);
      ctx.quadraticCurveTo(0, -43, -14, -45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Helmet highlight
      ctx.fillStyle = isAlly ? 'rgba(240, 246, 255, 0.45)' : 'rgba(180, 190, 205, 0.25)';
      ctx.beginPath();
      ctx.ellipse(-3, -53, 5.5, 2.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Enemy Helmet Spike (gilded gold for Elite veterans)
      if (!isAlly) {
        ctx.fillStyle = isElite ? '#f2c138' : '#333840';
        ctx.beginPath();
        ctx.moveTo(-3, -58);
        ctx.lineTo(0, -66);
        ctx.lineTo(3, -58);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Weapon in right hand
    ctx.save();
    ctx.translate(6, -24);
    if (s.kind === 'archer') {
      // Wooden longbow
      const drawPull = swing * 7;
      ctx.strokeStyle = '#6b4222';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(4, 0, 15, -Math.PI * 0.44, Math.PI * 0.44);
      ctx.stroke();
      // Bowstring
      ctx.strokeStyle = '#e8e2d0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(7, -14);
      ctx.lineTo(4 - drawPull, 0);
      ctx.lineTo(7, 14);
      ctx.stroke();
    } else if (s.kind === 'spearman') {
      const thrust = swing * 16;
      ctx.translate(thrust, 0);
      ctx.strokeStyle = '#6b4222';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.lineTo(30, -2);
      ctx.stroke();
      // Iron spear tip
      ctx.fillStyle = '#c8d1db';
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(28, -5.5);
      ctx.lineTo(40, -2);
      ctx.lineTo(28, 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isBoss) {
      // Massive double-bladed Warlord battleaxe
      ctx.rotate(-0.7 + swing * 2.1);
      ctx.fillStyle = '#5c3820';
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 2;
      ctx.fillRect(-2, -34, 4.5, 40);
      ctx.strokeRect(-2, -34, 4.5, 40);
      ctx.fillStyle = '#bac4cf';
      ctx.beginPath();
      ctx.moveTo(2, -30);
      ctx.quadraticCurveTo(18, -36, 16, -16);
      ctx.quadraticCurveTo(8, -20, 2, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2, -30);
      ctx.quadraticCurveTo(-15, -35, -13, -18);
      ctx.quadraticCurveTo(-7, -21, -2, -21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Classic Medieval Iron Sword (swinging in crisp comic slash!)
      ctx.rotate(-0.55 + swing * 1.9);
      ctx.fillStyle = '#cbd4de';
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(21, -3);
      ctx.lineTo(26, 0);
      ctx.lineTo(21, 3);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crossguard & hilt
      ctx.fillStyle = isElite ? '#d9a432' : '#805a32';
      ctx.fillRect(-2, -6, 3.5, 12);
      ctx.strokeRect(-2, -6, 3.5, 12);
    }
    ctx.restore();

    // Shield (Round wooden shield for Allies / White- or Gold-rimmed shield for Enemies)
    if (s.kind !== 'archer' && !isBoss) {
      ctx.save();
      ctx.translate(s.kind === 'knight' ? 8 : -5, -22);
      if (s.kind === 'knight') {
        // Kite Shield
        ctx.fillStyle = isAlly ? PALETTE.allyBlue : PALETTE.enemyRed;
        ctx.strokeStyle = isElite ? '#f5cb38' : '#d4dce6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-8, -12);
        ctx.lineTo(8, -12);
        ctx.lineTo(9, 2);
        ctx.lineTo(0, 14);
        ctx.lineTo(-9, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        // Round Shield
        ctx.fillStyle = isAlly ? '#805734' : '#b83238';
        ctx.strokeStyle = isAlly ? '#9ca6b3' : isElite ? '#f5cb38' : '#ece8df';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 9.5, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Outer ink outline
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 13.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Center boss (gilded on Elite shields)
        ctx.fillStyle = isElite ? '#ffd242' : '#b4bec9';
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore(); // end facing & scale

    // Mini HP bar when damaged (or always for Boss) + Elite Veteran ★ Crest
    if (s.hp < s.maxHp || stats.isBoss) {
      const bw = stats.isBoss ? 64 : isElite ? 34 : 30;
      const bh = stats.isBoss ? 7 : isElite ? 5 : 4.5;
      const by = -(stats.height * (isBoss ? 1.16 : 1.08)) - 12;
      const ratio = Math.max(0, s.hp / s.maxHp);

      if (stats.isBoss) {
        ctx.font = '900 10px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#141414';
        ctx.lineWidth = 3;
        ctx.strokeText(stats.label.toUpperCase(), 0, by - 4);
        ctx.fillStyle = '#ffcb59';
        ctx.fillText(stats.label.toUpperCase(), 0, by - 4);
      } else if (isElite) {
        this.drawEliteCrest(ctx, 0, by - 8);
      }

      ctx.fillStyle = '#181a1c';
      ctx.fillRect(-bw * 0.5 - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = isAlly ? '#4ea3ff' : stats.isBoss ? '#ff8b2e' : isElite ? '#ff6a33' : '#e84343';
      ctx.fillRect(-bw * 0.5, by, bw * ratio, bh);
      if (isElite) {
        ctx.strokeStyle = '#ffd242';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(-bw * 0.5 - 1, by - 1, bw + 2, bh + 2);
      }
    } else if (isElite) {
      const crestY = -(stats.height * 1.1) - 16 - bob * 0.4;
      this.drawEliteCrest(ctx, 0, crestY);
    }

    ctx.restore();
  }

  private drawCavalry(ctx: CanvasRenderingContext2D, s: SoldierEntity, time: number): void {
    const isAlly = s.faction === 'ally';
    const isElite = !isAlly && s.elite;
    const flash = s.hitFlash > 0;
    const gallop = Math.sin(s.walkPhase * 1.4);
    const gallop2 = Math.cos(s.walkPhase * 1.4);
    const bob = Math.abs(gallop) * 4;

    // Warm golden-crimson ground veteran ring beneath shadow for Elite Cavalry
    if (isElite) {
      const elitePulse = 0.93 + Math.sin(time * 6 + s.bobSeed) * 0.07;
      ctx.fillStyle = 'rgba(204, 47, 57, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 4.5, 38 * elitePulse, 13 * elitePulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 196, 56, 0.42)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 4.5, 38 * elitePulse, 13 * elitePulse, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shadow
    ctx.fillStyle = 'rgba(18, 22, 14, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 34, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.scale(s.facing, 1);
    ctx.translate(0, -bob);

    // Horse Legs (4 animated legs)
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    const drawHorseLeg = (hx: number, swing: number, shade: string) => {
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(hx - 3, -20);
      ctx.lineTo(hx + swing * 11, 2);
      ctx.lineTo(hx + swing * 11 + 5, 2);
      ctx.lineTo(hx + 3, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawHorseLeg(-17, -gallop, '#5c3c24');
    drawHorseLeg(15, gallop2, '#5c3c24');
    drawHorseLeg(-12, gallop, '#7a5030');
    drawHorseLeg(19, -gallop2, '#7a5030');

    // Tail
    ctx.fillStyle = '#332216';
    ctx.beginPath();
    ctx.moveTo(-25, -30);
    ctx.quadraticCurveTo(-39, -24 + gallop * 5, -34, -12);
    ctx.quadraticCurveTo(-28, -18, -23, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horse Body + Team Cloth Caparison (Barding)
    ctx.fillStyle = flash ? '#ffffff' : '#7a5030';
    this.roundRect(ctx, -27, -38, 52, 22, 10);
    ctx.fill();
    ctx.stroke();

    // Draped Barding Cloth
    ctx.fillStyle = isAlly ? PALETTE.allyBlue : PALETTE.enemyRed;
    ctx.beginPath();
    ctx.moveTo(-25, -34);
    ctx.lineTo(24, -34);
    ctx.lineTo(22, -16);
    ctx.lineTo(10, -21);
    ctx.lineTo(0, -15);
    ctx.lineTo(-12, -21);
    ctx.lineTo(-24, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (isElite) {
      ctx.strokeStyle = '#f5cb38';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-23, -17.5);
      ctx.lineTo(-12, -22);
      ctx.lineTo(0, -16.5);
      ctx.lineTo(10, -22);
      ctx.lineTo(21, -17.5);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 2;
    }

    // Horse Neck & Head
    ctx.fillStyle = flash ? '#ffffff' : '#7a5030';
    ctx.beginPath();
    ctx.moveTo(15, -34);
    ctx.lineTo(28, -54);
    ctx.lineTo(42, -46);
    ctx.lineTo(39, -39);
    ctx.lineTo(27, -41);
    ctx.lineTo(24, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horse Chamfron (Steel or Gilded forehead armor)
    ctx.fillStyle = isElite ? '#dfb43b' : '#9aa6b5';
    ctx.beginPath();
    ctx.moveTo(28, -54);
    ctx.lineTo(41, -46);
    ctx.lineTo(38, -43);
    ctx.lineTo(27, -49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rider on saddle
    ctx.fillStyle = isAlly ? '#96a5b8' : '#4f5561';
    this.roundRect(ctx, -9, -58, 19, 23, 5);
    ctx.fill();
    ctx.stroke();

    // Rider Helmet & Plume
    ctx.fillStyle = isAlly ? '#b8c3d1' : '#3d424d';
    this.roundRect(ctx, -7, -73, 17, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isAlly ? PALETTE.allyBlue : isElite ? '#f5cb38' : PALETTE.enemyRed;
    ctx.beginPath();
    ctx.moveTo(-5, -72);
    ctx.quadraticCurveTo(-20, -78, -22, -64);
    ctx.quadraticCurveTo(-12, -66, -5, -72);
    ctx.fill();
    ctx.stroke();

    // Couched Jousting Lance
    const thrust = s.attackAnim > 0 ? Math.sin(s.attackAnim * Math.PI) * 18 : 0;
    ctx.fillStyle = '#c4ccd6';
    ctx.beginPath();
    ctx.moveTo(-8 + thrust, -46);
    ctx.lineTo(54 + thrust, -49);
    ctx.lineTo(54 + thrust, -46);
    ctx.lineTo(-8 + thrust, -41);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    if (s.hp < s.maxHp) {
      const bw = 44;
      const by = -88;
      if (isElite) {
        this.drawEliteCrest(ctx, 0, by - 8);
      }
      ctx.fillStyle = '#181a1c';
      ctx.fillRect(-bw * 0.5 - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = isAlly ? '#4ea3ff' : isElite ? '#ff6a33' : '#e84343';
      ctx.fillRect(-bw * 0.5, by, bw * Math.max(0, s.hp / s.maxHp), 5);
      if (isElite) {
        ctx.strokeStyle = '#ffd242';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(-bw * 0.5 - 1, by - 1, bw + 2, 7);
      }
    } else if (isElite) {
      this.drawEliteCrest(ctx, 0, -86 - bob * 0.4);
    }
  }

  private drawSiegeRam(ctx: CanvasRenderingContext2D, s: SoldierEntity): void {
    const flash = s.hitFlash > 0;
    const ramSwing = s.attackAnim > 0 ? Math.sin(s.attackAnim * Math.PI) * 20 : 0;

    // Heavy Shadow
    ctx.fillStyle = 'rgba(18, 22, 14, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 58, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.scale(s.facing, 1);

    // Back Wheels
    this.drawWoodenWheel(ctx, -30, 0, 15, s.walkPhase);
    this.drawWoodenWheel(ctx, 28, 0, 15, s.walkPhase);

    // Suspended Iron-Capped Battering Log
    ctx.fillStyle = '#6e4526';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.4;
    ctx.fillRect(-34 + ramSwing, -26, 78, 15);
    ctx.strokeRect(-34 + ramSwing, -26, 78, 15);
    // Iron Ram Head
    ctx.fillStyle = '#4f5660';
    ctx.beginPath();
    ctx.moveTo(42 + ramSwing, -29);
    ctx.lineTo(58 + ramSwing, -18.5);
    ctx.lineTo(42 + ramSwing, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Heavy Timber A-Frame Roof Housing
    ctx.fillStyle = flash ? '#fff0cc' : '#734424';
    ctx.beginPath();
    ctx.moveTo(-50, -14);
    ctx.lineTo(-34, -64);
    ctx.lineTo(36, -64);
    ctx.lineTo(46, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Roof planks & forged iron straps
    ctx.fillStyle = '#5a341a';
    ctx.fillRect(-38, -50, 74, 8);
    ctx.strokeRect(-38, -50, 74, 8);
    ctx.fillStyle = '#3d424a';
    ctx.fillRect(-26, -64, 8, 50);
    ctx.strokeRect(-26, -64, 8, 50);
    ctx.fillRect(16, -64, 8, 50);
    ctx.strokeRect(16, -64, 8, 50);

    // Red Banner Pennant on Roof
    ctx.fillStyle = PALETTE.enemyRed;
    ctx.beginPath();
    ctx.moveTo(-4, -64);
    ctx.lineTo(-4, -84);
    ctx.lineTo(-26, -78);
    ctx.lineTo(-4, -71);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Foreground Wheels
    this.drawWoodenWheel(ctx, -34, 4, 16, s.walkPhase);
    this.drawWoodenWheel(ctx, 24, 4, 16, s.walkPhase);

    ctx.restore();

    // Siege Ram Boss HP Bar
    const bw = 78;
    const by = -94;
    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 3;
    ctx.strokeText('SIEGE RAM', 0, by - 4);
    ctx.fillStyle = '#ff9a42';
    ctx.fillText('SIEGE RAM', 0, by - 4);
    ctx.fillStyle = '#181a1c';
    ctx.fillRect(-bw * 0.5 - 1, by - 1, bw + 2, 9);
    ctx.fillStyle = '#f25730';
    ctx.fillRect(-bw * 0.5, by, bw * Math.max(0, s.hp / s.maxHp), 7);
  }

  private drawWoodenWheel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, phase: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(phase * 0.8);
    ctx.fillStyle = '#57361d';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#383d45';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#332010';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -r * 0.85, Math.sin(a) * -r * 0.85);
      ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBootLeg(
    ctx: CanvasRenderingContext2D,
    hx: number,
    hy: number,
    fx: number,
    fy: number,
    pantColor: string,
    bootColor: string
  ): void {
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(fx, fy - 2);
    ctx.stroke();

    ctx.strokeStyle = pantColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(fx, fy - 4);
    ctx.stroke();

    // Boot
    ctx.fillStyle = bootColor;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(fx + 2, fy, 6, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawPickup(
    ctx: CanvasRenderingContext2D,
    p: PickupEntity,
    time: number,
    isSwapCandidate: boolean,
    isTouchMode: boolean
  ): void {
    const meta = PICKUP_LABELS[p.kind];
    const rarity: PickupRarity = p.rarity;
    const rarityStyle = RARITY_COLORS[rarity];
    const isGoldenDrop = p.isCallIn || rarity === 'legendary';
    const isRareDrop = !isGoldenDrop && rarity === 'rare';

    ctx.save();
    ctx.translate(p.x, p.y);

    // Shadow on ground
    const shadowScale = Math.max(0.35, 1 - p.z / 420);
    ctx.fillStyle = 'rgba(20, 24, 16, 0.30)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 21 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing pickup aura when landed
    if (p.z <= 1) {
      const pulse = 0.55 + Math.sin(time * 5.2 + p.bobPhase) * 0.25;
      const auraColor = isGoldenDrop ? '#ffd242' : isRareDrop ? rarityStyle.primary : meta.color;

      if (isGoldenDrop || isRareDrop) {
        // Rich translucent ground glow disc
        ctx.fillStyle = this.hexToRgba(auraColor, isGoldenDrop ? 0.20 : 0.14);
        ctx.beginPath();
        ctx.ellipse(0, 3, 29 + pulse * 4, 11 + pulse * 1.6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Outer rotating tactical dashed ellipse for Legendary / Call-In drops
        if (isGoldenDrop) {
          ctx.save();
          ctx.translate(0, 3);
          ctx.scale(1, 0.38);
          ctx.rotate(time * 1.1 + p.bobPhase);
          ctx.strokeStyle = 'rgba(255, 214, 68, 0.85)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, 33, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.strokeStyle = auraColor;
      ctx.globalAlpha = isGoldenDrop ? Math.min(1, pulse + 0.2) : pulse;
      ctx.lineWidth = isGoldenDrop ? 2.5 : isRareDrop ? 2.2 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 3, 24 + pulse * 4, 9.2 + pulse * 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const sway = p.z > 1 ? Math.sin(p.swayPhase) * 10 : 0;
    const floatBob = p.z <= 1 ? Math.sin(time * 3.8 + p.bobPhase) * 2.2 : 0;
    ctx.translate(sway, -p.z - floatBob);

    // Parachute canopy while falling
    if (p.z > 1) {
      ctx.strokeStyle = isGoldenDrop ? '#4a3b18' : '#383d2e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-24, -64);
      ctx.lineTo(-10, -14);
      ctx.moveTo(24, -64);
      ctx.lineTo(10, -14);
      ctx.moveTo(0, -68);
      ctx.lineTo(0, -14);
      ctx.stroke();

      // Base canopy dome (golden-amber for Legendary/Call-In, sky-blue for Rare, olive for Common)
      ctx.fillStyle = isGoldenDrop ? '#d9891c' : isRareDrop ? '#2c6fb3' : '#859462';
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(0, -60, 26, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();

      // Center striped gore panel for Rare / Legendary / Call-In canopies
      if (isGoldenDrop || isRareDrop) {
        ctx.fillStyle = isGoldenDrop ? '#ffe055' : '#73c7ff';
        ctx.beginPath();
        ctx.moveTo(0, -86);
        ctx.quadraticCurveTo(-10, -73, -10, -60);
        ctx.lineTo(10, -60);
        ctx.quadraticCurveTo(10, -73, 0, -86);
        ctx.closePath();
        ctx.fill();
      }

      // Outer ink outline & panel ribs
      ctx.beginPath();
      ctx.arc(0, -60, 26, Math.PI, 0, false);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(30, 27, 23, 0.5)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -86);
      ctx.quadraticCurveTo(-10, -73, -10, -60);
      ctx.moveTo(0, -86);
      ctx.quadraticCurveTo(10, -73, 10, -60);
      ctx.stroke();

      // Star / chevron trim on Golden (Legendary / Call-In) canopies
      if (isGoldenDrop) {
        ctx.fillStyle = '#b55612';
        ctx.font = '900 10px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', 0, -66);
      }
    }

    // Isometric Cartoon Military Supply Crate
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.1;

    // Top face (gilded plate for Call-In/Legendary, slate-blue tint for Rare, olive for Common)
    ctx.fillStyle = isGoldenDrop ? '#b09134' : isRareDrop ? '#5b7f94' : '#7f9455';
    ctx.beginPath();
    ctx.moveTo(-16, -15);
    ctx.lineTo(2, -23);
    ctx.lineTo(18, -15);
    ctx.lineTo(0, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Golden top-plate highlight bevel for Call-In / Legendary crates
    if (isGoldenDrop) {
      ctx.fillStyle = 'rgba(255, 236, 130, 0.42)';
      ctx.beginPath();
      ctx.moveTo(-11, -15);
      ctx.lineTo(2, -20.8);
      ctx.lineTo(13, -15);
      ctx.lineTo(0, -9.2);
      ctx.closePath();
      ctx.fill();
    }

    // Left front face
    ctx.fillStyle = isGoldenDrop ? '#6e6535' : isRareDrop ? '#4a6475' : PALETTE.crateGreen;
    ctx.beginPath();
    ctx.moveTo(-16, -15);
    ctx.lineTo(0, -7);
    ctx.lineTo(0, 7);
    ctx.lineTo(-16, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right shaded face
    ctx.fillStyle = isGoldenDrop ? '#524a25' : isRareDrop ? '#364b59' : PALETTE.crateDark;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(18, -15);
    ctx.lineTo(18, -1);
    ctx.lineTo(0, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rarity-colored metal latches & corner straps
    const latchColor = isGoldenDrop ? '#ffe047' : isRareDrop ? '#6bc5ff' : PALETTE.crateLatch;
    ctx.fillStyle = latchColor;
    ctx.fillRect(-11, -11, 3.5, 9);
    ctx.fillRect(-5, -8, 3.5, 9);
    ctx.fillRect(6, -9, 3.5, 9);

    // Reinforced corner trim accents for Rare / Legendary / Call-In crates
    if (isGoldenDrop || isRareDrop) {
      ctx.strokeStyle = latchColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-15, -11);
      ctx.lineTo(-15, -14.5);
      ctx.lineTo(-11, -16.5);
      ctx.moveTo(17, -11);
      ctx.lineTo(17, -14.5);
      ctx.lineTo(13, -16.5);
      ctx.stroke();
    }

    // Medkit red cross emblem or colored weapon badge on top plate
    if (p.kind === 'medkit') {
      ctx.fillStyle = '#f2f5f0';
      ctx.beginPath();
      ctx.arc(1, -15, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e03a3a';
      ctx.fillRect(-0.5, -18.5, 3, 7);
      ctx.fillRect(-2.5, -16.5, 7, 3);
    } else {
      ctx.fillStyle = meta.color;
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(1, -15, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Crisp floating short label above crate
    const shortTitle = !p.isCallIn && rarity === 'legendary' ? `★ ${meta.short}` : meta.short;
    const labelColor = rarity === 'common' ? meta.color : rarityStyle.primary;
    ctx.font = '900 10px "Trebuchet MS", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#141712';
    ctx.strokeText(shortTitle, 0, -28);
    ctx.fillStyle = labelColor;
    ctx.fillText(shortTitle, 0, -28);

    // Armory Call-In crate micro-tag ('★ CALL-IN')
    if (p.isCallIn) {
      ctx.font = '900 8.5px "Trebuchet MS", "Arial Black", sans-serif';
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#141712';
      ctx.strokeText('★ CALL-IN', 0, -39);
      ctx.fillStyle = '#ffe047';
      ctx.fillText('★ CALL-IN', 0, -39);
    }

    // World-Space Swap Prompt Pill when 2/2 heavy slots are full and player stands nearby
    if (isSwapCandidate && p.z <= 8) {
      const bounce = Math.sin(time * 7.5) * 2.4;
      const basePillY = p.isCallIn ? -56 : -46;
      const pillY = basePillY + bounce;
      const promptText = isTouchMode ? `TAP SWAP • ${meta.short}` : 'PRESS [F] SWAP';

      ctx.save();
      ctx.font = '900 9.5px "Trebuchet MS", "Arial Black", sans-serif';
      const pillW = Math.max(92, Math.ceil(ctx.measureText(promptText).width) + 16);
      const pillH = 18;

      // Dark #161812 pill with pulsing #ffe047 border
      ctx.fillStyle = '#161812';
      ctx.strokeStyle = '#ffe047';
      ctx.lineWidth = 2;
      this.roundRect(ctx, -pillW * 0.5, pillY - pillH * 0.5, pillW, pillH, 9);
      ctx.fill();
      ctx.stroke();

      // Downward pointer notch
      ctx.fillStyle = '#ffe047';
      ctx.beginPath();
      ctx.moveTo(-4, pillY + pillH * 0.5);
      ctx.lineTo(0, pillY + pillH * 0.5 + 4);
      ctx.lineTo(4, pillY + pillH * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffe047';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(promptText, 0, pillY + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawProjectiles(
    ctx: CanvasRenderingContext2D,
    projectiles: ProjectileEntity[],
    cameraX: number,
    viewW: number,
    time: number
  ): void {
    for (const p of projectiles) {
      if (p.x < cameraX - 100 || p.x > cameraX + viewW + 100) continue;

      if (p.kind === 'bullet' || p.kind === 'pellet') {
        // Glowing golden comic tracer streak (matching image.png!)
        const dx = p.x - p.prevX;
        const dy = p.y - p.prevY;
        const len = Math.hypot(dx, dy) || 1;
        const tailLen = p.kind === 'pellet' ? 18 : 34;
        const tx = p.x - (dx / len) * tailLen;
        const ty = p.y - p.z - (dy / len) * tailLen;

        ctx.save();
        const grad = ctx.createLinearGradient(tx, ty, p.x, p.y - p.z);
        grad.addColorStop(0, 'rgba(255, 232, 120, 0)');
        grad.addColorStop(0.55, p.color);
        grad.addColorStop(1, '#ffffff');
        ctx.strokeStyle = grad;
        ctx.lineWidth = p.kind === 'pellet' ? 2.4 : 3.2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(p.x, p.y - p.z);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'tank_shell') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y - p.z);
        ctx.rotate(ang);
        // Blazing artillery shell streak
        const grad = ctx.createLinearGradient(-46, 0, 10, 0);
        grad.addColorStop(0, 'rgba(255, 150, 40, 0)');
        grad.addColorStop(0.6, '#ffae33');
        grad.addColorStop(1, '#fffde0');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(-46, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();

        ctx.fillStyle = '#ffe57f';
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(4, 0, 8, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'rocket') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y - p.z);
        ctx.rotate(ang);
        // Exhaust flame cone
        ctx.fillStyle = '#ff8c24';
        ctx.beginPath();
        ctx.moveTo(-10, -4);
        ctx.lineTo(-24 - Math.random() * 8, 0);
        ctx.lineTo(-10, 4);
        ctx.closePath();
        ctx.fill();
        // Rocket body
        ctx.fillStyle = '#5a6b3d';
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 1.8;
        ctx.fillRect(-10, -3.5, 16, 7);
        ctx.strokeRect(-10, -3.5, 16, 7);
        // Red warhead
        ctx.fillStyle = '#db3b30';
        ctx.beginPath();
        ctx.moveTo(6, -5);
        ctx.lineTo(16, 0);
        ctx.lineTo(6, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'grenade') {
        // Ground shadow directly beneath grenade
        const sScale = Math.max(0.35, 1 - p.z / 200);
        ctx.fillStyle = 'rgba(20, 22, 16, 0.32)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 8 * sScale, 3.5 * sScale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(p.x, p.y - p.z);
        ctx.rotate(p.rotation);
        // Pineapple grenade
        ctx.fillStyle = '#556e35';
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.2, 7.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Top fuse lever
        ctx.fillStyle = '#9da695';
        ctx.fillRect(-2.5, -10, 5, 3.5);
        ctx.strokeRect(-2.5, -10, 5, 3.5);
        // Flashing armed spark
        if (Math.floor(time * 18) % 2 === 0) {
          ctx.fillStyle = '#ffef6b';
          ctx.beginPath();
          ctx.arc(0, -11, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (p.kind === 'arrow') {
        // Ground shadow
        ctx.fillStyle = 'rgba(20, 22, 16, 0.18)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 7, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();

        const ang = Math.atan2(p.vy - p.vz, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y - p.z);
        ctx.rotate(ang);
        ctx.strokeStyle = '#5e3c1f';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        // Steel arrowhead
        ctx.fillStyle = '#cfd6de';
        ctx.beginPath();
        ctx.moveTo(8, -3);
        ctx.lineTo(14, 0);
        ctx.lineTo(8, 3);
        ctx.closePath();
        ctx.fill();
        // White fletching
        ctx.strokeStyle = p.faction === 'ally' ? '#dce8ff' : '#ffd8d8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-12, -3);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-12, 3);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawCorpse(ctx: CanvasRenderingContext2D, c: CorpseProp): void {
    const fade = Math.min(1, c.life / 1.4);
    const isAlly = c.faction === 'ally';
    ctx.save();
    ctx.globalAlpha = fade;

    // Ground shadow beneath flying/fallen soldier
    const sScale = Math.max(0.4, 1 - c.z / 260);
    ctx.fillStyle = 'rgba(20, 24, 16, 0.24)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 3, 18 * sScale, 5 * sScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(c.x, c.y - c.z);
    ctx.rotate(c.rotation);

    // Kicking boots / legs
    ctx.fillStyle = '#734828';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-18, -3.5, 5, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-16, 4.5, 5, 3, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tunic torso
    const tunic = isAlly ? PALETTE.allyBlue : PALETTE.enemyRed;
    ctx.fillStyle = tunic;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    this.roundRect(ctx, -14, -8, 22, 16, 5);
    ctx.fill();
    ctx.stroke();

    // Belt
    ctx.fillStyle = '#573a22';
    ctx.fillRect(-7, -8, 4, 16);
    ctx.strokeRect(-7, -8, 4, 16);

    // Peach cartoon head with funny X-X defeated eyes
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath();
    ctx.arc(14, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cartoon X eyes
    ctx.strokeStyle = '#1b1815';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(11, -3);
    ctx.lineTo(14.5, 0.5);
    ctx.moveTo(14.5, -3);
    ctx.lineTo(11, 0.5);
    ctx.moveTo(11, 2.5);
    ctx.lineTo(14.5, 6);
    ctx.moveTo(14.5, 2.5);
    ctx.lineTo(11, 6);
    ctx.stroke();

    // Kettle / Spiked helmet tipped on top of head
    ctx.fillStyle = isAlly ? '#a4afb9' : '#424854';
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(16, 0, 9.8, -Math.PI * 0.52, Math.PI * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[], cameraX: number, viewW: number): void {
    for (const pt of particles) {
      if (pt.x < cameraX - 180 || pt.x > cameraX + viewW + 180) continue;
      const t = 1 - pt.life / pt.maxLife;
      const size = pt.size + (pt.endSize - pt.size) * t;
      const alpha = pt.alpha * (1 - t);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y - pt.z);

      if (pt.kind === 'ring') {
        ctx.scale(1, 0.52);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.5, 6 * (1 - t));
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'slash') {
        ctx.rotate(pt.rotation);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.5, 4 * (1 - t));
        ctx.beginPath();
        ctx.arc(0, 0, size, -0.8, 0.8);
        ctx.stroke();
      } else if (pt.kind === 'casing') {
        ctx.rotate(pt.rotation);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = '#3d2f12';
        ctx.lineWidth = 0.8;
        ctx.fillRect(-size, -size * 0.45, size * 2, size * 0.9);
        ctx.strokeRect(-size, -size * 0.45, size * 2, size * 0.9);
      } else if (pt.kind === 'wood' || pt.kind === 'debris') {
        ctx.rotate(pt.rotation);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = PALETTE.outline;
        ctx.lineWidth = 1.2;
        ctx.fillRect(-size * 0.6, -size * 0.3, size * 1.2, size * 0.6);
        ctx.strokeRect(-size * 0.6, -size * 0.3, size * 1.2, size * 0.6);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.5, size), 0, Math.PI * 2);
        ctx.fill();
        if (pt.outline) {
          ctx.strokeStyle = 'rgba(28, 24, 20, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    for (const ft of texts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px "Trebuchet MS", "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#171512';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    if (clean.length === 6) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
      }
    }
    return `rgba(255, 210, 66, ${Math.max(0, Math.min(1, alpha))})`;
  }

  private drawOffscreenIndicators(ctx: CanvasRenderingContext2D, state: RenderState): void {
    if (!state.showCrosshair) return;
    const { cameraX, viewW } = state;
    const usedLeftYs: number[] = [];
    const usedRightYs: number[] = [];

    const drawEdgeBadge = (worldX: number, worldY: number, text: string, color: string) => {
      if (worldX >= cameraX - 24 && worldX <= cameraX + viewW + 24) return;
      const isLeft = worldX < cameraX - 24;
      const label = isLeft ? `◀ ${text}` : `${text} ▶`;

      ctx.save();
      ctx.font = '900 10px "Trebuchet MS", sans-serif';
      const badgeW = Math.max(56, Math.ceil(ctx.measureText(label).width) + 16);
      const sx = isLeft ? badgeW * 0.5 + 8 : viewW - badgeW * 0.5 - 8;
      let sy = Math.max(130, Math.min(LOGICAL_HEIGHT - 130, worldY));
      const used = isLeft ? usedLeftYs : usedRightYs;
      for (const uy of used) {
        if (Math.abs(sy - uy) < 34) {
          sy = uy + 36;
        }
      }
      sy = Math.max(130, Math.min(LOGICAL_HEIGHT - 120, sy));
      used.push(sy);

      ctx.translate(sx, sy);
      ctx.fillStyle = 'rgba(24, 26, 22, 0.88)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      this.roundRect(ctx, -badgeW * 0.5, -13, badgeW, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0);
      ctx.restore();
    };

    for (const tank of state.tanks) {
      const spentHull = tank.shells <= 0 && tank.mgAmmo <= 0 && !tank.occupied;
      if (!tank.occupied && !spentHull) {
        drawEdgeBadge(tank.x, tank.y - 30, 'TANK', '#86e342');
      }
    }

    // Offscreen Allied Camp under-siege alert
    const campUnderSiege =
      state.alliedCamp.hitFlash > 0 ||
      state.alliedCamp.ghostHp > state.alliedCamp.hp + 1 ||
      state.alliedCamp.hp / Math.max(1, state.alliedCamp.maxHp) < 0.25;
    if (
      campUnderSiege &&
      (state.alliedCamp.x < cameraX - 24 || state.alliedCamp.x > cameraX + viewW + 24)
    ) {
      const siegeColor = Math.sin(state.time * 12) > 0 ? '#ff5b4d' : '#ffd242';
      drawEdgeBadge(state.alliedCamp.x, state.alliedCamp.y - 25, '⚠ CAMP HIT', siegeColor);
    }

    // Offscreen Enemy Barracks objective marker
    if (
      state.enemyBarracks &&
      !state.enemyBarracks.destroyed &&
      (state.enemyBarracks.x < cameraX - 24 || state.enemyBarracks.x > cameraX + viewW + 24)
    ) {
      drawEdgeBadge(state.enemyBarracks.x, state.enemyBarracks.y - 25, 'BARRACKS', '#ff4d4d');
    }

    // Show at most 1 offscreen pickup, prioritizing Call-In & Legendary crates
    let bestPickup: PickupEntity | null = null;
    let bestScore = Infinity;
    for (const p of state.pickups) {
      if (p.x >= cameraX - 24 && p.x <= cameraX + viewW + 24) continue;
      const priorityBonus =
        (p.isCallIn ? 2600 : 0) +
        (p.rarity === 'legendary' ? 1800 : p.rarity === 'rare' ? 550 : 0) +
        (p.z > 5 ? 600 : 0);
      const score = Math.abs(p.x - state.player.x) - priorityBonus;
      if (score < bestScore) {
        bestScore = score;
        bestPickup = p;
      }
    }
    if (bestPickup) {
      const isHighTier = bestPickup.isCallIn || bestPickup.rarity === 'legendary';
      const badgeLabel = isHighTier ? '★ DROP' : 'DROP';
      const badgeColor = isHighTier
        ? '#ffd242'
        : bestPickup.rarity === 'rare'
          ? RARITY_COLORS.rare.primary
          : '#f5cb38';
      drawEdgeBadge(bestPickup.x, bestPickup.y - 20, badgeLabel, badgeColor);
    }
  }

  private drawCrosshair(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    bloom: number,
    inTank: boolean
  ): void {
    ctx.save();
    ctx.translate(x, y);
    const gap = (inTank ? 9 : 6) + bloom * 10;
    const len = inTank ? 11 : 8;

    ctx.strokeStyle = 'rgba(20, 18, 14, 0.72)';
    ctx.lineWidth = 4;
    this.crosshairPaths(ctx, gap, len, inTank);

    ctx.strokeStyle = inTank ? '#ffdf59' : '#f7e063';
    ctx.lineWidth = 2;
    this.crosshairPaths(ctx, gap, len, inTank);

    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private crosshairPaths(ctx: CanvasRenderingContext2D, gap: number, len: number, inTank: boolean): void {
    ctx.beginPath();
    ctx.moveTo(-gap - len, 0);
    ctx.lineTo(-gap, 0);
    ctx.moveTo(gap, 0);
    ctx.lineTo(gap + len, 0);
    ctx.moveTo(0, -gap - len);
    ctx.lineTo(0, -gap);
    ctx.moveTo(0, gap);
    ctx.lineTo(0, gap + len);
    ctx.stroke();

    if (inTank) {
      ctx.beginPath();
      ctx.arc(0, 0, gap + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawTouchReticle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    firing: boolean,
    inTank: boolean,
    bloom: number,
    time: number
  ): void {
    ctx.save();
    ctx.translate(x, y);

    const pulse = 1 + Math.sin(time * 14) * 0.04;
    const outerR = ((inTank ? 30 : 25) + bloom * 5) * pulse;
    const tickLen = inTank ? 9 : 7;

    // Soft halo slightly wider than a fingertip so aim stays clearly visible
    ctx.fillStyle = firing ? 'rgba(255, 214, 72, 0.13)' : 'rgba(255, 236, 130, 0.08)';
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Dark outline for crisp contrast against bright grass/dirt
    ctx.strokeStyle = 'rgba(18, 18, 14, 0.72)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing golden/amber outer ring
    ctx.strokeStyle = firing ? (inTank ? '#ffba3b' : '#ffe047') : '#f5e27a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // 4 directional outer ticks pointing inward around the fingertip
    const drawTicks = () => {
      ctx.beginPath();
      ctx.moveTo(-outerR - tickLen, 0);
      ctx.lineTo(-outerR + 3, 0);
      ctx.moveTo(outerR - 3, 0);
      ctx.lineTo(outerR + tickLen, 0);
      ctx.moveTo(0, -outerR - tickLen);
      ctx.lineTo(0, -outerR + 3);
      ctx.moveTo(0, outerR - 3);
      ctx.lineTo(0, outerR + tickLen);
      ctx.stroke();
    };
    ctx.strokeStyle = 'rgba(18, 18, 14, 0.72)';
    ctx.lineWidth = 4;
    drawTicks();
    ctx.strokeStyle = firing ? '#ff7d38' : '#ffe047';
    ctx.lineWidth = 2.1;
    drawTicks();

    // Crisp center dot
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  private drawAimGuide(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { lockedTargetPos, isAutoLocked, time } = state;

    // Highlight locked enemy / barracks target (works on both desktop cursor snap & mobile Smart Lock)
    if (lockedTargetPos && state.player.alive) {
      this.drawTargetLock(ctx, lockedTargetPos.x, lockedTargetPos.y, lockedTargetPos.isBoss, isAutoLocked, time);
    }
  }

  private drawTargetLock(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isBoss: boolean,
    isAutoLocked: boolean,
    time: number
  ): void {
    ctx.save();
    ctx.translate(x, y);

    const pulse = 1 + Math.sin(time * 12) * 0.08;
    const r = (isBoss ? 32 : 21) * pulse;
    const corner = isBoss ? 10 : 7;

    ctx.strokeStyle = isAutoLocked ? '#ffe047' : '#ff3d47';
    ctx.lineWidth = isAutoLocked ? 2.8 : 2.3;

    // Corner brackets [ ]
    ctx.beginPath();
    // Top-left
    ctx.moveTo(-r, -r + corner);
    ctx.lineTo(-r, -r);
    ctx.lineTo(-r + corner, -r);
    // Top-right
    ctx.moveTo(r - corner, -r);
    ctx.lineTo(r, -r);
    ctx.lineTo(r, -r + corner);
    // Bottom-right
    ctx.moveTo(r, r - corner);
    ctx.lineTo(r, r);
    ctx.lineTo(r - corner, r);
    // Bottom-left
    ctx.moveTo(-r + corner, r);
    ctx.lineTo(-r, r);
    ctx.lineTo(-r, r - corner);
    ctx.stroke();

    // Center target dot
    ctx.fillStyle = isAutoLocked ? '#ffe047' : '#ff3d47';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Crisp "AUTO" or "LOCK" tag
    ctx.font = '900 9px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#171512';
    const label = isAutoLocked ? 'AUTO' : 'TARGET';
    ctx.strokeText(label, 0, -r - 4);
    ctx.fillStyle = isAutoLocked ? '#ffe047' : '#ffdf59';
    ctx.fillText(label, 0, -r - 4);

    ctx.restore();
  }

  private drawGrenadePreview(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const gp = state.grenadePreview;
    if (!gp || !state.player.alive) return;

    const { startX, startY, targetX, targetY, radius } = gp;
    const { time, soldiers } = state;

    ctx.save();

    // 1. Highlight every enemy inside the grenade's actual blast footprint
    for (const s of soldiers) {
      if (s.faction !== 'enemy' || s.hp <= 0) continue;
      const dx = s.x - targetX;
      const dy = (s.y - targetY) * 1.35;
      if (Math.hypot(dx, dy) <= radius) {
        const r = UNIT_STATS[s.kind].radius + 6;
        ctx.save();
        ctx.translate(s.x, s.y + 2);
        ctx.scale(1, 0.45);
        ctx.strokeStyle = '#b9f542';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Perspective ground blast circle on the battlefield road
    const pulse = 1 + Math.sin(time * 10) * 0.03;
    ctx.save();
    ctx.translate(targetX, targetY);
    ctx.scale(1, 0.52);

    ctx.fillStyle = 'rgba(185, 245, 66, 0.15)';
    ctx.beginPath();
    ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(20, 24, 16, 0.65)';
    ctx.lineWidth = 4.2;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -time * 28;
    ctx.beginPath();
    ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#c6ff4d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bullseye ring
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffe259';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.moveTo(-20, 0);
    ctx.lineTo(20, 0);
    ctx.moveTo(0, -20);
    ctx.lineTo(0, 20);
    ctx.stroke();
    ctx.restore();

    // 3. Animated 2.5D parabolic arc from player hand to landing spot
    const dist = Math.hypot(targetX - startX, targetY - startY);
    const arcHeight = 58 + dist * 0.22;
    const ctrlX = (startX + targetX) * 0.5;
    const ctrlY = Math.min(startY, targetY) - arcHeight;

    ctx.strokeStyle = 'rgba(20, 24, 16, 0.6)';
    ctx.lineWidth = 4.5;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -time * 42;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, targetX, targetY);
    ctx.stroke();

    ctx.strokeStyle = '#d9ff66';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, targetX, targetY);
    ctx.stroke();

    ctx.restore();
  }
}
