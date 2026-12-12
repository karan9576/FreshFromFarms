'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

const H = 220;
const PAD = { top: 16, right: 8, bottom: 28, left: 44 };

// Round the axis max up to a clean value and split into 4 ticks
const niceMax = (v) => {
  if (v <= 0) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
};

/**
 * Single-series column chart (no legend: the card title names the series).
 * data: [{ key, label, value }]
 */
export default function ColumnChart({ data, formatValue, formatTick, ariaLabel }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { max, ticks } = useMemo(() => {
    const m = niceMax(Math.max(0, ...data.map((d) => d.value)));
    return { max: m, ticks: [0, m / 4, m / 2, (3 * m) / 4, m] };
  }, [data]);

  const plotW = width - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const band = plotW / Math.max(1, data.length);
  const barW = Math.max(2, Math.min(24, band - 2)); // capped, 2px air between touching bars
  const y = (v) => PAD.top + plotH - (v / max) * plotH;
  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor(plotW / 64)));
  const peak = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0);
  const hasData = data.some((d) => d.value > 0);

  const barPath = (x, top, w, bottom) => {
    const h = bottom - top;
    if (h <= 0) return '';
    const r = Math.min(4, w / 2, h);
    return `M${x},${bottom} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${bottom} Z`;
  };

  return (
    <div className="adm-chart" ref={wrapRef}>
      <svg width={width} height={H} role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'adm-axis' : 'adm-grid'} />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="adm-tick">{formatTick(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = PAD.left + i * band + (band - barW) / 2;
          return (
            <g key={d.key}>
              <path d={barPath(x, y(d.value), barW, y(0))} className={`adm-bar ${hover === i ? 'is-hover' : ''}`} />
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="adm-tick">{d.label}</text>
              )}
              {/* hit target: the whole band, taller than the mark */}
              <rect
                x={PAD.left + i * band}
                y={PAD.top}
                width={band}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
            </g>
          );
        })}
        {hasData && data[peak] && hover === null && (
          <text
            x={PAD.left + peak * band + band / 2}
            y={y(data[peak].value) - 6}
            textAnchor="middle"
            className="adm-peak"
          >
            {formatValue(data[peak].value)}
          </text>
        )}
      </svg>
      {hover !== null && data[hover] && (
        <div
          className="adm-tooltip"
          style={{
            left: Math.min(width - 150, Math.max(0, PAD.left + hover * band + band / 2 - 70)),
            top: Math.max(0, y(data[hover].value) - 58),
          }}
        >
          <span>{data[hover].label}</span>
          <strong>{formatValue(data[hover].value)}</strong>
        </div>
      )}
      {!hasData && <p className="adm-chart-empty">No activity in this period yet.</p>}
    </div>
  );
}
