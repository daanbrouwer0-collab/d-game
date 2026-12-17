// multi-game/olympos-scapes/sanctuary-renderer.js
// Olympos Scapes — interactive Greek sanctuary estate renderer.

import { LANDMARKS, STYLES, getStyle } from './mythology.js';
import { getAvailableTasks } from './sanctuary.js';
import { WORLD_WIDTH, WORLD_HEIGHT, SANCTUARY_PLOTS, BUILDABLE_STRUCTURES } from './mythology.js';

/**
 * Create a sanctuary renderer bound to a canvas element.
 * @param {HTMLCanvasElement} canvas
 * @returns {{ resize: Function, draw: Function, hitTestLandmark: Function, triggerRestoreBurst: Function }}
 */
export function createSanctuaryRenderer(canvas) {
  // ---- Internal state ----
  let ctx = null;
  let width = 0;
  let height = 0;
  let dpr = 1;

  // Background images (loaded lazily, only in browser)
  let ruinsImage = null;
  let restoredImage = null;
  let panoramaImage = null;
  let ruinsLoaded = false;
  let restoredLoaded = false;
  let panoramaLoaded = false;

  // Structure sprites map (stage3 / main sprite)
  const structureSprites = new Map();
  // Per-stage sprite map keyed by "${structId}:stage${N}"
  const stageSprites = new Map();

  // Restore burst animation state
  let bursts = [];
  const BURST_LIFETIME = 1200; // ms

  // Animation time tracking
  let animTime = 0;

  // Camera/panning state for panoramic world
  let scrollX = 0;
  let targetScrollX = null;
  let scrollAnimFrom = 0;
  let scrollAnimStart = 0;
  const SCROLL_ANIM_MS = 320;
  let panVelocity = 0;

  // Attempt to load background images (browser only)
  if (typeof Image !== 'undefined') {
    ruinsImage = new Image();
    ruinsImage.onload = () => { ruinsLoaded = true; };
    ruinsImage.onerror = () => { ruinsLoaded = false; };
    ruinsImage.src = './assets/sanctuary-ruins.jpg';

    restoredImage = new Image();
    restoredImage.onload = () => { restoredLoaded = true; };
    restoredImage.onerror = () => { restoredLoaded = false; };
    restoredImage.src = './assets/sanctuary-restored.jpg';

    panoramaImage = new Image();
    panoramaImage.onload = () => { panoramaLoaded = true; };
    panoramaImage.onerror = () => { panoramaLoaded = false; };
    panoramaImage.src = './assets/sanctuary-panorama.jpg';

    // Preload all 9 structure sprites (stage3 / main)
    for (const struct of BUILDABLE_STRUCTURES) {
      if (struct.sprite) {
        const img = new Image();
        const entry = { img, loaded: false };
        img.onload = () => { entry.loaded = true; };
        img.onerror = () => { entry.loaded = false; };
        img.src = struct.sprite;
        structureSprites.set(struct.id, entry);
      }
    }

    // Preload per-stage sprites (stage1, stage2, etc.) from stageSprites map
    for (const struct of BUILDABLE_STRUCTURES) {
      if (struct.stageSprites) {
        for (const [stageKey, spritePath] of Object.entries(struct.stageSprites)) {
          const key = `${struct.id}:${stageKey}`;
          const img = new Image();
          const entry = { img, loaded: false };
          img.onload = () => { entry.loaded = true; };
          img.onerror = () => { entry.loaded = false; };
          img.src = spritePath;
          stageSprites.set(key, entry);
        }
      }
    }
  }

  /**
   * Compute the pixel-locked draw box for a stage sprite so that Stage 1 -> Stage 2 -> Stage 3
   * stay perfectly aligned on the exact same width & bottom baseline (zero vertical jumping).
   * @param {string} structureId The structure ID.
   * @param {HTMLImageElement} stageImg The image element for the stage sprite.
   * @returns {{ dw: number, dh: number, dx: number, dy: number }}
   */
  function computeStageDrawBox(structureId, stageImg) {
    const renderSize = BUILDABLE_STRUCTURES.find(s => s.id === structureId)?.renderSize || 165;
    const s3Entry = structureSprites.get(structureId);

    let baseW = renderSize;
    let baseBottomY = 0;

    if (s3Entry && s3Entry.loaded) {
      const s3 = s3Entry.img;
      const s3Aspect = s3.width / s3.height;
      if (s3Aspect > 1) {
        baseW = renderSize;
      } else {
        baseW = renderSize * s3Aspect;
      }
      // Stage 3 is anchored at dy = -dh * 0.72, so the bottom baseline relative to plot.y is:
      // baseBottomY = dh - (dh * 0.72) = dh * 0.28
      const s3Dh = s3Aspect > 1 ? renderSize / s3Aspect : renderSize;
      baseBottomY = s3Dh * 0.28;
    } else {
      // Headless fallback: compute directly from stageImg and renderSize
      const aspect = stageImg.width / stageImg.height;
      if (aspect > 1) {
        baseW = renderSize;
      } else {
        baseW = renderSize * aspect;
      }
      const dh = aspect > 1 ? renderSize / aspect : renderSize;
      baseBottomY = dh * 0.28; // Fallback: dy = baseBottomY - dh = -dh * 0.72 (matches old formula)
    }

    // Lock footprint width to baseW for ALL stages (stage1, stage2, stage3)
    const dw = baseW;
    const sImgAspect = stageImg.width / stageImg.height;
    let dh = dw / sImgAspect;

    // Softly cap height so it doesn't exceed renderSize * 1.15
    if (dh > renderSize * 1.15) {
      dh = renderSize * 1.15;
    }

    // Anchor bottom edge to exact baseBottomY: dy = baseBottomY - dh
    const dx = -dw / 2;
    const dy = baseBottomY - dh;

    return { dw, dh, dx, dy };
  }

  // ---- Resize ----
  function resize() {
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;

    const rect = canvas.getBoundingClientRect
      ? canvas.getBoundingClientRect()
      : { width: canvas.width || 390, height: canvas.height || 390 };

    width = rect.width || canvas.width || 390;
    height = rect.height || canvas.height || 390;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  // ---- Drawing helpers ----

  function drawBackground() {
    if (!ctx) return;
    if (ruinsLoaded && ruinsImage) {
      ctx.drawImage(ruinsImage, 0, 0, width, height);
    } else {
      // Scenic Mediterranean gradient fallback
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#87ceeb');   // sky blue
      grad.addColorStop(0.4, '#b0e0e6'); // powder blue
      grad.addColorStop(0.7, '#d2b48c'); // tan (mountainside)
      grad.addColorStop(1, '#8b7355');   // dark tan (ruins)
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle mountain silhouette
      ctx.beginPath();
      ctx.moveTo(0, height * 0.5);
      ctx.lineTo(width * 0.15, height * 0.3);
      ctx.lineTo(width * 0.3, height * 0.45);
      ctx.lineTo(width * 0.5, height * 0.2);
      ctx.lineTo(width * 0.7, height * 0.4);
      ctx.lineTo(width * 0.85, height * 0.25);
      ctx.lineTo(width, height * 0.5);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fillStyle = 'rgba(139, 115, 85, 0.4)';
      ctx.fill();
    }
  }

  function drawLandmarkRestored(lm, stage, styleId, isPreview) {
    if (!ctx) return;

    const cx = lm.zone.x * width;
    const cy = lm.zone.y * height;
    const rx = lm.zone.rx * width;
    const ry = lm.zone.ry * height;

    // Clip elliptical region
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();

    // Draw restored image or gradient fallback inside ellipse
    if (restoredLoaded && restoredImage) {
      ctx.globalAlpha = (stage >= 2 || isPreview) ? 1.0 : 0.55;
      ctx.drawImage(restoredImage, 0, 0, width, height);
    } else {
      // Gradient fallback for restored zone
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
      if (stage >= 2 || isPreview) {
        grad.addColorStop(0, 'rgba(255, 248, 220, 0.9)');
        grad.addColorStop(1, 'rgba(218, 165, 32, 0.6)');
      } else {
        grad.addColorStop(0, 'rgba(200, 200, 180, 0.5)');
        grad.addColorStop(1, 'rgba(150, 140, 120, 0.3)');
      }
      ctx.globalAlpha = (stage >= 2 || isPreview) ? 1.0 : 0.55;
      ctx.fillStyle = grad;
      ctx.fill();
    }

    ctx.globalAlpha = 1.0;
    ctx.restore();

    // Architectural style flair for fully restored or previewed landmarks
    if (stage >= 2 || isPreview) {
      const style = getStyle(styleId);
      if (style) {
        drawStyleFlair(cx, cy, rx, ry, style);
      }
    }

    // Ambient life animations for fully restored landmarks
    if (stage >= 2 && !isPreview) {
      drawAmbientLife(lm.id, cx, cy, rx, ry);
    }
  }

  function drawStyleFlair(cx, cy, rx, ry, style) {
    if (!ctx) return;

    ctx.save();

    switch (style.id) {
      case 'doric_gold':
        // Delicate warm golden halo
        const goldGrad = ctx.createRadialGradient(cx, cy, rx * 0.5, cx, cy, rx);
        goldGrad.addColorStop(0, 'rgba(232, 184, 75, 0.1)');
        goldGrad.addColorStop(1, 'rgba(232, 184, 75, 0)');
        ctx.fillStyle = goldGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, rx, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'aegean_azure':
        // Subtle turquoise shimmer
        const azureGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 0.8);
        azureGrad.addColorStop(0, 'rgba(56, 182, 255, 0.08)');
        azureGrad.addColorStop(1, 'rgba(56, 182, 255, 0)');
        ctx.fillStyle = azureGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'marble_ivory':
        // Luminous ivory glow
        const ivoryGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 0.9);
        ivoryGrad.addColorStop(0, 'rgba(242, 231, 213, 0.15)');
        ivoryGrad.addColorStop(1, 'rgba(242, 231, 213, 0)');
        ctx.fillStyle = ivoryGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, rx * 0.9, 0, Math.PI * 2);
        ctx.fill();
        break;
    }

    ctx.restore();
  }

  function drawAmbientLife(landmarkId, cx, cy, rx, ry) {
    if (!ctx) return;

    ctx.save();

    switch (landmarkId) {
      case 'fountain':
        // Subtle water shimmer
        const t = animTime * 0.002;
        ctx.fillStyle = 'rgba(56, 182, 255, 0.3)';
        for (let i = 0; i < 4; i++) {
          const phase = t + i * 0.8;
          const px = cx + Math.cos(phase) * rx * 0.4;
          const py = cy + Math.sin(phase * 1.2) * ry * 0.3;
          ctx.beginPath();
          ctx.arc(px, py, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;

      case 'gate':
        // Subtle warm glow
        const flicker = Math.sin(animTime * 0.003) * 0.1 + 0.9;
        const gateGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 0.6);
        gateGrad.addColorStop(0, `rgba(255, 200, 100, ${0.15 * flicker})`);
        gateGrad.addColorStop(1, 'rgba(255, 200, 100, 0)');
        ctx.fillStyle = gateGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, rx * 0.6, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'oracle':
        // Delicate mist particles
        ctx.fillStyle = 'rgba(255, 215, 173, 0.2)';
        for (let i = 0; i < 6; i++) {
          const phase = animTime * 0.001 + i * 1.1;
          const mx = cx + Math.cos(phase) * rx * 0.5;
          const my = cy + Math.sin(phase * 0.8) * ry * 0.4;
          ctx.beginPath();
          ctx.arc(mx, my, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        break;

      case 'olive_grove':
        // Drifting golden olive petals (subtle)
        ctx.fillStyle = 'rgba(67, 199, 120, 0.3)';
        for (let i = 0; i < 5; i++) {
          const phase = animTime * 0.001 + i * 1.3;
          const px = cx + Math.cos(phase) * rx * 0.5;
          const py = cy + Math.sin(phase * 0.7) * ry * 0.4;
          ctx.beginPath();
          ctx.ellipse(px, py, 2, 4, phase, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
    }

    ctx.restore();
  }

  function drawPins(progress, uiState) {
    if (!ctx) return;

    const availableTasks = getAvailableTasks(progress);
    const nextTaskLandmarkId = availableTasks.length > 0 ? availableTasks[0].landmarkId : null;

    for (const lm of LANDMARKS) {
      const cx = lm.zone.x * width;
      const cy = lm.zone.y * height;
      const stage = progress.landmarkStage?.[lm.id] || 0;

      // Pulsing golden star/hammer badge on next available task landmark
      if (lm.id === nextTaskLandmarkId) {
        const pulse = Math.sin(animTime * 0.003) * 0.2 + 1.0;
        const radius = width * 0.04 * pulse;

        ctx.save();
        // Golden glow
        const glowGrad = ctx.createRadialGradient(cx, cy - ry(lm), 0, cx, cy - ry(lm), radius);
        glowGrad.addColorStop(0, 'rgba(255, 215, 0, 0.8)');
        glowGrad.addColorStop(1, 'rgba(255, 215, 0, 0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(cx, cy - ry(lm), radius, 0, Math.PI * 2);
        ctx.fill();

        // Star badge
        ctx.fillStyle = '#ffd700';
        ctx.strokeStyle = '#daa520';
        ctx.lineWidth = 1.5;
        drawStar(cx, cy - ry(lm), radius * 0.6);
        ctx.restore();
      }

      // Subtle painter badge on restored landmark when selected
      if (stage >= 2 && uiState.selectedLandmarkId === lm.id) {
        ctx.save();
        ctx.fillStyle = 'rgba(147, 112, 219, 0.8)';
        ctx.strokeStyle = '#6a5acd';
        ctx.lineWidth = 2;
        const badgeRadius = width * 0.035;
        ctx.beginPath();
        ctx.arc(cx + rx(lm), cy - ry(lm), badgeRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Painter palette icon (simplified)
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(cx + rx(lm), cy - ry(lm), badgeRadius * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawStar(cx, cy, radius) {
    if (!ctx) return;
    const spikes = 5;
    const outerRadius = radius;
    const innerRadius = radius * 0.4;
    let rot = Math.PI / 2 * 3;
    const step = Math.PI / spikes;

    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
      rot += step;
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function rx(lm) { return lm.zone.rx * width; }
  function ry(lm) { return lm.zone.ry * height; }

  // ---- Temple Construction Renderer (4-Stage Grand Greek Temple) ----

  function drawTempleConstruction(progress, uiState) {
    if (!ctx) return;

    const templeLm = LANDMARKS.find(l => l.id === 'temple');
    if (!templeLm) return;

    const cx = templeLm.zone.x * width;
    const cy = templeLm.zone.y * height;
    const rxVal = templeLm.zone.rx * width;
    const ryVal = templeLm.zone.ry * height;

    // Support both progress.templeStage and previewTempleStyle for UI preview
    const stage = progress.templeStage || 0;
    const styleId = uiState.previewTempleStyle || progress.templeStyle || 'doric_gold';

    ctx.save();

    switch (stage) {
      case 0:
        drawTempleStage0_RuinedPlinth(cx, cy, rxVal, ryVal);
        break;
      case 1:
        drawTempleStage1_Foundation(cx, cy, rxVal, ryVal);
        break;
      case 2:
        drawTempleStage2_Columns(cx, cy, rxVal, ryVal);
        break;
      case 3:
        drawTempleStage3_Roof(cx, cy, rxVal, ryVal);
        break;
      case 4:
        drawTempleStage4_Complete(cx, cy, rxVal, ryVal, styleId);
        break;
    }

    ctx.restore();
  }

  function drawTempleStage0_RuinedPlinth(cx, cy, rx, ry) {
    // Pure sanctuary-ruins.jpg + single subtle pulsing golden star dot if temple is next buildable.
    
    // Pulsing golden beacon
    const pulse = Math.sin(animTime * 0.003) * 0.3 + 1.0;
    const glowRadius = rx * 0.4 * pulse;

    const glowGrad = ctx.createRadialGradient(cx, cy - ry * 0.3, 0, cx, cy - ry * 0.3, glowRadius);
    glowGrad.addColorStop(0, 'rgba(255, 215, 0, 0.7)');
    glowGrad.addColorStop(1, 'rgba(255, 215, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - ry * 0.3, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    // Temple emoji badge
    ctx.font = `${rx * 0.5}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd700';
    ctx.fillText('🏛️', cx, cy - ry * 0.3);
  }

  function drawTempleStage1_Foundation(cx, cy, rx, ry) {
    // Cleanly clipped reveal of ONLY the bottom 38% of the temple ellipse from sanctuary-restored.jpg (revealing the real painted marble steps & base!) + 4 tiny warm golden sparkles.
    
    if (restoredLoaded && restoredImage) {
      ctx.save();
      
      // Clip to the exact elliptical region
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      
      // Reveal only the bottom 38% (top edge starts at 62% down)
      const revealTop = cy + ry * (1 - 0.38) * 2; 
      ctx.beginPath();
      ctx.rect(cx - rx, revealTop, rx * 2, ry * 2);
      ctx.clip();
      
      ctx.globalAlpha = 1.0;
      ctx.drawImage(restoredImage, 0, 0, width, height);
      ctx.restore();
    }

    // 4 tiny warm golden sparkles
    ctx.fillStyle = 'rgba(255, 215, 0, 0.8)';
    for (let i = 0; i < 4; i++) {
      const angle = animTime * 0.002 + i * (Math.PI * 2 / 4);
      const sx = cx + Math.cos(angle) * rx * 0.6;
      const sy = cy + ry * 0.5 + Math.sin(angle) * ry * 0.1;
      ctx.beginPath();
      ctx.arc(sx, sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTempleStage2_Columns(cx, cy, rx, ry) {
    // Cleanly clipped reveal of the bottom 68% of the temple ellipse from sanctuary-restored.jpg (revealing the real painted marble columns!) + subtle warm shimmer.
    
    if (restoredLoaded && restoredImage) {
      ctx.save();
      
      // Clip to the exact elliptical region
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      
      // Reveal only the bottom 68% (top edge starts at 32% down)
      const revealTop = cy + ry * (1 - 0.68) * 2;
      ctx.beginPath();
      ctx.rect(cx - rx, revealTop, rx * 2, ry * 2);
      ctx.clip();
      
      ctx.globalAlpha = 1.0;
      ctx.drawImage(restoredImage, 0, 0, width, height);
      ctx.restore();
    }

    // Subtle warm shimmer (golden dust motes)
    ctx.fillStyle = 'rgba(255, 215, 0, 0.6)';
    for (let i = 0; i < 8; i++) {
      const phase = animTime * 0.001 + i * 0.7;
      const mx = cx + Math.cos(phase) * rx * 0.5;
      const my = cy - ry * 0.2 + Math.sin(phase * 0.7) * ry * 0.3 - (animTime % 2000) / 2000 * ry * 0.4;
      ctx.beginPath();
      ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTempleStage3_Roof(cx, cy, rx, ry) {
    // Cleanly clipped reveal of 100% of the temple ellipse at 0.90 alpha from sanctuary-restored.jpg.
    
    if (restoredLoaded && restoredImage) {
      ctx.save();
      
      // Clip to the exact elliptical region
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      
      ctx.globalAlpha = 0.90;
      ctx.drawImage(restoredImage, 0, 0, width, height);
      ctx.restore();
    }
    
    // Shimmering golden glint on pediment
    const glintPhase = animTime * 0.003;
    const glintX = cx + Math.cos(glintPhase) * rx * 0.2;
    const glintY = cy - ry * 0.5;
    ctx.fillStyle = 'rgba(255, 255, 200, 0.9)';
    ctx.beginPath();
    ctx.arc(glintX, glintY, rx * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTempleStage4_Complete(cx, cy, rx, ry, styleId) {
    // Full 1.0 crisp reveal of the painted Parthenon Temple from sanctuary-restored.jpg with ONLY a super-delicate warm golden aura rim (alpha <= 0.14) tinted by the chosen style!

    if (restoredLoaded && restoredImage) {
      ctx.save();
      
      // Clip to the exact elliptical region
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      
      ctx.globalAlpha = 1.0;
      ctx.drawImage(restoredImage, 0, 0, width, height);
      ctx.restore();
    }

    // Super-delicate warm golden aura rim tinted by chosen style
    const style = getStyle(styleId);
    if (style) {
      let glowColor = 'rgba(232, 184, 75, 0.14)'; // default doric_gold
      if (style.id === 'aegean_azure') {
        glowColor = 'rgba(56, 182, 255, 0.14)';
      } else if (style.id === 'marble_ivory') {
        glowColor = 'rgba(242, 231, 213, 0.14)';
      }

      ctx.save();
      
      // Draw soft outer glow rim
      const glowGrad = ctx.createRadialGradient(cx, cy, rx * 0.8, cx, cy, rx);
      glowGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      glowGrad.addColorStop(1, glowColor);
      
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 1.1, ry * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    }
  }



  function drawBursts() {
    if (!ctx) return;

    const now = Date.now();
    const worldScale = height / WORLD_HEIGHT;
    bursts = bursts.filter(b => now - b.startTime < BURST_LIFETIME);

    for (const burst of bursts) {
      const elapsed = now - burst.startTime;
      const progress = elapsed / BURST_LIFETIME;
      const alpha = 1.0 - progress;
      const bx = burst.isWorld ? (burst.x * worldScale - scrollX) : burst.x;
      const by = burst.isWorld ? (burst.y * worldScale) : burst.y;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Expanding ring
      const ringRadius = burst.maxRadius * progress;
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 3 * (1 - progress);
      ctx.beginPath();
      ctx.arc(bx, by, ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Golden marble sparkles
      const sparkleCount = 12;
      for (let i = 0; i < sparkleCount; i++) {
        const angle = (Math.PI * 2 / sparkleCount) * i + burst.startTime * 0.001;
        const dist = ringRadius * 0.8;
        const sx = bx + Math.cos(angle) * dist;
        const sy = by + Math.sin(angle) * dist;
        const size = 3 * (1 - progress);

        ctx.fillStyle = '#fffacd';
        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // ---- Mediterranean Sun-Motes & Olive Petals ----

  function drawMediterraneanAtmosphere() {
    if (!ctx) return;

    ctx.save();

    // Floating golden sun-motes (15 particles drifting across canvas)
    ctx.fillStyle = 'rgba(255, 215, 0, 0.4)';
    for (let i = 0; i < 15; i++) {
      const phase = animTime * 0.0008 + i * 0.7;
      const mx = (width * 0.1 + Math.cos(phase) * width * 0.4 + i * width / 15) % width;
      const my = (height * 0.2 + Math.sin(phase * 0.6) * height * 0.3 + i * height / 15) % height;
      ctx.beginPath();
      ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting olive petals (8 green ellipses)
    ctx.fillStyle = 'rgba(67, 199, 120, 0.3)';
    for (let i = 0; i < 8; i++) {
      const phase = animTime * 0.001 + i * 1.2;
      const px = (width * 0.15 + Math.cos(phase) * width * 0.35 + i * width / 8) % width;
      const py = (height * 0.3 + Math.sin(phase * 0.8) * height * 0.25 + i * height / 8) % height;
      ctx.beginPath();
      ctx.ellipse(px, py, 3, 6, phase, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ---- Panoramic World Rendering ----

  function getWorldRestoreRatio(progress) {
    const entries = Object.values(progress?.placements || {});
    if (entries.length === 0) return 0;
    const totalStages = entries.reduce((sum, e) => sum + (e?.stage || 0), 0);
    return Math.min(1, totalStages / (SANCTUARY_PLOTS.length * 3));
  }

  function drawSinglePanorama() {
    if (!ctx) return false;
    
    if (panoramaLoaded && panoramaImage) {
      // Draw the single seamless sanctuary panorama in ONE clean call
      ctx.drawImage(panoramaImage, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      
      // Ultra-subtle animated water glints on the left bay ONLY (x: 35..330, y: 470..710)
      drawWaterGlints();
      
      return true;
    }
    
    return false;
  }

  function drawPanoramicWorld(progress) {
    if (!ctx) return;

    const worldScale = height / WORLD_HEIGHT;

    ctx.save();
    ctx.translate(-scrollX, 0);
    ctx.scale(worldScale, worldScale);

    // Draw sky gradient (always present as base & fallback)
    drawSky();

    // NEW: Single seamless panorama image via drawSinglePanorama()
    const hasPanorama = drawSinglePanorama();
    
    if (!hasPanorama) {
      // Headless / fallback scenic coastline
      drawHarborRegion();
      drawCourtyardRegion();
      drawAcropolisRegion();
    }

    // Draw all 9 buildable plots & their current construction stage
    drawAllPlots(progress);

    ctx.restore();
  }

  function drawWaterGlints() {
     if (!ctx) return;
     
     ctx.save();
     // Left bay area: x: 35..330, y: 470..710
     for (let i = 0; i < 20; i++) {
        const wx = 35 + ((i * 67) % 295);
        const wy = 470 + ((i * 41) % 240);
        const shimmer = 0.15 + 0.25 * Math.abs(Math.sin(animTime * 0.003 + i));
        
        ctx.strokeStyle = `rgba(255, 255, 255, ${shimmer.toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const len = 8 + (i % 3) * 4;
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + len/2, wy - 1.5, wx + len, wy);
        ctx.stroke();
     }
     
     // Soft drifting golden sun-motes
     ctx.fillStyle = 'rgba(255, 240, 180, 0.3)';
     for (let i = 0; i < 10; i++) {
        const phase = animTime * 0.0005 + i;
        const mx = (WORLD_WIDTH * 0.1 + Math.cos(phase) * WORLD_WIDTH * 0.8 + i * WORLD_WIDTH / 10) % WORLD_WIDTH;
        const my = (WORLD_HEIGHT * 0.2 + Math.sin(phase * 0.5) * WORLD_HEIGHT * 0.6) % WORLD_HEIGHT;
        ctx.beginPath();
        ctx.arc(mx, my, 2, 0, Math.PI*2);
        ctx.fill();
     }
     
     ctx.restore();
  }

  function drawSky() {
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT * 0.6);
    grad.addColorStop(0, '#5db9ef');
    grad.addColorStop(0.55, '#a8dffb');
    grad.addColorStop(1, '#fff3d4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT * 0.6);

    // Soft clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 8; i++) {
      const cx = (WORLD_WIDTH * 0.08 + i * WORLD_WIDTH / 8);
      const cy = WORLD_HEIGHT * 0.14 + Math.sin(i * 1.3) * 18;
      ctx.beginPath();
      ctx.arc(cx, cy, 24 + (i % 3) * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSubtleWorldPaths() {
    if (!ctx) return;

    ctx.save();
    // Soft golden sunbeams over the Acropolis peak
    ctx.fillStyle = 'rgba(255, 242, 196, 0.14)';
    for (let i = 0; i < 3; i++) {
      const bx = 965 + i * 95;
      ctx.beginPath();
      ctx.moveTo(bx, 25);
      ctx.lineTo(bx - 36, 265);
      ctx.lineTo(bx + 28, 265);
      ctx.closePath();
      ctx.fill();
    }

    // Gentle sunlit stone trail connecting harbor shore -> courtyard -> acropolis
    ctx.strokeStyle = 'rgba(248, 236, 210, 0.45)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(426, 365);
    ctx.quadraticCurveTo(545, 368, 670, 345);
    ctx.quadraticCurveTo(790, 322, 880, 280);
    ctx.quadraticCurveTo(980, 252, 1065, 220);
    ctx.stroke();

    ctx.restore();
  }

  function drawHarborRegion() {
    if (!ctx) return;

    // Fallback turquoise water covering all 3 water plots
    const grad = ctx.createLinearGradient(0, 235, 0, WORLD_HEIGHT);
    grad.addColorStop(0, '#147cb3');
    grad.addColorStop(0.5, '#25afc4');
    grad.addColorStop(1, '#1a92b8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 235, 445, WORLD_HEIGHT - 235);

    // Curved sandy beach on right edge of harbor
    ctx.fillStyle = '#f2dfb8';
    ctx.beginPath();
    ctx.moveTo(395, 255);
    ctx.quadraticCurveTo(445, 355, 420, WORLD_HEIGHT);
    ctx.lineTo(460, WORLD_HEIGHT);
    ctx.lineTo(460, 255);
    ctx.closePath();
    ctx.fill();

    // Animated wave crests
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const wx = 60 + i * 58;
      const wy = 310 + (i % 2) * 70 + Math.sin(animTime * 0.002 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 15, wy - 3, wx + 30, wy);
      ctx.stroke();
    }
  }

  function drawCourtyardRegion() {
    if (!ctx) return;

    // Layered olive-green hillsides (fallback)
    const colors = ['#6da84e', '#84bd5e', '#a5d178'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.moveTo(420, WORLD_HEIGHT * (0.4 + i * 0.1));
      ctx.quadraticCurveTo(650, WORLD_HEIGHT * (0.35 + i * 0.1), 880, WORLD_HEIGHT * (0.45 + i * 0.1));
      ctx.lineTo(880, WORLD_HEIGHT);
      ctx.lineTo(420, WORLD_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    drawVegetation(420, 880);
  }

  function drawAcropolisRegion() {
    if (!ctx) return;

    // Elevated travertine marble plateau (fallback)
    const grad = ctx.createLinearGradient(860, WORLD_HEIGHT * 0.3, 1260, WORLD_HEIGHT * 0.5);
    grad.addColorStop(0, '#e8dcc8');
    grad.addColorStop(1, '#d4c4a8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(860, WORLD_HEIGHT * 0.5);
    ctx.lineTo(900, WORLD_HEIGHT * 0.35);
    ctx.lineTo(1200, WORLD_HEIGHT * 0.3);
    ctx.lineTo(1260, WORLD_HEIGHT * 0.4);
    ctx.lineTo(1260, WORLD_HEIGHT);
    ctx.lineTo(860, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }

  function drawVegetation(startX, endX) {
    if (!ctx) return;

    ctx.fillStyle = '#2d5016';
    for (let i = 0; i < 6; i++) {
      const cx = startX + 40 + i * (endX - startX - 80) / 6;
      const cy = WORLD_HEIGHT * 0.55;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 8, cy + 35);
      ctx.lineTo(cx + 8, cy + 35);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#7a9b6d';
    for (let i = 0; i < 4; i++) {
      const ox = startX + 80 + i * (endX - startX - 120) / 4;
      const oy = WORLD_HEIGHT * 0.65;
      ctx.beginPath();
      ctx.arc(ox, oy, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlotLabelPill(x, y, text, accentBg = 'rgba(42, 28, 16, 0.72)', textColor = '#fff7e0') {
    if (!ctx || !text) return;
    ctx.save();
    ctx.font = 'bold 10px system-ui, sans-serif';
    const w = Math.max(54, (ctx.measureText ? ctx.measureText(text).width : text.length * 6) + 14);
    const h = 17;
    const rx = x - w / 2;
    const ry = y - h / 2;
    const r = h / 2;

    ctx.fillStyle = accentBg;
    ctx.beginPath();
    ctx.moveTo(rx + r, ry);
    ctx.lineTo(rx + w - r, ry);
    ctx.arc(rx + w - r, ry + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(rx + r, ry + h);
    ctx.arc(rx + r, ry + r, r, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 224, 140, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawAllPlots(progress) {
    if (!ctx || !progress) return;

    // Sort plots by zIndex ascending (back-to-front painter's algorithm)
    const sorted = [...SANCTUARY_PLOTS].sort((a, b) => (a.zIndex ?? a.y) - (b.zIndex ?? b.y));

    for (const plot of sorted) {
      const placement = progress.placements?.[plot.id];

      if (!placement) {
        drawEmptyPlot(plot);
      } else {
        drawStructureAtPlot(plot, placement.structureId, placement.stage, placement.styleId);
      }
    }
  }

  function drawEmptyPlot(plot) {
    if (!ctx) return;

    const pulse = Math.sin(animTime * 0.0032 + plot.x * 0.01) * 0.08 + 1.0;

    ctx.save();
    if (plot.plotType === 'water') {
      // Soft animated turquoise water ripple ellipse
      ctx.strokeStyle = 'rgba(204, 250, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(plot.x, plot.y + 4, 36 * pulse, 16 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.ellipse(plot.x, plot.y + 4, 24, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden floating build medallion
      const floatY = plot.y - 8 + Math.sin(animTime * 0.003 + plot.x) * 2.5;
      const medalGrad = ctx.createRadialGradient(plot.x - 4, floatY - 4, 2, plot.x, floatY, 17);
      medalGrad.addColorStop(0, '#fff3b8');
      medalGrad.addColorStop(0.55, '#f0b83a');
      medalGrad.addColorStop(1, '#b57b14');
      ctx.fillStyle = medalGrad;
      ctx.beginPath();
      ctx.arc(plot.x, floatY, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fff9df';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#3a2208';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚓', plot.x, floatY + 0.5);

      // Compact plot label underneath
      drawPlotLabelPill(plot.x, plot.y + 24, plot.name, 'rgba(12, 72, 102, 0.8)');
    } else {
      // Isometric cream-stone mosaic pad on the ground
      ctx.fillStyle = 'rgba(248, 237, 214, 0.78)';
      ctx.beginPath();
      ctx.ellipse(plot.x, plot.y + 5, 34, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(207, 160, 54, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(plot.x, plot.y + 5, 34 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Golden floating build medallion
      const floatY = plot.y - 8 + Math.sin(animTime * 0.003 + plot.x) * 2.5;
      const medalGrad = ctx.createRadialGradient(plot.x - 4, floatY - 4, 2, plot.x, floatY, 17);
      medalGrad.addColorStop(0, '#fff6c7');
      medalGrad.addColorStop(0.55, '#edb538');
      medalGrad.addColorStop(1, '#b57810');
      ctx.fillStyle = medalGrad;
      ctx.beginPath();
      ctx.arc(plot.x, floatY, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fff9df';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#3a2208';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', plot.x, floatY + 0.5);

      drawPlotLabelPill(plot.x, plot.y + 24, plot.name);
    }
    ctx.restore();
  }

  function drawStructureAtPlot(plot, structureId, stage, styleId) {
    if (!ctx) return;

    const structure = BUILDABLE_STRUCTURES.find(s => s.id === structureId);
    if (!structure) return;

    // Stage 1: Foundation / Keel ONLY
    if (stage === 1) {
      drawStage1Foundation(plot, structureId);
      drawPlotLabelPill(plot.x, plot.y + 25, 'Stap 1/3 · Fundering', 'rgba(120, 74, 18, 0.86)', '#fff3c4');
      return;
    }

    // Stage 2: Columns / Walls / Pier / Floating Hull
    if (stage === 2) {
      drawStage2Structure(plot, structureId);
      drawPlotLabelPill(plot.x, plot.y + 25, 'Stap 2/3 · Opbouw', 'rgba(30, 96, 130, 0.86)', '#e8f9ff');
      return;
    }

    // Stage 3: Completed Masterpiece with chosen architectural style
    if (stage === 3) {
      drawStage3Complete(plot, structureId, styleId);
      return;
    }
  }

  function drawStage1Foundation(plot, structureId) {
    if (!ctx) return;

    // Check for dedicated stage1 sprite first
    const dedicatedS1 = stageSprites.get(`${structureId}:stage1`);
    if (dedicatedS1 && dedicatedS1.loaded) {
      ctx.save();
      ctx.translate(plot.x, plot.y);

      // Soft ambient contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 32, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const img = dedicatedS1.img;
      const { dw, dh, dx, dy } = computeStageDrawBox(structureId, img);
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(plot.x, plot.y);

    if (structureId === 'harbor_pier') {
      // Shaded coastal stone breakwater foundation with lapping foam
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 36, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8b7d68';
      ctx.beginPath();
      ctx.ellipse(0, 5, 31, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cut limestone breakwater blocks
      const blocks = [[-22, -2, 14, 9], [-7, -4, 15, 10], [9, -2, 14, 9], [-14, 3, 13, 8], [2, 3, 14, 8]];
      for (const [bx, by, bw, bh] of blocks) {
        ctx.fillStyle = '#cfc2a8';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#efe5d0';
        ctx.fillRect(bx, by, bw, 3);
        ctx.strokeStyle = '#756855';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, bh);
      }
    } else if (structureId === 'fishing_boat' || structureId === 'trireme') {
      // Wooden ship keel & ribs resting on coastal timber slipway
      const scale = structureId === 'trireme' ? 1.15 : 0.95;
      ctx.scale(scale, scale);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 8, 34, 10, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Timber slipway crossbeams
      ctx.fillStyle = '#7c5330';
      ctx.fillRect(-24, 5, 48, 4);
      ctx.fillRect(-16, 1, 32, 3);

      // Curved oak keel spine
      ctx.strokeStyle = '#5a3517';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-28, -4);
      ctx.quadraticCurveTo(0, 10, 28, -4);
      ctx.stroke();

      // Exposed wooden hull ribs
      ctx.strokeStyle = '#a06c3b';
      ctx.lineWidth = 2.2;
      for (let i = -3; i <= 3; i++) {
        const rx = i * 7;
        ctx.beginPath();
        ctx.moveTo(rx, 3);
        ctx.quadraticCurveTo(rx - 2, -6, rx + (i < 0 ? -3 : 3), -10);
        ctx.stroke();
      }
    } else {
      // Land structures: 3-tier shaded Pentelic marble foundation plinth
      ctx.fillStyle = 'rgba(58, 39, 22, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 11, 34, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tier 1 (bottom step)
      ctx.fillStyle = '#c8baa0';
      ctx.fillRect(-28, 2, 56, 8);
      ctx.fillStyle = '#efe5d2';
      ctx.fillRect(-28, 0, 56, 4);

      // Tier 2 (middle step)
      ctx.fillStyle = '#d3c5ac';
      ctx.fillRect(-23, -4, 46, 6);
      ctx.fillStyle = '#f6efe0';
      ctx.fillRect(-23, -6, 46, 3);

      // Tier 3 (top stylobate)
      ctx.fillStyle = '#ded1b8';
      ctx.fillRect(-18, -9, 36, 5);
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(-18, -11, 36, 3);

      // Mortar lines
      ctx.strokeStyle = 'rgba(130, 112, 86, 0.45)';
      ctx.lineWidth = 1;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 12, -11);
        ctx.lineTo(i * 12, 10);
        ctx.stroke();
      }
    }

    // Small wooden surveyor stakes & cord (only visible in Stage 1 construction)
    ctx.strokeStyle = '#7a4920';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 2) {
      ctx.beginPath();
      ctx.moveTo(i * 26, 8);
      ctx.lineTo(i * 26, -14);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(244, 214, 138, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-26, -11);
    ctx.lineTo(26, -11);
    ctx.stroke();

    ctx.restore();
  }

  function drawStage2Structure(plot, structureId) {
    if (!ctx) return;

    // Check for dedicated stage2 sprite first (e.g. gate with struct-gate-stage2.png)
    const dedicatedS2 = stageSprites.get(`${structureId}:stage2`);
    if (dedicatedS2 && dedicatedS2.loaded) {
      ctx.save();
      
      // Apply gentle wave bobbing ONLY to fishing_boat and trireme for BOTH Stage 2 and Stage 3!
      let bob = 0;
      if (structureId === 'fishing_boat' || structureId === 'trireme') {
        bob = Math.sin(animTime * 0.0026 + plot.x * 0.03) * 3;
      }
      
      ctx.translate(plot.x, plot.y);

      // Soft grounded elliptical contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 12 + bob, 32, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const img = dedicatedS2.img;
      const { dw, dh, dx, dy } = computeStageDrawBox(structureId, img);
      
      // Anchor bottom edge to exact baseBottomY + bob
      ctx.drawImage(img, dx, dy + bob, dw, dh);
      ctx.restore();
      return; // No stick scaffolding on top of dedicated sprite!
    }

    // Draw solid base foundation first (without surveyor stakes for ships)
    if (structureId !== 'fishing_boat' && structureId !== 'trireme') {
      drawStage1Foundation(plot, structureId);
    }

    ctx.save();
    ctx.translate(plot.x, plot.y);

    // Fallback: Draw lower 58% of sprite clipped + scaffolding overlay if loaded
    const spriteEntry = structureSprites.get(structureId);
    let drewSprite = false;
    
    if (spriteEntry && spriteEntry.loaded) {
      const img = spriteEntry.img;
      const renderSize = BUILDABLE_STRUCTURES.find(s => s.id === structureId)?.renderSize || 165;
      
      // Calculate dimensions preserving aspect ratio
      const aspect = img.width / img.height;
      let dw, dh;
      if (aspect > 1) {
        dw = renderSize;
        dh = renderSize / aspect;
      } else {
        dh = renderSize;
        dw = renderSize * aspect;
      }
      
      // Anchor bottom-center: dy = plot.y - dh * 0.72
      const dx = -dw / 2;
      const dy = -dh * 0.72;
      
      // Clip to lower 58% of sprite box (top edge starts at 42% down)
      ctx.save();
      ctx.beginPath();
      ctx.rect(dx, dy + dh * 0.42, dw, dh * 0.58);
      ctx.clip();
      
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
      
      drewSprite = true;
    }

    if (!drewSprite) {
      // Fallback geometric shapes when sprite not loaded (headless tests)
      if (structureId === 'harbor_pier') {
        // Shaded wooden harbor dock on pilings + stone lighthouse base
        ctx.fillStyle = '#5e3d21';
        for (let i = -2; i <= 2; i++) {
          ctx.fillRect(i * 11 - 2, -10, 4, 18);
        }
        ctx.fillStyle = '#a87649';
        ctx.fillRect(-30, -14, 60, 7);
        ctx.fillStyle = '#cfa070';
        ctx.fillRect(-30, -14, 60, 2.5);
        // Stone lighthouse pedestal rising on left end of quay
        ctx.fillStyle = '#e5dac3';
        ctx.fillRect(-13, -32, 26, 20);
        ctx.fillStyle = '#c5b79c';
        ctx.fillRect(3, -32, 10, 20);
        // Mooring bollards
        ctx.fillStyle = '#4e321a';
        ctx.fillRect(-26, -19, 4, 7);
        ctx.fillRect(22, -19, 4, 7);
      } else if (structureId === 'fishing_boat' || structureId === 'trireme') {
        // Gently bobbing painted wooden Greek hull + oars floating on ripples
        const bob = Math.sin(animTime * 0.003 + plot.x * 0.05) * 2.5;
        const isTrireme = structureId === 'trireme';
        const halfW = isTrireme ? 36 : 27;

        // Water wake shadow
        ctx.fillStyle = 'rgba(10, 62, 92, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, bob + 10, halfW + 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Painted curved hull
        const hullGrad = ctx.createLinearGradient(0, bob - 8, 0, bob + 10);
        hullGrad.addColorStop(0, isTrireme ? '#9c4e24' : '#b56c35');
        hullGrad.addColorStop(1, '#5c2e14');
        ctx.fillStyle = hullGrad;
        ctx.beginPath();
        ctx.moveTo(-halfW, bob - 3);
        ctx.quadraticCurveTo(0, bob - 11, halfW, bob - 4);
        ctx.lineTo(halfW - 6, bob + 9);
        ctx.quadraticCurveTo(0, bob + 13, -halfW + 6, bob + 9);
        ctx.closePath();
        ctx.fill();

        // Decorative gunwale stripe
        ctx.strokeStyle = isTrireme ? '#f0c453' : '#38b6ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-halfW + 3, bob - 1);
        ctx.quadraticCurveTo(0, bob - 7, halfW - 3, bob - 2);
        ctx.stroke();

        // Central wooden mast
        ctx.fillStyle = '#6c421d';
        ctx.fillRect(-2, bob - 38, 4, 34);

        // Oars
        ctx.strokeStyle = '#7c4c24';
        ctx.lineWidth = 2;
        const oarCount = isTrireme ? 3 : 2;
        for (let i = -oarCount; i <= oarCount; i++) {
          const ox = i * 8;
          ctx.beginPath();
          ctx.moveTo(ox, bob + 4);
          ctx.lineTo(ox + 7, bob + 14);
          ctx.stroke();
        }
      } else if (structureId === 'temple') {
        // 5 shaded fluted Doric marble columns + architrave beam
        for (let i = -2; i <= 2; i++) {
          const cx = i * 10;
          ctx.fillStyle = '#fffaf0';
          ctx.fillRect(cx - 3.5, -36, 7, 26);
          ctx.fillStyle = '#d8cbb4';
          ctx.fillRect(cx + 0.5, -36, 3, 26);
          // Column capital
          ctx.fillStyle = '#f2e8d4';
          ctx.fillRect(cx - 5, -39, 10, 3.5);
        }
        ctx.fillStyle = '#e6d9c2';
        ctx.fillRect(-27, -43, 54, 4.5);
      } else if (structureId === 'amphitheater') {
        // Curved semi-circular marble seating tiers
        for (let i = 0; i < 4; i++) {
          const r = 28 - i * 5;
          ctx.strokeStyle = i % 2 === 0 ? '#f6efe0' : '#d6c7ae';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(0, -4, r, Math.PI, 0);
          ctx.stroke();
        }
      } else if (structureId === 'gate') {
        // Twin fluted marble gateway pillars + entablature lintel
        for (const px of [-18, 10]) {
          ctx.fillStyle = '#fff9ee';
          ctx.fillRect(px, -38, 9, 28);
          ctx.fillStyle = '#d5c7ae';
          ctx.fillRect(px + 5, -38, 4, 28);
        }
        ctx.fillStyle = '#eee3cd';
        ctx.fillRect(-23, -43, 47, 6);
      } else if (structureId === 'olive_grove') {
        // Young olive trees with wooden trunks & silvery-green foliage
        for (let i = -1; i <= 1; i++) {
          const tx = i * 16;
          ctx.fillStyle = '#6f4b28';
          ctx.fillRect(tx - 2, -20, 4, 12);
          ctx.fillStyle = '#628a4f';
          ctx.beginPath();
          ctx.arc(tx, -24, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#8cb577';
          ctx.beginPath();
          ctx.arc(tx - 3, -27, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (structureId === 'oracle') {
        // Circular ring of slender Ionic marble columns
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI * 2 / 6) * i;
          const cx = Math.cos(angle) * 18;
          const cy = Math.sin(angle) * 8 - 16;
          ctx.fillStyle = '#fff9ee';
          ctx.fillRect(cx - 2.5, cy - 12, 5, 18);
          ctx.fillStyle = '#d6c8af';
          ctx.fillRect(cx, cy - 12, 2.5, 18);
        }
      } else if (structureId === 'fountain') {
        // Sculpted tiered circular marble fountain basin
        ctx.fillStyle = '#e8dfd0';
        ctx.beginPath();
        ctx.ellipse(0, -12, 21, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8ad6e8';
        ctx.beginPath();
        ctx.ellipse(0, -13, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffaf0';
        ctx.fillRect(-4, -27, 8, 15);
      }
    }

    // Delicate warm oak timber scaffolding poles & crossbeams overlay
    ctx.strokeStyle = 'rgba(160, 110, 60, 0.7)';
    ctx.lineWidth = 2;
    const scafY = -25;
    for (let i = -1; i <= 1; i += 2) {
      // Vertical poles
      ctx.beginPath();
      ctx.moveTo(i * 20, scafY + 30);
      ctx.lineTo(i * 20, scafY - 15);
      ctx.stroke();
    }
    // Horizontal crossbeams
    for (let j = 0; j < 2; j++) {
      const y = scafY + 10 - j * 20;
      ctx.beginPath();
      ctx.moveTo(-22, y);
      ctx.lineTo(22, y);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawStage3Complete(plot, structureId, styleId) {
    if (!ctx) return;

    ctx.save();
    ctx.translate(plot.x, plot.y);

    // Apply architectural style palette for flair
    const style = getStyle(styleId);
    let accentColor = '#e8b84b'; // default doric_gold
    if (style && style.id === 'aegean_azure') {
      accentColor = '#289ee6';
    } else if (style && style.id === 'marble_ivory') {
      accentColor = '#f4ead8';
    }

    // Soft grounded ambient elliptical contact shadow under the base
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 32, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Apply gentle wave bobbing ONLY to fishing_boat and trireme
    let bob = 0;
    if (structureId === 'fishing_boat' || structureId === 'trireme') {
      bob = Math.sin(animTime * 0.0026 + plot.x * 0.03) * 3;
    }

    // Subtle style-tinted aura beneath the structure base (never obscures sprite!)
    if (style) {
      let glowColor = 'rgba(242, 197, 92, 0.26)';
      if (style.id === 'aegean_azure') {
        glowColor = 'rgba(79, 195, 247, 0.28)';
      } else if (style.id === 'marble_ivory') {
        glowColor = 'rgba(255, 248, 232, 0.30)';
      }
      ctx.save();
      const glowGrad = ctx.createRadialGradient(0, 10 + bob, 8, 0, 10 + bob, 48);
      glowGrad.addColorStop(0, glowColor);
      glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.ellipse(0, 10 + bob, 50, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw full transparent PNG sprite scaled cleanly to renderSize
    const spriteEntry = structureSprites.get(structureId);
    let drawnDh = 165;
    if (spriteEntry && spriteEntry.loaded) {
      const img = spriteEntry.img;
      const { dw, dh, dx, dy } = computeStageDrawBox(structureId, img);
      drawnDh = dh;
      
      // Anchor bottom-center: dy = baseBottomY - dh + bob
      ctx.drawImage(img, dx, dy + bob, dw, dh);
    } else {
      // Fallback geometric shapes when sprite not loaded (headless tests)
      if (structureId === 'temple') {
        // Glowing sanctuary cella doorway behind columns
        ctx.fillStyle = 'rgba(255, 224, 120, 0.55)';
        ctx.fillRect(-8, -32 + bob, 16, 22);

        // Classical Parthenon pediment with style trim & golden acroterion
        ctx.fillStyle = '#fff8eb';
        ctx.beginPath();
        ctx.moveTo(-32, -42 + bob);
        ctx.lineTo(0, -60 + bob);
        ctx.lineTo(32, -42 + bob);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.moveTo(-21, -44 + bob);
        ctx.lineTo(0, -55 + bob);
        ctx.lineTo(21, -44 + bob);
        ctx.closePath();
        ctx.fill();

        // Golden apex ornament
        ctx.fillStyle = '#ffd748';
        ctx.beginPath();
        ctx.arc(0, -62 + bob, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (structureId === 'fountain') {
        // Shimmering turquoise pool + arcing animated water jets + golden trident crest
        ctx.fillStyle = '#2fc3e8';
        ctx.beginPath();
        ctx.ellipse(0, -13 + bob, 17, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.5;
        for (let i = -1; i <= 1; i++) {
          const wave = Math.sin(animTime * 0.005 + i) * 3;
          ctx.beginPath();
          ctx.moveTo(0, -27 + bob);
          ctx.quadraticCurveTo(i * 12, -44 + wave + bob, i * 15, -14 + bob);
          ctx.stroke();
        }

        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(0, -29 + bob, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (structureId === 'amphitheater') {
        // Classical skene pavilion & festive style banners
        ctx.fillStyle = '#fff8eb';
        ctx.fillRect(-16, -42 + bob, 32, 10);
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.moveTo(-19, -42 + bob);
        ctx.lineTo(0, -52 + bob);
        ctx.lineTo(19, -42 + bob);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = accentColor;
        ctx.fillRect(-26, -34 + bob, 4, 16);
        ctx.fillRect(22, -34 + bob, 4, 16);
      } else if (structureId === 'gate') {
        // Sculpted Greek pediment arch + flickering bronze braziers
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.moveTo(-25, -43 + bob);
        ctx.lineTo(0, -56 + bob);
        ctx.lineTo(25, -43 + bob);
        ctx.closePath();
        ctx.fill();

        const flicker = 0.72 + Math.sin(animTime * 0.008) * 0.25;
        ctx.fillStyle = `rgba(255, 165, 20, ${flicker.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(-20, -45 + bob, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(20, -45 + bob, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (structureId === 'olive_grove') {
        // Lush canopy + gleaming golden Demeter statue
        for (let i = -1; i <= 1; i++) {
          ctx.fillStyle = '#4e7a3d';
          ctx.beginPath();
          ctx.arc(i * 18, -28 + bob, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#89b872';
          ctx.beginPath();
          ctx.arc(i * 18 - 3, -31 + bob, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = accentColor;
        ctx.fillRect(-4, -36 + bob, 8, 18);
        ctx.beginPath();
        ctx.arc(0, -40 + bob, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (structureId === 'oracle') {
        // Glowing turquoise sacred spring, circular tholos dome & golden tripod
        ctx.fillStyle = '#36d1f0';
        ctx.beginPath();
        ctx.ellipse(0, -10 + bob, 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.moveTo(-22, -28 + bob);
        ctx.quadraticCurveTo(0, -46 + bob, 22, -28 + bob);
        ctx.closePath();
        ctx.fill();

        const mist = 0.35 + Math.sin(animTime * 0.004) * 0.2;
        ctx.fillStyle = `rgba(255, 240, 160, ${mist.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, -44 + bob, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (structureId === 'harbor_pier') {
        // Tall marble Pharos Vuurtoren with glowing lantern & sweeping golden light cone
        ctx.fillStyle = '#fff9ee';
        ctx.fillRect(-10, -58 + bob, 20, 32);
        ctx.fillStyle = '#d6c8b0';
        ctx.fillRect(2, -58 + bob, 8, 32);

        // Style accent band & gallery
        ctx.fillStyle = accentColor;
        ctx.fillRect(-12, -62 + bob, 24, 5);
        ctx.fillRect(-11, -36 + bob, 22, 4);

        // Lantern room + cupola dome
        ctx.fillStyle = '#fff0a0';
        ctx.fillRect(-7, -72 + bob, 14, 10);
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(0, -72 + bob, 8.5, Math.PI, 0);
        ctx.fill();

        // Soft translucent sweeping beacon cone
        const sweep = Math.sin(animTime * 0.0018) * 0.55;
        const beamX = Math.cos(sweep) * 70;
        const beamY = -67 + bob + Math.sin(sweep) * 20;
        const beamGrad = ctx.createLinearGradient(0, -67 + bob, beamX, beamY);
        beamGrad.addColorStop(0, 'rgba(255, 232, 120, 0.55)');
        beamGrad.addColorStop(1, 'rgba(255, 232, 120, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(0, -67 + bob);
        ctx.lineTo(beamX, beamY - 14);
        ctx.lineTo(beamX, beamY + 14);
        ctx.closePath();
        ctx.fill();
      } else if (structureId === 'fishing_boat') {
        // Bobbing Greek sailboat with billowing striped lateen sail & pennant
        ctx.fillStyle = '#fffdf7';
        ctx.beginPath();
        ctx.moveTo(0, bob - 42);
        ctx.quadraticCurveTo(22, bob - 24, 18, bob - 8);
        ctx.lineTo(-16, bob - 8);
        ctx.quadraticCurveTo(-8, bob - 26, 0, bob - 42);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, bob - 18);
        ctx.lineTo(15, bob - 18);
        ctx.moveTo(-6, bob - 27);
        ctx.lineTo(12, bob - 27);
        ctx.stroke();

        // Masthead pennant
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.moveTo(0, bob - 43);
        ctx.lineTo(12, bob - 40);
        ctx.lineTo(0, bob - 37);
        ctx.closePath();
        ctx.fill();
      } else if (structureId === 'trireme') {
        // Majestic Greek Trireme with bronze ram, billowing meander square sail & golden shields
        // Gleaming bronze naval ram on prow
        ctx.fillStyle = '#d48d3b';
        ctx.beginPath();
        ctx.moveTo(-34, bob - 1);
        ctx.lineTo(-47, bob + 4);
        ctx.lineTo(-33, bob + 9);
        ctx.closePath();
        ctx.fill();

        // Billowing square sail with Greek border
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath();
        ctx.moveTo(-22, bob - 42);
        ctx.quadraticCurveTo(0, bob - 46, 22, bob - 42);
        ctx.quadraticCurveTo(26, bob - 26, 20, bob - 11);
        ctx.quadraticCurveTo(0, bob - 15, -20, bob - 11);
        ctx.quadraticCurveTo(-24, bob - 26, -22, bob - 42);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(-16, bob - 38, 32, 22);

        // Row of gleaming golden hoplite shields along gunwale
        ctx.fillStyle = '#f5c742';
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.arc(i * 11, bob + 2, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#9c6812';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    // Special flair for harbor_pier: sweeping golden lighthouse beam radiating from the lantern cupola
    if (structureId === 'harbor_pier' && spriteEntry && spriteEntry.loaded) {
       const cupolaY = -drawnDh * 0.58 + bob;
       const sweep = Math.sin(animTime * 0.0018) * 0.55;
       const beamX = Math.cos(sweep) * 85;
       const beamY = cupolaY + Math.sin(sweep) * 24;
       const beamGrad = ctx.createLinearGradient(0, cupolaY, beamX, beamY);
       beamGrad.addColorStop(0, 'rgba(255, 236, 140, 0.6)');
       beamGrad.addColorStop(1, 'rgba(255, 236, 140, 0)');
       ctx.fillStyle = beamGrad;
       ctx.beginPath();
       ctx.moveTo(0, cupolaY);
       ctx.lineTo(beamX, beamY - 16);
       ctx.lineTo(beamX, beamY + 16);
       ctx.closePath();
       ctx.fill();
    }
    
    // Special flair for fountain: sparkling water shimmer droplets rising softly above jets
    if (structureId === 'fountain') {
       ctx.fillStyle = 'rgba(200, 250, 255, 0.6)';
       for (let i = 0; i < 8; i++) {
          const phase = animTime * 0.004 + i;
          const dx = Math.cos(phase * 1.5) * 12;
          const dy = -30 + bob + Math.sin(phase) * -15 - (animTime % 1000) / 1000 * 10;
          ctx.beginPath();
          ctx.arc(dx, dy, 1.5, 0, Math.PI*2);
          ctx.fill();
       }
    }

    ctx.restore();
  }

  function drawScrollIndicator() {
    if (!ctx) return;

    const cam = getCamera();
    if (cam.maxScrollX <= 0) return;

    const barWidth = width * 0.56;
    const barHeight = 3;
    const barX = (width - barWidth) / 2;
    const barY = height - 6;

    // Subtle track cleanly below region pills
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    // Viewport thumb
    const viewportWidth = Math.max(24, (width / (WORLD_WIDTH * cam.worldScale)) * barWidth);
    const viewportX = barX + (scrollX / cam.maxScrollX) * (barWidth - viewportWidth);

    ctx.fillStyle = 'rgba(255, 215, 64, 0.9)';
    ctx.fillRect(viewportX, barY, viewportWidth, barHeight);
  }

  // ---- Public API ----

  /**
   * Get current camera state.
   * @returns {{ scrollX: number, maxScrollX: number, worldScale: number, width: number, height: number }}
   */
  function getCamera() {
    const worldScale = height / WORLD_HEIGHT;
    const maxScrollX = Math.max(0, WORLD_WIDTH * worldScale - width);
    return { scrollX, maxScrollX, worldScale, width, height };
  }

  /**
   * Set scroll position (clamped).
   * @param {number} x Target scroll X in CSS pixels.
   */
  function setScrollX(x) {
    const cam = getCamera();
    scrollX = Math.max(0, Math.min(x, cam.maxScrollX));
    targetScrollX = null;
  }

  /**
   * Pan by delta (clamped).
   * @param {number} deltaCssPx Delta in CSS pixels.
   */
  function panBy(deltaCssPx) {
    setScrollX(scrollX + deltaCssPx);
  }

  /**
   * Smoothly scroll to a region.
   * @param {string} regionId 'harbor' | 'courtyard' | 'acropolis'
   */
  function scrollToRegion(regionId) {
    const cam = getCamera();
    const regions = {
      harbor: 0,
      courtyard: Math.round(460 * cam.worldScale),
      acropolis: cam.maxScrollX
    };
    const desired = regions[regionId] ?? 0;
    scrollAnimFrom = scrollX;
    scrollAnimStart = Date.now();
    targetScrollX = Math.max(0, Math.min(desired, cam.maxScrollX));
  }

  /**
   * Hit test a plot at canvas-local coordinates.
   * @param {number} localX Canvas-local X coordinate.
   * @param {number} localY Canvas-local Y coordinate.
   * @returns {object|null} Plot object or null
   */
  function hitTestPlot(localX, localY) {
    const cam = getCamera();
    // Convert canvas coordinates to world coordinates
    const worldX = (localX + scrollX) / cam.worldScale;
    const worldY = localY / cam.worldScale;

    let nearest = null;
    let minDist = 68; // max distance in world units (increased for larger world coords)

    for (const plot of SANCTUARY_PLOTS) {
      const dx = worldX - plot.x;
      const dy = worldY - plot.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < minDist) {
        minDist = dist;
        nearest = plot;
      }
    }

    return nearest;
  }

  /**
   * Trigger a celebratory burst at a plot.
   * @param {string} plotId Plot ID.
   */
  function triggerPlotBurst(plotId) {
    const plot = SANCTUARY_PLOTS.find(p => p.id === plotId);
    if (!plot) return;

    bursts.push({
      x: plot.x,
      y: plot.y,
      isWorld: true,
      maxRadius: 46,
      startTime: Date.now()
    });
  }

  /**
   * Trigger a celebratory restore burst at a landmark.
   * @param {string} landmarkId
   */
  function triggerRestoreBurst(landmarkId) {
    const lm = LANDMARKS.find(l => l.id === landmarkId);
    if (!lm) return;

    bursts.push({
      x: lm.zone.x * width,
      y: lm.zone.y * height,
      maxRadius: Math.max(rx(lm), ry(lm)) * 1.5,
      startTime: Date.now()
    });
  }

  /**
   * Hit test a landmark at client coordinates.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {object|null} Landmark object or null
   */
  function hitTestLandmark(clientX, clientY) {
    // Check each landmark's elliptical zone
    for (const lm of LANDMARKS) {
      const cx = lm.zone.x * width;
      const cy = lm.zone.y * height;
      const rxVal = lm.zone.rx * width;
      const ryVal = lm.zone.ry * height;

      // Check if point is inside ellipse: ((x-cx)/rx)^2 + ((y-cy)/ry)^2 <= 1
      const dx = (clientX - cx) / rxVal;
      const dy = (clientY - cy) / ryVal;
      if (dx * dx + dy * dy <= 1) {
        return lm;
      }
    }
    return null;
  }

  /**
   * Draw the sanctuary.
   * @param {object} progress Sanctuary progress state
   * @param {object} uiState Optional UI state (selectedLandmarkId, previewStyle, previewTempleStyle)
   */
  function draw(progress, uiState = {}) {
    if (!ctx || !progress) return;

    animTime = Date.now();

    // Update smooth scroll animation (time-based cubic ease-out so edges always settle cleanly in <=320ms)
    if (targetScrollX !== null) {
      const elapsed = animTime - scrollAnimStart;
      if (elapsed >= SCROLL_ANIM_MS || Math.abs(targetScrollX - scrollX) < 1) {
        scrollX = targetScrollX;
        targetScrollX = null;
      } else if (elapsed > 0) {
        const t = elapsed / SCROLL_ANIM_MS;
        const ease = 1 - Math.pow(1 - t, 3);
        scrollX = scrollAnimFrom + (targetScrollX - scrollAnimFrom) * ease;
      } else {
        scrollX += (targetScrollX - scrollX) * 0.25;
      }
    }

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw background (ruins or gradient fallback) - keep for backward compatibility
    drawBackground();

    // Draw Mediterranean atmosphere (sun-motes & olive petals) - keep for tests
    drawMediterraneanAtmosphere();

    // Draw restored zones for each landmark - keep for backward compatibility
    const previewStyle = uiState.previewStyle || null;
    for (const lm of LANDMARKS) {
      const stage = progress.landmarkStage?.[lm.id] || 0;
      const styleId = progress.landmarkStyles?.[lm.id] || 'doric_gold';

      // Check if this landmark is being previewed
      const isPreview = previewStyle && previewStyle.landmarkId === lm.id;
      const previewStyleId = isPreview ? previewStyle.styleId : null;

      if (stage >= 1 || isPreview) {
        drawLandmarkRestored(lm, stage, previewStyleId || styleId, isPreview);
      }
    }

    // Draw temple construction (4-stage Greek Temple) - keep for backward compatibility
    drawTempleConstruction(progress, uiState);

    // Draw interactive pins - keep for backward compatibility
    drawPins(progress, uiState);

    // NEW: Draw panoramic world with plots and structures
    drawPanoramicWorld(progress);

    // Draw restore bursts
    drawBursts();
    
    // Draw scroll indicator
    drawScrollIndicator();
  }

  // Initial resize
  resize();

  return {
    resize,
    draw,
    hitTestLandmark,
    triggerRestoreBurst,
    getCamera,
    setScrollX,
    panBy,
    scrollToRegion,
    hitTestPlot,
    triggerPlotBurst
  };
}