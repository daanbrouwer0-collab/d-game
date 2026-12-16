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
      ctx.globalAlpha = (stage >= 2 || isPreview) ? 1.0 : 0.48;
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
      ctx.globalAlpha = (stage >= 2 || isPreview) ? 1.0 : 0.48;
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
        // Warm golden halo & laurels
        const goldGrad = ctx.createRadialGradient(cx, cy, rx * 0.3, cx, cy, rx);
        goldGrad.addColorStop(0, 'rgba(232, 184, 75, 0.3)');
        goldGrad.addColorStop(1, 'rgba(232, 184, 75, 0)');
        ctx.fillStyle = goldGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, rx, 0, Math.PI * 2);
        ctx.fill();

        // Laurel wreath suggestion (simple arcs)
        ctx.strokeStyle = style.color;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 8; i++) {
          const angle = (Math.PI * 2 / 8) * i;
          const lx = cx + Math.cos(angle) * rx * 0.7;
          const ly = cy + Math.sin(angle) * ry * 0.7;
          ctx.beginPath();
          ctx.arc(lx, ly, rx * 0.15, 0, Math.PI);
          ctx.stroke();
        }
        break;

      case 'aegean_azure':
        // Shimmering turquoise waves & mosaic border
        const azureGrad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
        azureGrad.addColorStop(0, 'rgba(56, 182, 255, 0.2)');
        azureGrad.addColorStop(0.5, 'rgba(56, 182, 255, 0.4)');
        azureGrad.addColorStop(1, 'rgba(56, 182, 255, 0.2)');
        ctx.fillStyle = azureGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Mosaic border dots
        ctx.fillStyle = style.accent;
        for (let i = 0; i < 16; i++) {
          const angle = (Math.PI * 2 / 16) * i;
          const dx = cx + Math.cos(angle) * rx * 0.9;
          const dy = cy + Math.sin(angle) * ry * 0.9;
          ctx.beginPath();
          ctx.arc(dx, dy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;

      case 'marble_ivory':
        // Luminous ivory glow & acanthus sparkle
        const ivoryGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
        ivoryGrad.addColorStop(0, 'rgba(242, 231, 213, 0.5)');
        ivoryGrad.addColorStop(0.7, 'rgba(242, 231, 213, 0.2)');
        ivoryGrad.addColorStop(1, 'rgba(242, 231, 213, 0)');
        ctx.fillStyle = ivoryGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, rx, 0, Math.PI * 2);
        ctx.fill();

        // Acanthus sparkle (small star shapes)
        ctx.strokeStyle = style.accent;
        ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI * 2 / 6) * i + animTime * 0.001;
          const sx = cx + Math.cos(angle) * rx * 0.6;
          const sy = cy + Math.sin(angle) * ry * 0.6;
          ctx.beginPath();
          ctx.moveTo(sx - 3, sy);
          ctx.lineTo(sx + 3, sy);
          ctx.moveTo(sx, sy - 3);
          ctx.lineTo(sx, sy + 3);
          ctx.stroke();
        }
        break;
    }

    ctx.restore();
  }

  function drawAmbientLife(landmarkId, cx, cy, rx, ry) {
    if (!ctx) return;

    ctx.save();

    switch (landmarkId) {
      case 'fountain':
        // Poseidon fountain water arcs
        ctx.strokeStyle = 'rgba(56, 182, 255, 0.6)';
        ctx.lineWidth = 2;
        const t = animTime * 0.002;
        for (let i = 0; i < 3; i++) {
          const phase = t + i * 0.7;
          const arcHeight = ry * 0.4 * Math.abs(Math.sin(phase));
          ctx.beginPath();
          ctx.moveTo(cx - rx * 0.3, cy);
          ctx.quadraticCurveTo(cx, cy - arcHeight, cx + rx * 0.3, cy);
          ctx.stroke();
        }
        break;

      case 'gate':
        // Burning braziers at Gate
        ctx.fillStyle = 'rgba(255, 140, 66, 0.7)';
        const flicker = Math.sin(animTime * 0.005) * 0.3 + 0.7;
        for (let i = 0; i < 2; i++) {
          const bx = cx + (i === 0 ? -rx * 0.6 : rx * 0.6);
          const by = cy - ry * 0.3;
          ctx.beginPath();
          ctx.arc(bx, by, rx * 0.15 * flicker, 0, Math.PI * 2);
          ctx.fill();
        }
        break;

      case 'oracle':
        // Glowing Oracle mist
        const mistGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 0.8);
        mistGrad.addColorStop(0, 'rgba(255, 215, 173, 0.4)');
        mistGrad.addColorStop(1, 'rgba(255, 215, 173, 0)');
        ctx.fillStyle = mistGrad;
        const pulse = Math.sin(animTime * 0.0015) * 0.2 + 0.8;
        ctx.beginPath();
        ctx.arc(cx, cy, rx * 0.8 * pulse, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'olive_grove':
        // Drifting golden olive petals
        ctx.fillStyle = 'rgba(67, 199, 120, 0.5)';
        for (let i = 0; i < 5; i++) {
          const phase = animTime * 0.001 + i * 1.3;
          const px = cx + Math.cos(phase) * rx * 0.5;
          const py = cy + Math.sin(phase * 0.7) * ry * 0.4;
          ctx.beginPath();
          ctx.ellipse(px, py, 3, 6, phase, 0, Math.PI * 2);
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
   * @param {object} uiState Optional UI state (selectedLandmarkId, previewStyle)
   */
  function draw(progress, uiState = {}) {
    if (!ctx || !progress) return;

    animTime = Date.now();

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw background (ruins or gradient fallback)
    drawBackground();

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