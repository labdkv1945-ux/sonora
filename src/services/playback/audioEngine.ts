import type { EqSettings, Track } from '../../types/music';
import { EQ_BANDS } from '../../utils/constants';
import { formatArtists } from '../../utils/format';

export interface EngineSnapshot {
  currentTime: number;
  duration: number;
  buffered: number;
  isPlaying: boolean;
  isBuffering: boolean;
  graphConnected: boolean;
  graphReason: string;
}

type Listener = (snapshot: EngineSnapshot) => void;
type EndListener = () => void;
type ErrorListener = (message: string) => void;
type SeekListener = (time: number) => void;

class SonoraAudioEngine {
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private preampNode: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private graphConnected = false;
  private graphReason = 'No audio stream loaded.';
  private eqState: EqSettings | null = null;
  private listeners = new Set<Listener>();
  private onEndListeners = new Set<EndListener>();
  private onErrorListeners = new Set<ErrorListener>();
  private mediaSessionCallbacks: {
    onPlay?: () => void;
    onPause?: () => void;
    onNext?: () => void;
    onPrev?: () => void;
    onSeek?: SeekListener;
  } = {};

  private ensureAudio(): HTMLAudioElement {
    if (this.audio) return this.audio;
    const el = new Audio();
    el.preload = 'metadata';
    el.crossOrigin = 'anonymous';

    const emit = () => this.emitSnapshot();
    el.addEventListener('timeupdate', emit);
    el.addEventListener('durationchange', emit);
    el.addEventListener('progress', emit);
    el.addEventListener('play', emit);
    el.addEventListener('pause', emit);
    el.addEventListener('playing', () => {
      this.resumeContextIfNeeded();
      this.emitSnapshot();
    });
    el.addEventListener('waiting', emit);
    el.addEventListener('canplay', emit);
    el.addEventListener('ended', () => {
      this.onEndListeners.forEach((cb) => cb());
      this.emitSnapshot();
    });
    el.addEventListener('error', () => {
      const code = el.error?.code;
      const msg =
        code === 4
          ? 'Audio format or source URL is not supported by this browser.'
          : code === 2
            ? 'Network error occurred while loading audio.'
            : 'Playback failed for this audio source.';
      this.onErrorListeners.forEach((cb) => cb(msg));
      this.emitSnapshot();
    });

    this.audio = el;
    return el;
  }

  private setupWebAudioGraph(el: HTMLAudioElement): void {
    if (this.sourceNode && this.ctx) {
      this.graphConnected = true;
      this.graphReason = 'Connected to Web Audio processing graph.';
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        this.graphConnected = false;
        this.graphReason = 'Web Audio API is not supported in this browser.';
        return;
      }
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(el);
      const preamp = ctx.createGain();
      const filters = EQ_BANDS.map((band, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = band.freq;
        f.Q.value = 1.2;
        f.gain.value = 0;
        return f;
      });
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.82;

      // Chain: source -> preamp -> filters[0..9] -> analyser -> destination
      source.connect(preamp);
      let prev: AudioNode = preamp;
      for (const filter of filters) {
        prev.connect(filter);
        prev = filter;
      }
      prev.connect(analyser);
      analyser.connect(ctx.destination);

      this.ctx = ctx;
      this.sourceNode = source;
      this.preampNode = preamp;
      this.filters = filters;
      this.analyser = analyser;
      this.graphConnected = true;
      this.graphReason = 'Connected to Web Audio processing graph.';

      if (this.eqState) this.applyEq(this.eqState);
    } catch {
      this.graphConnected = false;
      this.graphReason = 'Cross-origin restrictions prevented Web Audio processing for this source.';
    }
  }

  private async resumeContextIfNeeded(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Browser may require a direct user gesture
      }
    }
  }

  public async loadAndPlay(url: string, options: { corsEnabled: boolean; startAt?: number; volume?: number; speed?: number }): Promise<void> {
    const el = this.ensureAudio();
    if (options.corsEnabled || url.startsWith('blob:')) {
      el.crossOrigin = 'anonymous';
      this.setupWebAudioGraph(el);
    } else {
      // If we haven't bound MediaElementSource yet, load without CORS so non-CORS streams still play
      if (!this.sourceNode) {
        el.removeAttribute('crossorigin');
        this.graphConnected = false;
        this.graphReason = 'Remote stream does not advertise CORS headers — direct playback active (EQ & visualizer unavailable).';
      } else {
        el.crossOrigin = 'anonymous';
        this.graphConnected = true;
        this.graphReason = 'Connected to Web Audio processing graph.';
      }
    }

    el.src = url;
    el.load();
    if (typeof options.volume === 'number') el.volume = Math.max(0, Math.min(1, options.volume));
    if (typeof options.speed === 'number') el.playbackRate = options.speed;
    if (typeof options.startAt === 'number' && options.startAt > 0) {
      el.currentTime = options.startAt;
    }

    await this.resumeContextIfNeeded();
    await el.play();
    this.emitSnapshot();
  }

  public async play(): Promise<void> {
    const el = this.ensureAudio();
    if (!el.src) return;
    await this.resumeContextIfNeeded();
    await el.play();
    this.emitSnapshot();
  }

  public pause(): void {
    this.audio?.pause();
    this.emitSnapshot();
  }

  public stop(): void {
    if (!this.audio) return;
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    this.graphConnected = false;
    this.graphReason = 'No audio stream loaded.';
    this.emitSnapshot();
  }

  public seek(seconds: number): void {
    if (!this.audio || !Number.isFinite(seconds)) return;
    const clamped = Math.max(0, Math.min(this.audio.duration || seconds, seconds));
    this.audio.currentTime = clamped;
    this.emitSnapshot();
  }

  public setVolume(volume: number): void {
    if (!this.audio) return;
    this.audio.volume = Math.max(0, Math.min(1, volume));
  }

  public setPlaybackRate(rate: number): void {
    if (!this.audio) return;
    this.audio.playbackRate = Math.max(0.5, Math.min(2, rate));
  }

  public applyEq(eq: EqSettings): void {
    this.eqState = eq;
    if (!this.preampNode || this.filters.length === 0 || !this.ctx) return;

    const now = this.ctx.currentTime;
    const preampLinear = eq.enabled ? Math.pow(10, eq.preampDb / 20) : 1;
    this.preampNode.gain.setTargetAtTime(preampLinear, now, 0.02);

    this.filters.forEach((filter, idx) => {
      const gainDb = eq.enabled ? eq.gains[idx] ?? 0 : 0;
      filter.gain.setTargetAtTime(Math.max(-12, Math.min(12, gainDb)), now, 0.02);
    });
  }

  public getAnalyser(): AnalyserNode | null {
    return this.graphConnected ? this.analyser : null;
  }

  public getSnapshot(): EngineSnapshot {
    const el = this.audio;
    let buffered = 0;
    if (el && el.buffered.length > 0) {
      buffered = el.buffered.end(el.buffered.length - 1);
    }
    return {
      currentTime: el?.currentTime || 0,
      duration: el && Number.isFinite(el.duration) ? el.duration : 0,
      buffered,
      isPlaying: Boolean(el && !el.paused && !el.ended),
      isBuffering: Boolean(el && el.readyState < 3 && !el.paused),
      graphConnected: this.graphConnected,
      graphReason: this.graphReason,
    };
  }

  private emitSnapshot(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  public onEnded(listener: EndListener): () => void {
    this.onEndListeners.add(listener);
    return () => this.onEndListeners.delete(listener);
  }

  public onError(listener: ErrorListener): () => void {
    this.onErrorListeners.add(listener);
    return () => this.onErrorListeners.delete(listener);
  }

  public bindMediaSession(callbacks: typeof this.mediaSessionCallbacks): void {
    this.mediaSessionCallbacks = callbacks;
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      ms.setActionHandler('play', () => this.mediaSessionCallbacks.onPlay?.());
      ms.setActionHandler('pause', () => this.mediaSessionCallbacks.onPause?.());
      ms.setActionHandler('nexttrack', () => this.mediaSessionCallbacks.onNext?.());
      ms.setActionHandler('previoustrack', () => this.mediaSessionCallbacks.onPrev?.());
      ms.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          this.mediaSessionCallbacks.onSeek?.(details.seekTime);
        }
      });
    } catch {
      // Some browsers omit optional action handlers
    }
  }

  public updateMediaMetadata(track: Track | null): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (!track) {
      navigator.mediaSession.metadata = null;
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: formatArtists(track.artists),
        album: track.album?.name || 'SONORA PRO',
        artwork: track.thumbnail
          ? [
              { src: track.thumbnail, sizes: '256x256', type: 'image/jpeg' },
              { src: track.thumbnail, sizes: '512x512', type: 'image/jpeg' },
            ]
          : [],
      });
    } catch {
      // Ignore unsupported artwork formats
    }
  }
}

export const audioEngine = new SonoraAudioEngine();
