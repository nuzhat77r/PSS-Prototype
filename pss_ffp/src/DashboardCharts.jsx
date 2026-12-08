// Dependency-free SVG charts for the FFP Dashboard's analytics section (styles: .fch-* in index.css).
// Single-series charts use the dashboard brand colour; multi-series charts take the validated categorical
// order below in sequence (never cycled). Every chart has a hover tooltip and a legend that names its series.
import { useLayoutEffect, useRef, useState } from "react";

/** The container's pixel width, so charts draw at 1:1 (fixed height, normal-size text) on any screen. */
function useWidth(initial) {
  const ref = useRef(null);
  const [w, setW] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(Math.max(240, Math.round(el.getBoundingClientRect().width)));
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Validated categorical order (light surface). */
export const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];

export const compact = n =>
  n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : `${Math.round(n)}`;

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 4 ? 4 : n <= 6 ? 6 : n <= 8 ? 8 : 10) * p;
}

const Tip = ({ tip }) => tip ? <div className="fch-tip" style={{ left: tip.x, top: tip.y }}>{tip.content}</div> : null;

function Grid({ W, padL, padR, padT, plotH, max, format }) {
  return [0, 0.25, 0.5, 0.75, 1].map(t => {
    const y = padT + plotH - t * plotH;
    return (
      <g key={t}>
        <line x1={padL} x2={W - padR} y1={y} y2={y} className={t === 0 ? "fch-axis" : "fch-grid"} />
        <text x={padL - 8} y={y + 3.5} className="fch-tick" textAnchor="end">{format(t * max)}</text>
      </g>
    );
  });
}

// ── Line chart: several series on ONE axis (same unit), crosshair + tooltip, end labels ──
export function LineChart({ labels, series, width = 640, height = 240, format = compact, unit = "" }) {
  const [hover, setHover] = useState(null);
  const [ref, measured] = useWidth(width);
  const W = measured, H = height, padL = 46, padR = 70, padT = 14, padB = 28;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const max = niceMax(Math.max(...series.flatMap(s => s.values)));
  const x = i => padL + (labels.length === 1 ? plotW / 2 : (i / (labels.length - 1)) * plotW);
  const y = v => padT + plotH - (v / max) * plotH;
  const path = vals => vals.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  const onMove = e => {
    const svg = e.currentTarget.ownerSVGElement || e.currentTarget;
    const box = svg.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - padL) / plotW) * (labels.length - 1))));
    setHover({
      i, x: (x(i) / W) * box.width, y: (padT / H) * box.height + 8,
      content: (
        <>
          <strong>{labels[i]}</strong>
          {series.map((s, k) => (
            <span key={s.name} className="fch-tip-row"><i style={{ background: SERIES[k] }} />{s.name}<b>{s.values[i].toLocaleString()}{unit}</b></span>
          ))}
        </>
      ),
    });
  };
  return (
    <div className="fch-wrap" ref={ref} onMouseLeave={() => setHover(null)}>
      <div className="fch-legend">
        {series.map((s, k) => <span key={s.name}><i className="fch-key-line" style={{ background: SERIES[k] }} />{s.name}</span>)}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="fch-svg" role="img"
        aria-label={series.map(s => `${s.name}: ${s.values.map((v, i) => `${labels[i]} ${v}`).join(", ")}`).join("; ")}>
        <defs>
          <linearGradient id="fch-area-0" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={SERIES[0]} stopOpacity="0.18" /><stop offset="100%" stopColor={SERIES[0]} stopOpacity="0" />
          </linearGradient>
        </defs>
        <Grid W={W} padL={padL} padR={padR} padT={padT} plotH={plotH} max={max} format={format} />
        <path d={`${path(series[0].values)} L${x(labels.length - 1)},${padT + plotH} L${x(0)},${padT + plotH} Z`} fill="url(#fch-area-0)" />
        {series.map((s, k) => <path key={s.name} d={path(s.values)} className="fch-line" style={{ stroke: SERIES[k] }} />)}
        {/* direct end labels (≤ 4 series) */}
        {series.map((s, k) => {
          const v = s.values[s.values.length - 1];
          return <text key={s.name} x={x(labels.length - 1) + 10} y={y(v) + 4} className="fch-end">{format(v)}</text>;
        })}
        {labels.map((l, i) => (i % (labels.length > 12 ? 4 : labels.length > 6 ? 2 : 1) === 0 || i === labels.length - 1) && (
          <text key={l + i} x={x(i)} y={H - 8} className="fch-tick" textAnchor="middle">{l}</text>
        ))}
        {hover && (
          <g>
            <line x1={x(hover.i)} x2={x(hover.i)} y1={padT} y2={padT + plotH} className="fch-cross" />
            {series.map((s, k) => <circle key={s.name} cx={x(hover.i)} cy={y(s.values[hover.i])} r="5" className="fch-dot" style={{ fill: SERIES[k] }} />)}
          </g>
        )}
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="transparent" onMouseMove={onMove} />
      </svg>
      <Tip tip={hover} />
    </div>
  );
}

// ── Column chart (one series) ──
export function ColumnChart({ data, width = 520, height = 220, format = compact, tip, integer = false, onSelect, selected }) {
  const [hover, setHover] = useState(null);
  const [ref, measured] = useWidth(width);
  const W = measured, H = height, padL = 40, padR = 8, padT = 12, padB = 28;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const raw = Math.max(0, ...data.map(d => d.value));
  // Counts: a multiple of 4 so the five gridlines land on whole numbers.
  const max = integer ? Math.max(4, Math.ceil(raw / 4) * 4) : niceMax(raw);
  const step = plotW / Math.max(1, data.length);
  const barW = Math.max(4, Math.min(44, step * 0.6));
  return (
    <div className="fch-wrap" ref={ref} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="fch-svg" role="img" aria-label={data.map(d => `${d.label} ${d.value}`).join(", ")}>
        <Grid W={W} padL={padL} padR={padR} padT={padT} plotH={plotH} max={max} format={format} />
        {data.map((d, i) => {
          const h = (d.value / max) * plotH, bx = padL + i * step + (step - barW) / 2, by = padT + plotH - h, r = Math.min(4, barW / 2, h);
          return (
            <g key={d.label}>
              {h > 0 && <path className={`fch-col${hover?.i === i || selected === d.label ? " hot" : ""}${selected && selected !== d.label ? " dim" : ""}`}
                d={`M${bx},${by + h} V${by + r} Q${bx},${by} ${bx + r},${by} H${bx + barW - r} Q${bx + barW},${by} ${bx + barW},${by + r} V${by + h} Z`} />}
              {h > 0 && <text x={bx + barW / 2} y={by - 5} className="fch-val" textAnchor="middle">{format(d.value)}</text>}
              <text x={bx + barW / 2} y={H - 9} className="fch-tick" textAnchor="middle">{d.label}</text>
              <rect x={padL + i * step} y={padT} width={step} height={plotH} fill="transparent"
                style={onSelect ? { cursor: "pointer" } : undefined} onClick={onSelect ? () => onSelect(d.label) : undefined}
                onMouseMove={e => {
                  const box = e.currentTarget.ownerSVGElement.getBoundingClientRect();
                  setHover({ i, x: ((bx + barW / 2) / W) * box.width, y: (by / H) * box.height, content: tip(d) });
                }} />
            </g>
          );
        })}
      </svg>
      <Tip tip={hover} />
    </div>
  );
}

// ── Donut with a legend naming every slice ──
export function Donut({ data, centerLabel, format = n => n.toLocaleString(), onSelect, selected }) {
  const [active, setActive] = useState(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return null;
  const R = 70, r = 46, C = 90, gap = data.length > 1 ? 0.025 : 0;
  let a0 = -Math.PI / 2;
  const pt = (rad, ang) => `${C + rad * Math.cos(ang)},${C + rad * Math.sin(ang)}`;
  const arcs = data.map((d, i) => {
    const sweep = (d.value / total) * Math.PI * 2, s = a0 + gap / 2, e = a0 + sweep - gap / 2;
    a0 += sweep;
    const large = e - s > Math.PI ? 1 : 0;
    return { d, i, path: `M${pt(R, s)} A${R},${R} 0 ${large} 1 ${pt(R, e)} L${pt(r, e)} A${r},${r} 0 ${large} 0 ${pt(r, s)} Z` };
  });
  const sel = selected ? data.findIndex(d => d.label === selected) : -1;
  const focus = active ?? (sel >= 0 ? sel : null);
  const shown = focus === null ? null : data[focus];
  return (
    <div className="fch-donut">
      <svg viewBox="0 0 180 180" className="fch-donut-svg" role="img" aria-label={data.map(d => `${d.label} ${d.value}`).join(", ")} onMouseLeave={() => setActive(null)}>
        {arcs.map(({ d, i, path }) => (
          <path key={d.label} d={path} fill={SERIES[i]} className={`fch-slice${focus !== null && focus !== i ? " dim" : ""}`} onMouseEnter={() => setActive(i)}
            style={onSelect ? { cursor: "pointer" } : undefined} onClick={onSelect ? () => onSelect(d.label) : undefined}>
            <title>{`${d.label}: ${format(d.value)} (${Math.round(d.value / total * 100)}%)`}</title>
          </path>
        ))}
        <text x={C} y={C - 2} textAnchor="middle" className="fch-donut-num">{compact(shown ? shown.value : total)}</text>
        <text x={C} y={C + 15} textAnchor="middle" className="fch-donut-cap">{shown ? shown.label : centerLabel}</text>
      </svg>
      <ul className="fch-donut-legend">
        {data.map((d, i) => (
          <li key={d.label} className={`${focus === i ? "on" : ""}${onSelect ? " clickable" : ""}`} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
            onClick={onSelect ? () => onSelect(d.label) : undefined}>
            <i style={{ background: SERIES[i] }} />
            <span className="n">{d.label}</span>
            <span className="v">{format(d.value)}</span>
            <span className="p">{Math.round(d.value / total * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
