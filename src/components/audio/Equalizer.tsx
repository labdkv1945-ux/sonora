import { useState } from 'react';
import { RotateCcw, Save, Trash2 } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useUIStore } from '../../store/uiStore';
import { DEFAULT_EQ_PRESETS, EQ_BANDS } from '../../utils/constants';

export function EqualizerPanel({ compact = false }: { compact?: boolean }) {
  const eq = useSettingsStore((s) => s.eq);
  const setEqEnabled = useSettingsStore((s) => s.setEqEnabled);
  const setEqPreamp = useSettingsStore((s) => s.setEqPreamp);
  const setEqBandGain = useSettingsStore((s) => s.setEqBandGain);
  const applyEqPreset = useSettingsStore((s) => s.applyEqPreset);
  const saveCustomEqPreset = useSettingsStore((s) => s.saveCustomEqPreset);
  const deleteCustomEqPreset = useSettingsStore((s) => s.deleteCustomEqPreset);
  const resetEq = useSettingsStore((s) => s.resetEq);
  const graphConnected = usePlayerStore((s) => s.graphConnected);
  const graphReason = usePlayerStore((s) => s.graphReason);
  const toast = useUIStore((s) => s.toast);

  const [presetName, setPresetName] = useState('');
  const allPresets = [...DEFAULT_EQ_PRESETS, ...eq.customPresets];

  const handleSave = () => {
    if (!presetName.trim()) {
      toast('Enter a name for your custom preset.', 'warning');
      return;
    }
    saveCustomEqPreset(presetName);
    setPresetName('');
    toast('Custom EQ preset saved.', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-main)]">10-Band Equalizer</h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {graphConnected
              ? 'Active Web Audio BiquadFilterNode processing chain.'
              : graphReason}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEqEnabled(!eq.enabled)}
            aria-pressed={eq.enabled}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              eq.enabled
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                : 'border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
            }`}
          >
            {eq.enabled ? 'Enabled' : 'Disabled'}
          </button>
          <button
            type="button"
            onClick={resetEq}
            aria-label="Reset equalizer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="eq-preset-select" className="text-xs text-[var(--text-secondary)]">
          Preset
        </label>
        <select
          id="eq-preset-select"
          value={eq.activePresetId}
          onChange={(e) => applyEqPreset(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-main)]"
        >
          {eq.activePresetId === 'custom' && <option value="custom">Custom</option>}
          {allPresets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        {eq.customPresets.some((p) => p.id === eq.activePresetId) && (
          <button
            type="button"
            onClick={() => {
              deleteCustomEqPreset(eq.activePresetId);
              toast('Custom preset deleted.');
            }}
            aria-label="Delete selected custom preset"
            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Preamp */}
      <div className="flex items-center gap-3">
        <label htmlFor="eq-preamp" className="text-xs text-[var(--text-secondary)] w-16 shrink-0">
          Preamp
        </label>
        <input
          id="eq-preamp"
          type="range"
          min={-12}
          max={12}
          step={0.5}
          value={eq.preampDb}
          onChange={(e) => setEqPreamp(Number(e.target.value))}
          className="sonora-range flex-1"
        />
        <span className="text-xs font-mono-num text-[var(--text-main)] w-14 text-right">
          {eq.preampDb > 0 ? `+${eq.preampDb}` : eq.preampDb} dB
        </span>
      </div>

      {/* Bands */}
      <div className={`grid ${compact ? 'grid-cols-5 gap-y-4' : 'grid-cols-5 sm:grid-cols-10 gap-2'} pt-2 pb-1`}>
        {EQ_BANDS.map((band, idx) => {
          const val = eq.gains[idx] ?? 0;
          return (
            <div key={band.freq} className="flex flex-col items-center gap-2">
              <span className="text-[10px] font-mono-num text-[var(--text-secondary)]">
                {val > 0 ? `+${val}` : val}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={val}
                aria-label={`${band.label} Hz gain`}
                onChange={(e) => setEqBandGain(idx, Number(e.target.value))}
                className="eq-slider"
              />
              <span className="text-[10px] font-mono-num text-[var(--text-muted)]">{band.label}</span>
            </div>
          );
        })}
      </div>

      {/* Save custom preset */}
      <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
        <input
          type="text"
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          placeholder="Save current curve as preset..."
          className="flex-1 px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)]"
        />
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-main)] transition-colors whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5" />
          Save
        </button>
      </div>
    </div>
  );
}
