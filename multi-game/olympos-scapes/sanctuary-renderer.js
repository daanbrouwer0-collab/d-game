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
  let ruinsLoaded = false;
  let restoredLoaded = false;

  // Restore burst animation state
  let bursts = [];
  const BURST_LIFETIME = 1200; // ms

  // Animation time tracking
  let animTime = 0;

  // Camera/panning state for panoramic world
  let scrollX = 0;
  let targetScrollX = null;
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
    bursts = bursts.filter(b => now - b.startTime < BURST_LIFETIME);

    for (const burst of bursts) {
      const elapsed = now - burst.startTime;
      const progress = elapsed / BURST_LIFETIME;
      const alpha = 1.0 - progress;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Expanding ring
      const ringRadius = burst.maxRadius * progress;
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 3 * (1 - progress);
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Golden marble sparkles
      const sparkleCount = 12;
      for (let i = 0; i < sparkleCount; i++) {
        const angle = (Math.PI * 2 / sparkleCount) * i + burst.startTime * 0.001;
        const dist = ringRadius * 0.8;
        const sx = burst.x + Math.cos(angle) * dist;
        const sy = burst.y + Math.sin(angle) * dist;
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

  function drawPanoramicWorld(progress) {
    if (!ctx) return;

    const worldScale = height / WORLD_HEIGHT;
    
    ctx.save();
    ctx.translate(-scrollX, 0);
    ctx.scale(worldScale, worldScale);

    // Draw sky gradient
    drawSky();
    
    // Draw regions left to right
    drawHarborRegion();
    drawCourtyardRegion();
    drawAcropolisRegion();
    
    // Draw all plots and structures
    drawAllPlots(progress);
    
    ctx.restore();
  }

  function drawSky() {
    if (!ctx) return;
    
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT * 0.6);
    grad.addColorStop(0, '#6ec6f5');
    grad.addColorStop(0.5, '#b8e6ff');
    grad.addColorStop(1, '#fff3d4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT * 0.6);
    
    // Soft clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    for (let i = 0; i < 8; i++) {
      const cx = (WORLD_WIDTH * 0.1 + i * WORLD_WIDTH / 8);
      const cy = WORLD_HEIGHT * 0.15 + Math.sin(i * 1.3) * 20;
      ctx.beginPath();
      ctx.arc(cx, cy, 25 + i * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Distant islands and sails
    ctx.fillStyle = 'rgba(180, 200, 220, 0.4)';
    for (let i = 0; i < 5; i++) {
      const ix = WORLD_WIDTH * 0.2 + i * WORLD_WIDTH / 6;
      const iy = WORLD_HEIGHT * 0.35;
      ctx.beginPath();
      ctx.ellipse(ix, iy, 30 + i * 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHarborRegion() {
    if (!ctx) return;
    
    // Turquoise water gradient
    const grad = ctx.createLinearGradient(0, WORLD_HEIGHT * 0.5, 0, WORLD_HEIGHT);
    grad.addColorStop(0, '#1d89c4');
    grad.addColorStop(0.5, '#2ab7ca');
    grad.addColorStop(1, '#6be0df');
    ctx.fillStyle = grad;
    ctx.fillRect(0, WORLD_HEIGHT * 0.5, 440, WORLD_HEIGHT * 0.5);
    
    // Sandy beach curve
    ctx.fillStyle = '#f4e4c1';
    ctx.beginPath();
    ctx.moveTo(0, WORLD_HEIGHT * 0.7);
    ctx.quadraticCurveTo(220, WORLD_HEIGHT * 0.65, 440, WORLD_HEIGHT * 0.75);
    ctx.lineTo(440, WORLD_HEIGHT);
    ctx.lineTo(0, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fill();
    
    // Limestone rocks on far left
    ctx.fillStyle = '#c9b896';
    ctx.beginPath();
    ctx.moveTo(0, WORLD_HEIGHT * 0.5);
    ctx.lineTo(40, WORLD_HEIGHT * 0.45);
    ctx.lineTo(60, WORLD_HEIGHT * 0.55);
    ctx.lineTo(30, WORLD_HEIGHT * 0.6);
    ctx.closePath();
    ctx.fill();
    
    // Wave crests (animated)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const wx = 80 + i * 60;
      const wy = WORLD_HEIGHT * 0.6 + Math.sin(animTime * 0.002 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 15, wy - 3, wx + 30, wy);
      ctx.stroke();
    }
  }

  function drawCourtyardRegion() {
    if (!ctx) return;
    
    // Layered olive-green hillsides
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
    
    // Winding cream-stone paths
    ctx.strokeStyle = '#f5e6d3';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(440, WORLD_HEIGHT * 0.7);
    ctx.quadraticCurveTo(550, WORLD_HEIGHT * 0.6, 670, WORLD_HEIGHT * 0.65);
    ctx.quadraticCurveTo(780, WORLD_HEIGHT * 0.7, 860, WORLD_HEIGHT * 0.6);
    ctx.stroke();
    
    // Cypresses and olive trees (away from plots)
    drawVegetation(420, 880);
  }

  function drawAcropolisRegion() {
    if (!ctx) return;
    
    // Elevated travertine marble plateau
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
    
    // Classical stone stairs
    ctx.strokeStyle = '#c9b896';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const sy = WORLD_HEIGHT * 0.5 + i * 15;
      ctx.beginPath();
      ctx.moveTo(870, sy);
      ctx.lineTo(920, sy - 5);
      ctx.stroke();
    }
    
    // Warm sunbeams
    ctx.fillStyle = 'rgba(255, 235, 180, 0.15)';
    for (let i = 0; i < 4; i++) {
      const bx = 950 + i * 80;
      ctx.beginPath();
      ctx.moveTo(bx, WORLD_HEIGHT * 0.2);
      ctx.lineTo(bx - 20, WORLD_HEIGHT * 0.6);
      ctx.lineTo(bx + 20, WORLD_HEIGHT * 0.6);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawVegetation(startX, endX) {
    if (!ctx) return;
    
    // Cypresses (tall dark green)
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
    
    // Olive trees (silvery-green)
    ctx.fillStyle = '#7a9b6d';
    for (let i = 0; i < 4; i++) {
      const ox = startX + 80 + i * (endX - startX - 120) / 4;
      const oy = WORLD_HEIGHT * 0.65;
      ctx.beginPath();
      ctx.arc(ox, oy, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Bougainvillea (pink blooms)
    ctx.fillStyle = '#e91e63';
    for (let i = 0; i < 8; i++) {
      const px = startX + 60 + i * (endX - startX - 100) / 8;
      const py = WORLD_HEIGHT * 0.6 + Math.sin(i * 2) * 10;
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAllPlots(progress) {
    if (!ctx || !progress) return;
    
    for (const plot of SANCTUARY_PLOTS) {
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
    
    const pulse = Math.sin(animTime * 0.003) * 0.2 + 1.0;
    
    if (plot.plotType === 'water') {
      // Shimmering turquoise water ring
      ctx.strokeStyle = `rgba(42, 183, 202, ${0.6 * pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(plot.x, plot.y, 25 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      
      // Badge
      ctx.fillStyle = '#ffd700';
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚓+', plot.x, plot.y);
    } else {
      // Stone mosaic pad
      ctx.fillStyle = `rgba(200, 180, 150, ${0.4 * pulse})`;
      ctx.beginPath();
      ctx.arc(plot.x, plot.y, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();
      
      // Badge
      ctx.fillStyle = '#ffd700';
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', plot.x, plot.y);
    }
  }

  function drawStructureAtPlot(plot, structureId, stage, styleId) {
    if (!ctx) return;
    
    const structure = BUILDABLE_STRUCTURES.find(s => s.id === structureId);
    if (!structure) return;
    
    // Stage 1: Foundation only
    if (stage === 1) {
      drawStage1Foundation(plot, structureId);
      return;
    }
    
    // Stage 2: Columns/walls/hull
    if (stage === 2) {
      drawStage2Structure(plot, structureId);
      return;
    }
    
    // Stage 3: Complete with style
    if (stage === 3) {
      drawStage3Complete(plot, structureId, styleId);
      return;
    }
  }

  function drawStage1Foundation(plot, structureId) {
    if (!ctx) return;
    
    ctx.save();
    ctx.translate(plot.x, plot.y);
    
    if (structureId === 'harbor_pier') {
      // Stone breakwater foundation
      ctx.fillStyle = '#8b7355';
      ctx.fillRect(-20, -10, 40, 20);
    } else if (structureId === 'fishing_boat' || structureId === 'trireme') {
      // Wooden keel on slipway
      ctx.strokeStyle = '#654321';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-25, 0);
      ctx.quadraticCurveTo(0, -8, 25, 0);
      ctx.stroke();
    } else {
      // Land structures: 3-tier marble plinth
      ctx.fillStyle = '#e8dcc8';
      ctx.fillRect(-18, -5, 36, 15);
      ctx.fillStyle = '#d4c4a8';
      ctx.fillRect(-15, -10, 30, 8);
      ctx.fillStyle = '#c9b896';
      ctx.fillRect(-12, -14, 24, 6);
    }
    
    // Mason stakes
    ctx.strokeStyle = '#8b4513';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 2) {
      ctx.beginPath();
      ctx.moveTo(i * 20, 10);
      ctx.lineTo(i * 20, -18);
      ctx.stroke();
    }
    
    ctx.restore();
  }

  function drawStage2Structure(plot, structureId) {
    if (!ctx) return;
    
    // Draw foundation first
    drawStage1Foundation(plot, structureId);
    
    ctx.save();
    ctx.translate(plot.x, plot.y);
    
    if (structureId === 'harbor_pier') {
      // Wooden dock planks
      ctx.fillStyle = '#a0826d';
      ctx.fillRect(-25, -15, 50, 8);
      // Mooring posts
      ctx.fillStyle = '#654321';
      ctx.fillRect(-20, -20, 4, 10);
      ctx.fillRect(16, -20, 4, 10);
    } else if (structureId === 'fishing_boat' || structureId === 'trireme') {
      // Floating hull with oars
      const bob = Math.sin(animTime * 0.003) * 2;
      ctx.fillStyle = '#8b4513';
      ctx.beginPath();
      ctx.moveTo(-30, bob);
      ctx.quadraticCurveTo(0, bob - 10, 30, bob);
      ctx.lineTo(25, bob + 8);
      ctx.lineTo(-25, bob + 8);
      ctx.closePath();
      ctx.fill();
      
      // Oars
      ctx.strokeStyle = '#654321';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 10, bob + 5);
        ctx.lineTo(i * 10 + 8, bob + 12);
        ctx.stroke();
      }
    } else if (structureId === 'temple') {
      // Fluted marble columns
      ctx.fillStyle = '#f5f5dc';
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(i * 10 - 3, -30, 6, 25);
      }
    } else if (structureId === 'amphitheater') {
      // Seating tiers
      ctx.fillStyle = '#d4c4a8';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(-25 + i * 3, -20 + i * 5, 50 - i * 6, 4);
      }
    } else if (structureId === 'gate') {
      // Archway pillars
      ctx.fillStyle = '#e8dcc8';
      ctx.fillRect(-20, -35, 8, 30);
      ctx.fillRect(12, -35, 8, 30);
    } else if (structureId === 'olive_grove') {
      // Young olive trees
      ctx.fillStyle = '#7a9b6d';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * 15, -20, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (structureId === 'oracle') {
      // Circular column ring
      ctx.fillStyle = '#f5f5dc';
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI * 2 / 6) * i;
        const cx = Math.cos(angle) * 18;
        const cy = Math.sin(angle) * 12 - 15;
        ctx.fillRect(cx - 2, cy, 4, 15);
      }
    } else if (structureId === 'fountain') {
      // Stone basin
      ctx.fillStyle = '#b8c5d1';
      ctx.beginPath();
      ctx.arc(0, -15, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    
    ctx.restore();
  }

  function drawStage3Complete(plot, structureId, styleId) {
    if (!ctx) return;
    
    // Draw stage 2 first
    drawStage2Structure(plot, structureId);
    
    ctx.save();
    ctx.translate(plot.x, plot.y);
    
    // Apply style colors
    const style = getStyle(styleId);
    let accentColor = '#e8b84b';
    if (style && style.id === 'aegean_azure') accentColor = '#38b6ff';
    if (style && style.id === 'marble_ivory') accentColor = '#f2e7d5';
    
    if (structureId === 'temple') {
      // Full Parthenon with pediment
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(-30, -35);
      ctx.lineTo(0, -50);
      ctx.lineTo(30, -35);
      ctx.closePath();
      ctx.fill();
      
      // Glowing doorway
      ctx.fillStyle = 'rgba(255, 215, 0, 0.6)';
      ctx.fillRect(-8, -25, 16, 20);
    } else if (structureId === 'fountain') {
      // Animated water jets
      ctx.strokeStyle = '#4fc3f7';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const t = animTime * 0.002 + i * 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.quadraticCurveTo(Math.cos(t) * 15, -35 - Math.sin(t) * 10, Math.cos(t) * 20, -25);
        ctx.stroke();
      }
    } else if (structureId === 'amphitheater') {
      // Stage pavilion and banners
      ctx.fillStyle = accentColor;
      ctx.fillRect(-15, -40, 30, 8);
      // Banners
      ctx.fillStyle = '#e91e63';
      ctx.fillRect(-25, -35, 4, 15);
      ctx.fillRect(21, -35, 4, 15);
    } else if (structureId === 'gate') {
      // Golden arch and braziers
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, -35, 15, Math.PI, 0);
      ctx.fill();
      
      // Flickering braziers
      const flicker = Math.sin(animTime * 0.005) * 0.3 + 0.7;
      ctx.fillStyle = `rgba(255, 140, 0, ${flicker})`;
      ctx.beginPath();
      ctx.arc(-20, -30, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(20, -30, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (structureId === 'olive_grove') {
      // Full olive trees and golden statue
      ctx.fillStyle = '#5a7a4d';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * 20, -25, 15, 0, Math.PI * 2);
        ctx.fill();
      }
      
      // Golden statue
      ctx.fillStyle = '#ffd700';
      ctx.beginPath();
      ctx.arc(0, -35, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (structureId === 'oracle') {
      // Turquoise pool and golden tripod
      ctx.fillStyle = '#4fc3f7';
      ctx.beginPath();
      ctx.arc(0, -10, 12, 0, Math.PI * 2);
      ctx.fill();
      
      // Golden tripod
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, -25);
      ctx.lineTo(0, -35);
      ctx.lineTo(8, -25);
      ctx.stroke();
    } else if (structureId === 'harbor_pier') {
      // Pharos lighthouse with beacon
      ctx.fillStyle = '#f5f5dc';
      ctx.fillRect(-8, -60, 16, 45);
      
      // Sweeping beacon light
      const sweep = animTime * 0.002;
      ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.lineTo(Math.cos(sweep) * 40, -60 + Math.sin(sweep) * 20);
      ctx.stroke();
    } else if (structureId === 'fishing_boat') {
      // Bobbing sailboat with striped sail
      const bob = Math.sin(animTime * 0.003) * 3;
      
      // Sail
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, bob - 10);
      ctx.lineTo(-15, bob - 35);
      ctx.lineTo(15, bob - 35);
      ctx.closePath();
      ctx.fill();
      
      // Stripes
      ctx.strokeStyle = '#1976d2';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-10 + i * 5, bob - 30);
        ctx.lineTo(10 - i * 5, bob - 20);
        ctx.stroke();
      }
    } else if (structureId === 'trireme') {
      // Majestic trireme with bronze ram and Greek-key sail
      const bob = Math.sin(animTime * 0.003) * 3;
      
      // Bronze ram
      ctx.fillStyle = '#cd7f32';
      ctx.beginPath();
      ctx.moveTo(-35, bob);
      ctx.lineTo(-45, bob + 5);
      ctx.lineTo(-35, bob + 10);
      ctx.closePath();
      ctx.fill();
      
      // Greek-key sail
      ctx.fillStyle = '#f5f5dc';
      ctx.fillRect(-20, bob - 40, 40, 30);
      ctx.strokeStyle = '#1976d2';
      ctx.lineWidth = 2;
      ctx.strokeRect(-18, bob - 38, 36, 26);
      
      // Golden shields
      ctx.fillStyle = '#ffd700';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(i * 12, bob + 5, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    
    ctx.restore();
  }

  function drawScrollIndicator() {
    if (!ctx) return;
    
    const cam = getCamera();
    if (cam.maxScrollX <= 0) return;
    
    const barWidth = width * 0.8;
    const barHeight = 4;
    const barX = (width - barWidth) / 2;
    const barY = height - 15;
    
    // Background track
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    
    // Viewport indicator
    const viewportWidth = (width / (WORLD_WIDTH * cam.worldScale)) * barWidth;
    const viewportX = barX + (scrollX / cam.maxScrollX) * (barWidth - viewportWidth);
    
    ctx.fillStyle = 'rgba(255, 215, 0, 0.7)';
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
    const regions = {
      harbor: 0,
      courtyard: 435,
      acropolis: 870
    };
    targetScrollX = regions[regionId] || 0;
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
    let minDist = 58; // max distance in world units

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
      maxRadius: 40,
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

    // Update smooth scroll animation
    if (targetScrollX !== null) {
      const diff = targetScrollX - scrollX;
      if (Math.abs(diff) < 1) {
        scrollX = targetScrollX;
        targetScrollX = null;
      } else {
        scrollX += diff * 0.15;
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