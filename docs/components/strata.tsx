/**
 * Strata: stepped bands in the Stoq purple scale. Used as the page banner fallback and as hero
 * texture. `seed` shifts the staircase so every section reads a little different.
 */
const TONES = ['#2a1655', '#3a1f6e', '#4a2a86', '#5b2fa8', '#7a37d6', '#9945FF', '#b57cff', '#c9a2ff'];

export function StrataBand({ className = '', seed = 0, rows = 7, flip = false }: { className?: string; seed?: number; rows?: number; flip?: boolean }) {
  const w = 600;
  const h = 200;
  const rh = h / rows;
  const bars = Array.from({ length: rows }, (_, i) => {
    const k = (i + seed) % rows;
    const len = 90 + ((k * 7 + seed * 3) % rows) * (w - 140) / rows + (i * 11) % 40;
    return { y: i * rh + 2, len: Math.min(w - 20, len), tone: TONES[(i + seed) % TONES.length] };
  });
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden className={className} style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      {bars.map((b, i) => (
        <rect key={i} className="strata-step" style={{ animationDelay: `${i * 70}ms` }} x={w - b.len} y={b.y} width={b.len} height={rh - 5} rx={(rh - 5) / 2} fill={b.tone} fillOpacity={0.5 + (i / rows) * 0.45} />
      ))}
    </svg>
  );
}

/** Terraced depth, bids on the left and asks on the right, the app's own Strata motif. */
export function StrataDepth({ className = '', height = 96 }: { className?: string; height?: number }) {
  const STEPS = 9;
  const w = 360, h = 120;
  const side = (level: number, left: boolean) => {
    const half = w / 2 - 6;
    const sw = half / STEPS;
    const pts: string[] = [];
    for (let i = 0; i < STEPS; i++) {
      const k = left ? STEPS - i : i + 1;
      const y = h - h * (0.16 + 0.084 * k) * (0.5 + level * 0.25);
      const x0 = left ? i * sw : w / 2 + 6 + i * sw;
      pts.push(`${x0.toFixed(1)},${y.toFixed(1)} ${(x0 + sw).toFixed(1)},${y.toFixed(1)}`);
    }
    const start = left ? `0,${h}` : `${(w / 2 + 6).toFixed(1)},${h}`;
    const end = left ? `${(w / 2 - 6).toFixed(1)},${h}` : `${w},${h}`;
    return { fill: `${start} ${pts.join(' ')} ${end}`, edge: pts.join(' ') };
  };
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" width="100%" height={height} aria-hidden className={className}>
      {[2, 1, 0].map((lv, idx) => (
        <g key={lv}>
          {[true, false].map((left) => {
            const s = side(lv, left);
            const tone = left ? ['#3a1f6e', '#5b2fa8', '#9945FF'][idx] : ['#2f1a57', '#4a2a86', '#b892f0'][idx];
            return (
              <g key={String(left)}>
                <polygon points={s.fill} fill={tone} fillOpacity={idx === 2 ? 0.92 : 0.85} />
                {idx === 0 && <polyline points={s.edge} fill="none" stroke="#C9A2FF" strokeOpacity="0.7" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />}
              </g>
            );
          })}
        </g>
      ))}
      <line x1={w / 2} y1="6" x2={w / 2} y2={h} stroke="#C9A2FF" strokeOpacity="0.45" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
