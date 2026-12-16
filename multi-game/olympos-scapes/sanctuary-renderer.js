// multi-game/olympos-scapes/sanctuary-renderer.js
// Olympos Scapes — interactive Greek sanctuary estate renderer.

import { LANDMARKS, STYLES, getStyle } from './mythology.js';
import { getAvailableTasks } from './sanctuary.js';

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

  // ---- Public API ----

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

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw background (ruins or gradient fallback)
    drawBackground();

    // Draw Mediterranean atmosphere (sun-motes & olive petals)
    drawMediterraneanAtmosphere();

    // Draw restored zones for each landmark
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

    // Draw temple construction (4-stage Greek Temple)
    drawTempleConstruction(progress, uiState);

    // Draw interactive pins
    drawPins(progress, uiState);

    // Draw restore bursts
    drawBursts();
  }

  // Initial resize
  resize();

  return {
    resize,
    draw,
    hitTestLandmark,
    triggerRestoreBurst
  };
}