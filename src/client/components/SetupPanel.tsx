import type { Dispatch, SetStateAction } from 'react';
import {
  Activity,
  ChevronDown,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import { presets, type Experiment, type ServiceId } from '../../shared/schema';
import { services } from '../../shared/engine';
type Props = {
  config: Experiment;
  busy: boolean;
  setConfig: Dispatch<SetStateAction<Experiment>>;
  setSelected: Dispatch<SetStateAction<ServiceId>>;
  onReset: () => void;
  onRun: () => void;
};
export function SetupPanel({ config, busy, setConfig, setSelected, onReset, onRun }: Props) {
  function update<K extends keyof Experiment>(key: K, value: Experiment[K]) {
    setConfig((c) => ({ ...c, [key]: value }));
  }
  return (
    <aside className="setup-panel panel">
      <div className="setup-heading">
        <h2>
          <SlidersHorizontal size={16} /> Experiment setup
        </h2>
        <button
          className="icon-button"
          title="Reset experiment"
          aria-label="Reset experiment"
          onClick={() => onReset()}
        >
          <RotateCcw size={15} />
        </button>
      </div>
      <div className="setup-body">
        <label className="field-label" htmlFor="scenario">
          START WITH A SCENARIO
        </label>
        <div className="scenario-list" id="scenario">
          {presets.map((preset, i) => (
            <button
              key={preset.id}
              className={`scenario-card ${preset.config.name === config.name ? 'active' : ''}`}
              aria-pressed={preset.config.name === config.name}
              onClick={() => {
                setConfig(preset.config);
                setSelected(preset.config.target);
              }}
            >
              {i === 0 ? (
                <Activity size={17} />
              ) : i === 1 ? (
                <ShieldCheck size={17} />
              ) : (
                <Zap size={17} />
              )}
              <span>
                <strong>{preset.title}</strong>
                <small>{preset.description}</small>
              </span>
              <span className="scenario-radio" />
            </button>
          ))}
        </div>
        <div className="section-divider" />
        <label className="field-label" htmlFor="fault">
          INJECT A LITTLE TROUBLE
        </label>
        <div className="fault-tabs" role="group" aria-label="Fault type">
          {(['latency', 'outage', 'surge'] as const).map((fault) => (
            <button
              id={fault === 'latency' ? 'fault' : undefined}
              key={fault}
              className={config.fault === fault ? 'active' : ''}
              aria-pressed={config.fault === fault}
              onClick={() => {
                setConfig((c) => ({
                  ...c,
                  fault,
                  ...(fault === 'surge' ? { target: 'gateway' as const } : {}),
                }));
              }}
            >
              {fault === 'latency' ? 'Slowdown' : fault === 'outage' ? 'Outage' : 'Surge'}
            </button>
          ))}
        </div>
        <label className="input-label" htmlFor="target">
          Target service
        </label>
        <div className="select-wrap">
          <select
            id="target"
            value={config.target}
            disabled={config.fault === 'surge'}
            onChange={(e) => {
              update('target', e.target.value as ServiceId);
              setSelected(e.target.value as ServiceId);
            }}
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </div>
        <div className="range-label">
          <label htmlFor="traffic">Incoming traffic</label>
          <span>
            {config.traffic} <small>req/s</small>
          </span>
        </div>
        <input
          id="traffic"
          type="range"
          min="40"
          max="500"
          step="10"
          value={config.traffic}
          onChange={(e) => update('traffic', Number(e.target.value))}
        />
        <div className="range-ends">
          <span>Quiet morning</span>
          <span>Launch day</span>
        </div>
        <div className="two-fields">
          <div>
            <label className="input-label" htmlFor="retries">
              Retry attempts
            </label>
            <div className="select-wrap">
              <select
                id="retries"
                value={config.retries}
                onChange={(e) => update('retries', Number(e.target.value))}
              >
                {[0, 1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? 'None' : `${n} retries`}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} />
            </div>
          </div>
          <div>
            <label className="input-label" htmlFor="seed">
              Random seed
            </label>
            <input
              id="seed"
              className="number-input"
              type="number"
              min="1"
              max="2147483647"
              value={config.seed}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 1 && n <= 2147483647) update('seed', n);
              }}
            />
          </div>
        </div>
        <p className="fault-window">
          Fault at {config.faultStart}s · lasts {config.faultDuration}s · 60s experiment
        </p>
        <div className="section-divider" />
        <div className="field-label defense-label">
          <ShieldCheck size={14} /> DESIGN YOUR DEFENSES
        </div>
        {(
          [
            {
              key: 'circuitBreaker',
              label: 'Circuit breakers',
              hint: 'Fail fast. Give dependencies room.',
            },
            {
              key: 'retryBudget',
              label: 'Retry budget',
              hint: 'Cap retries at 15% of fresh demand.',
            },
            {
              key: 'extraCapacity',
              label: 'Capacity headroom',
              hint: '60% more capacity per service.',
            },
          ] as const
        ).map((item) => (
          <label className="toggle-row" key={item.key}>
            <span>
              <strong>{item.label}</strong>
              <small>{item.hint}</small>
            </span>
            <input
              type="checkbox"
              checked={config[item.key]}
              onChange={(e) => update(item.key, e.target.checked)}
            />
            <span className="switch" aria-hidden="true" />
          </label>
        ))}
        <button className="primary-button" disabled={busy} onClick={() => onRun()}>
          <Play size={16} fill="currentColor" />
          {busy ? 'Running experiment…' : 'Run experiment'}
        </button>
        <p className="setup-footnote">Reproducible chaos. Zero cloud bill.</p>
      </div>
    </aside>
  );
}
