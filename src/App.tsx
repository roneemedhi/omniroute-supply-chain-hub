import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  Crosshair,
  Gauge,
  Loader2,
  MapPin,
  Package,
  Radar,
  Radio,
  Route,
  ShieldAlert,
  ShieldCheck,
  Signal,
  Sparkles,
  Terminal,
  Thermometer,
  Truck,
  Video,
  X,
  XCircle,
  Zap,
} from 'lucide-react';

/* ----------------------------------------------------------------------------
 * Types
 * -------------------------------------------------------------------------- */

type TagKey = 'hvac' | 'cctv' | 'api';
type TagState = 'optimal' | 'warning' | 'critical';

interface WarehouseNode {
  id: string;
  code: string;
  name: string;
  region: string;
  coords: { x: number; y: number };
  inventory: number;
  capacity: number;
  pendingOrders: number;
  fleet: number;
  telemetry: Record<TagKey, TagState>;
  load: number;
}

interface AllocationStep {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'failed';
  detail: string;
  durationMs: number;
}

interface RouteOption {
  id: string;
  label: string;
  carrier: string;
  etaHours: number;
  cost: number;
  carbonKg: number;
  priority: 'standard' | 'express' | 'sameday';
  score: number;
}

/* ----------------------------------------------------------------------------
 * Mock data
 * -------------------------------------------------------------------------- */

const NODES: WarehouseNode[] = [
  {
    id: 'n1',
    code: 'NA-W01',
    name: 'Phoenix Fulfillment Hub',
    region: 'North America · Desert West',
    coords: { x: 22, y: 48 },
    inventory: 18200,
    capacity: 24000,
    pendingOrders: 342,
    fleet: 18,
    telemetry: { hvac: 'optimal', cctv: 'optimal', api: 'optimal' },
    load: 76,
  },
  {
    id: 'n2',
    code: 'NA-E02',
    name: 'Atlanta Distribution Center',
    region: 'North America · Southeast',
    coords: { x: 33, y: 53 },
    inventory: 9400,
    capacity: 21000,
    pendingOrders: 188,
    fleet: 12,
    telemetry: { hvac: 'warning', cctv: 'optimal', api: 'optimal' },
    load: 45,
  },
  {
    id: 'n3',
    code: 'EU-W03',
    name: 'Rotterdam Port Hub',
    region: 'Europe · Benelux',
    coords: { x: 50, y: 38 },
    inventory: 12600,
    capacity: 19000,
    pendingOrders: 274,
    fleet: 9,
    telemetry: { hvac: 'optimal', cctv: 'warning', api: 'optimal' },
    load: 66,
  },
  {
    id: 'n4',
    code: 'EU-S04',
    name: 'Milan Cross-Dock',
    region: 'Europe · Mediterranean',
    coords: { x: 53, y: 46 },
    inventory: 6800,
    capacity: 16000,
    pendingOrders: 121,
    fleet: 7,
    telemetry: { hvac: 'optimal', cctv: 'optimal', api: 'warning' },
    load: 42,
  },
  {
    id: 'n5',
    code: 'APAC-05',
    name: 'Singapore Mega-Hub',
    region: 'Asia Pacific · Maritime',
    coords: { x: 74, y: 62 },
    inventory: 21400,
    capacity: 28000,
    pendingOrders: 410,
    fleet: 24,
    telemetry: { hvac: 'optimal', cctv: 'optimal', api: 'optimal' },
    load: 76,
  },
  {
    id: 'n6',
    code: 'SAM-06',
    name: 'São Paulo Logistics Park',
    region: 'South America · Atlantic',
    coords: { x: 37, y: 74 },
    inventory: 4200,
    capacity: 15000,
    pendingOrders: 96,
    fleet: 6,
    telemetry: { hvac: 'critical', cctv: 'warning', api: 'optimal' },
    load: 28,
  },
];

const TElemetryMeta: Record<TagKey, { label: string; icon: typeof Thermometer }> = {
  hvac: { label: 'HVAC Stability', icon: Thermometer },
  cctv: { label: 'CCTV Health', icon: Video },
  api: { label: 'API Status', icon: Radio },
};

const TAG_COLOR: Record<TagState, string> = {
  optimal: 'emerald',
  warning: 'amber',
  critical: 'rose',
};

function stateWeight(s: TagState): number {
  return s === 'optimal' ? 0 : s === 'warning' ? 1 : 2;
}

/* ----------------------------------------------------------------------------
 * Telemetry simulation — slow live updates
 * -------------------------------------------------------------------------- */

function useLiveTelemetry() {
  const [nodes, setNodes] = useState<WarehouseNode[]>(NODES);

  useEffect(() => {
    const tick = () => {
      setNodes((prev) =>
        prev.map((n) => {
          const drift = (Math.random() - 0.5) * 6;
          const load = Math.min(99, Math.max(12, Math.round(n.load + drift)));
          const invDrift = Math.round((Math.random() - 0.4) * 120);
          const inventory = Math.min(n.capacity, Math.max(0, n.inventory + invDrift));
          const pendingDrift = Math.round((Math.random() - 0.5) * 14);
          const pendingOrders = Math.max(0, n.pendingOrders + pendingDrift);
          return { ...n, load, inventory, pendingOrders };
        }),
      );
    };
    const id = window.setInterval(tick, 3200);
    return () => window.clearInterval(id);
  }, []);

  return nodes;
}

/* ----------------------------------------------------------------------------
 * Allocation Wizard pipeline steps (mock async)
 * -------------------------------------------------------------------------- */

function buildPipeline(node: WarehouseNode, orderCount: number): AllocationStep[] {
  return [
    {
      id: 's1',
      label: 'Telemetry Lock',
      status: 'pending',
      detail: `Sealing ${node.code} telemetry stream · ${node.region}`,
      durationMs: 700,
    },
    {
      id: 's2',
      label: 'Inventory Affinity Match',
      status: 'pending',
      detail: `Scanning ${node.inventory.toLocaleString()} SKUs against ${orderCount} order lines`,
      durationMs: 950,
    },
    {
      id: 's3',
      label: 'Fleet Capacity Probe',
      status: 'pending',
      detail: `Probing ${node.fleet} active carriers · load ${node.load}%`,
      durationMs: 820,
    },
    {
      id: 's4',
      label: 'Route Cost Solver',
      status: 'pending',
      detail: 'Running multi-objective optimizer across 3 carriers',
      durationMs: 1100,
    },
    {
      id: 's5',
      label: 'Carbon & SLA Scoring',
      status: 'pending',
      detail: 'Weighting emissions against delivery SLA windows',
      durationMs: 640,
    },
  ];
}

function computeRoutes(node: WarehouseNode, orderCount: number): RouteOption[] {
  const base = [
    { carrier: 'OmniGround', priority: 'standard' as const, etaHours: 72, cost: 4.2, carbonKg: 18 },
    { carrier: 'Aether Express', priority: 'express' as const, etaHours: 36, cost: 7.6, carbonKg: 26 },
    { carrier: 'Pulse Same-Day', priority: 'sameday' as const, etaHours: 14, cost: 12.4, carbonKg: 41 },
  ];
  const loadFactor = 1 + node.load / 100;
  return base.map((b, i) => {
    const cost = +(b.cost * orderCount * loadFactor).toFixed(2);
    const carbon = +(b.carbonKg * orderCount * 0.8).toFixed(1);
    const eta = Math.round(b.etaHours * (0.9 + node.load / 200));
    const speedScore = 100 - eta;
    const costScore = 100 - cost / (orderCount || 1) * 2;
    const greenScore = 100 - carbon / (orderCount || 1) * 1.5;
    const score = Math.round(speedScore * 0.4 + costScore * 0.35 + greenScore * 0.25);
    return {
      id: `r${i + 1}`,
      label: b.carrier,
      carrier: b.carrier,
      etaHours: eta,
      cost,
      carbonKg: carbon,
      priority: b.priority,
      score: Math.max(20, Math.min(99, score)),
    };
  });
}

const PRIORITY_META: Record<RouteOption['priority'], { label: string; color: string }> = {
  standard: { label: 'Standard', color: 'sky' },
  express: { label: 'Express', color: 'violet' },
  sameday: { label: 'Same-Day', color: 'rose' },
};

/* ----------------------------------------------------------------------------
 * Small UI atoms
 * -------------------------------------------------------------------------- */

function StatusDot({ state, pulse }: { state: TagState; pulse?: boolean }) {
  const color = TAG_COLOR[state];
  return (
    <span
      className={`relative inline-flex h-2.5 w-2.5 rounded-full bg-${color}-400 ${pulse ? 'animate-pulse-slow' : ''}`}
    >
      <span className={`absolute inset-0 rounded-full bg-${color}-400 opacity-60 ${pulse ? 'animate-ping' : ''}`} />
    </span>
  );
}

function TelemetryPill({
  tagKey,
  state,
}: {
  tagKey: TagKey;
  state: TagState;
}) {
  const meta = TElemetryMeta[tagKey];
  const Icon = meta.icon;
  const color = TAG_COLOR[state];
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-md border border-${color}-500/30 bg-${color}-500/10 px-2 py-1 text-[11px] font-medium text-${color}-300`}
    >
      <Icon className="h-3 w-3" />
      <span>{meta.label}</span>
      <span className={`font-mono text-${color}-400`}>·</span>
      <span className="uppercase tracking-wide">{state}</span>
    </div>
  );
}

function PanelTitle({
  icon: Icon,
  children,
  right,
}: {
  icon: typeof MapPin;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-lg border border-teal-glow/30 bg-teal-glow/10">
          <Icon className="h-4.5 w-4.5 text-teal-glow" />
        </div>
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-white">{children}</h2>
          <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">OmniRoute Ops</p>
        </div>
      </div>
      {right}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Filter bar
 * -------------------------------------------------------------------------- */

function FilterBar({
  filters,
  onToggle,
  counts,
}: {
  filters: Record<TagKey, Set<TagState>>;
  onToggle: (k: TagKey, s: TagState) => void;
  counts: Record<TagKey, Record<TagState, number>>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {(Object.keys(TElemetryMeta) as TagKey[]).map((k) => {
        const meta = TElemetryMeta[k];
        const Icon = meta.icon;
        return (
          <div key={k} className="flex items-center gap-1 rounded-lg border border-ink-700/60 bg-ink-850/60 p-1">
            <div className="flex items-center gap-1.5 pl-1.5 pr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Icon className="h-3.5 w-3.5 text-teal-glow/70" />
              {meta.label}
            </div>
            {(['optimal', 'warning', 'critical'] as TagState[]).map((s) => {
              const active = filters[k].has(s);
              const color = TAG_COLOR[s];
              return (
                <button
                  key={s}
                  onClick={() => onToggle(k, s)}
                  className={`group inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-all ${
                    active
                      ? `bg-${color}-500/20 text-${color}-300 ring-1 ring-${color}-500/40`
                      : 'text-slate-500 hover:bg-ink-700/50 hover:text-slate-300'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full bg-${color}-400 ${active ? '' : 'opacity-40'}`} />
                  <span className="capitalize">{s}</span>
                  <span className="font-mono text-[10px] opacity-70">{counts[k][s]}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Map-grid node card
 * -------------------------------------------------------------------------- */

function NodeCard({
  node,
  active,
  dimmed,
  onSelect,
}: {
  node: WarehouseNode;
  active: boolean;
  dimmed: boolean;
  onSelect: (n: WarehouseNode) => void;
}) {
  const worst = (Object.keys(node.telemetry) as TagKey[])
    .reduce<TagState>((acc, k) => (stateWeight(node.telemetry[k]) > stateWeight(acc) ? node.telemetry[k] : acc), 'optimal');
  const fill = Math.round((node.inventory / node.capacity) * 100);
  const ringColor = active ? 'teal-glow' : worst === 'critical' ? 'rose' : worst === 'warning' ? 'amber' : 'slate';

  return (
    <button
      onClick={() => onSelect(node)}
      className={`group relative w-full overflow-hidden rounded-xl border text-left transition-all duration-300 ${
        active
          ? `border-${ringColor}-400/60 bg-ink-800/80 glow-teal`
          : `border-ink-700/50 bg-ink-850/60 hover:border-${ringColor}-500/40 hover:bg-ink-800/70`
      } ${dimmed ? 'opacity-40' : 'opacity-100'} ${dimmed ? 'pointer-events-none' : ''}`}
    >
      {/* scan line on active */}
      {active && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 h-px shimmer-line animate-scan" />
        </div>
      )}

      <div className="relative p-3.5">
        {/* header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className={`grid h-8 w-8 place-items-center rounded-lg border border-${ringColor}-500/30 bg-${ringColor}-500/10`}>
              <MapPin className={`h-4 w-4 text-${ringColor}-300`} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-teal-glow/80">{node.code}</span>
                {active && <Crosshair className="h-3 w-3 text-teal-glow animate-pulse" />}
              </div>
              <h3 className="text-sm font-semibold leading-tight text-white">{node.name}</h3>
            </div>
          </div>
          <StatusDot state={worst} pulse={worst !== 'optimal'} />
        </div>

        {/* region */}
        <p className="mt-1 pl-10 text-[11px] text-slate-500">{node.region}</p>

        {/* telemetry pills */}
        <div className="mt-3 flex flex-wrap gap-1.5 pl-0">
          {(Object.keys(node.telemetry) as TagKey[]).map((k) => (
            <TelemetryPill key={k} tagKey={k} state={node.telemetry[k]} />
          ))}
        </div>

        {/* stats grid */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat icon={Boxes} label="Inventory" value={`${(node.inventory / 1000).toFixed(1)}k`} sub={`${fill}% full`} />
          <Stat icon={Package} label="Pending" value={`${node.pendingOrders}`} sub="orders" />
          <Stat icon={Truck} label="Fleet" value={`${node.fleet}`} sub="carriers" />
        </div>

        {/* load bar */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500">
            <span>Utilization</span>
            <span className="font-mono text-slate-300">{node.load}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-700/60">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                node.load > 80 ? 'bg-rose-400' : node.load > 60 ? 'bg-amber-400' : 'bg-teal-glow'
              }`}
              style={{ width: `${node.load}%` }}
            />
          </div>
        </div>

        {/* hover select affordance */}
        <div className="mt-3 flex items-center justify-end gap-1 text-[11px] font-medium text-teal-glow/0 transition-colors group-hover:text-teal-glow/80">
          <span>Open Allocation</span>
          <ChevronRight className="h-3 w-3" />
        </div>
      </div>
    </button>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Boxes;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-lg border border-ink-700/40 bg-ink-900/40 p-2">
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
        <Icon className="h-3 w-3" />
        {label}
      </div>
      <div className="mt-0.5 font-mono text-sm font-semibold text-white">{value}</div>
      <div className="text-[10px] text-slate-500">{sub}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Allocation Wizard (right panel)
 * -------------------------------------------------------------------------- */

function WizardSummary({
  node,
  orderCount,
  setOrderCount,
  routes,
  selectedRoute,
  onSelectRoute,
}: {
  node: WarehouseNode;
  orderCount: number;
  setOrderCount: (n: number) => void;
  routes: RouteOption[];
  selectedRoute: RouteOption | null;
  onSelectRoute: (r: RouteOption) => void;
}) {
  return (
    <div className="rounded-xl border border-ink-700/50 bg-ink-850/60 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-teal-glow/30 bg-teal-glow/10">
            <Route className="h-4 w-4 text-teal-glow" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Order Allocation Optimizer</h3>
            <p className="text-[11px] text-slate-500">
              {node.code} · {node.name}
            </p>
          </div>
        </div>
        <span className="rounded-md border border-teal-glow/30 bg-teal-glow/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-teal-glow">
          Wizard
        </span>
      </div>

      {/* order count control */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-500">
          <span>Order Lines to Allocate</span>
          <span className="font-mono text-teal-glow">{orderCount}</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <input
            type="range"
            min={10}
            max={500}
            step={10}
            value={orderCount}
            onChange={(e) => setOrderCount(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-ink-700 accent-teal-glow"
          />
          {[50, 150, 300].map((p) => (
            <button
              key={p}
              onClick={() => setOrderCount(p)}
              className={`rounded-md px-2 py-1 font-mono text-[11px] transition-colors ${
                orderCount === p
                  ? 'border border-teal-glow/40 bg-teal-glow/15 text-teal-glow'
                  : 'border border-ink-700/50 text-slate-400 hover:text-slate-200'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* routes */}
      {routes.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-[11px] uppercase tracking-wider text-slate-500">Optimized Route Options</div>
          {routes.map((r) => {
            const meta = PRIORITY_META[r.priority];
            const selected = selectedRoute?.id === r.id;
            return (
              <button
                key={r.id}
                onClick={() => onSelectRoute(r)}
                className={`group w-full rounded-lg border p-3 text-left transition-all ${
                  selected
                    ? 'border-teal-glow/50 bg-teal-glow/10 glow-teal'
                    : 'border-ink-700/50 bg-ink-900/40 hover:border-ink-600/60 hover:bg-ink-800/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Truck className={`h-4 w-4 ${selected ? 'text-teal-glow' : 'text-slate-400'}`} />
                    <span className="text-sm font-semibold text-white">{r.label}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide bg-${meta.color}-500/15 text-${meta.color}-300 ring-1 ring-${meta.color}-500/30`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ScoreRing score={r.score} />
                    {selected && <CheckCircle2 className="h-4 w-4 text-teal-glow" />}
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                  <div className="flex items-center gap-1 text-slate-400">
                    <Clock className="h-3 w-3 text-slate-500" />
                    <span className="font-mono text-slate-300">{r.etaHours}h</span> ETA
                  </div>
                  <div className="flex items-center gap-1 text-slate-400">
                    <span className="font-mono text-slate-300">${r.cost}</span> cost
                  </div>
                  <div className="flex items-center gap-1 text-slate-400">
                    <Activity className="h-3 w-3 text-slate-500" />
                    <span className="font-mono text-slate-300">{r.carbonKg}kg</span> CO₂
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 14;
  const circ = 2 * Math.PI * r;
  const off = circ - (score / 100) * circ;
  const color = score > 75 ? '#2dd4bf' : score > 50 ? '#fbbf24' : '#fb7185';
  return (
    <div className="relative grid h-9 w-9 place-items-center">
      <svg className="h-9 w-9 -rotate-90" viewBox="0 0 36 36">
        <circle cx="18" cy="18" r={r} fill="none" stroke="#1a2840" strokeWidth="3" />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={off}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <span className="absolute font-mono text-[10px] font-semibold text-white">{score}</span>
    </div>
  );
}

function PipelineView({
  steps,
  running,
  done,
}: {
  steps: AllocationStep[];
  running: boolean;
  done: boolean;
}) {
  return (
    <div className="rounded-xl border border-ink-700/50 bg-ink-850/60 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-teal-glow" />
          <h3 className="text-sm font-semibold text-white">Routing Pipeline</h3>
        </div>
        {running && (
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-teal-glow">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            executing
          </span>
        )}
        {done && (
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            complete
          </span>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        {steps.map((s, i) => {
          const Icon =
            s.status === 'done' ? CheckCircle2 : s.status === 'running' ? Loader2 : s.status === 'failed' ? XCircle : Clock;
          const tone =
            s.status === 'done'
              ? 'text-emerald-400'
              : s.status === 'running'
                ? 'text-teal-glow'
                : s.status === 'failed'
                  ? 'text-rose-400'
                  : 'text-slate-600';
          return (
            <div key={s.id} className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <div className={`grid h-7 w-7 place-items-center rounded-lg border ${
                  s.status === 'done'
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : s.status === 'running'
                      ? 'border-teal-glow/40 bg-teal-glow/10'
                      : s.status === 'failed'
                        ? 'border-rose-500/30 bg-rose-500/10'
                        : 'border-ink-700/50 bg-ink-900/40'
                }`}>
                  <Icon className={`h-3.5 w-3.5 ${tone} ${s.status === 'running' ? 'animate-spin' : ''}`} />
                </div>
                {i < steps.length - 1 && <div className="mt-1 h-3 w-px bg-ink-700/60" />}
              </div>
              <div className="flex-1 pt-0.5">
                <div className="flex items-center justify-between">
                  <span className={`text-[13px] font-medium ${s.status === 'pending' ? 'text-slate-500' : 'text-slate-200'}`}>
                    {s.label}
                  </span>
                  {s.status === 'running' && (
                    <span className="font-mono text-[10px] text-teal-glow/70">{(s.durationMs / 1000).toFixed(1)}s</span>
                  )}
                </div>
                <p className={`text-[11px] ${s.status === 'pending' ? 'text-slate-600' : 'text-slate-400'}`}>{s.detail}</p>
                {s.status === 'running' && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-ink-700/60">
                    <div className="h-full w-1/3 shimmer-line animate-shimmer" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ResultSummary({
  node,
  orderCount,
  route,
  onRunAgain,
  onClose,
}: {
  node: WarehouseNode;
  orderCount: number;
  route: RouteOption;
  onRunAgain: () => void;
  onClose: () => void;
}) {
  const allocations = Math.min(orderCount, node.inventory);
  const perCarrier = Math.ceil(allocations / node.fleet || 1);
  return (
    <div className="relative overflow-hidden rounded-xl border border-teal-glow/30 bg-gradient-to-br from-ink-850/80 to-ink-900/80 p-4">
      <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-teal-glow/10 blur-2xl" />
      <div className="relative">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg border border-emerald-500/30 bg-emerald-500/10">
              <Sparkles className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Allocation Plan Locked</h3>
              <p className="text-[11px] text-slate-500">Dispatch manifest ready for {node.code}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="grid h-7 w-7 place-items-center rounded-lg border border-ink-700/50 text-slate-400 transition-colors hover:bg-ink-700/50 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <ResultStat icon={Package} label="Orders Routed" value={`${allocations}`} />
          <ResultStat icon={Truck} label="Carrier" value={route.carrier} />
          <ResultStat icon={Clock} label="Delivery ETA" value={`${route.etaHours}h`} />
          <ResultStat icon={Zap} label="Per-Carrier Load" value={`${perCarrier}`} />
          <ResultStat icon={Gauge} label="Optimization Score" value={`${route.score}/100`} />
          <ResultStat icon={Activity} label="Carbon" value={`${route.carbonKg}kg`} />
        </div>

        <div className="mt-3 rounded-lg border border-ink-700/50 bg-ink-900/50 p-3 font-mono text-[11px] leading-relaxed text-slate-400">
          <span className="text-teal-glow">$</span> manifest --node {node.code} --carrier "{route.carrier}" --orders {allocations} --eta {route.etaHours}h
          <br />
          <span className="text-emerald-400">✓</span> {allocations} units reserved · {node.fleet} carriers dispatched · SLA window {route.etaHours}h
        </div>

        <button
          onClick={onRunAgain}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-teal-glow/30 bg-teal-glow/10 py-2 text-sm font-medium text-teal-glow transition-all hover:bg-teal-glow/20 hover:glow-teal"
        >
          <Route className="h-4 w-4" />
          Re-Run Optimizer
        </button>
      </div>
    </div>
  );
}

function ResultStat({ icon: Icon, label, value }: { icon: typeof Package; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-ink-700/40 bg-ink-900/40 p-2.5">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500">
        <Icon className="h-3 w-3" />
        {label}
      </div>
      <div className="mt-0.5 truncate font-mono text-sm font-semibold text-white">{value}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Empty state for right panel
 * -------------------------------------------------------------------------- */

function EmptyWizard() {
  return (
    <div className="flex h-full flex-col items-center justify-center p-6 text-center">
      <div className="relative">
        <div className="absolute inset-0 animate-ping rounded-full bg-teal-glow/10" />
        <div className="relative grid h-20 w-20 place-items-center rounded-full border border-ink-700/50 bg-ink-850/60">
          <Radar className="h-9 w-9 text-teal-glow/60" />
        </div>
      </div>
      <h3 className="mt-5 font-display text-lg font-semibold text-white">Awaiting Node Selection</h3>
      <p className="mt-1.5 max-w-xs text-sm text-slate-500">
        Select a warehouse node from the matrix grid to launch the automated Order Allocation Optimizer Wizard.
      </p>
      <div className="mt-5 flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-slate-600">
        <ArrowRight className="h-3.5 w-3.5 text-teal-glow/50" />
        <span>Pick a node to begin</span>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Right-panel state machine
 * -------------------------------------------------------------------------- */

type Phase = 'idle' | 'ready' | 'running' | 'complete';

/* ----------------------------------------------------------------------------
 * App
 * -------------------------------------------------------------------------- */

function App() {
  const nodes = useLiveTelemetry();
  const [filters, setFilters] = useState<Record<TagKey, Set<TagState>>>({
    hvac: new Set<TagState>(['optimal', 'warning', 'critical']),
    cctv: new Set<TagState>(['optimal', 'warning', 'critical']),
    api: new Set<TagState>(['optimal', 'warning', 'critical']),
  });
  const [selectedId, setSelectedId] = useState<string | null>('n1');
  const [orderCount, setOrderCount] = useState(150);
  const [phase, setPhase] = useState<Phase>('ready');
  const [steps, setSteps] = useState<AllocationStep[]>([]);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selectedRoute, setSelectedRoute] = useState<RouteOption | null>(null);
  const [tick, setTick] = useState(0);
  const timers = useRef<number[]>([]);

  const selected = nodes.find((n) => n.id === selectedId) ?? null;

  // Filter counts
  const counts = useMemo(() => {
    const c: Record<TagKey, Record<TagState, number>> = {
      hvac: { optimal: 0, warning: 0, critical: 0 },
      cctv: { optimal: 0, warning: 0, critical: 0 },
      api: { optimal: 0, warning: 0, critical: 0 },
    };
    nodes.forEach((n) => {
      (Object.keys(c) as TagKey[]).forEach((k) => {
        c[k][n.telemetry[k]]++;
      });
    });
    return c;
  }, [nodes]);

  const toggleFilter = useCallback((k: TagKey, s: TagState) => {
    setFilters((prev) => {
      const next = { ...prev, [k]: new Set(prev[k]) };
      if (next[k].has(s)) next[k].delete(s);
      else next[k].add(s);
      return next;
    });
  }, []);

  // A node is visible if all three of its telemetry tags match the active filters
  const visibleIds = useMemo(() => {
    const ids = new Set<string>();
    nodes.forEach((n) => {
      const ok = (Object.keys(filters) as TagKey[]).every((k) => filters[k].has(n.telemetry[k]));
      if (ok) ids.add(n.id);
    });
    return ids;
  }, [nodes, filters]);

  // If the selected node gets filtered out, pick first visible
  useEffect(() => {
    if (selectedId && !visibleIds.has(selectedId)) {
      const first = nodes.find((n) => visibleIds.has(n.id));
      setSelectedId(first?.id ?? null);
    }
  }, [visibleIds, selectedId, nodes]);

  // Reset wizard when node changes
  useEffect(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setPhase(selected ? 'ready' : 'idle');
    setSteps([]);
    setRoutes([]);
    setSelectedRoute(null);
  }, [selectedId]);

  // Heartbeat tick for header
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const runPipeline = useCallback(() => {
    if (!selected) return;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];

    const pipeline = buildPipeline(selected, orderCount);
    setSteps(pipeline);
    setRoutes([]);
    setSelectedRoute(null);
    setPhase('running');

    let elapsed = 0;
    pipeline.forEach((step, i) => {
      const startT = window.setTimeout(() => {
        setSteps((prev) => prev.map((s) => (s.id === step.id ? { ...s, status: 'running' } : s)));
      }, elapsed);
      elapsed += step.durationMs;
      const endT = window.setTimeout(() => {
        setSteps((prev) => prev.map((s) => (s.id === step.id ? { ...s, status: 'done' } : s)));
        if (i === pipeline.length - 1) {
          const r = computeRoutes(selected, orderCount);
          setRoutes(r);
          // Auto-select top score
          const best = [...r].sort((a, b) => b.score - a.score)[0] ?? null;
          setSelectedRoute(best);
          setPhase('complete');
        }
      }, elapsed);
      timers.current.push(startT, endT);
    });
  }, [selected, orderCount]);

  // Auto-run pipeline when node or orderCount changes significantly
  useEffect(() => {
    if (selected) runPipeline();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const activeTagCount =
    filters.hvac.size + filters.cctv.size + filters.api.size;
  const totalTags = 9;
  const onlineNodes = nodes.filter((n) =>
    (Object.keys(n.telemetry) as TagKey[]).every((k) => n.telemetry[k] !== 'critical'),
  ).length;
  const totalInventory = nodes.reduce((a, n) => a + n.inventory, 0);
  const totalPending = nodes.reduce((a, n) => a + n.pendingOrders, 0);

  return (
    <div className="flex h-full flex-col bg-ink-950 text-slate-200">
      {/* ===================== Header ===================== */}
      <header className="relative z-10 shrink-0 border-b border-ink-700/50 bg-ink-900/70 backdrop-blur">
        <div className="bg-grid-fine absolute inset-0 opacity-40" />
        <div className="relative flex items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="relative grid h-10 w-10 place-items-center rounded-xl border border-teal-glow/40 bg-gradient-to-br from-teal-glow/20 to-ink-800">
              <Terminal className="h-5 w-5 text-teal-glow" />
              <div className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-ink-900 bg-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-bold tracking-tight text-white">
                  OmniRoute
                </h1>
                <span className="rounded-md border border-teal-glow/30 bg-teal-glow/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-teal-glow">
                  Ops Center
                </span>
              </div>
              <p className="text-[11px] text-slate-500">Global Warehouse Fulfillment Command · v3.2</p>
            </div>
          </div>

          {/* Live stats */}
          <div className="hidden items-center gap-6 lg:flex">
            <HeaderStat icon={Signal} label="Live Nodes" value={`${onlineNodes}/${nodes.length}`} tone="emerald" />
            <HeaderStat icon={Boxes} label="Inventory" value={`${(totalInventory / 1000).toFixed(0)}k`} tone="sky" />
            <HeaderStat icon={Package} label="Pending" value={`${totalPending}`} tone="amber" />
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                Live · {String(tick).padStart(4, '0')}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ===================== Body: Map-Grid Split ===================== */}
      <div className="relative flex min-h-0 flex-1">
        {/* ambient background */}
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-30" />
        <div className="pointer-events-none absolute -left-32 top-1/4 h-96 w-96 rounded-full bg-teal-glow/5 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 bottom-1/4 h-96 w-96 rounded-full bg-sky-500/5 blur-3xl" />

        {/* ---------- Left: matrix grid ---------- */}
        <aside className="relative flex w-[44%] min-w-[420px] flex-col border-r border-ink-700/50 bg-ink-900/30">
          <div className="relative shrink-0 space-y-3 border-b border-ink-700/50 p-4">
            <PanelTitle
              icon={MapPin}
              right={
                <div className="flex items-center gap-1.5 rounded-lg border border-ink-700/50 bg-ink-850/60 px-2 py-1 text-[11px] text-slate-400">
                  <Crosshair className="h-3.5 w-3.5 text-teal-glow" />
                  <span className="font-mono">{visibleIds.size}/{nodes.length} visible</span>
                </div>
              }
            >
              Regional Node Matrix
            </PanelTitle>
            <FilterBar filters={filters} onToggle={toggleFilter} counts={counts} />
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-glow/70" />
                Telemetry filter · {activeTagCount}/{totalTags} tags active
              </span>
              <button
                onClick={() =>
                  setFilters({
                    hvac: new Set(['optimal', 'warning', 'critical']),
                    cctv: new Set(['optimal', 'warning', 'critical']),
                    api: new Set(['optimal', 'warning', 'critical']),
                  })
                }
                className="text-teal-glow/70 transition-colors hover:text-teal-glow"
              >
                reset
              </button>
            </div>
          </div>

          {/* grid of node cards */}
          <div className="relative min-h-0 flex-1 overflow-y-auto p-4">
            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              {nodes.map((n) => (
                <NodeCard
                  key={n.id}
                  node={n}
                  active={selectedId === n.id}
                  dimmed={!visibleIds.has(n.id)}
                  onSelect={(node) => setSelectedId(node.id)}
                />
              ))}
            </div>

            {visibleIds.size === 0 && (
              <div className="mt-6 flex flex-col items-center gap-2 text-center text-slate-500">
                <ShieldAlert className="h-8 w-8 text-rose-400/60" />
                <p className="text-sm">No nodes match the active telemetry filters.</p>
                <button
                  onClick={() =>
                    setFilters({
                      hvac: new Set(['optimal', 'warning', 'critical']),
                      cctv: new Set(['optimal', 'warning', 'critical']),
                      api: new Set(['optimal', 'warning', 'critical']),
                    })
                  }
                  className="text-teal-glow hover:underline"
                >
                  Reset filters
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* ---------- Right: allocation wizard ---------- */}
        <main className="relative flex min-w-0 flex-1 flex-col bg-ink-950/40">
          <div className="shrink-0 border-b border-ink-700/50 p-4">
            <PanelTitle
              icon={Cpu}
              right={
                selected ? (
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-1 font-mono text-[10px] uppercase tracking-wider ${
                        phase === 'running'
                          ? 'border-teal-glow/40 bg-teal-glow/10 text-teal-glow'
                          : phase === 'complete'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-ink-700/50 text-slate-400'
                      }`}
                    >
                      {phase === 'running' ? 'optimizing' : phase === 'complete' ? 'locked' : 'standby'}
                    </span>
                  </div>
                ) : undefined
              }
            >
              Order Allocation Optimizer
            </PanelTitle>
          </div>

          <div className="relative min-h-0 flex-1 overflow-y-auto p-4">
            {!selected ? (
              <EmptyWizard />
            ) : (
              <div className="space-y-4">
                {/* Node context strip */}
                <div className="flex items-center gap-3 rounded-xl border border-ink-700/50 bg-ink-850/60 p-3">
                  <div className="grid h-10 w-10 place-items-center rounded-lg border border-teal-glow/30 bg-teal-glow/10">
                    <MapPin className="h-5 w-5 text-teal-glow" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-teal-glow">{selected.code}</span>
                      <span className="text-slate-600">·</span>
                      <span className="truncate text-sm font-semibold text-white">{selected.name}</span>
                    </div>
                    <p className="truncate text-[11px] text-slate-500">{selected.region}</p>
                  </div>
                  <div className="hidden items-center gap-3 sm:flex">
                    <MiniStat label="Inv" value={`${(selected.inventory / 1000).toFixed(1)}k`} />
                    <MiniStat label="Load" value={`${selected.load}%`} />
                    <MiniStat label="Fleet" value={`${selected.fleet}`} />
                  </div>
                </div>

                <WizardSummary
                  node={selected}
                  orderCount={orderCount}
                  setOrderCount={setOrderCount}
                  routes={routes}
                  selectedRoute={selectedRoute}
                  onSelectRoute={setSelectedRoute}
                />

                {steps.length > 0 && (
                  <PipelineView steps={steps} running={phase === 'running'} done={phase === 'complete'} />
                )}

                {phase === 'complete' && selectedRoute && (
                  <ResultSummary
                    node={selected}
                    orderCount={orderCount}
                    route={selectedRoute}
                    onRunAgain={runPipeline}
                    onClose={() => {
                      setPhase('ready');
                      setSteps([]);
                      setRoutes([]);
                      setSelectedRoute(null);
                    }}
                  />
                )}

                {phase === 'ready' && (
                  <button
                    onClick={runPipeline}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-glow/30 bg-teal-glow/10 py-3 text-sm font-semibold text-teal-glow transition-all hover:bg-teal-glow/20 hover:glow-teal"
                  >
                    <Zap className="h-4 w-4" />
                    Launch Allocation Optimizer
                  </button>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ===================== Footer status ticker ===================== */}
      <footer className="relative z-10 shrink-0 border-t border-ink-700/50 bg-ink-900/70 px-6 py-2">
        <div className="flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-4 font-mono text-slate-500">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              SYSTEM NOMINAL
            </span>
            <span>·</span>
            <span>telemetry stream 3.2s</span>
            <span>·</span>
            <span>optimizer v3.2</span>
          </div>
          <div className="flex items-center gap-3 font-mono text-slate-500">
            <span>
              {nodes.filter((n) => n.telemetry.hvac === 'optimal').length} HVAC ok ·{' '}
              {nodes.filter((n) => n.telemetry.cctv === 'optimal').length} CCTV ok ·{' '}
              {nodes.filter((n) => n.telemetry.api === 'optimal').length} API ok
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function HeaderStat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Signal;
  label: string;
  value: string;
  tone: 'emerald' | 'sky' | 'amber';
}) {
  return (
    <div className="flex items-center gap-2">
      <div className={`grid h-8 w-8 place-items-center rounded-lg border bg-${tone}-500/10 border-${tone}-500/30`}>
        <Icon className={`h-4 w-4 text-${tone}-300`} />
      </div>
      <div>
        <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
        <div className="font-mono text-sm font-semibold text-white">{value}</div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-ink-700/40 bg-ink-900/40 px-2 py-1 text-center">
      <div className="text-[9px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className="font-mono text-xs font-semibold text-white">{value}</div>
    </div>
  );
}

export default App;
