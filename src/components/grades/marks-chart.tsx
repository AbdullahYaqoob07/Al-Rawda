"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { Table2 } from "@/components/ui/icons";
import { round } from "@/lib/grades";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface TrendPoint {
  week: number;
  arabic: number | null;
  quran: number | null;
}

const SERIES: { key: Track; label: string; color: string }[] = [
  { key: "arabic", label: "Arabic", color: "var(--series-arabic)" },
  { key: "quran", label: "Qur’an", color: "var(--series-quran)" },
];

const H = 248;
const PAD = { top: 18, right: 64, bottom: 34, left: 46 };

function useWidth<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [w, setW] = React.useState(0);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Running subject grade after each week. One y-axis (percent), weeks on x. */
export function MarksChart({ data, show, totalWeeks }: { data: TrendPoint[]; show: Track[]; totalWeeks: number }) {
  const { t: translate } = useTranslation();
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = React.useState<number | null>(null);
  const [table, setTable] = React.useState(false);
  const series = SERIES.filter((s) => show.includes(s.key)).map((s) => ({ ...s, label: translate(s.label) }));

  const values = data.flatMap((d) => series.map((s) => d[s.key])).filter((v): v is number => v !== null);
  const lo = Math.min(50, values.length ? Math.floor(Math.min(...values) / 10) * 10 : 50);
  const ticks = Array.from({ length: (100 - lo) / 10 + 1 }, (_, i) => lo + i * 10);
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = H - PAD.top - PAD.bottom;
  const x = (week: number) => PAD.left + (totalWeeks <= 1 ? innerW / 2 : ((week - 1) / (totalWeeks - 1)) * innerW);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (100 - lo)) * innerH;

  const lastPoint = (key: Track) => [...data].reverse().find((d) => d[key] !== null);
  const ends = series.map((s) => ({ s, p: lastPoint(s.key) })).filter((e) => e.p);
  const endsApart = ends.length < 2 || Math.abs(y(ends[0].p![ends[0].s.key]!) - y(ends[1].p![ends[1].s.key]!)) >= 18;
  const weeksWithData = data.filter((d) => series.some((s) => d[s.key] !== null)).map((d) => d.week);

  function onPointer(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left + PAD.left;
    let best: number | null = null;
    let dist = Infinity;
    for (const w of weeksWithData) {
      const d = Math.abs(x(w) - px);
      if (d < dist) {
        dist = d;
        best = w;
      }
    }
    setActive(best);
  }

  function onKey(e: React.KeyboardEvent) {
    if (!weeksWithData.length) return;
    const i = active === null ? -1 : weeksWithData.indexOf(active);
    if (e.key === "ArrowRight") setActive(weeksWithData[Math.min(weeksWithData.length - 1, i + 1)]);
    else if (e.key === "ArrowLeft") setActive(weeksWithData[Math.max(0, i <= 0 ? 0 : i - 1)]);
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  }

  const activePoint = active === null ? undefined : data.find((d) => d.week === active);
  const summary = series
    .map((s) => {
      const p = lastPoint(s.key);
      return p ? translate("{{subject}} {{percent}}% after week {{week}}", { subject: s.label, percent: round(p[s.key]!), week: p.week }) : translate("{{subject}} not graded yet", { subject: s.label });
    })
    .join("; ");

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-4 text-[14px]" aria-label={translate("Legend")}>
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <svg width="18" height="8" aria-hidden="true">
                <line x1="1" y1="4" x2="17" y2="4" stroke={s.color} strokeWidth="2" strokeLinecap="round" />
                <circle cx="9" cy="4" r="3" fill={s.color} />
              </svg>
              {s.label}
            </li>
          ))}
        </ul>
        <button
          type="button"
          aria-pressed={table}
          onClick={() => setTable((t) => !t)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-[14px] font-semibold text-primary transition-colors hover:bg-muted"
        >
          <Table2 className="size-4" aria-hidden="true" /> {table ? translate("Show chart") : translate("Show as table")}
        </button>
      </div>

      {table ? (
        <div className="fade-in relative overflow-x-auto rounded-[14px] border border-border">
          <table className="w-full text-[15px]">
            <caption className="sr-only">{translate("Subject grade after each week")}</caption>
            <thead className="bg-muted/60 text-start text-[13px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">{translate("Week")}</th>
                {series.map((s) => (
                  <th key={s.key} scope="col" className="px-4 py-2.5 font-semibold">{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.week} className="border-t border-border">
                  <th scope="row" className="px-4 py-2.5 text-start font-semibold">{translate("Week")}{" "}{d.week}</th>
                  {series.map((s) => (
                    <td key={s.key} className="px-4 py-2.5 tabular-nums">{d[s.key] === null ? "–" : `${round(d[s.key]!)}%`}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={wrapRef} className="relative" style={{ height: H }}>
          {width > 0 ? (
            <svg
              width={width}
              height={H}
              role="img"
              aria-label={translate("Grade after each week. {{summary}}. Use the left and right arrow keys to read each week.", { summary })}
              tabIndex={0}
              onKeyDown={onKey}
              onBlur={() => setActive(null)}
              className="overflow-visible rounded-[10px] focus-visible:outline-offset-4"
            >
              {/* grid */}
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={PAD.left} x2={PAD.left + innerW} y1={y(t)} y2={y(t)} stroke="#e6dac8" strokeWidth="1" />
                  <text x={PAD.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[12px] tabular-nums">
                    {t}%
                  </text>
                </g>
              ))}
              {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
                <text key={w} x={x(w)} y={H - 10} textAnchor="middle" className={cn("text-[12px]", active === w ? "fill-foreground font-semibold" : "fill-muted-foreground")}>
                  {translate("Week")}{" "}{w}
                </text>
              ))}
              {/* crosshair */}
              {active !== null ? <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + innerH} stroke="#b9a68f" strokeWidth="1" /> : null}
              {/* series */}
              {series.map((s) => {
                const pts = data.filter((d) => d[s.key] !== null);
                if (!pts.length) return null;
                const dPath = pts.map((p, i) => `${i ? "L" : "M"}${x(p.week)},${y(p[s.key]!)}`).join(" ");
                return (
                  <g key={`${s.key}-${show.join()}`}>
                    {pts.length > 1 ? (
                      <path d={dPath} pathLength={1} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="draw-line" />
                    ) : null}
                    {pts.map((p) => (
                      <circle
                        key={p.week}
                        cx={x(p.week)}
                        cy={y(p[s.key]!)}
                        r={active === p.week ? 6 : 4.5}
                        fill={s.color}
                        stroke="var(--card)"
                        strokeWidth="2"
                        className="pop-in"
                        style={{ transformOrigin: `${x(p.week)}px ${y(p[s.key]!)}px`, transition: "r var(--dur-2) var(--ease-out)" }}
                      />
                    ))}
                  </g>
                );
              })}
              {/* end labels, only when they don't collide */}
              {endsApart
                ? ends.map(({ s, p }) => (
                    <text key={s.key} x={x(p!.week) + 10} y={y(p![s.key]!)} dy="0.32em" className="fill-foreground text-[12.5px] font-semibold tabular-nums">
                      {round(p![s.key]!)}%
                    </text>
                  ))
                : null}
              {/* hit area */}
              <rect
                x={PAD.left - 16}
                y={PAD.top}
                width={innerW + 32}
                height={innerH}
                fill="transparent"
                onPointerMove={onPointer}
                onPointerLeave={() => setActive(null)}
              />
            </svg>
          ) : null}
          {activePoint && width > 0 ? (
            <div
              role="status"
              className="pointer-events-none absolute z-10 min-w-[150px] rounded-[12px] border border-border bg-card px-3.5 py-2.5 text-[13.5px] shadow-[0_12px_28px_-16px_rgba(73,35,16,0.5)]"
              style={{
                left: Math.min(Math.max(x(activePoint.week) - 75, 0), width - 160),
                top: 0,
              }}
            >
              <p className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">{translate("After week {{week}}", { week: activePoint.week })}</p>
              {series.map((s) => (
                <p key={s.key} className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <svg width="14" height="4" aria-hidden="true">
                      <line x1="1" y1="2" x2="13" y2="2" stroke={s.color} strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    {s.label}
                  </span>
                  <strong className="tabular-nums text-foreground">{activePoint[s.key] === null ? "–" : `${round(activePoint[s.key]!)}%`}</strong>
                </p>
              ))}
            </div>
          ) : null}
        </div>
      )}
      <figcaption className="text-[13px] text-muted-foreground">
        {translate("Each point is the subject grade including every mark up to the end of that week.")}
      </figcaption>
    </figure>
  );
}
