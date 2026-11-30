import { DURATION, type Simulation } from '../../shared/engine';
export function Chart({
  result,
  comparison,
  cursor,
  faultStart,
  faultDuration,
  onSeek,
}: {
  result: Simulation;
  comparison?: Simulation;
  cursor: number;
  faultStart: number;
  faultDuration: number;
  onSeek: (index: number) => void;
}) {
  const width = 900,
    height = 120;
  const line = (simulation: Simulation) =>
    simulation.frames
      .map(
        (f, i) =>
          `${i === 0 ? 'M' : 'L'}${(f.time / DURATION) * width},${height - (f.successRate / 100) * (height - 12)}`,
      )
      .join(' ');
  return (
    <div className="chart-wrap">
      <div className="chart-axis">
        <span>100%</span>
        <span>50%</span>
        <span>0%</span>
      </div>
      <div className="chart-body">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          role="img"
          aria-label="Successful requests over the 60 second experiment. Orange shows the selected run; mint shows the defended comparison."
        >
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff835d" stopOpacity=".16" />
              <stop offset="100%" stopColor="#ff835d" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect
            x={(faultStart / DURATION) * width}
            width={(faultDuration / DURATION) * width}
            height={height}
            fill="#ff8059"
            opacity=".045"
          />
          {[12, 66, 120].map((y) => (
            <line key={y} x1="0" x2={width} y1={y} y2={y} stroke="#293039" strokeDasharray="4 5" />
          ))}
          <path d={`${line(result)} L${width},${height} L0,${height} Z`} fill="url(#area)" />
          <path d={line(result)} className="chart-line" />
          {comparison && <path d={line(comparison)} className="chart-line comparison" />}
          <line
            x1={(cursor / result.frames.length) * width}
            x2={(cursor / result.frames.length) * width}
            y1="0"
            y2={height}
            stroke="#d9e0e7"
            opacity=".6"
          />
        </svg>
        <input
          type="range"
          className="timeline-scrubber"
          aria-label="Scrub experiment timeline"
          min="0"
          max={result.frames.length - 1}
          value={cursor}
          onChange={(e) => onSeek(Number(e.target.value))}
        />
        <div className="time-labels">
          {[0, 10, 20, 30, 40, 50, 60].map((t) => (
            <span key={t}>{t}s</span>
          ))}
        </div>
      </div>
    </div>
  );
}
