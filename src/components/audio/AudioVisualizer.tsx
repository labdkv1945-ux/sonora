import { useEffect, useRef } from 'react';
import { Activity } from 'lucide-react';
import { audioEngine } from '../../services/playback/audioEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useSettingsStore } from '../../store/settingsStore';

interface AudioVisualizerProps {
  className?: string;
  height?: number;
  compact?: boolean;
}

export function AudioVisualizer({ className = '', height = 180, compact = false }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const graphConnected = usePlayerStore((s) => s.graphConnected);
  const graphReason = usePlayerStore((s) => s.graphReason);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const visualizer = useSettingsStore((s) => s.visualizer);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visualizer.enabled) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const particles: Array<{ x: number; y: number; vx: number; vy: number; r: number }> = Array.from(
      { length: 42 },
      () => ({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.002,
        vy: (Math.random() - 0.5) * 0.002,
        r: 1.5 + Math.random() * 2.5,
      }),
    );

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const getAccent = () => {
      const styles = getComputedStyle(document.documentElement);
      return {
        primary: styles.getPropertyValue('--accent-primary').trim() || '#A78BFA',
        secondary: styles.getPropertyValue('--accent-secondary').trim() || '#8B5CF6',
        soft: styles.getPropertyValue('--accent-soft').trim() || '#C4B5FD',
        text: styles.getPropertyValue('--text-main').trim() || '#FFFFFF',
      };
    };

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const analyser = audioEngine.getAnalyser();
      const colors = getAccent();
      const sensitivity = visualizer.sensitivity;

      if (!analyser) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const binCount = analyser.frequencyBinCount;
      const freqData = new Uint8Array(binCount);
      const timeData = new Uint8Array(binCount);
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);

      const pickStroke = () => {
        if (visualizer.colorMode === 'mono') return colors.text;
        if (visualizer.colorMode === 'gradient') {
          const grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, colors.soft);
          grad.addColorStop(0.5, colors.primary);
          grad.addColorStop(1, colors.secondary);
          return grad;
        }
        return colors.primary;
      };

      const stroke = pickStroke();

      if (visualizer.mode === 'bars') {
        const bars = Math.min(compact ? 32 : 56, Math.floor(w / (compact ? 6 : 8)));
        const gap = 3;
        const barW = Math.max(2, (w - gap * (bars - 1)) / bars);
        const step = Math.max(1, Math.floor((binCount * 0.7) / bars));
        ctx.fillStyle = stroke;
        for (let i = 0; i < bars; i++) {
          let sum = 0;
          for (let j = 0; j < step; j++) sum += freqData[i * step + j] || 0;
          const norm = Math.min(1, ((sum / step) / 255) * sensitivity);
          const barH = Math.max(2, norm * (h - 8));
          const x = i * (barW + gap);
          const y = h - barH;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, Math.min(3, barW / 2));
          ctx.fill();
        }
      } else if (visualizer.mode === 'waveform') {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        const slice = w / (binCount - 1);
        for (let i = 0; i < binCount; i++) {
          const v = (timeData[i] - 128) / 128;
          const y = h / 2 + v * (h * 0.42) * sensitivity;
          const x = i * slice;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else if (visualizer.mode === 'spectrum') {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, colors.primary);
        grad.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.moveTo(0, h);
        const count = Math.floor(binCount * 0.65);
        for (let i = 0; i < count; i++) {
          const x = (i / (count - 1)) * w;
          const norm = Math.min(1, (freqData[i] / 255) * sensitivity);
          ctx.lineTo(x, h - norm * (h - 10));
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = colors.soft;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (visualizer.mode === 'circular') {
        const cx = w / 2;
        const cy = h / 2;
        const radius = Math.min(w, h) * 0.28;
        const spokes = 64;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.2;
        for (let i = 0; i < spokes; i++) {
          const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2;
          const idx = Math.floor((i / spokes) * binCount * 0.6);
          const norm = Math.min(1, (freqData[idx] / 255) * sensitivity);
          const len = norm * Math.min(w, h) * 0.2;
          const x1 = cx + Math.cos(angle) * radius;
          const y1 = cy + Math.sin(angle) * radius;
          const x2 = cx + Math.cos(angle) * (radius + 3 + len);
          const y2 = cy + Math.sin(angle) * (radius + 3 + len);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      } else if (visualizer.mode === 'particles') {
        const bass = freqData.slice(0, 12).reduce((a, b) => a + b, 0) / (12 * 255);
        const energy = Math.min(1.5, bass * sensitivity);
        const speedMul = visualizer.speed * (0.6 + energy * 2.2);
        ctx.fillStyle = stroke;
        for (const p of particles) {
          p.x += p.vx * speedMul;
          p.y += p.vy * speedMul;
          if (p.x < 0 || p.x > 1) p.vx *= -1;
          if (p.y < 0 || p.y > 1) p.vy *= -1;
          const r = p.r * (0.8 + energy * 1.4);
          ctx.globalAlpha = 0.25 + Math.min(0.75, energy * 0.6);
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else {
        // Ambient energy rings
        const low = freqData.slice(0, 10).reduce((a, b) => a + b, 0) / (10 * 255);
        const mid = freqData.slice(10, 48).reduce((a, b) => a + b, 0) / (38 * 255);
        const r1 = Math.min(w, h) * (0.22 + low * 0.28 * sensitivity);
        const r2 = Math.min(w, h) * (0.14 + mid * 0.22 * sensitivity);
        const g1 = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r1);
        g1.addColorStop(0, `${colors.primary}66`);
        g1.addColorStop(1, 'transparent');
        ctx.fillStyle = g1;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `${colors.soft}55`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r2, 0, Math.PI * 2);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [visualizer.enabled, visualizer.mode, visualizer.sensitivity, visualizer.speed, visualizer.colorMode, graphConnected, isPlaying, compact]);

  if (!visualizer.enabled) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 text-xs text-[var(--text-muted)] ${className}`}
        style={{ height }}
      >
        Audio visualizer is disabled in Settings.
      </div>
    );
  }

  return (
    <div
      className={`relative w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/60 overflow-hidden ${className}`}
      style={{ height }}
    >
      <canvas
        ref={canvasRef}
        data-testid="audio-visualizer-canvas"
        aria-label="Real-time Web Audio frequency visualizer"
        className="w-full h-full block"
      />
      {!graphConnected && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center bg-[var(--bg-surface)]/40">
          <Activity className="w-5 h-5 text-[var(--text-muted)] mb-2" />
          <p className="text-xs font-medium text-[var(--text-main)]">Waiting for live Web Audio stream</p>
          <p className="text-[11px] text-[var(--text-secondary)] mt-1 max-w-xs">{graphReason}</p>
        </div>
      )}
    </div>
  );
}
