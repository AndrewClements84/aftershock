import { SetupPanel } from './components/SetupPanel';
import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AudioLines,
  BookOpen,
  CircleHelp,
  Download,
  FlaskConical,
  FolderOpen,
  GitCompareArrows,
  Play,
  Pause,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Link,
  X,
  Zap,
} from 'lucide-react';
import {
  defaultExperiment,
  experimentSchema,
  type Experiment,
  type ServiceId,
} from '../shared/schema';
import { services } from '../shared/engine';
import { useSimulation } from './hooks/useSimulation';
import {
  decodeExperiment,
  encodeExperiment,
  readLibrary,
  removeExperiment,
  saveExperiment,
  type SavedExperiment,
} from './storage';
import { Topology } from './components/Topology';
import { Chart } from './components/Chart';
import { Dialog } from './components/Dialog';

const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const faultNames = { latency: 'Slow dependency', outage: 'Service outage', surge: 'Traffic surge' };
function initialExperiment() {
  try {
    return location.hash.startsWith('#experiment=')
      ? decodeExperiment(location.hash.slice(12))
      : defaultExperiment;
  } catch {
    return defaultExperiment;
  }
}

export function App() {
  const [config, setConfig] = useState<Experiment>(initialExperiment);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const {
    executed,
    result,
    baseline,
    setBaseline,
    cursor,
    setCursor,
    playing,
    setPlaying,
    busy,
    run,
  } = useSimulation(config, setError, setNotice);
  const [selected, setSelected] = useState<ServiceId>('payments');
  const [modal, setModal] = useState<'model' | 'library' | null>(null);
  const [library, setLibrary] = useState<SavedExperiment[]>(readLibrary);
  const [showInspector, setShowInspector] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  function load(next: Experiment) {
    setConfig(next);
    setModal(null);
    setSelected(next.target);
    void run(next);
  }
  async function compare() {
    const next =
      config.circuitBreaker || config.retryBudget || config.extraCapacity
        ? config
        : { ...config, circuitBreaker: true, retryBudget: true, extraCapacity: true };
    setConfig(next);
    await run(next, true);
  }
  function save() {
    try {
      setLibrary(saveExperiment(config));
      setNotice('Experiment saved to this browser.');
    } catch {
      setError('Browser storage is unavailable. Export a JSON file instead.');
    }
  }
  async function share() {
    const url = `${location.origin}${location.pathname}#experiment=${encodeExperiment(config)}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Reproducible experiment link copied.');
    } catch {
      setError('Clipboard unavailable. Export the experiment as JSON instead.');
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'aftershock-experiment.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Experiment exported. Same seed, same result.');
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 4096) throw new Error('File exceeds the 4 KB experiment limit.');
      const next = experimentSchema.parse(JSON.parse(await file.text()));
      load(next);
      setNotice('Experiment imported.');
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message.includes('4 KB')
          ? cause.message
          : 'Invalid experiment file. Export a valid Aftershock experiment and try again.',
      );
    } finally {
      if (upload.current) upload.current.value = '';
    }
  }
  const frame = result?.frames[cursor];
  const activeConfig = executed ?? config;
  const dirty = executed && JSON.stringify(config) !== JSON.stringify(executed);
  const inspection = frame?.services[selected];
  const service = services.find((s) => s.id === selected)!;
  const visibleEvents =
    result?.events
      .filter((event) => event.time <= (frame?.time ?? 0))
      .slice(-5)
      .reverse() ?? [];
  const summary = result?.summary;
  return (
    <div className="app-shell">
      <header className="topbar">
        <a href={location.pathname} className="brand" aria-label="Aftershock home">
          <AudioLines size={29} />
          <span>
            aftershock<span className="brand-dot">.</span>
          </span>
        </a>
        <div className="top-divider" />
        <span className="lab-label">RESILIENCE LAB</span>
        <span className="version-label">v1.0</span>
        <nav aria-label="Project tools">
          <button title="The model" onClick={() => setModal('model')}>
            <BookOpen size={16} />
            <span>The model</span>
          </button>
          <button title="Experiments" onClick={() => setModal('library')}>
            <FolderOpen size={16} />
            <span>Experiments</span>
            <span className="count">{library.length}</span>
          </button>
        </nav>
      </header>
      <main>
        <section className="intro">
          <div>
            <div className="eyebrow">
              <span className="tiny-line" /> A LITTLE CHAOS. A LOT OF CLARITY.
            </div>
            <h1>
              Small failure. <span>Big aftershock.</span>
            </h1>
            <p>Break a dependency. Follow the fallout. Build something that holds.</p>
          </div>
          <div className="intro-note">
            <FlaskConical size={18} />
            <span>
              A safe place to break things.
              <br />
              <strong>No real infrastructure harmed.</strong>
            </span>
          </div>
        </section>
        <div className="workspace">
          <SetupPanel
            config={config}
            busy={busy}
            setConfig={setConfig}
            setSelected={setSelected}
            onReset={() => load(defaultExperiment)}
            onRun={() => void run()}
          />
          <div className="results-area">
            <section className="map-panel panel" aria-label="Service topology">
              <div className="map-toolbar">
                <div>
                  <span className="field-label">THE BLAST RADIUS</span>
                  <h2>{activeConfig.name}</h2>
                </div>
                <div className="map-actions">
                  <span className={`state-pill ${frame?.faultActive ? 'incident' : ''}`}>
                    {busy
                      ? 'COMPUTING'
                      : !result
                        ? 'AWAITING RUN'
                        : frame?.faultActive
                          ? 'FAULT ACTIVE'
                          : frame &&
                              frame.time >= activeConfig.faultStart + activeConfig.faultDuration
                            ? 'RECOVERING'
                            : 'BASELINE'}
                  </span>
                  <button
                    className="icon-button"
                    onClick={save}
                    aria-label="Save experiment"
                    title="Save experiment"
                  >
                    <Save size={17} />
                  </button>
                  <button
                    className="icon-button"
                    onClick={() => void share()}
                    aria-label="Copy experiment link"
                    title="Copy experiment link"
                  >
                    <Link size={17} />
                  </button>
                </div>
              </div>
              {dirty && (
                <div className="pending-banner">
                  Setup changed. Run the experiment to update these results.
                </div>
              )}
              <Topology
                frame={frame}
                target={activeConfig.target}
                selected={showInspector ? selected : activeConfig.target}
                onSelect={(id) => {
                  setSelected(id);
                  setShowInspector(true);
                }}
                playing={playing}
              />
              <div className="map-bottom">
                <div className="legend">
                  <span>
                    <i /> Healthy
                  </span>
                  <span>
                    <i className="orange" /> Under pressure
                  </span>
                  <span>
                    <i className="ring" /> Fault target
                  </span>
                </div>
                <span className="map-tip">Select a service to inspect</span>
              </div>
              {showInspector && inspection && (
                <div className="inspector">
                  <div>
                    <strong>{service.label}</strong>
                    <button
                      className="icon-button"
                      aria-label="Close inspector"
                      onClick={() => setShowInspector(false)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <p>
                    {service.detail} · {frame?.time.toFixed(2)}s
                  </p>
                  <dl>
                    <div>
                      <dt>Success</dt>
                      <dd>{(inspection.success * 100).toFixed(1)}%</dd>
                    </div>
                    <div>
                      <dt>Queue</dt>
                      <dd>{number.format(inspection.queue)}</dd>
                    </div>
                    <div>
                      <dt>Utilisation</dt>
                      <dd>{Math.round(inspection.utilization * 100)}%</dd>
                    </div>
                    <div>
                      <dt>Circuit</dt>
                      <dd>{inspection.circuit}</dd>
                    </div>
                  </dl>
                </div>
              )}
            </section>
            <section className="timeline-panel panel" aria-label="Experiment timeline">
              <div className="timeline-heading">
                <div>
                  <Activity size={16} />
                  <h2>Success under stress</h2>
                  {baseline && <span className="comparison-key">With defenses</span>}
                </div>
                <span className="time-readout">
                  {(frame?.time ?? 0).toFixed(2)}
                  <small> / 60.00 s</small>
                </span>
              </div>
              {result ? (
                <Chart
                  result={baseline ?? result}
                  comparison={baseline ? result : undefined}
                  cursor={cursor}
                  faultStart={activeConfig.faultStart}
                  faultDuration={activeConfig.faultDuration}
                  onSeek={(i) => {
                    setCursor(i);
                    setPlaying(false);
                  }}
                />
              ) : (
                <div className="chart-placeholder">
                  {error
                    ? 'The simulation could not start. Check the message below.'
                    : 'Preparing your experiment…'}
                </div>
              )}
              <div className="playback-bar">
                <button
                  className="play-control"
                  aria-label={playing ? 'Pause playback' : 'Play playback'}
                  disabled={!result}
                  onClick={() => {
                    if (cursor >= (result?.frames.length ?? 0) - 1) setCursor(0);
                    setPlaying(!playing);
                  }}
                >
                  {playing ? (
                    <Pause size={15} fill="currentColor" />
                  ) : (
                    <Play size={15} fill="currentColor" />
                  )}
                </button>
                <button
                  className="icon-button"
                  aria-label="Restart playback"
                  disabled={!result}
                  onClick={() => {
                    setCursor(0);
                    setPlaying(false);
                  }}
                >
                  <RotateCcw size={15} />
                </button>
                <span>
                  4× playback <span className="subtle">· drag the timeline to investigate</span>
                </span>
                <button
                  className="compare-button"
                  disabled={busy || !result}
                  onClick={() => void compare()}
                >
                  <GitCompareArrows size={16} /> Compare defenses
                </button>
              </div>
            </section>
            <section className="metrics" aria-label="Experiment summary">
              <div className="metric-card panel">
                <div className="metric-label">
                  Request success <Activity size={15} />
                </div>
                <strong
                  className={summary && summary.availability < 95 ? 'coral-text' : 'mint-text'}
                >
                  {summary?.availability.toFixed(1) ?? '—'}
                  <small>%</small>
                </strong>
                <span>Across the complete experiment</span>
              </div>
              <div className="metric-card panel">
                <div className="metric-label">
                  Retry amplification <Zap size={15} />
                </div>
                <strong>
                  {summary?.retryAmplification.toFixed(2) ?? '—'}
                  <small>×</small>
                </strong>
                <span>1 + all service retries / ingress</span>
              </div>
              <div className="metric-card panel">
                <div className="metric-label">
                  Recovery time <RotateCcw size={15} />
                </div>
                <strong>
                  {summary
                    ? summary.recoverySeconds === null
                      ? '?'
                      : summary.recoverySeconds.toFixed(2)
                    : '—'}
                  {summary?.recoverySeconds !== null && <small>s</small>}
                </strong>
                <span>
                  {summary?.recoverySeconds === null
                    ? 'Not recovered within this run'
                    : 'Sustained ≥99% after fault clears'}
                </span>
              </div>
            </section>
          </div>
        </div>
        {baseline && result && (
          <section className="comparison-panel panel">
            <div>
              <div className="eyebrow mint-text">SAME FAULT. SAME SEED. DIFFERENT DESIGN.</div>
              <h2>Did the defenses help?</h2>
              <p>
                {result.summary.availability > baseline.summary.availability
                  ? `${number.format(baseline.summary.failedRequests - result.summary.failedRequests)} fewer estimated failed ingress requests.`
                  : 'These defenses did not improve request success. Try a different trade-off.'}
              </p>
            </div>
            <div className="comparison-stat">
              <span>Without defenses</span>
              <strong>{baseline.summary.availability.toFixed(1)}%</strong>
            </div>
            <div className="comparison-stat mint-text">
              <span>With defenses</span>
              <strong>{result.summary.availability.toFixed(1)}%</strong>
            </div>
            <button
              className="icon-button"
              aria-label="Close comparison"
              onClick={() => setBaseline(undefined)}
            >
              <X size={18} />
            </button>
          </section>
        )}
        <section className="event-panel panel">
          <div className="event-heading">
            <h2>
              <AudioLines size={17} /> Field notes
            </h2>
            <span>
              EVENT LOG <span className="subtle">/ {frame?.time.toFixed(2) ?? '0.00'}s</span>
            </span>
            <div className="export-actions">
              <button onClick={() => upload.current?.click()}>
                <Upload size={14} /> Import
              </button>
              <button onClick={download}>
                <Download size={14} /> Export JSON
              </button>
            </div>
          </div>
          <div className="event-rows">
            {visibleEvents.length ? (
              visibleEvents.map((event, i) => (
                <div className="event-row" key={`${event.time}-${event.service}-${i}`}>
                  <time>{event.time.toFixed(2)}s</time>
                  <span className={`event-kind ${event.kind}`}>{event.kind}</span>
                  <span>{event.message}</span>
                  <code>{event.service}</code>
                </div>
              ))
            ) : (
              <p className="empty-events">
                All quiet so far. Press play or scrub past {activeConfig.faultStart}s to follow the
                incident.
              </p>
            )}
          </div>
        </section>
        <footer className="footer">
          <span>
            <AudioLines size={16} /> AFTERSHOCK{' '}
            <span className="subtle">/ An experiment in things falling apart.</span>
          </span>
          <button onClick={() => setModal('model')}>
            <CircleHelp size={14} /> Educational model · not a load test
          </button>
        </footer>
      </main>
      <input
        ref={upload}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => void importFile(e.target.files?.[0])}
      />
      {notice && (
        <div className="toast" role="status">
          <ShieldCheck size={17} />
          {notice}
        </div>
      )}
      {error && (
        <div className="toast error" role="alert">
          <span>{error}</span>
          <button className="icon-button" aria-label="Dismiss error" onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}
      {modal === 'model' && (
        <Dialog title="A wind tunnel, not a crystal ball." onClose={() => setModal(null)}>
          <div className="model-copy">
            <p>
              Aftershock is a deterministic, fixed-step fluid simulation of a six-service shop. It
              runs 60 seconds of aggregate request flow in 250 ms steps. The same configuration and
              seed always produce the same result.
            </p>
            <h3>What the controls do</h3>
            <p>
              <strong>Slowdown</strong> reduces the target’s processing capacity to 18%.{' '}
              <strong>Outage</strong> reduces it to zero. <strong>Surge</strong> triples incoming
              traffic. The fault begins at 12 seconds and ends at 32 seconds in the built-in
              scenarios.
            </p>
            <p>
              <strong>Retries</strong> feed failed work back into the next step. A{' '}
              <strong>retry budget</strong> caps that extra work at 15% of fresh demand.{' '}
              <strong>Circuit breakers</strong> open after three bad steps, wait four seconds, then
              probe at 10% capacity. <strong>Headroom</strong> adds 60% capacity.
            </p>
            <h3>Read the results honestly</h3>
            <p>
              Request success is an ingress-weighted estimate from local completion and dependency
              success ratios. Queues are bounded at two seconds of nominal service capacity. Latency
              is a queue-based estimate, not a measured p99. Retry amplification counts retries
              across every service, divided by external traffic.
            </p>
            <p>
              This model omits real sockets, correlated failures, individual deadlines, network
              topology, and production scheduling. Breakers may protect a dependency while reducing
              availability. Use the results to ask better questions, then validate with real load
              tests.
            </p>
            <div className="model-footer">
              <code>engine v1.0.0</code>
              <span>No telemetry · No external services · No credentials</span>
            </div>
          </div>
        </Dialog>
      )}
      {modal === 'library' && (
        <Dialog title="Your experiment notebook" onClose={() => setModal(null)}>
          <p className="dialog-description">
            Saved in this browser. Export a JSON file to keep a portable copy.
          </p>
          {library.length ? (
            <div className="library-list">
              {library.map((item) => (
                <div className="library-item" key={item.id}>
                  <button onClick={() => load(item.experiment)}>
                    <strong>{item.experiment.name}</strong>
                    <span>
                      {faultNames[item.experiment.fault]} · seed {item.experiment.seed} ·{' '}
                      {new Date(item.savedAt).toLocaleDateString('en-GB')}
                    </span>
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Delete ${item.experiment.name}`}
                    onClick={() => {
                      try {
                        setLibrary(removeExperiment(item.id));
                      } catch {
                        setError('Could not update browser storage.');
                      }
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-library">
              <FlaskConical size={36} />
              <h3>No experiments yet.</h3>
              <p>Use the save icon above the service map to keep your first experiment.</p>
            </div>
          )}
          <button className="secondary-button" onClick={() => upload.current?.click()}>
            <Upload size={16} /> Import experiment
          </button>
        </Dialog>
      )}
    </div>
  );
}
