/**
 * AAA 2D Canvas Post-Processing & Atmospheric Lighting Helpers
 * Adds cinematic vignette, volumetric rim glow, and depth-layered ambient motes
 * to HTML5 2D Canvas games without impacting 60fps performance.
 */

export function drawAAAVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  accentColor = 'rgba(0, 229, 255, 0.08)',
  darkness = 0.52
) {
  ctx.save();
  // Subtle top-center studio rim light
  const rimGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.15,
    width * 0.05,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.75
  );
  rimGrad.addColorStop(0, accentColor);
  rimGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
  rimGrad.addColorStop(1, `rgba(2, 6, 23, ${darkness})`);
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function drawAAAMotes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number,
  count = 18,
  color = 'rgba(125, 211, 252, 0.25)'
) {
  ctx.save();
  ctx.fillStyle = color;
  const t = timeMs * 0.0004;
  for (let i = 0; i < count; i++) {
    const seed = i * 137.508;
    const x = ((Math.sin(seed + t * (0.4 + (i % 3) * 0.15)) * 0.5 + 0.5) * width);
    const y = ((Math.cos(seed * 1.3 + t * (0.3 + (i % 4) * 0.1)) * 0.5 + 0.5) * height);
    const r = 0.8 + (i % 3) * 0.7;
    ctx.globalAlpha = 0.15 + 0.2 * Math.abs(Math.sin(t * 2 + i));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
