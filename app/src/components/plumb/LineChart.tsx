"use client";

/** Small dependency-free line chart. Lines share one y scale. Dashed lines are references. */
export function LineChart({ lines, height = 230, fmtY, fmtX }: {
  lines: { points: { t: number; v: number }[]; className: string; dashed?: boolean; label: string }[];
  height?: number;
  fmtY: (v: number) => string;
  fmtX: (t: number) => string;
}) {
  const all = lines.flatMap((l) => l.points);
  if (all.length < 2) return null;
  const W = 640, H = height, padL = 4, padR = 4, padT = 10, padB = 22;
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  let v0 = Math.min(...all.map((p) => p.v)), v1 = Math.max(...all.map((p) => p.v));
  if (v1 - v0 < 1e-9) { v0 -= 1; v1 += 1; }
  const pad = (v1 - v0) * 0.08; v0 -= pad; v1 += pad;
  const x = (t: number) => padL + ((t - t0) / Math.max(1, t1 - t0)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (v - v0) / (v1 - v0)) * (H - padT - padB);
  const ticks = [v1 - pad, (v0 + v1) / 2, v0 + pad];
  return (
    <div>
      <svg viewBox={"0 0 " + W + " " + H} className="h-auto w-full" role="img" aria-label={lines.map((l) => l.label).join(", ")}>
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} />
            <text x={W - padR} y={y(v) - 4} textAnchor="end" className="fill-faint text-[11px]">{fmtY(v)}</text>
          </g>
        ))}
        {lines.map((l, i) => l.points.length > 1 && (
          <polyline key={i} fill="none" strokeWidth={l.dashed ? 1.5 : 2} strokeDasharray={l.dashed ? "4 4" : undefined} strokeLinejoin="round" strokeLinecap="round" className={l.className}
            points={l.points.map((p) => x(p.t).toFixed(1) + "," + y(p.v).toFixed(1)).join(" ")} />
        ))}
        <text x={padL} y={H - 6} className="fill-faint text-[11px]">{fmtX(t0)}</text>
        <text x={W - padR} y={H - 6} textAnchor="end" className="fill-faint text-[11px]">{fmtX(t1)}</text>
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-dim">
        {lines.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-1.5">
            <svg width="16" height="6" aria-hidden><line x1="0" x2="16" y1="3" y2="3" strokeWidth="2" strokeDasharray={l.dashed ? "3 3" : undefined} className={l.className} /></svg>
            {l.label}
          </span>
        ))}
      </div>
    </div>
  );
}
