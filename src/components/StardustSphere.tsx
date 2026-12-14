import React, { useEffect, useRef } from 'react';

interface Particle3D {
  x: number;
  y: number;
  z: number;
  size: number;
  brightness: number;
}

const PARTICLE_COUNT = 260;
const RING_SEGMENTS = 108;
const TILT_X = 0.34;
const PRIMARY_RING_TILT_Z = -0.32;
const SECONDARY_RING_TILT_Z = 0.42;

function createFibonacciSphere(count: number): Particle3D[] {
  const points: Particle3D[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * radiusAtY;
    const z = Math.sin(theta) * radiusAtY;

    points.push({
      x,
      y,
      z,
      size: 0.75 + ((i * 7) % 10) * 0.08,
      brightness: 0.55 + ((i * 13) % 10) * 0.045,
    });
  }

  return points;
}

function rotatePoint(
  x: number,
  y: number,
  z: number,
  angleY: number,
  tiltX: number
): { x: number; y: number; z: number } {
  const cosY = Math.cos(angleY);
  const sinY = Math.sin(angleY);
  const rx = x * cosY - z * sinY;
  const rz1 = x * sinY + z * cosY;

  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const ry = y * cosX - rz1 * sinX;
  const rz = y * sinX + rz1 * cosX;

  return { x: rx, y: ry, z: rz };
}

function projectOrbitPoints(
  cx: number,
  cy: number,
  radius: number,
  yScale: number,
  tiltZ: number
): { px: number; py: number; z: number }[] {
  const cosTilt = Math.cos(tiltZ);
  const sinTilt = Math.sin(tiltZ);
  const pts: { px: number; py: number; z: number }[] = [];

  for (let i = 0; i <= RING_SEGMENTS; i++) {
    const t = (i / RING_SEGMENTS) * Math.PI * 2;
    const lx = Math.cos(t) * radius;
    const ly = Math.sin(t) * radius * yScale;
    const lz = Math.sin(t);

    pts.push({
      px: cx + (lx * cosTilt - ly * sinTilt),
      py: cy + (lx * sinTilt + ly * cosTilt),
      z: lz,
    });
  }

  return pts;
}

export const StardustSphere: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = createFibonacciSphere(PARTICLE_COUNT);
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let angle = 0.45;

    const renderFrame = (currentAngle: number) => {
      const rect = canvas.getBoundingClientRect();
      const size = Math.max(120, Math.round(rect.width || 176));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const sphereRadius = size * 0.31;
      const outerRingRadius = size * 0.455;
      const innerRingRadius = size * 0.405;
      const fov = 3.2;

      // Фирменное голографическое свечение #1736FF позади сферы (12% прозрачности)
      const radarGlow = ctx.createRadialGradient(cx, cy, sphereRadius * 0.12, cx, cy, size * 0.5);
      radarGlow.addColorStop(0, 'rgba(23, 54, 255, 0.14)');
      radarGlow.addColorStop(0.5, 'rgba(23, 54, 255, 0.06)');
      radarGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = radarGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Двойное орбитальное кольцо
      const outerRing = projectOrbitPoints(cx, cy, outerRingRadius, 0.32, PRIMARY_RING_TILT_Z);
      const innerRing = projectOrbitPoints(cx, cy, innerRingRadius, 0.25, SECONDARY_RING_TILT_Z);

      // Координаты медленно движущейся точки-спутника на внешнем кольце
      const satT = currentAngle * 0.85;
      const satLx = Math.cos(satT) * outerRingRadius;
      const satLy = Math.sin(satT) * outerRingRadius * 0.32;
      const satZ = Math.sin(satT);
      const cosSatTilt = Math.cos(PRIMARY_RING_TILT_Z);
      const sinSatTilt = Math.sin(PRIMARY_RING_TILT_Z);
      const satX = cx + (satLx * cosSatTilt - satLy * sinSatTilt);
      const satY = cy + (satLx * sinSatTilt + satLy * cosSatTilt);

      const drawSatellite = () => {
        const satHalo = ctx.createRadialGradient(satX, satY, 0.5, satX, satY, 9);
        satHalo.addColorStop(0, 'rgba(77, 102, 255, 0.85)');
        satHalo.addColorStop(0.45, 'rgba(23, 54, 255, 0.35)');
        satHalo.addColorStop(1, 'rgba(23, 54, 255, 0)');
        ctx.fillStyle = satHalo;
        ctx.beginPath();
        ctx.arc(satX, satY, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1736FF';
        ctx.beginPath();
        ctx.arc(satX, satY, 3.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#E0E7FF';
        ctx.beginPath();
        ctx.arc(satX, satY, 1.35, 0, Math.PI * 2);
        ctx.fill();
      };

      // Задние дуги орбитальных колец (позади сферы)
      ctx.lineWidth = 1;
      for (let i = 0; i < RING_SEGMENTS; i++) {
        const i1 = innerRing[i];
        const i2 = innerRing[i + 1];
        if ((i1.z + i2.z) * 0.5 < 0) {
          ctx.strokeStyle = 'rgba(77, 102, 255, 0.13)';
          ctx.beginPath();
          ctx.moveTo(i1.px, i1.py);
          ctx.lineTo(i2.px, i2.py);
          ctx.stroke();
        }

        const o1 = outerRing[i];
        const o2 = outerRing[i + 1];
        if ((o1.z + o2.z) * 0.5 < 0) {
          ctx.strokeStyle = 'rgba(77, 102, 255, 0.18)';
          ctx.beginPath();
          ctx.moveTo(o1.px, o1.py);
          ctx.lineTo(o2.px, o2.py);
          ctx.stroke();
        }
      }

      if (satZ < 0) {
        drawSatellite();
      }

      // Проекция и сортировка частиц сферы по глубине
      const projected = particles
        .map((p) => {
          const r = rotatePoint(p.x, p.y, p.z, currentAngle, TILT_X);
          const scale = fov / (fov - r.z);
          return {
            px: cx + r.x * sphereRadius * scale,
            py: cy + r.y * sphereRadius * scale,
            z: r.z,
            size: p.size * scale,
            brightness: p.brightness,
          };
        })
        .sort((a, b) => a.z - b.z);

      for (const pt of projected) {
        const depthNorm = (pt.z + 1) * 0.5;
        const alpha = Math.max(0.14, Math.min(0.96, (0.2 + depthNorm * 0.8) * pt.brightness));
        ctx.fillStyle = `rgba(242, 245, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.px, pt.py, Math.max(0.55, pt.size), 0, Math.PI * 2);
        ctx.fill();
      }

      // Передние дуги орбитальных колец (перед сферой)
      ctx.lineWidth = 1.1;
      for (let i = 0; i < RING_SEGMENTS; i++) {
        const i1 = innerRing[i];
        const i2 = innerRing[i + 1];
        if ((i1.z + i2.z) * 0.5 >= 0) {
          ctx.strokeStyle = 'rgba(143, 162, 255, 0.24)';
          ctx.beginPath();
          ctx.moveTo(i1.px, i1.py);
          ctx.lineTo(i2.px, i2.py);
          ctx.stroke();
        }

        const o1 = outerRing[i];
        const o2 = outerRing[i + 1];
        if ((o1.z + o2.z) * 0.5 >= 0) {
          ctx.strokeStyle = 'rgba(77, 102, 255, 0.44)';
          ctx.beginPath();
          ctx.moveTo(o1.px, o1.py);
          ctx.lineTo(o2.px, o2.py);
          ctx.stroke();
        }
      }

      if (satZ >= 0) {
        drawSatellite();
      }
    };

    renderFrame(angle);

    if (reducedMotion) {
      return undefined;
    }

    let lastTime = performance.now();
    const tick = (nowTime: number) => {
      if (document.visibilityState === 'visible') {
        const dt = Math.min(0.05, (nowTime - lastTime) / 1000);
        angle += dt * 0.26;
        renderFrame(angle);
      }
      lastTime = nowTime;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className="relative flex h-36 w-36 shrink-0 items-center justify-center rounded-full border border-[#1736FF]/20 bg-[#05060A] shadow-[inset_0_0_28px_rgba(23,54,255,0.12),0_0_24px_rgba(23,54,255,0.08)] sm:h-44 sm:w-44"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="h-full w-full rounded-full" />
    </div>
  );
};
