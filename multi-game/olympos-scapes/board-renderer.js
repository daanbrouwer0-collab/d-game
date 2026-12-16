// multi-game/olympos-scapes/board-renderer.js
// Olympos Scapes — 60fps Match-3 Canvas board renderer with rich Greek mythological visuals.

import { GEMS, getGem, POWERUPS } from './mythology.js';

/**
 * Create a board renderer bound to a canvas element.
 * @param {HTMLCanvasElement} canvas
 * @returns {{ resize: Function, draw: Function, triggerEvents: Function, hitTest: Function, getCellRect: Function, playSteps: Function, isAnimating: Function, getCellSize: Function }}
 */
export function createBoardRenderer(canvas) {
  // ---- Internal state ----
  let ctx = null;
  let width = 0;
  let height = 0;
  let cellSize = 0;
  let boardX = 0;
  let boardY = 0;
  let dpr = 1;

  // Background image (loaded lazily, only in browser)
  let bgImage = null;
  let bgLoaded = false;

  // ---- Sprite cache (lazy-loaded PNGs) ----
  const SPRITE_PATHS = {
    'tile-coin.png': './assets/tile-coin.png',
    'tile-statue.png': './assets/tile-statue.png',
    'tile-laurel.png': './assets/tile-laurel.png',
    'tile-vase.png': './assets/tile-vase.png',
    'tile-lyre.png': './assets/tile-lyre.png',
    'tile-helmet.png': './assets/tile-helmet.png',
    'obs-crate.png': './assets/obs-crate.png',
    'obs-relic.png': './assets/obs-relic.png',
    'pu-sun.png': './assets/pu-sun.png'
  };
  const sprites = {};

  if (typeof Image !== 'undefined') {
    for (const [key, path] of Object.entries(SPRITE_PATHS)) {
      const img = new Image();
      img.onload = () => { img.loaded = true; };
      img.onerror = () => { img.loaded = false; };
      img.src = path;
      sprites[key] = img;
    }
  }

  function getSprite(filename) {
    const img = sprites[filename];
    return (img && img.loaded) ? img : null;
  }

  // Animation particles from triggerEvents
  let particles = [];
  let beams = [];
  let comboLabels = [];
  let shockwaves = [];
  let arrowFlies = [];
  let goalOrbs = []; // Arcing collection trails toward HUD
  
  // Sunlit dust motes for warm Mediterranean atmosphere
  let dustMotes = [];
  const DUST_MOTE_COUNT = 15;

  // Time tracking for animations
  let animTime = 0;
  const PARTICLE_LIFETIME = 800; // ms
  const BEAM_LIFETIME = 500;
  const COMBO_LIFETIME = 1200;
  const SHOCKWAVE_LIFETIME = 600;
  const ARROW_LIFETIME = 400;
  const ORB_LIFETIME = 900;

  // Step-by-step animation timeline state
  let stepQueue = [];
  let currentStep = null;
  let stepStartTime = 0;
  let onStepStartCb = null;
  let onCompleteCb = null;

  // Attempt to load background image (browser only)
  if (typeof Image !== 'undefined') {
    bgImage = new Image();
    bgImage.onload = () => { bgLoaded = true; };
    bgImage.onerror = () => { bgLoaded = false; };
    bgImage.src = './assets/board-bg.jpg';
  }

  // Initialize sunlit dust motes
  function initDustMotes() {
    for (let i = 0; i < DUST_MOTE_COUNT; i++) {
      dustMotes.push({
        x: boardX + Math.random() * cellSize * 8,
        y: boardY + Math.random() * cellSize * 8,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -Math.random() * 0.2 - 0.1,
        size: cellSize * (0.02 + Math.random() * 0.03),
        alpha: 0.1 + Math.random() * 0.15,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  // ---- Resize ----
  function resize() {
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;

    const rect = canvas.getBoundingClientRect
      ? canvas.getBoundingClientRect()
      : { width: canvas.width || 390, height: canvas.height || 500 };

    width = rect.width || canvas.width || 390;
    height = rect.height || canvas.height || 500;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    // Compute board layout (square area centered)
    const padding = Math.min(width, height) * 0.04;
    const availW = width - padding * 2;
    const availH = height - padding * 2;
    const boardSize = Math.min(availW, availH);
    cellSize = boardSize / 8;
    boardX = (width - boardSize) / 2;
    boardY = (height - boardSize) / 2;

    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  // ---- Drawing helpers ----

  function drawShapedBoardFrame(grid) {
    if (!ctx || !grid) return;

    // 1. Soft warm drop shadow beneath active cells so the board floats organically
    ctx.save();
    ctx.shadowColor = 'rgba(68, 45, 20, 0.35)';
    ctx.shadowBlur = cellSize * 0.25;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = cellSize * 0.15;
    
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (!grid[r][c].blocked) {
          const x = boardX + c * cellSize;
          const y = boardY + r * cellSize;
          ctx.fillStyle = 'rgba(244, 232, 206, 0.9)'; // warm travertine base
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      }
    }
    ctx.restore();

    // 2. Carved antique-gold & warm travertine marble outer rim strips ONLY on exposed edges
    const rimWidth = Math.max(3, cellSize * 0.12);
    
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (grid[r][c].blocked) continue;

        const x = boardX + c * cellSize;
        const y = boardY + r * cellSize;

        // Check Top neighbor
        if (r === 0 || grid[r - 1][c].blocked) {
          drawRimStrip(x, y - rimWidth / 2, cellSize, rimWidth, true);
        }
        // Check Bottom neighbor
        if (r === 7 || grid[r + 1][c].blocked) {
          drawRimStrip(x, y + cellSize - rimWidth / 2, cellSize, rimWidth, true);
        }
        // Check Left neighbor
        if (c === 0 || grid[r][c - 1].blocked) {
          drawRimStrip(x - rimWidth / 2, y, rimWidth, cellSize, false);
        }
        // Check Right neighbor
        if (c === 7 || grid[r][c + 1].blocked) {
          drawRimStrip(x + cellSize - rimWidth / 2, y, rimWidth, cellSize, false);
        }
      }
    }

    // 3. Small golden corner accents at convex corners
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (grid[r][c].blocked) continue;

        const x = boardX + c * cellSize;
        const y = boardY + r * cellSize;

        const isTopOpen = (r === 0 || grid[r - 1][c].blocked);
        const isBottomOpen = (r === 7 || grid[r + 1][c].blocked);
        const isLeftOpen = (c === 0 || grid[r][c - 1].blocked);
        const isRightOpen = (c === 7 || grid[r][c + 1].blocked);

        // Top-Left corner
        if (isTopOpen && isLeftOpen) {
          drawGoldenBead(x, y);
        }
        // Top-Right corner
        if (isTopOpen && isRightOpen) {
          drawGoldenBead(x + cellSize, y);
        }
        // Bottom-Left corner
        if (isBottomOpen && isLeftOpen) {
          drawGoldenBead(x, y + cellSize);
        }
        // Bottom-Right corner
        if (isBottomOpen && isRightOpen) {
          drawGoldenBead(x + cellSize, y + cellSize);
        }
      }
    }

    // 4. Delicate sunlit floating olive leaves / golden dust motes in the cutouts
    drawCutoutDecorations(grid);
  }

  function drawRimStrip(x, y, w, h, isHorizontal) {
    ctx.save();
    
    // Warm travertine marble base for the rim
    const grad = isHorizontal 
      ? ctx.createLinearGradient(x, y, x, y + h)
      : ctx.createLinearGradient(x, y, x + w, y);
      
    grad.addColorStop(0, '#fffde0'); // light highlight edge
    grad.addColorStop(0.5, '#e8d48b'); // antique gold core
    grad.addColorStop(1, '#c9a227'); // darker inner bevel
    
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle carved highlight line inside the rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (isHorizontal) {
      ctx.moveTo(x, y + h * 0.3);
      ctx.lineTo(x + w, y + h * 0.3);
    } else {
      ctx.moveTo(x + w * 0.3, y);
      ctx.lineTo(x + w * 0.3, y + h);
    }
    ctx.stroke();

    // Dark outer edge definition
    ctx.strokeStyle = 'rgba(139, 105, 20, 0.8)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.restore();
  }

  function drawGoldenBead(cx, cy) {
    ctx.save();
    const r = cellSize * 0.15;
    
    // Glowing golden corner bead
    const grad = ctx.createRadialGradient(cx - r*0.3, cy - r*0.3, 0, cx, cy, r);
    grad.addColorStop(0, '#fffde0');
    grad.addColorStop(0.4, '#ffd700');
    grad.addColorStop(1, '#b8860b');
    
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    
    // Subtle outer rim for the bead
    ctx.strokeStyle = 'rgba(139, 105, 20, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    
    ctx.restore();
  }

  function drawCutoutDecorations(grid) {
    // Find blocked cells and render very subtle floating motes/leaves inside them
    // To keep it clean, we just use a few fixed relative positions per cutout block
    ctx.save();
    const t = animTime * 0.001;
    
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (grid[r][c].blocked) {
          // Only draw decorations in some cutouts to avoid clutter
          const hash = (r * 7 + c * 13) % 5;
          if (hash === 0 || hash === 2) {
            const x = boardX + c * cellSize + cellSize / 2;
            const y = boardY + r * cellSize + cellSize / 2;
            
            // Gentle floating motion
            const floatY = Math.sin(t + r + c) * cellSize * 0.1;
            
            // Golden sun-mote
            ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 2 + r);
            ctx.fillStyle = '#fffde0';
            ctx.beginPath();
            ctx.arc(x, y + floatY, cellSize * 0.05, 0, Math.PI * 2);
            ctx.fill();
            
            // Tiny olive leaf silhouette
            if (hash === 2) {
              ctx.globalAlpha = 0.15;
              ctx.fillStyle = '#43c778';
              ctx.beginPath();
              ctx.ellipse(x + cellSize*0.2, y - floatY, cellSize * 0.1, cellSize * 0.04, Math.PI/4, 0, Math.PI*2);
              ctx.fill();
            }
          }
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawTileCell(row, col) {
    const x = boardX + col * cellSize;
    const y = boardY + row * cellSize;
    const inset = cellSize * 0.05;

    // Warm sandy-parchment alternating checkerboard cells
    const isLight = (row + col) % 2 === 0;
    ctx.fillStyle = isLight ? '#f4e8ce' : '#e8d8b5';
    ctx.fillRect(x + inset, y + inset, cellSize - inset * 2, cellSize - inset * 2);

    // Subtle inner bevel for sunlit look
    const bevelGrad = ctx.createLinearGradient(x, y, x + cellSize, y + cellSize);
    bevelGrad.addColorStop(0, 'rgba(255, 253, 224, 0.4)');
    bevelGrad.addColorStop(1, 'rgba(68, 45, 20, 0.1)');
    ctx.fillStyle = bevelGrad;
    ctx.fillRect(x + inset, y + inset, cellSize - inset * 2, cellSize - inset * 2);

    // Thin border
    ctx.strokeStyle = 'rgba(180, 160, 100, 0.2)';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(x + inset, y + inset, cellSize - inset * 2, cellSize - inset * 2);
  }

  function drawMarbleFloor(row, col) {
    const x = boardX + col * cellSize;
    const y = boardY + row * cellSize;
    const inset = cellSize * 0.08;

    // Golden marble plate
    const grad = ctx.createLinearGradient(x, y, x + cellSize, y + cellSize);
    grad.addColorStop(0, '#f5e6b8');
    grad.addColorStop(0.3, '#fffde0');
    grad.addColorStop(0.7, '#e8d48b');
    grad.addColorStop(1, '#c9a227');

    ctx.fillStyle = grad;
    ctx.fillRect(x + inset, y + inset, cellSize - inset * 2, cellSize - inset * 2);

    // Gold sheen highlight
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + inset, y + inset, cellSize - inset * 2, cellSize - inset * 2);

    // Subtle marble veining
    ctx.strokeStyle = 'rgba(180, 150, 60, 0.3)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x + inset + cellSize * 0.1, y + inset + cellSize * 0.2);
    ctx.quadraticCurveTo(x + cellSize * 0.5, y + cellSize * 0.4, x + cellSize - inset - cellSize * 0.1, y + cellSize - inset - cellSize * 0.15);
    ctx.stroke();
  }

  // ---- Gem drawing functions (custom vector illustrations) ----

  function drawGem(cx, cy, size, gemId) {
    const gem = getGem(gemId);
    if (!gem) return;
    const r = size * 0.38;

    // Try sprite first
    const spriteFile = gem.sprite ? gem.sprite.split('/').pop() : null;
    const sprite = spriteFile ? getSprite(spriteFile) : null;

    if (sprite) {
      drawSpriteWithShadow(cx, cy, size, sprite);
      return;
    }

    switch (gemId) {
      case 'zeus':
        drawZeusGem(cx, cy, r, gem);
        break;
      case 'poseidon':
        drawPoseidonGem(cx, cy, r, gem);
        break;
      case 'athena':
        drawAthenaGem(cx, cy, r, gem);
        break;
      case 'apollo':
        drawApolloGem(cx, cy, r, gem);
        break;
      case 'dionysus':
        drawDionysusGem(cx, cy, r, gem);
        break;
      case 'artemis':
        drawArtemisGem(cx, cy, r, gem);
        break;
      default:
        // Fallback: colored diamond
        drawFallbackGem(cx, cy, r, gem);
    }
  }

  function drawSpriteWithShadow(cx, cy, size, sprite) {
    const r = size * 0.38;
    ctx.save();

    // Soft warm drop shadow beneath sprite for chunky 3D look
    ctx.shadowColor = 'rgba(68, 45, 20, 0.28)';
    ctx.shadowBlur = r * 0.4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = r * 0.15;

    // Draw sprite centered
    const drawSize = size * 0.76;
    ctx.drawImage(sprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);

    ctx.restore();
  }

  function drawBevel(cx, cy, r) {
    // Glossy specular highlight arc at top-left
    ctx.save();
    ctx.globalAlpha = 0.4;
    const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0, cx, cy, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.8)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawZeusGem(cx, cy, r, gem) {
    // Gold lightning bolt in diamond shape
    ctx.save();
    // Diamond base
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.85, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.85, cy);
    ctx.closePath();
    const dGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    dGrad.addColorStop(0, gem.color);
    dGrad.addColorStop(0.5, gem.accent);
    dGrad.addColorStop(1, '#b8960f');
    ctx.fillStyle = dGrad;
    ctx.fill();
    ctx.strokeStyle = '#8b7500';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Lightning bolt symbol
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.1, cy - r * 0.6);
    ctx.lineTo(cx - r * 0.15, cy - r * 0.05);
    ctx.lineTo(cx + r * 0.1, cy - r * 0.05);
    ctx.lineTo(cx - r * 0.1, cy + r * 0.6);
    ctx.lineTo(cx + r * 0.15, cy + r * 0.05);
    ctx.lineTo(cx - r * 0.1, cy + r * 0.05);
    ctx.closePath();
    ctx.fillStyle = '#fffde0';
    ctx.fill();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    drawBevel(cx, cy, r);
    ctx.restore();
  }

  function drawPoseidonGem(cx, cy, r, gem) {
    // Sapphire trident on shield
    ctx.save();
    // Shield base (circle)
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const sGrad = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, 0, cx, cy, r);
    sGrad.addColorStop(0, gem.accent);
    sGrad.addColorStop(0.7, gem.color);
    sGrad.addColorStop(1, '#1a6b99');
    ctx.fillStyle = sGrad;
    ctx.fill();
    ctx.strokeStyle = '#0d4a6b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Trident
    ctx.strokeStyle = '#e0f4ff';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    // Center prong
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.6);
    ctx.lineTo(cx, cy - r * 0.5);
    ctx.stroke();
    // Left prong
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.35, cy - r * 0.4);
    ctx.lineTo(cx - r * 0.35, cy - r * 0.1);
    ctx.quadraticCurveTo(cx - r * 0.35, cy + r * 0.1, cx, cy + r * 0.1);
    ctx.stroke();
    // Right prong
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.35, cy - r * 0.4);
    ctx.lineTo(cx + r * 0.35, cy - r * 0.1);
    ctx.quadraticCurveTo(cx + r * 0.35, cy + r * 0.1, cx, cy + r * 0.1);
    ctx.stroke();

    drawBevel(cx, cy, r);
    ctx.restore();
  }

  function drawAthenaGem(cx, cy, r, gem) {
    // Emerald olive leaf gem (hexagonal with leaf vein)
    ctx.save();
    // Hexagon base
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 6;
      const px = cx + r * Math.cos(angle);
      const py = cy + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const hGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    hGrad.addColorStop(0, gem.accent);
    hGrad.addColorStop(0.5, gem.color);
    hGrad.addColorStop(1, '#2a8a4e');
    ctx.fillStyle = hGrad;
    ctx.fill();
    ctx.strokeStyle = '#1a5c32';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Olive leaf shape inside
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.25, r * 0.6, Math.PI / 6, 0, Math.PI * 2);
    ctx.fillStyle = '#b8f5cf';
    ctx.globalAlpha = 0.7;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Leaf vein
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.1, cy + r * 0.4);
    ctx.quadraticCurveTo(cx, cy, cx + r * 0.1, cy - r * 0.4);
    ctx.strokeStyle = '#2a8a4e';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    drawBevel(cx, cy, r);
    ctx.restore();
  }

  function drawApolloGem(cx, cy, r, gem) {
    // Amber-orange radiant sun disc
    ctx.save();
    // Sun rays
    const rayCount = 12;
    for (let i = 0; i < rayCount; i++) {
      const angle = (Math.PI * 2 / rayCount) * i;
      const innerR = r * 0.55;
      const outerR = r * 0.95;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
      ctx.strokeStyle = gem.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Sun disc
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    const sunGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.55);
    sunGrad.addColorStop(0, '#fffde0');
    sunGrad.addColorStop(0.4, gem.accent);
    sunGrad.addColorStop(1, gem.color);
    ctx.fillStyle = sunGrad;
    ctx.fill();
    ctx.strokeStyle = '#b35c00';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Face detail (small dot for eye)
    ctx.beginPath();
    ctx.arc(cx - r * 0.12, cy - r * 0.08, r * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = '#b35c00';
    ctx.fill();

    drawBevel(cx, cy, r * 0.55);
    ctx.restore();
  }

  function drawDionysusGem(cx, cy, r, gem) {
    // Amethyst royal amphora (vase shape)
    ctx.save();
    // Amphora body
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.2, cy - r * 0.7);
    ctx.quadraticCurveTo(cx - r * 0.5, cy - r * 0.3, cx - r * 0.45, cy + r * 0.2);
    ctx.quadraticCurveTo(cx - r * 0.4, cy + r * 0.7, cx, cy + r * 0.8);
    ctx.quadraticCurveTo(cx + r * 0.4, cy + r * 0.7, cx + r * 0.45, cy + r * 0.2);
    ctx.quadraticCurveTo(cx + r * 0.5, cy - r * 0.3, cx + r * 0.2, cy - r * 0.7);
    ctx.closePath();
    const aGrad = ctx.createLinearGradient(cx - r * 0.5, cy - r * 0.7, cx + r * 0.5, cy + r * 0.8);
    aGrad.addColorStop(0, gem.accent);
    aGrad.addColorStop(0.5, gem.color);
    aGrad.addColorStop(1, '#7a2dbf');
    ctx.fillStyle = aGrad;
    ctx.fill();
    ctx.strokeStyle = '#5c1f99';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Handles
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.2, cy - r * 0.6);
    ctx.quadraticCurveTo(cx - r * 0.55, cy - r * 0.4, cx - r * 0.4, cy - r * 0.1);
    ctx.strokeStyle = gem.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.2, cy - r * 0.6);
    ctx.quadraticCurveTo(cx + r * 0.55, cy - r * 0.4, cx + r * 0.4, cy - r * 0.1);
    ctx.stroke();

    // Decorative band
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.35, cy);
    ctx.lineTo(cx + r * 0.35, cy);
    ctx.strokeStyle = '#ecc4ff';
    ctx.lineWidth = 1;
    ctx.stroke();

    drawBevel(cx, cy, r * 0.7);
    ctx.restore();
  }

  function drawArtemisGem(cx, cy, r, gem) {
    // Rose crescent moon / owl gem
    ctx.save();
    // Crescent moon base
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
    const mGrad = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, 0, cx, cy, r * 0.85);
    mGrad.addColorStop(0, gem.accent);
    mGrad.addColorStop(0.6, gem.color);
    mGrad.addColorStop(1, '#cc2255');
    ctx.fillStyle = mGrad;
    ctx.fill();
    ctx.strokeStyle = '#991144';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crescent cutout (creates crescent shape)
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(cx + r * 0.3, cy - r * 0.1, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // Redraw crescent with proper fill
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
    ctx.fillStyle = gem.color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.35, cy - r * 0.15, r * 0.6, 0, Math.PI * 2);
    ctx.save();
    ctx.clip();
    // Owl eye detail inside crescent
    ctx.beginPath();
    ctx.arc(cx - r * 0.2, cy - r * 0.1, r * 0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffc2d4';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - r * 0.2, cy - r * 0.1, r * 0.07, 0, Math.PI * 2);
    ctx.fillStyle = '#330011';
    ctx.fill();
    ctx.restore();

    drawBevel(cx, cy, r * 0.85);
    ctx.restore();
  }

  function drawFallbackGem(cx, cy, r, gem) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = gem.color;
    ctx.fill();
    ctx.strokeStyle = gem.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawBevel(cx, cy, r * 0.8);
    ctx.restore();
  }

  // ---- Power-up drawing ----

  function drawPowerUp(cx, cy, size, powerupId) {
    const r = size * 0.38;
    const t = animTime;

    switch (powerupId) {
      case 'zeus_bolt_h':
        drawBoltH(cx, cy, r, t);
        break;
      case 'zeus_bolt_v':
        drawBoltV(cx, cy, r, t);
        break;
      case 'hephaestus_bomb':
        drawBomb(cx, cy, r, t);
        break;
      case 'artemis_arrow':
        drawArrow(cx, cy, r, t);
        break;
      case 'apollo_sun': {
        const sprite = getSprite('pu-sun.png');
        if (sprite) {
          drawRotatingSunSprite(cx, cy, size, sprite, t);
        } else {
          drawSunSphere(cx, cy, r, t);
        }
        break;
      }
      default:
        drawFallbackGem(cx, cy, r, { color: '#ffffff', accent: '#cccccc' });
    }
  }

  function drawRotatingSunSprite(cx, cy, size, sprite, t) {
    ctx.save();
    const rot = t * 0.003;
    const drawSize = size * 0.76;

    // Golden glow halo
    ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
    ctx.shadowBlur = size * 0.3;

    // Rotate and draw
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);

    ctx.restore();
  }

  function drawBoltH(cx, cy, r, t) {
    // Horizontal lightning bolt with crackling glow
    ctx.save();
    // Glow pulse
    const pulse = 0.7 + 0.3 * Math.sin(t * 0.008);
    ctx.shadowColor = '#f6c945';
    ctx.shadowBlur = r * 0.5 * pulse;

    // Arrow body
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r * 0.6, cy);
    ctx.strokeStyle = '#fffde0';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Arrowhead right
    ctx.beginPath();
    ctx.moveTo(cx + r, cy);
    ctx.lineTo(cx + r * 0.5, cy - r * 0.4);
    ctx.lineTo(cx + r * 0.5, cy + r * 0.4);
    ctx.closePath();
    ctx.fillStyle = '#f6c945';
    ctx.fill();

    // Crackling effect
    ctx.strokeStyle = `rgba(246, 201, 69, ${pulse})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const ox = cx - r * 0.5 + i * r * 0.4;
      ctx.moveTo(ox, cy - r * 0.2);
      ctx.lineTo(ox + r * 0.1, cy + r * 0.15);
      ctx.lineTo(ox + r * 0.2, cy - r * 0.1);
    }
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawBoltV(cx, cy, r, t) {
    // Vertical lightning bolt with crackling glow
    ctx.save();
    const pulse = 0.7 + 0.3 * Math.sin(t * 0.008);
    ctx.shadowColor = '#f6c945';
    ctx.shadowBlur = r * 0.5 * pulse;

    // Arrow body
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r * 0.6);
    ctx.strokeStyle = '#fffde0';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Arrowhead down
    ctx.beginPath();
    ctx.moveTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.4, cy + r * 0.5);
    ctx.lineTo(cx + r * 0.4, cy + r * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#f6c945';
    ctx.fill();

    // Crackling
    ctx.strokeStyle = `rgba(246, 201, 69, ${pulse})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const oy = cy - r * 0.5 + i * r * 0.4;
      ctx.moveTo(cx - r * 0.2, oy);
      ctx.lineTo(cx + r * 0.15, oy + r * 0.1);
      ctx.lineTo(cx - r * 0.1, oy + r * 0.2);
    }
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawBomb(cx, cy, r, t) {
    // Fiery bronze orb
    ctx.save();
    const pulse = 0.8 + 0.2 * Math.sin(t * 0.006);

    // Outer fire glow
    ctx.beginPath();
    ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
    const fGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * pulse);
    fGrad.addColorStop(0, '#ffdd44');
    fGrad.addColorStop(0.4, '#ff8c42');
    fGrad.addColorStop(0.8, '#cc4400');
    fGrad.addColorStop(1, 'rgba(100, 20, 0, 0)');
    ctx.fillStyle = fGrad;
    ctx.fill();

    // Inner bronze core
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    const bGrad = ctx.createRadialGradient(cx - r * 0.15, cy - r * 0.15, 0, cx, cy, r * 0.5);
    bGrad.addColorStop(0, '#ffd700');
    bGrad.addColorStop(0.6, '#b8860b');
    bGrad.addColorStop(1, '#8b5a00');
    ctx.fillStyle = bGrad;
    ctx.fill();

    // Fuse spark
    ctx.beginPath();
    ctx.arc(cx + r * 0.3, cy - r * 0.4, r * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 200, ${pulse})`;
    ctx.fill();

    ctx.restore();
  }

  function drawArrow(cx, cy, r, t) {
    // Winged silver homing arrow
    ctx.save();
    const pulse = 0.8 + 0.2 * Math.sin(t * 0.01);

    // Arrow shaft
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.8, cy + r * 0.3);
    ctx.lineTo(cx + r * 0.6, cy - r * 0.3);
    ctx.strokeStyle = '#c0c0c0';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Arrowhead
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.9, cy - r * 0.4);
    ctx.lineTo(cx + r * 0.3, cy - r * 0.3);
    ctx.lineTo(cx + r * 0.5, cy - r * 0.05);
    ctx.closePath();
    ctx.fillStyle = '#e0e0e0';
    ctx.fill();

    // Wings
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.6, cy + r * 0.2);
    ctx.quadraticCurveTo(cx - r * 0.8, cy - r * 0.3, cx - r * 0.4, cy - r * 0.1);
    ctx.moveTo(cx - r * 0.6, cy + r * 0.2);
    ctx.quadraticCurveTo(cx - r * 0.9, cy + r * 0.1, cx - r * 0.5, cy + r * 0.4);
    ctx.strokeStyle = `rgba(255, 92, 138, ${pulse})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  function drawSunSphere(cx, cy, r, t) {
    // Rotating prismatic sun sphere
    ctx.save();
    const rot = t * 0.003;

    // Prismatic rays
    const colors = ['#ff4444', '#ff8c42', '#f6c945', '#43c778', '#38b6ff', '#c864ff'];
    for (let i = 0; i < 6; i++) {
      const angle = rot + (Math.PI * 2 / 6) * i;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      ctx.lineTo(cx + Math.cos(angle + 0.3) * r * 0.8, cy + Math.sin(angle + 0.3) * r * 0.8);
      ctx.closePath();
      ctx.fillStyle = colors[i];
      ctx.globalAlpha = 0.6;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Central sun sphere
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
    const sGrad = ctx.createRadialGradient(cx - r * 0.1, cy - r * 0.1, 0, cx, cy, r * 0.45);
    sGrad.addColorStop(0, '#ffffff');
    sGrad.addColorStop(0.3, '#fffde0');
    sGrad.addColorStop(0.7, '#f6c945');
    sGrad.addColorStop(1, '#ff8c42');
    ctx.fillStyle = sGrad;
    ctx.fill();

    ctx.restore();
  }

  // ---- Obstacle drawing ----

  function drawCrate(cx, cy, size, hp) {
    const r = size * 0.38;
    
    // Try sprite first
    const sprite = getSprite('obs-crate.png');
    if (sprite) {
      ctx.save();
      
      // Soft shadow
      ctx.shadowColor = 'rgba(68, 45, 20, 0.28)';
      ctx.shadowBlur = r * 0.3;
      ctx.shadowOffsetY = r * 0.1;

      const drawSize = size * 0.76;
      ctx.drawImage(sprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);

      // Draw cracks overlay for damaged crate
      if (hp === 1) {
        ctx.strokeStyle = 'rgba(40, 30, 20, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.4, cy - r * 0.2);
        ctx.lineTo(cx, cy + r * 0.1);
        ctx.lineTo(cx + r * 0.3, cy - r * 0.15);
        ctx.stroke();
      }

      ctx.restore();
      return;
    }

    // Vector fallback
    ctx.save();

    // Crate body
    const crateGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    crateGrad.addColorStop(0, '#d4c5a0');
    crateGrad.addColorStop(0.5, '#f2e7d5');
    crateGrad.addColorStop(1, '#b8a882');
    ctx.fillStyle = crateGrad;
    ctx.fillRect(cx - r * 0.8, cy - r * 0.8, r * 1.6, r * 1.6);

    // Border
    ctx.strokeStyle = '#8b7355';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - r * 0.8, cy - r * 0.8, r * 1.6, r * 1.6);

    // Corner bolts
    const boltR = r * 0.1;
    const corners = [
      [cx - r * 0.65, cy - r * 0.65],
      [cx + r * 0.65, cy - r * 0.65],
      [cx - r * 0.65, cy + r * 0.65],
      [cx + r * 0.65, cy + r * 0.65]
    ];
    for (const [bx, by] of corners) {
      ctx.beginPath();
      ctx.arc(bx, by, boltR, 0, Math.PI * 2);
      ctx.fillStyle = '#8b7355';
      ctx.fill();
    }

    // Cracks based on HP
    ctx.strokeStyle = '#5c4a32';
    ctx.lineWidth = 1.5;
    if (hp <= 1) {
      // Heavy cracks for 1 HP remaining
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.5, cy - r * 0.3);
      ctx.lineTo(cx, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.4, cy - r * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.2, cy + r * 0.3);
      ctx.lineTo(cx + r * 0.3, cy + r * 0.5);
      ctx.stroke();
    } else {
      // Light crack for 2 HP
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.3, cy - r * 0.1);
      ctx.lineTo(cx + r * 0.1, cy + r * 0.2);
      ctx.stroke();
    }

    // HP indicator (small dots)
    for (let i = 0; i < hp; i++) {
      ctx.beginPath();
      ctx.arc(cx - r * 0.15 + i * r * 0.3, cy + r * 0.6, r * 0.08, 0, Math.PI * 2);
      ctx.fillStyle = '#ffcc00';
      ctx.fill();
    }

    ctx.restore();
  }

  function drawVines(cx, cy, size) {
    const r = size * 0.45; // slightly larger to hug the edges
    ctx.save();

    // Crisp emerald ivy tendrils hugging the outer rim/corners so the gem inside is visible!
    ctx.strokeStyle = '#2d8a4e';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw curly vines around the perimeter
    ctx.beginPath();
    // Top edge curl
    ctx.moveTo(cx - r, cy - r * 0.8);
    ctx.quadraticCurveTo(cx - r * 0.5, cy - r * 1.1, cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.5, cy - r * 0.9, cx + r, cy - r * 0.8);
    
    // Right edge curl
    ctx.quadraticCurveTo(cx + r * 1.1, cy - r * 0.3, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.9, cy + r * 0.5, cx + r, cy + r);
    
    // Bottom edge curl
    ctx.quadraticCurveTo(cx + r * 0.5, cy + r * 1.1, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.5, cy + r * 0.9, cx - r, cy + r);
    
    // Left edge curl
    ctx.quadraticCurveTo(cx - r * 1.1, cy + r * 0.3, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.9, cy - r * 0.5, cx - r, cy - r * 0.8);
    
    ctx.stroke();

    // Small bright green leaves sprouting from the vines
    const leafPositions = [
      [cx - r * 0.6, cy - r * 0.9],
      [cx + r * 0.8, cy - r * 0.4],
      [cx + r * 0.7, cy + r * 0.8],
      [cx - r * 0.9, cy + r * 0.3]
    ];
    
    for (const [lx, ly] of leafPositions) {
      ctx.beginPath();
      ctx.ellipse(lx, ly, r * 0.2, r * 0.1, Math.PI / 4, 0, Math.PI * 2);
      ctx.fillStyle = '#43c778'; // brighter emerald for contrast
      ctx.fill();
    }

    // VERY subtle dark vignette ONLY at the very edges to give depth without hiding the gem
    const grad = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r);
    grad.addColorStop(0, 'rgba(20, 80, 40, 0)');
    grad.addColorStop(1, 'rgba(20, 80, 40, 0.3)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    ctx.restore();
  }

  function drawRelic(cx, cy, size) {
    const r = size * 0.38;
    const t = animTime;

    // Try sprite first
    const sprite = getSprite('obs-relic.png');
    if (sprite) {
      ctx.save();

      // Warm golden halo glow
      ctx.shadowColor = 'rgba(255, 215, 0, 0.9)';
      ctx.shadowBlur = r * 0.6;

      const drawSize = size * 0.76;
      ctx.drawImage(sprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);

      // Sparkle ring around relic
      const sparkleCount = 8;
      for (let i = 0; i < sparkleCount; i++) {
        const angle = (Math.PI * 2 / sparkleCount) * i + t * 0.003;
        const dist = r * 1.2;
        const sx = cx + Math.cos(angle) * dist;
        const sy = cy + Math.sin(angle) * dist;
        const sparkSize = r * 0.06 * (0.5 + 0.5 * Math.sin(t * 0.01 + i));
        ctx.beginPath();
        ctx.arc(sx, sy, sparkSize, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 215, 0, 0.8)';
        ctx.fill();
      }

      ctx.restore();
      return;
    }

    // Vector fallback
    ctx.save();

    // Sparkle halo
    const sparkleCount = 6;
    for (let i = 0; i < sparkleCount; i++) {
      const angle = (Math.PI * 2 / sparkleCount) * i + t * 0.004;
      const dist = r * 1.1;
      const sx = cx + Math.cos(angle) * dist;
      const sy = cy + Math.sin(angle) * dist;
      const sparkSize = r * 0.08 * (0.5 + 0.5 * Math.sin(t * 0.01 + i));
      ctx.beginPath();
      ctx.arc(sx, sy, sparkSize, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 215, 0, 0.7)';
      ctx.fill();
    }

    // Golden laurel chalice shape
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.3, cy + r * 0.6);
    ctx.lineTo(cx - r * 0.15, cy - r * 0.2);
    ctx.quadraticCurveTo(cx, cy - r * 0.7, cx + r * 0.15, cy - r * 0.2);
    ctx.lineTo(cx + r * 0.3, cy + r * 0.6);
    ctx.closePath();
    const chaliceGrad = ctx.createLinearGradient(cx - r * 0.3, cy - r * 0.5, cx + r * 0.3, cy + r * 0.6);
    chaliceGrad.addColorStop(0, '#ffd700');
    chaliceGrad.addColorStop(0.5, '#fffde0');
    chaliceGrad.addColorStop(1, '#b8860b');
    ctx.fillStyle = chaliceGrad;
    ctx.fill();
    ctx.strokeStyle = '#8b6914';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Laurel wreath detail
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.35, r * 0.25, Math.PI * 0.8, Math.PI * 0.2, true);
    ctx.strokeStyle = '#43c778';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Base
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.4, cy + r * 0.6);
    ctx.lineTo(cx + r * 0.4, cy + r * 0.6);
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  // ---- Overlay drawing ----

  function drawSelectionHighlight(row, col) {
    const x = boardX + col * cellSize;
    const y = boardY + row * cellSize;
    ctx.save();
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = 8;
    ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawHintHighlight(hint) {
    if (!hint) return;
    const t = animTime;
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.005);

    // Highlight both cells of the hint
    for (const [r, c] of [[hint.r1, hint.c1], [hint.r2, hint.c2]]) {
      const x = boardX + c * cellSize;
      const y = boardY + r * cellSize;
      ctx.save();
      ctx.strokeStyle = `rgba(100, 255, 150, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#43c778';
      ctx.shadowBlur = 6 * pulse;
      ctx.strokeRect(x + 3, y + 3, cellSize - 6, cellSize - 6);
      ctx.shadowBlur = 0;
      ctx.restore();
    }
  }

  function drawHammerCrosshair(row, col) {
    const x = boardX + col * cellSize + cellSize / 2;
    const y = boardY + row * cellSize + cellSize / 2;
    const r = cellSize * 0.4;
    ctx.save();
    ctx.strokeStyle = '#ff4444';
    ctx.lineWidth = 2;

    // Crosshair lines
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r);
    ctx.lineTo(x, y + r);
    ctx.stroke();

    // Circle
    ctx.beginPath();
    ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  // ---- Particles & Effects ----

  function drawParticles(now) {
    ctx.save();
    particles = particles.filter(p => now - p.born < PARTICLE_LIFETIME);
    for (const p of particles) {
      const age = (now - p.born) / PARTICLE_LIFETIME;
      const alpha = 1 - age;
      const px = p.x + p.vx * age * 60;
      const py = p.y + p.vy * age * 60 + 50 * age * age;
      ctx.beginPath();
      ctx.arc(px, py, p.size * (1 - age * 0.5), 0, Math.PI * 2);
      ctx.fillStyle = p.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba');
      if (p.color.startsWith('#')) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawGoalOrbs(now) {
    ctx.save();
    goalOrbs = goalOrbs.filter(o => now - o.born < ORB_LIFETIME);
    for (const o of goalOrbs) {
      const age = (now - o.born) / ORB_LIFETIME;
      const alpha = 1 - age;

      // Arcing path toward top HUD using bezier curve
      const startX = o.startX;
      const startY = o.startY;
      const endX = width / 2;
      const endY = -20; // Off-screen top
      const cpX = (startX + endX) / 2 + (Math.random() - 0.5) * 100;
      const cpY = startY - height * 0.3;

      const t = easeOutQuad(age);
      const x = (1-t)*(1-t)*startX + 2*(1-t)*t*cpX + t*t*endX;
      const y = (1-t)*(1-t)*startY + 2*(1-t)*t*cpY + t*t*endY;

      // Golden orb with glow
      ctx.globalAlpha = alpha;
      ctx.shadowColor = o.color;
      ctx.shadowBlur = cellSize * 0.3;
      ctx.beginPath();
      ctx.arc(x, y, cellSize * 0.15 * (1 - age * 0.3), 0, Math.PI * 2);
      ctx.fillStyle = o.color;
      ctx.fill();

      // Stardust trail dots
      for (let i = 0; i < 3; i++) {
        const trailT = Math.max(0, t - i * 0.1);
        const tx = (1-trailT)*(1-trailT)*startX + 2*(1-trailT)*trailT*cpX + trailT*trailT*endX;
        const ty = (1-trailT)*(1-trailT)*startY + 2*(1-trailT)*trailT*cpY + trailT*trailT*endY;
        ctx.beginPath();
        ctx.arc(tx, ty, cellSize * 0.05 * (1 - i * 0.3), 0, Math.PI * 2);
        ctx.fillStyle = o.color;
        ctx.globalAlpha = alpha * (0.6 - i * 0.2);
        ctx.fill();
      }

      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawBeams(now) {
    ctx.save();
    beams = beams.filter(b => now - b.born < BEAM_LIFETIME);
    for (const b of beams) {
      const age = (now - b.born) / BEAM_LIFETIME;
      const alpha = 1 - age;
      ctx.globalAlpha = alpha;

      if (b.orientation === 'horizontal') {
        const y = boardY + b.index * cellSize + cellSize / 2;
        ctx.beginPath();
        ctx.moveTo(boardX, y);
        ctx.lineTo(boardX + cellSize * 8, y);
        ctx.strokeStyle = '#f6c945';
        ctx.lineWidth = cellSize * 0.3 * (1 - age * 0.5);
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 10;
        ctx.stroke();
      } else {
        const x = boardX + b.index * cellSize + cellSize / 2;
        ctx.beginPath();
        ctx.moveTo(x, boardY);
        ctx.lineTo(x, boardY + cellSize * 8);
        ctx.strokeStyle = '#f6c945';
        ctx.lineWidth = cellSize * 0.3 * (1 - age * 0.5);
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 10;
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawShockwaves(now) {
    ctx.save();
    shockwaves = shockwaves.filter(s => now - s.born < SHOCKWAVE_LIFETIME);
    for (const s of shockwaves) {
      const age = (now - s.born) / SHOCKWAVE_LIFETIME;
      const alpha = 1 - age;
      const radius = s.maxRadius * age;
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 140, 66, ${alpha})`;
      ctx.lineWidth = 3 * (1 - age);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawArrowFlies(now) {
    ctx.save();
    arrowFlies = arrowFlies.filter(a => now - a.born < ARROW_LIFETIME);
    for (const a of arrowFlies) {
      const age = (now - a.born) / ARROW_LIFETIME;
      const alpha = 1 - age;
      ctx.globalAlpha = alpha;

      // Simple flying arrow indicator
      const startX = boardX + a.fromCol * cellSize + cellSize / 2;
      const startY = boardY + a.fromRow * cellSize + cellSize / 2;
      const endX = startX + (a.toCol - a.fromCol) * cellSize * age;
      const endY = startY + (a.toRow - a.fromRow) * cellSize * age;

      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = '#ff5c8a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Arrow tip
      ctx.beginPath();
      ctx.arc(endX, endY, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffc2d4';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawComboLabels(now) {
    ctx.save();
    comboLabels = comboLabels.filter(c => now - c.born < COMBO_LIFETIME);
    for (const c of comboLabels) {
      const age = (now - c.born) / COMBO_LIFETIME;
      const alpha = 1 - age;
      const yOffset = -30 * age;
      ctx.globalAlpha = alpha;
      ctx.font = `bold ${cellSize * 0.5}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd700';
      ctx.shadowColor = '#ff8c42';
      ctx.shadowBlur = 6;
      ctx.fillText(c.text, c.x, c.y + yOffset);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawDustMotes(now) {
    if (dustMotes.length === 0) return;
    
    ctx.save();
    for (const mote of dustMotes) {
      // Gentle floating motion with sinusoidal drift
      const t = now * 0.001 + mote.phase;
      mote.x += mote.vx + Math.sin(t * 0.5) * 0.2;
      mote.y += mote.vy;
      
      // Wrap around board boundaries
      if (mote.y < boardY - cellSize) {
        mote.y = boardY + cellSize * 8 + cellSize;
        mote.x = boardX + Math.random() * cellSize * 8;
      }
      if (mote.x < boardX - cellSize) mote.x = boardX + cellSize * 8;
      if (mote.x > boardX + cellSize * 9) mote.x = boardX;

      // Pulsing alpha for sunlit shimmer
      const pulseAlpha = mote.alpha * (0.7 + 0.3 * Math.sin(t * 2));
      
      ctx.globalAlpha = pulseAlpha;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
      ctx.fillStyle = '#fffde0';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // ---- Step-by-step animation timeline ----

  function playSteps(steps, { onStepStart, onComplete } = {}) {
    if (!steps || steps.length === 0) {
      if (onComplete) onComplete();
      return;
    }
    stepQueue = [...steps];
    onStepStartCb = onStepStart || null;
    onCompleteCb = onComplete || null;
    startNextStep();
  }

  function startNextStep() {
    if (stepQueue.length === 0) {
      currentStep = null;
      if (onCompleteCb) {
        const cb = onCompleteCb;
        onCompleteCb = null;
        cb();
      }
      return;
    }
    currentStep = stepQueue.shift();
    stepStartTime = Date.now();
    if (onStepStartCb) onStepStartCb(currentStep);
  }

  function isAnimating() {
    return currentStep !== null || stepQueue.length > 0;
  }

  function getCellSize() {
    return cellSize;
  }

  function updateStepAnimation() {
    if (!currentStep) return;
    const elapsed = Date.now() - stepStartTime;
    if (elapsed >= currentStep.duration) {
      startNextStep();
    }
  }

  // ---- Main draw function ----

  /**
   * Draw the full board state.
   * @param {object} state - Match-3 board state
   * @param {object} uiOverlay - Optional UI overlay hints
   */
  function draw(state, uiOverlay = {}) {
    if (!ctx || !state) return;

    const now = Date.now();
    animTime = now;

    // Update step animation timeline
    updateStepAnimation();

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Background (shaped board frame)
    drawShapedBoardFrame(state.grid);

    // If we're animating a step, render that specific phase
    if (currentStep) {
      const elapsed = Date.now() - stepStartTime;
      const progress = Math.min(1, elapsed / currentStep.duration);

      switch (currentStep.phase) {
        case 'swap':
          drawSwapPhase(currentStep, progress);
          break;
        case 'invalid_swap':
          drawInvalidSwapPhase(currentStep, progress, state);
          break;
        case 'pop':
          drawPopPhase(currentStep, progress, state);
          break;
        case 'fall':
          drawFallPhase(currentStep, progress);
          break;
      }
    } else {
      // Normal board rendering
      drawNormalBoard(state, uiOverlay);
    }

    // UI Overlays (only if not animating or for drag)
    if (!currentStep && uiOverlay.selected) {
      drawSelectionHighlight(uiOverlay.selected.row, uiOverlay.selected.col);
    }

    if (!currentStep && uiOverlay.hint) {
      drawHintHighlight(uiOverlay.hint);
    }

    if (!currentStep && uiOverlay.activeBooster === 'hammer' && uiOverlay.hoverCell) {
      drawHammerCrosshair(uiOverlay.hoverCell.row, uiOverlay.hoverCell.col);
    }

    // Live finger drag overlay
    if (uiOverlay.drag && !currentStep) {
      drawLiveDrag(uiOverlay.drag, state);
    }

    // Animated effects
    drawBeams(now);
    drawShockwaves(now);
    drawArrowFlies(now);
    drawParticles(now);
    drawGoalOrbs(now);
    drawComboLabels(now);
    drawDustMotes(now);
  }

  function drawNormalBoard(state, uiOverlay) {
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.grid[r][c];
        if (cell.blocked) continue;

        drawTileCell(r, c);

        // Marble floor under gem
        if (cell.marbleFloor) {
          drawMarbleFloor(r, c);
        }

        const cx = boardX + c * cellSize + cellSize / 2;
        const cy = boardY + r * cellSize + cellSize / 2;

        // Draw gem or power-up
        if (cell.powerup) {
          drawPowerUp(cx, cy, cellSize, cell.powerup);
        } else if (cell.gem && cell.crateHp === 0 && !cell.relic) {
          drawGem(cx, cy, cellSize, cell.gem);
        }

        // Crate overlay
        if (cell.crateHp > 0) {
          drawCrate(cx, cy, cellSize, cell.crateHp);
        }

        // Vines overlay
        if (cell.vines) {
          drawVines(cx, cy, cellSize);
        }

        // Relic
        if (cell.relic) {
          drawRelic(cx, cy, cellSize);
        }
      }
    }
  }

  function drawSwapPhase(step, progress) {
    // Render gridBefore while sliding the two tiles toward each other
    const t = easeOutQuad(progress);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = step.gridBefore[r][c];
        if (cell.blocked) continue;

        // Skip the two swapped cells at their static positions
        if ((r === step.r1 && c === step.c1) || (r === step.r2 && c === step.c2)) {
          continue;
        }

        drawTileCell(r, c);
        if (cell.marbleFloor) drawMarbleFloor(r, c);

        const cx = boardX + c * cellSize + cellSize / 2;
        const cy = boardY + r * cellSize + cellSize / 2;

        if (cell.powerup) {
          drawPowerUp(cx, cy, cellSize, cell.powerup);
        } else if (cell.gem && cell.crateHp === 0 && !cell.relic) {
          drawGem(cx, cy, cellSize, cell.gem);
        }

        if (cell.crateHp > 0) drawCrate(cx, cy, cellSize, cell.crateHp);
        if (cell.vines) drawVines(cx, cy, cellSize);
        if (cell.relic) drawRelic(cx, cy, cellSize);
      }
    }

    // Draw the two swapped tiles sliding toward each other
    const dx = step.c2 - step.c1;
    const dy = step.r2 - step.r1;

    // Tile 1 moving toward tile 2
    const x1 = boardX + step.c1 * cellSize + dx * cellSize * t;
    const y1 = boardY + step.r1 * cellSize + dy * cellSize * t;
    drawTileAt(x1, y1, step.gridBefore[step.r1][step.c1], 1.0);

    // Tile 2 moving toward tile 1
    const x2 = boardX + step.c2 * cellSize - dx * cellSize * t;
    const y2 = boardY + step.r2 * cellSize - dy * cellSize * t;
    drawTileAt(x2, y2, step.gridBefore[step.r2][step.c2], 1.0);

    // Midpoint sparkle burst when t >= 0.85
    if (t >= 0.85) {
      const midX = boardX + (step.c1 + step.c2) / 2 * cellSize + cellSize / 2;
      const midY = boardY + (step.r1 + step.r2) / 2 * cellSize + cellSize / 2;
      ctx.save();
      ctx.globalAlpha = (t - 0.85) / 0.15;
      ctx.fillStyle = '#fffde0';
      ctx.beginPath();
      ctx.arc(midX, midY, cellSize * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawInvalidSwapPhase(step, progress, state) {
    // Slide out to 0.72 and bounce back using sin curve
    const t = Math.sin(progress * Math.PI) * 0.72;
    
    // Use gridBefore to ensure we never flash blank if gridAfter is missing or mismatched
    const renderGrid = step.gridBefore || state.grid;

    // Draw all cells normally first
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = renderGrid[r][c];
        if (!cell || cell.blocked) continue;

        // Skip the two cells being bounced
        if ((r === step.r1 && c === step.c1) || (r === step.r2 && c === step.c2)) {
          continue;
        }

        drawTileCell(r, c);
        if (cell.marbleFloor) drawMarbleFloor(r, c);

        const cx = boardX + c * cellSize + cellSize / 2;
        const cy = boardY + r * cellSize + cellSize / 2;

        if (cell.powerup) {
          drawPowerUp(cx, cy, cellSize, cell.powerup);
        } else if (cell.gem && cell.crateHp === 0 && !cell.relic) {
          drawGem(cx, cy, cellSize, cell.gem);
        }

        if (cell.crateHp > 0) drawCrate(cx, cy, cellSize, cell.crateHp);
        if (cell.vines) drawVines(cx, cy, cellSize);
        if (cell.relic) drawRelic(cx, cy, cellSize);
      }
    }

    // Draw the two cells sliding out and back
    const dx = step.c2 - step.c1;
    const dy = step.r2 - step.r1;

    const x1 = boardX + step.c1 * cellSize + dx * cellSize * t;
    const y1 = boardY + step.r1 * cellSize + dy * cellSize * t;
    drawTileAt(x1, y1, renderGrid[step.r1][step.c1], 1.0);

    const x2 = boardX + step.c2 * cellSize - dx * cellSize * t;
    const y2 = boardY + step.r2 * cellSize - dy * cellSize * t;
    drawTileAt(x2, y2, renderGrid[step.r2][step.c2], 1.0);
  }

  function drawPopPhase(step, progress, state) {
    // Use gridBefore for popping cells so we can see the gem shrinking!
    const t = easeOutQuad(progress);
    const renderGrid = step.gridBefore || state.grid;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = renderGrid[r][c];
        if (cell.blocked) continue;

        drawTileCell(r, c);
        if (cell.marbleFloor) drawMarbleFloor(r, c);

        const cx = boardX + c * cellSize + cellSize / 2;
        const cy = boardY + r * cellSize + cellSize / 2;

        // Check if this cell is being popped
        const isPopped = step.matchedCells.some(mc => mc.row === r && mc.col === c);

        if (isPopped) {
          // Shrink and flash effect using the original gem from gridBefore
          const scale = 1 - t * 0.8;
          const alpha = 1 - t;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(cx, cy);
          ctx.scale(scale, scale);

          if (cell.powerup) {
            drawPowerUp(0, 0, cellSize, cell.powerup);
          } else if (cell.gem && cell.crateHp === 0 && !cell.relic) {
            drawGem(0, 0, cellSize, cell.gem);
          }

          ctx.restore();

          // Colored gem sparkle burst
          if (progress > 0.3 && progress < 0.7) {
            const gem = getGem(cell.gem);
            if (gem) {
              for (let i = 0; i < 4; i++) {
                const angle = (Math.PI * 2 / 4) * i + t * Math.PI;
                const dist = cellSize * 0.3 * t;
                const px = cx + Math.cos(angle) * dist;
                const py = cy + Math.sin(angle) * dist;
                ctx.save();
                ctx.globalAlpha = alpha * 0.8;
                ctx.fillStyle = gem.accent;
                ctx.beginPath();
                ctx.arc(px, py, cellSize * 0.05, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            }
          }
        } else {
          // Normal rendering from gridAfter (since gems might have shifted)
          const afterCell = step.gridAfter ? step.gridAfter[r][c] : cell;
          if (afterCell.powerup) {
            drawPowerUp(cx, cy, cellSize, afterCell.powerup);
          } else if (afterCell.gem && afterCell.crateHp === 0 && !afterCell.relic) {
            drawGem(cx, cy, cellSize, afterCell.gem);
          }
        }

        if (cell.crateHp > 0) drawCrate(cx, cy, cellSize, cell.crateHp);
        if (cell.vines) drawVines(cx, cy, cellSize);
        if (cell.relic) drawRelic(cx, cy, cellSize);
      }
    }

    // Combo text
    if (step.combo > 1 && progress > 0.2) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (progress - 0.2) / 0.3);
      ctx.font = `bold ${cellSize * 0.6}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd700';
      ctx.shadowColor = '#ff8c42';
      ctx.shadowBlur = 8;
      ctx.fillText(`Combo x${step.combo}!`, width / 2, height / 2 - cellSize * 2);
      ctx.restore();
    }
  }

  function drawFallPhase(step, progress) {
    // Clip to board rectangle
    ctx.save();
    ctx.beginPath();
    ctx.rect(boardX, boardY, cellSize * 8, cellSize * 8);
    ctx.clip();

    const t = easeOutBounce(progress);

    // Render static tiles from gridAfter first (excluding moving ones)
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = step.gridAfter[r][c];
        if (cell.blocked) continue;

        drawTileCell(r, c);
        if (cell.marbleFloor) drawMarbleFloor(r, c);

        // Check if this cell is moving
        const isMoving = step.moves.some(m => m.toRow === r && m.col === c);
        if (isMoving) continue; // Will be drawn separately

        const cx = boardX + c * cellSize + cellSize / 2;
        const cy = boardY + r * cellSize + cellSize / 2;

        if (cell.powerup) {
          drawPowerUp(cx, cy, cellSize, cell.powerup);
        } else if (cell.gem && cell.crateHp === 0 && !cell.relic) {
          drawGem(cx, cy, cellSize, cell.gem);
        }

        if (cell.crateHp > 0) drawCrate(cx, cy, cellSize, cell.crateHp);
        if (cell.vines) drawVines(cx, cy, cellSize);
        if (cell.relic) drawRelic(cx, cy, cellSize);
      }
    }

    // Animate each falling gem
    for (const move of step.moves) {
      const currentRow = move.fromRow + (move.toRow - move.fromRow) * t;
      const x = boardX + move.col * cellSize + cellSize / 2;
      const y = boardY + currentRow * cellSize + cellSize / 2;

      ctx.save();
      if (move.powerup) {
        drawPowerUp(x, y, cellSize, move.powerup);
      } else if (move.gem && !move.relic) {
        drawGem(x, y, cellSize, move.gem);
      } else if (move.relic) {
        drawRelic(x, y, cellSize);
      }
      ctx.restore();
    }

    ctx.restore(); // Remove clip
  }

  function drawTileAt(x, y, cell, scale = 1.0) {
    const cx = x + cellSize / 2;
    const cy = y + cellSize / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    if (cell.powerup) {
      drawPowerUp(0, 0, cellSize, cell.powerup);
    } else if (cell.gem && cell.crateHp === 0 && !cell.relic) {
      drawGem(0, 0, cellSize, cell.gem);
    }

    if (cell.crateHp > 0) drawCrate(0, 0, cellSize, cell.crateHp);
    if (cell.vines) drawVines(0, 0, cellSize);
    if (cell.relic) drawRelic(0, 0, cellSize);

    ctx.restore();
  }

  function drawLiveDrag(drag, state) {
    const { r1, c1, r2, c2, progress } = drag;
    const t = Math.min(1, progress);

    // Draw touch halo under the dragged position
    const haloX = boardX + c1 * cellSize + (c2 - c1) * cellSize * t + cellSize / 2;
    const haloY = boardY + r1 * cellSize + (r2 - r1) * cellSize * t + cellSize / 2;

    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.arc(haloX, haloY, cellSize * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw tile (r1,c1) sliding toward (r2,c2) at 1.10x scale
    const x1 = boardX + c1 * cellSize + (c2 - c1) * cellSize * t;
    const y1 = boardY + r1 * cellSize + (r2 - r1) * cellSize * t;

    // Draw tile (r2,c2) sliding in opposite direction
    const x2 = boardX + c2 * cellSize + (c1 - c2) * cellSize * t;
    const y2 = boardY + r2 * cellSize + (r1 - r2) * cellSize * t;

    // Draw the two tiles at their dragged positions
    if (state && state.grid) {
      drawTileAt(x1, y1, state.grid[r1][c1], 1.10);
      drawTileAt(x2, y2, state.grid[r2][c2], 1.10);
    }
  }

  function easeOutQuad(t) {
    return 1 - (1 - t) * (1 - t);
  }

  function easeOutBounce(t) {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) {
      return n1 * t * t;
    } else if (t < 2 / d1) {
      return n1 * (t -= 1.5 / d1) * t + 0.75;
    } else if (t < 2.5 / d1) {
      return n1 * (t -= 2.25 / d1) * t + 0.9375;
    } else {
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }
  }

  /**
   * Trigger visual effects from match-3 events.
   * @param {Array} events - Array of event objects from the engine
   */
  function triggerEvents(events) {
    if (!events || !Array.isArray(events)) return;
    const now = Date.now();

    for (const ev of events) {
      switch (ev.type) {
        case 'beam':
          beams.push({
            orientation: ev.orientation,
            index: ev.index,
            born: now
          });
          break;

        case 'explosion': {
          const ex = boardX + ev.col * cellSize + cellSize / 2;
          const ey = boardY + ev.row * cellSize + cellSize / 2;
          shockwaves.push({ x: ex, y: ey, maxRadius: cellSize * (ev.radius || 1) * 1.5, born: now });
          // Spawn particles
          for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 / 8) * i;
            particles.push({
              x: ex, y: ey,
              vx: Math.cos(angle) * 3,
              vy: Math.sin(angle) * 3 - 2,
              size: cellSize * 0.08,
              color: '#ff8c42',
              born: now
            });
          }
          break;
        }

        case 'arrow_fly':
          arrowFlies.push({
            fromRow: ev.fromRow,
            fromCol: ev.fromCol,
            toRow: ev.fromRow + 3, // approximate direction
            toCol: ev.fromCol + 2,
            born: now
          });
          break;

        case 'obstacle_hit': {
          const ox = boardX + ev.col * cellSize + cellSize / 2;
          const oy = boardY + ev.row * cellSize + cellSize / 2;
          for (let i = 0; i < 5; i++) {
            particles.push({
              x: ox, y: oy,
              vx: (Math.random() - 0.5) * 4,
              vy: -Math.random() * 3 - 1,
              size: cellSize * 0.06,
              color: ev.obstacle === 'crate' ? '#b8a882' : ev.obstacle === 'vines' ? '#43c778' : '#f5e6b8',
              born: now
            });
          }
          break;
        }

        case 'spawn_powerup': {
          const px = boardX + ev.col * cellSize + cellSize / 2;
          const py = boardY + ev.row * cellSize + cellSize / 2;
          for (let i = 0; i < 6; i++) {
            particles.push({
              x: px, y: py,
              vx: (Math.random() - 0.5) * 3,
              vy: -Math.random() * 4,
              size: cellSize * 0.07,
              color: '#ffd700',
              born: now
            });
          }
          break;
        }

        case 'win':
          comboLabels.push({ text: 'ΠΟΛΥ!', x: width / 2, y: height / 2, born: now });
          break;

        case 'lose':
          comboLabels.push({ text: 'ΧΡΟΝΟΣ!', x: width / 2, y: height / 2, born: now });
          break;

        case 'shuffle':
          // Visual shuffle feedback - spawn particles across board
          for (let i = 0; i < 12; i++) {
            particles.push({
              x: boardX + Math.random() * cellSize * 8,
              y: boardY + Math.random() * cellSize * 8,
              vx: (Math.random() - 0.5) * 2,
              vy: -Math.random() * 2,
              size: cellSize * 0.05,
              color: '#38b6ff',
              born: now
            });
          }
          break;

        case 'relic_collected': {
          const rx = boardX + ev.col * cellSize + cellSize / 2;
          const ry = boardY + ev.row * cellSize + cellSize / 2;
          for (let i = 0; i < 10; i++) {
            particles.push({
              x: rx, y: ry,
              vx: (Math.random() - 0.5) * 5,
              vy: -Math.random() * 5,
              size: cellSize * 0.09,
              color: '#ffd700',
              born: now
            });
          }
          comboLabels.push({ text: 'ΙΕΡΟΝ!', x: rx, y: ry - cellSize, born: now });
          break;
        }

        case 'powerup_trigger': {
          const ptx = boardX + ev.col * cellSize + cellSize / 2;
          const pty = boardY + ev.row * cellSize + cellSize / 2;
          comboLabels.push({ text: 'ΘΕΟΣ!', x: ptx, y: pty - cellSize * 0.5, born: now });
          break;
        }

        case 'match': {
          // Burst colored gem particles at each matched cell AND spawn arcing goal orbs
          if (ev.cells && Array.isArray(ev.cells)) {
            for (const cell of ev.cells) {
              const mx = boardX + cell.col * cellSize + cellSize / 2;
              const my = boardY + cell.row * cellSize + cellSize / 2;
              const gem = getGem(ev.gem);
              if (gem) {
                for (let i = 0; i < 6; i++) {
                  const angle = (Math.PI * 2 / 6) * i;
                  particles.push({
                    x: mx, y: my,
                    vx: Math.cos(angle) * 2.5,
                    vy: Math.sin(angle) * 2.5 - 1.5,
                    size: cellSize * 0.06,
                    color: gem.color,
                    born: now
                  });
                }

                // Spawn arcing goal collection orb
                goalOrbs.push({
                  startX: mx,
                  startY: my,
                  color: gem.color,
                  born: now
                });
              }
            }
          }
          break;
        }

        case 'swap':
          // Subtle swap feedback could be added here
          break;

        default:
          // Unknown event type — no-op
          break;
      }
    }
  }

  /**
   * Hit test: map client coordinates to grid cell.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{ row: number, col: number } | null}
   */
  function hitTest(clientX, clientY) {
    if (!canvas || !canvas.getBoundingClientRect) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const col = Math.floor((x - boardX) / cellSize);
    const row = Math.floor((y - boardY) / cellSize);

    if (row < 0 || row >= 8 || col < 0 || col >= 8) return null;
    return { row, col };
  }

  /**
   * Get the bounding rect of a specific cell in client coordinates.
   * @param {number} row
   * @param {number} col
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  function getCellRect(row, col) {
    return {
      x: boardX + col * cellSize,
      y: boardY + row * cellSize,
      width: cellSize,
      height: cellSize
    };
  }

  // ---- Initialize ----
  resize();
  initDustMotes();

  return { resize, draw, triggerEvents, hitTest, getCellRect, playSteps, isAnimating, getCellSize };
}