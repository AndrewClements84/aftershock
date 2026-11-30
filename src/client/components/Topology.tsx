import { services, type Frame } from '../../shared/engine';
import type { ServiceId } from '../../shared/schema';
import { Server, CreditCard, Package, ShoppingBag, Sparkles, Network } from 'lucide-react';
const icons = {
  gateway: Network,
  checkout: ShoppingBag,
  catalogue: Server,
  payments: CreditCard,
  inventory: Package,
  recommendations: Sparkles,
};
export function Topology({
  frame,
  target,
  selected,
  onSelect,
  playing,
}: {
  frame?: Frame;
  target: ServiceId;
  selected: ServiceId;
  onSelect: (id: ServiceId) => void;
  playing: boolean;
}) {
  return (
    <div className="topology-scroll">
      <div className={`topology ${playing ? 'animating' : ''}`}>
        <svg
          className="connections"
          viewBox="0 0 850 470"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r=".75" fill="#353d47" />
            </pattern>
          </defs>
          <rect width="850" height="470" fill="url(#grid)" />
          {services.flatMap((s) =>
            s.dependencies.map((dep) => {
              const destination = services.find((n) => n.id === dep.id)!;
              const unhealthy = (frame?.services[dep.id].success ?? 1) < 0.8;
              const path = `M ${s.x + 20} ${s.y + 26} C ${s.x + 180} ${s.y + 26}, ${destination.x - 100} ${destination.y + 26}, ${destination.x + 20} ${destination.y + 26}`;
              return (
                <g key={`${s.id}-${dep.id}`}>
                  <path className={`connection ${unhealthy ? 'bad' : ''}`} d={path} />
                  <path className={`flow ${unhealthy ? 'bad' : ''}`} d={path} />
                </g>
              );
            }),
          )}
          <text x="24" y="237" className="ingress-label">
            IN
          </text>
          <path d="M 48 236 L 100 236" className="connection" />
        </svg>
        <div className="nodes-layer">
          {services.map((service) => {
            const snap = frame?.services[service.id];
            const affected = frame?.faultActive && service.id === target;
            const bad = (snap?.success ?? 1) < 0.8 || (snap?.queue ?? 0) > service.capacity * 0.3;
            const Icon = icons[service.id];
            return (
              <button
                key={service.id}
                className={`service-node ${bad ? 'unhealthy' : ''} ${selected === service.id ? 'selected' : ''} ${affected ? 'faulted' : ''}`}
                style={{ left: `${(service.x / 850) * 100}%`, top: `${(service.y / 470) * 100}%` }}
                onClick={() => onSelect(service.id)}
                title={`Inspect ${service.label}`}
                aria-pressed={selected === service.id}
              >
                {affected && <span className="fault-tag">FAULT INJECTED</span>}
                <span className="node-icon">
                  <Icon size={21} />
                  <i className={snap?.circuit === 'open' ? 'open' : bad ? 'bad' : ''} />
                </span>
                <strong>{service.label}</strong>
                <span className="node-metric">
                  {snap?.circuit === 'open'
                    ? 'CIRCUIT OPEN'
                    : `${Math.round((snap?.success ?? 1) * 100)}% success`}
                </span>
                <span className="node-load">
                  <i style={{ width: `${(snap?.utilization ?? 0.2) * 100}%` }} />
                </span>
              </button>
            );
          })}
        </div>
        <span className="map-caption">A small commerce universe</span>
      </div>
    </div>
  );
}
