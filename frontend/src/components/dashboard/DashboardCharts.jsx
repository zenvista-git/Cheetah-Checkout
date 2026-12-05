import { useEffect, useState } from 'react';
import { BarChart2, FileDown, Info, LineChart, TrendingDown, TrendingUp } from 'lucide-react';

function AnimatedNumber({ target, duration = 850 }) {
  const raw = String(target ?? '');
  const hasRupee = raw.includes('₹');
  const numeric = parseFloat(raw.replace(/[^\d.]/g, '')) || 0;
  const decimals = raw.includes('.') ? (raw.split('.')[1]?.replace(/\D/g, '').length || 0) : 0;

  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(numeric * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [numeric, duration]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-IN');

  return <>{hasRupee ? `₹${formatted}` : formatted}</>;
}

function buildSmoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const cx = (x0 + x1) / 2;
    d += ` C ${cx.toFixed(1)} ${y0.toFixed(1)}, ${cx.toFixed(1)} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

function toCoordinates(values, width, height, padTop, padBottom, maxVal, minVal = 0) {
  const usableH = height - padTop - padBottom;
  const max = maxVal ?? Math.max(...values, 1);
  const span = Math.max(1, max - minVal);
  return values.map((v, i) => {
    const x = values.length === 1 ? width / 2 : (i / (values.length - 1)) * width;
    const clamped = Math.max(minVal, Math.min(max, v));
    const y = padTop + usableH - ((clamped - minVal) / span) * usableH;
    return [x, y];
  });
}

const PAYMENT_COLOR_MAP = {
  UPI: '#10B981',
  Card: '#2563EB',
  'Net Banking': '#F59E0B',
};

export function TopKpiRow({ analytics, avgCheckoutLatency }) {
  const [sparkHover, setSparkHover] = useState({ card: null, idx: null });

  const kpiCards = [
    {
      title: 'Average Order Value',
      value: analytics.aov.value,
      prefix: '₹',
      delta: analytics.aov.delta,
      positive: analytics.aov.positive,
      sub: `vs prev ${analytics.prevLabel}`,
      series: analytics.aov.current,
      color: '#0284C7',
    },
    {
      title: 'Total Orders',
      value: analytics.totalOrders.value,
      prefix: '',
      delta: analytics.totalOrders.delta,
      positive: analytics.totalOrders.positive,
      sub: '1-click verified orders',
      series: analytics.totalOrders.series,
      color: '#0EA5E9',
    },
    {
      title: 'Revenue per Visitor',
      value: analytics.rpv.value,
      prefix: '₹',
      delta: analytics.rpv.delta,
      positive: analytics.rpv.positive,
      sub: `Avg session: ${analytics.avgSession} (${avgCheckoutLatency})`,
      series: analytics.rpv.current,
      color: analytics.rpv.positive ? '#10B981' : '#E11D48',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 lg:gap-6">
      {/* 1. Signature Espresso Featured Net Sales Card */}
      <article className="dash-card-in relative overflow-hidden rounded-[1.5rem] bg-[#2B1600] p-6 text-[#FCF9F2] shadow-[0_1rem_2.5rem_-0.75rem_rgba(43,22,0,0.28)] transition-all duration-300 hover:-translate-y-1">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-25 blur-xl"
          style={{ background: 'radial-gradient(circle, #CFB37F, transparent 70%)' }}
        />
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#CFB37F]">
          <span>Net Sales</span>
          <span className="rounded-full bg-[#CFB37F]/15 px-2.5 py-0.5 text-[0.6875rem] border border-[#CFB37F]/30">
            {analytics.currLegend}
          </span>
        </div>

        <div className="mt-4 flex items-baseline gap-2.5">
          <span className="font-arch text-3xl sm:text-[2.125rem] font-black tracking-tight text-white">
            <AnimatedNumber target={analytics.netSales.value} />
          </span>
          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-300">
            +{analytics.netSales.delta}
            <TrendingUp className="h-3 w-3" />
          </span>
        </div>

        <p className="mt-2 text-xs text-[#FCF9F2]/65">
          Previous period: <strong className="font-mono text-[#CFB37F]">{analytics.netSales.previous}</strong>
        </p>

        {/* Mini Spark Bars growing 0 -> N */}
        <div className="mt-4 flex h-9 items-end gap-1.5">
          {analytics.netSales.current.map((v, i) => {
            const pct = Math.max(18, Math.round((v / analytics.netSales.maxY) * 100));
            return (
              <div
                key={i}
                style={{ height: `${pct}%`, animationDelay: `${i * 65}ms` }}
                title={`Day ${i + 1}: ₹${v.toLocaleString('en-IN')}`}
                className="dash-bar-rise flex-1 rounded-t-sm bg-gradient-to-t from-[#A76F2E] to-[#CFB37F] opacity-90 transition-transform hover:scale-y-110"
              />
            );
          })}
        </div>
      </article>

      {/* 2-4. Spacious KPI Cards with 0->N Count-Up + Interactive Sparkline Hover */}
      {kpiCards.map((card) => {
        const w = 180;
        const h = 42;
        const minV = Math.min(...card.series) * 0.9;
        const maxV = Math.max(...card.series) * 1.06;
        const pts = toCoordinates(card.series, w, h, 4, 4, maxV, minV);
        const line = buildSmoothPath(pts);
        const area = `${line} L ${w} ${h - 4} L 0 ${h - 4} Z`;
        const gId = `kpiGrad-${card.title.replace(/[^a-zA-Z0-9]/g, '')}`;
        const activeIdx = sparkHover.card === card.title ? sparkHover.idx : null;

        return (
          <article
            key={card.title}
            className="dash-card-in relative flex flex-col justify-between rounded-[1.5rem] border border-[#2B1600]/10 bg-white p-6 shadow-[0_0.625rem_1.875rem_-0.75rem_rgba(43,22,0,0.06)] transition-all duration-300 hover:-translate-y-1 hover:border-[#CFB37F] hover:shadow-[0_1rem_2.5rem_-0.75rem_rgba(43,22,0,0.12)]"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#2B1600]/60">
                <span>{card.title}</span>
                {activeIdx !== null ? (
                  <span className="rounded-md bg-[#2B1600] px-2 py-0.5 font-mono text-[0.6875rem] font-bold text-[#CFB37F]">
                    {card.prefix}
                    {card.series[activeIdx].toLocaleString('en-IN')}
                  </span>
                ) : (
                  <Info className="h-3.5 w-3.5 text-[#2B1600]/30" />
                )}
              </div>

              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="font-arch text-3xl font-black text-[#2B1600]">
                  <AnimatedNumber target={card.value} />
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${
                    card.positive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {card.delta}
                  {card.positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                </span>
              </div>

              <p className="mt-1.5 text-xs text-[#2B1600]/55">{card.sub}</p>
            </div>

            <div className="relative mt-4" onMouseLeave={() => setSparkHover({ card: null, idx: null })}>
              <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11 overflow-visible">
                <defs>
                  <linearGradient id={gId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={card.color} stopOpacity="0.24" />
                    <stop offset="100%" stopColor={card.color} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <g className="dash-bar-rise">
                  <path d={area} fill={`url(#${gId})`} />
                  <path d={line} fill="none" stroke={card.color} strokeWidth="2.2" className="dash-draw-line" />
                </g>

                {pts.map(([cx, cy], idx) => {
                  const bandW = w / card.series.length;
                  const bandX = (idx / card.series.length) * w;
                  const isH = activeIdx === idx;
                  return (
                    <g key={idx} onMouseEnter={() => setSparkHover({ card: card.title, idx })} className="cursor-pointer">
                      <rect x={bandX} y="0" width={bandW} height={h} fill="transparent" />
                      {isH && (
                        <>
                          <line x1={cx} y1="0" x2={cx} y2={h} stroke={card.color} strokeOpacity="0.4" strokeDasharray="2 2" />
                          <circle cx={cx} cy={cy} r="3.75" fill="#2B1600" stroke="#FFFFFF" strokeWidth="1.5" />
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function formatYAxisTick(val) {
  const num = Math.round(Number(val || 0));
  if (num <= 0) return '₹0';
  if (num >= 100000) {
    const l = num / 100000;
    return `₹${Number.isInteger(l) ? l : l.toFixed(1)}L`;
  }
  if (num >= 1000) {
    const k = num / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return `₹${num.toLocaleString('en-IN')}`;
}

function computeChartMaxY(values = [], suggestedMaxY = 0) {
  const peak = Math.max(0, ...values.map((v) => Number(v || 0)));
  if (peak <= 0) return Math.max(1000, Number(suggestedMaxY || 1000));
  const padded = peak * 1.2;
  const mag = Math.pow(10, Math.floor(Math.log10(padded)));
  const norm = padded / mag;
  let mult = 10;
  if (norm <= 1.2) mult = 1.2;
  else if (norm <= 1.6) mult = 1.6;
  else if (norm <= 2) mult = 2;
  else if (norm <= 3) mult = 3;
  else if (norm <= 4) mult = 4;
  else if (norm <= 5) mult = 5;
  else if (norm <= 6) mult = 6;
  else if (norm <= 8) mult = 8;
  return Math.max(100, Math.ceil((mult * mag) / 4) * 4);
}

/* Wide Net Sales Velocity Card: 0->N Draw/Rise + Smooth Column Crosshair Tooltip */
export function NetSalesCard({ data, currLegend, prevLabel }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const [chartMode, setChartMode] = useState('line'); // 'line' | 'bar'
  const w = 680;
  const h = 235;
  const padL = 52;
  const padR = 20;
  const innerW = w - padL - padR;

  const currSeries = Array.isArray(data?.current) && data.current.length ? data.current : [0];
  const prevSeries = Array.isArray(data?.prev) && data.prev.length ? data.prev : currSeries.map(() => 0);
  const chartMaxY = computeChartMaxY([...currSeries, ...prevSeries], data?.maxY);

  const currPts = toCoordinates(currSeries, innerW, h, 18, 28, chartMaxY).map(([x, y]) => [x + padL, y]);
  const prevPts = toCoordinates(prevSeries, innerW, h, 18, 28, chartMaxY).map(([x, y]) => [x + padL, y]);

  const currLine = buildSmoothPath(currPts);
  const prevLine = buildSmoothPath(prevPts);
  const baselineY = h - 28;
  const currArea = `${currLine} L ${(padL + innerW).toFixed(1)} ${baselineY.toFixed(1)} L ${padL} ${baselineY.toFixed(1)} Z`;

  const yTicks = [
    chartMaxY,
    Math.round(chartMaxY * 0.75),
    Math.round(chartMaxY * 0.5),
    Math.round(chartMaxY * 0.25),
    0,
  ];
  const pointDates = data?.dates?.length === currSeries.length
    ? data.dates
    : currSeries.map((_, i) => `Bucket ${i + 1}`);

  const tooltipLeftPct =
    hoverIdx !== null ? Math.min(76, Math.max(10, (hoverIdx / Math.max(1, currSeries.length - 1)) * 84 + 8)) : 0;

  return (
    <article className="dash-card-in flex flex-col justify-between rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 sm:p-7 shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] transition-all duration-300 hover:border-[#0EA5E9]/45 hover:shadow-[0_1.25rem_3rem_-0.75rem_rgba(43,22,0,0.1)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-arch text-xl font-black text-[#2B1600]">Net Sales Velocity</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200/70">
              +{data.delta}
              <TrendingUp className="h-3 w-3" />
            </span>
          </div>
          <p className="mt-1 text-xs text-[#2B1600]/60">
            Hover across days for exact current vs previous telemetry ({data.previous})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-4 text-xs font-semibold text-[#2B1600]/70">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" />
              {currLegend}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              {prevLabel}
            </span>
          </div>

          <div className="inline-flex items-center rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] p-1">
            <button
              type="button"
              onClick={() => setChartMode('line')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                chartMode === 'line'
                  ? 'bg-[#2B1600] text-[#CFB37F] shadow-xs'
                  : 'text-[#2B1600]/55 hover:text-[#2B1600]'
              }`}
            >
              <LineChart className="h-3.5 w-3.5" />
              <span>Line</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode('bar')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                chartMode === 'bar'
                  ? 'bg-[#2B1600] text-[#CFB37F] shadow-xs'
                  : 'text-[#2B1600]/55 hover:text-[#2B1600]'
              }`}
            >
              <BarChart2 className="h-3.5 w-3.5" />
              <span>Bars</span>
            </button>
          </div>
        </div>
      </div>

      <div className="relative mt-6" onMouseLeave={() => setHoverIdx(null)}>
        {chartMode === 'line' ? (
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-hidden">
            <defs>
              <linearGradient id="netSalesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.28" />
                <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.07" />
                <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.0" />
              </linearGradient>
              <clipPath id="netSalesPlotClip">
                <rect x={padL - 4} y={14} width={innerW + 8} height={baselineY - 14 + 4} />
              </clipPath>
            </defs>

            {yTicks.map((tick) => {
              const y = 18 + (baselineY - 18) - (tick / chartMaxY) * (baselineY - 18);
              return (
                <g key={tick}>
                  <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#CBD5E1" strokeOpacity="0.55" strokeDasharray="4 4" />
                  <text x={padL - 8} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                    {formatYAxisTick(tick)}
                  </text>
                </g>
              );
            })}

            {hoverIdx !== null && (
              <line
                x1={currPts[hoverIdx][0]}
                y1={18}
                x2={currPts[hoverIdx][0]}
                y2={baselineY}
                stroke="#0284C7"
                strokeOpacity="0.55"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            )}

            {/* Animated 0 -> N Rise & Draw */}
            <g className="dash-bar-rise" clipPath="url(#netSalesPlotClip)">
              <path d={prevLine} fill="none" stroke="#CBD5E1" strokeWidth="2" />
              <path d={currArea} fill="url(#netSalesAreaGrad)" />
              <path d={currLine} fill="none" stroke="#0284C7" strokeWidth="2.8" className="dash-draw-line" />
            </g>

            {/* Full-Column Hover Bands + Crisp Indicator Dots */}
            {currPts.map(([cx, cy], idx) => {
              const segW = innerW / currSeries.length;
              const bandX = padL + idx * segW;
              const [px, py] = prevPts[idx];
              const isH = hoverIdx === idx;
              return (
                <g key={idx} onMouseEnter={() => setHoverIdx(idx)} className="cursor-pointer">
                  <rect x={bandX} y="10" width={segW} height={h - 34} fill="transparent" />
                  {isH && (
                    <circle cx={px} cy={py} r="4" fill="#94A3B8" stroke="#FFFFFF" strokeWidth="1.5" />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isH ? '6' : '3'}
                    className="transition-all duration-150"
                    fill={isH ? '#2B1600' : '#0284C7'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              );
            })}

            {pointDates.map((lbl, idx) => {
              const x = currPts.length === 1 ? padL + innerW / 2 : padL + (idx / (currPts.length - 1)) * innerW;
              const anchor = idx === 0 ? 'start' : idx === pointDates.length - 1 ? 'end' : 'middle';
              return (
                <text key={`${lbl}-${idx}`} x={x} y={h - 6} textAnchor={anchor} className="fill-slate-400 text-[10px] font-mono">
                  {lbl}
                </text>
              );
            })}
          </svg>
        ) : (
          <div className="pt-2">
            <div className="flex h-[13.5rem] items-end justify-between gap-2 sm:gap-4 border-b border-slate-200 px-2 pb-1">
              {currSeries.map((val, idx) => {
                const prevVal = prevSeries[idx] || 0;
                const currPct = val > 0 ? Math.max(4, Math.min(100, (val / chartMaxY) * 100)) : 2;
                const prevPct = prevVal > 0 ? Math.max(4, Math.min(100, (prevVal / chartMaxY) * 100)) : 2;
                const isHov = hoverIdx === idx;
                return (
                  <div
                    key={idx}
                    onMouseEnter={() => setHoverIdx(idx)}
                    className={`group flex h-full flex-1 cursor-pointer items-end justify-center gap-1.5 rounded-t-xl px-1 transition-colors ${
                      isHov ? 'bg-sky-50/70' : ''
                    }`}
                  >
                    <div
                      style={{ height: `${prevPct}%`, animationDelay: `${idx * 65}ms` }}
                      className="dash-bar-rise w-3 sm:w-4 rounded-t-lg bg-slate-200 transition-all duration-200 group-hover:bg-slate-300"
                    />
                    <div
                      style={{ height: `${currPct}%`, animationDelay: `${idx * 65 + 40}ms` }}
                      className={`dash-bar-rise w-4 sm:w-5 rounded-t-lg bg-gradient-to-t from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] transition-all duration-200 ${
                        isHov ? 'brightness-110 shadow-[0_0_1rem_rgba(14,165,233,0.45)]' : ''
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2.5 flex items-center justify-between px-2 text-xs font-mono text-slate-400">
              {pointDates.map((lbl, idx) => (
                <span key={`${lbl}-${idx}`} className="text-center flex-1">{lbl}</span>
              ))}
            </div>
          </div>
        )}

        {/* Smooth Floating Data Tooltip */}
        {hoverIdx !== null && (
          <div
            style={{ left: `${tooltipLeftPct}%` }}
            className="pointer-events-none absolute -top-2 z-20 -translate-x-1/2 rounded-2xl border border-[#CFB37F]/70 bg-[#2B1600]/95 px-3.5 py-2 text-xs text-white shadow-xl backdrop-blur-md transition-all duration-150 ease-out whitespace-nowrap"
          >
            <p className="font-mono text-[0.6875rem] font-bold text-[#CFB37F]">{pointDates[hoverIdx]}</p>
            <div className="mt-1 flex items-center gap-3 font-mono">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                ₹{Number(currSeries[hoverIdx] || 0).toLocaleString('en-IN')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-white/65">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                ₹{Number(prevSeries[hoverIdx] || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

/* FlexyPe-style Stepped Funnel Area + Interactive Stage Hover Tooltips + 0->N Animation */
export function ConversionFunnelCard({ funnel, onExport }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const w = 600;
  const h = 112;
  const maxCount = Math.max(...funnel.map((s) => s.count), 1);

  const pts = funnel.map((s, idx) => {
    const x = (idx / (funnel.length - 1)) * w;
    const y = 10 + (h - 16) * (1 - s.count / maxCount);
    return [x, y];
  });
  const line = buildSmoothPath(pts);
  const area = `${line} L ${w} ${h} L 0 ${h} Z`;

  return (
    <article className="dash-card-in flex flex-col justify-between rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 sm:p-7 shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] transition-all duration-300 hover:border-teal-400/60 hover:shadow-[0_1.25rem_3rem_-0.75rem_rgba(43,22,0,0.1)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-arch text-xl font-black text-[#2B1600]">Sales Conversion Funnel</h2>
          <p className="mt-0.5 text-xs text-[#2B1600]/60">
            Hover any stage to inspect shopper retention &amp; step drop-off
          </p>
        </div>
        <button
          type="button"
          onClick={onExport}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#2B1600] transition-all hover:-translate-y-0.5 hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F]"
        >
          <FileDown className="h-3.5 w-3.5" />
          <span>Get report</span>
        </button>
      </div>

      {/* Stage Counters (0 -> N animated) */}
      <div className="mt-5 grid grid-cols-3 sm:grid-cols-6 gap-3">
        {funnel.map((item, idx) => {
          const isH = hoveredIdx === idx;
          return (
            <div
              key={item.stage}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`cursor-pointer rounded-xl p-2 transition-all duration-200 ${
                isH ? 'bg-teal-50/80 ring-1 ring-teal-300 -translate-y-0.5' : ''
              }`}
            >
              <p className="text-[0.6875rem] font-semibold text-[#2B1600]/60">{item.stage}</p>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-arch text-xl font-black text-[#2B1600]">
                  <AnimatedNumber target={item.count} duration={750} />
                </span>
                <span className="font-mono text-[0.6875rem] font-bold text-[#0284C7]">{item.pct}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Stepped Area Funnel (0 -> N Bottom-Up Rise) + Stage Hover Bands */}
      <div className="relative mt-4" onMouseLeave={() => setHoveredIdx(null)}>
        <svg viewBox={`0 0 ${w} ${h}`} className="dash-bar-rise w-full h-28 overflow-hidden rounded-2xl">
          <defs>
            <linearGradient id="funnelHorizGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#CCFBF1" />
              <stop offset="22%" stopColor="#99F6E4" />
              <stop offset="48%" stopColor="#5EEAD4" />
              <stop offset="74%" stopColor="#2DD4BF" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
            <clipPath id="funnelAreaClip">
              <path d={area} />
            </clipPath>
          </defs>

          <g clipPath="url(#funnelAreaClip)">
            <rect x="0" y="0" width={w} height={h} fill="url(#funnelHorizGrad)" fillOpacity="0.92" />
            {funnel.map((item, idx) => {
              const bandW = w / funnel.length;
              const isH = hoveredIdx === idx;
              return (
                <rect
                  key={item.stage}
                  x={idx * bandW}
                  y="0"
                  width={bandW}
                  height={h}
                  fill={isH ? '#0284C7' : 'transparent'}
                  fillOpacity={isH ? '0.18' : '0'}
                  className="transition-all duration-150"
                />
              );
            })}
            {[1, 2, 3, 4, 5].map((n) => (
              <line
                key={n}
                x1={(n / 6) * w}
                y1="0"
                x2={(n / 6) * w}
                y2={h}
                stroke="#FFFFFF"
                strokeOpacity="0.65"
                strokeWidth="1.5"
              />
            ))}
          </g>

          <path
            d={line}
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.2"
            strokeDasharray="4 3"
            className="dash-draw-line"
          />

          {/* Interactive hit rectangles */}
          {funnel.map((item, idx) => {
            const bandW = w / funnel.length;
            return (
              <rect
                key={item.stage}
                x={idx * bandW}
                y="0"
                width={bandW}
                height={h}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(idx)}
                className="cursor-pointer"
              />
            );
          })}
        </svg>

        {hoveredIdx !== null && (
          <div
            style={{
              left: `${Math.min(82, Math.max(18, ((hoveredIdx + 0.5) / funnel.length) * 100))}%`,
            }}
            className="pointer-events-none absolute -top-9 z-20 -translate-x-1/2 rounded-xl border border-[#CFB37F]/70 bg-[#2B1600]/95 px-3 py-1.5 text-xs text-white shadow-lg whitespace-nowrap transition-all duration-150"
          >
            <span className="font-bold text-[#CFB37F]">{funnel[hoveredIdx].stage}:</span>{' '}
            <span className="font-mono font-bold">{funnel[hoveredIdx].count} sessions</span>{' '}
            <span className="text-emerald-300 font-mono">({funnel[hoveredIdx].pct})</span>
          </div>
        )}
      </div>
    </article>
  );
}

/* Donut Chart with Smooth Radial 0 -> 100% Sweep Animation & Slice Labels */
export function PaymentDonutCard({ methods, filter, onChangeFilter }) {
  const [hovered, setHovered] = useState(null);
  const [sweep, setSweep] = useState(0);

  const coloredMethods = methods.map((m) => ({
    ...m,
    color: PAYMENT_COLOR_MAP[m.label] || m.color || '#10B981',
  }));
  const filtered =
    filter === 'upi_only' ? coloredMethods.filter((m) => m.label === 'UPI') : coloredMethods;

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 850);
      const eased = 1 - Math.pow(1 - t, 3);
      setSweep(eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [filter, methods]);

  const total = filtered.reduce((sum, m) => sum + m.pct, 0) || 100;
  const r = 54;
  const c = 2 * Math.PI * r;
  let cumulative = 0;

  return (
    <article className="dash-card-in flex h-full flex-col justify-between rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 sm:p-7 shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] transition-all duration-300 hover:border-emerald-400/60 hover:shadow-[0_1.25rem_3rem_-0.75rem_rgba(43,22,0,0.1)]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-arch text-xl font-black text-[#2B1600]">Payment Methods</h2>
          <p className="mt-0.5 text-xs text-[#2B1600]/60">Prepaid &amp; UPI share split</p>
        </div>
        <select
          value={filter}
          onChange={(e) => onChangeFilter(e.target.value)}
          aria-label="Filter payment method"
          className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#2B1600] outline-none focus:border-[#CFB37F]"
        >
          <option value="all">All</option>
          <option value="upi_only">UPI Focus</option>
        </select>
      </div>

      <div className="my-5 flex flex-col items-center gap-6">
        <div className="relative h-44 w-44 shrink-0">
          <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
            {filtered.map((item) => {
              const frac = item.pct / total;
              const dashLen = frac * c * sweep;
              const offset = -cumulative * c * sweep;
              cumulative += frac;
              const isHov = hovered === item.label;

              return (
                <circle
                  key={item.label}
                  cx="72"
                  cy="72"
                  r={r}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={isHov ? '25' : '21'}
                  strokeDasharray={`${dashLen} ${c}`}
                  strokeDashoffset={offset}
                  onMouseEnter={() => setHovered(item.label)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer transition-[stroke-width] duration-200"
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-arch text-2xl font-black text-[#2B1600]">
              {hovered
                ? `${filtered.find((f) => f.label === hovered)?.pct}%`
                : `${filtered[0]?.pct}%`}
            </span>
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-emerald-700">
              {hovered || filtered[0]?.label}
            </span>
          </div>
        </div>

        <div className="w-full space-y-2.5">
          {filtered.map((item) => {
            const isH = hovered === item.label;
            return (
              <div
                key={item.label}
                onMouseEnter={() => setHovered(item.label)}
                onMouseLeave={() => setHovered(null)}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer transition-all ${
                  isH
                    ? 'border-[#2B1600]/25 bg-white shadow-xs -translate-y-0.5'
                    : 'border-[#2B1600]/8 bg-[#FAF8F4]'
                }`}
              >
                <span className="flex items-center gap-2.5 text-[#2B1600]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.label}
                </span>
                <span className="font-mono font-bold text-[#2B1600]">{item.pct}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
}
