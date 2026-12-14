import React, { useEffect, useRef } from 'react';

interface StarParticle {
  xFrac: number;
  yFrac: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  tint: string;
}

function createStarSeed(index: number): StarParticle {
  const s1 = Math.sin(index * 12.9898 + 4.1414) * 43758.5453;
  const s2 = Math.sin(index * 78.233 + 1.732) * 24634.6345;
  const s3 = Math.sin(index * 39.425 + 9.217) * 19384.2193;
  const s4 = Math.sin(index * 93.171 + 2.815) * 31942.8471;

  const r1 = s1 - Math.floor(s1);
  const r2 = s2 - Math.floor(s2);
  const r3 = s3 - Math.floor(s3);
  const r4 = s4 - Math.floor(s4);

  const isBright = r3 > 0.86;
  const isBlueTint = r4 > 0.78;

  return {
    xFrac: r1,
    yFrac: r2,
    radius: isBright ? 1.1 + (r3 - 0.86) * 3.8 : 0.45 + r3 * 0.7,
    baseAlpha: isBright ? 0.55 + r4 * 0.3 : 0.16 + r4 * 0.36,
    twinkleSpeed: 0.45 + r4 * 1.15,
    twinklePhase: r1 * Math.PI * 2 + r2 * Math.PI,
    tint: isBlueTint ? '196, 212, 255' : '244, 246, 255',
  };
}

const STAR_COUNT = 210;
const STARS: StarParticle[] = Array.from({ length: STAR_COUNT }, (_, i) =>
  createStarSeed(i + 1)
);

export const StarfieldBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);

      const activeCount = width < 640 ? 130 : STAR_COUNT;
      for (let i = 0; i < activeCount; i++) {
        const star = STARS[i];
        const x = star.xFrac * width;
        const y = star.yFrac * height;
        const twinkle = prefersReducedMotion
          ? 1
          : 0.62 + 0.38 * Math.sin(timeSec * star.twinkleSpeed + star.twinklePhase);
        const alpha = star.baseAlpha * twinkle;

        ctx.beginPath();
        ctx.arc(x, y, star.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${star.tint}, ${alpha.toFixed(3)})`;
        ctx.fill();

        if (star.radius > 1.25) {
          ctx.beginPath();
          ctx.arc(x, y, star.radius * 2.4, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${star.tint}, ${(alpha * 0.16).toFixed(3)})`;
          ctx.fill();
        }
      }
    };

    resize();
    drawFrame(0);

    let startMs = performance.now();
    const renderLoop = (nowMs: number) => {
      if (document.visibilityState === 'visible') {
        drawFrame((nowMs - startMs) / 1000);
      }
      rafId = window.requestAnimationFrame(renderLoop);
    };

    if (!prefersReducedMotion) {
      rafId = window.requestAnimationFrame(renderLoop);
    }

    const handleResize = () => {
      resize();
      if (prefersReducedMotion) {
        drawFrame(0);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none"
    />
  );
};
