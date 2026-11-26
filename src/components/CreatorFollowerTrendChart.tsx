import { useId } from 'react';
import { formatNumber } from '@/data';

export interface FollowerTrendPoint {
  recordedAt: string;
  followers: number;
}

interface Props {
  points: FollowerTrendPoint[];
  trackingStartedAt: string;
}

const width = 640;
const height = 176;
const left = 42;
const right = 12;
const top = 14;
const bottom = 32;

function shortDate(value: string) {
  return new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export default function CreatorFollowerTrendChart({ points, trackingStartedAt }: Props) {
  const gradientId = `followers-area-${useId().replace(/:/g, '')}`;
  const sorted = [...points].sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const hasDayOfHistory = first && last && Date.parse(last.recordedAt) - Date.parse(first.recordedAt) >= 24 * 60 * 60 * 1000;

  if (!hasDayOfHistory || sorted.length < 2) {
    const start = new Date(trackingStartedAt);
    const date = Number.isFinite(start.getTime()) ? start.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'récemment';
    return (
      <div className="flex min-h-36 flex-col justify-center rounded-xl border border-dashed border-white/[.08] bg-white/[.015] px-4 py-5 text-center">
        <p className="text-sm font-medium text-ink-100">Collecte de l’historique démarrée</p>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-5 text-ink-400">
          Le suivi réel a commencé le {date}. L’évolution apparaîtra après au moins 24 heures de données.
        </p>
      </div>
    );
  }

  const values = sorted.map(point => point.followers);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const timeRange = Math.max(1, Date.parse(last.recordedAt) - Date.parse(first.recordedAt));
  const yRange = max - min;
  const coords = sorted.map(point => ({
    x: left + ((Date.parse(point.recordedAt) - Date.parse(first.recordedAt)) / timeRange) * plotWidth,
    y: yRange === 0 ? top + plotHeight / 2 : top + (1 - (point.followers - min) / yRange) * plotHeight,
  }));
  const line = coords.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
  const area = `${line} L${coords[coords.length - 1].x.toFixed(2)},${(top + plotHeight).toFixed(2)} L${coords[0].x.toFixed(2)},${(top + plotHeight).toFixed(2)} Z`;
  const ticks = [0, 0.5, 1];

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Évolution réelle des abonnés : ${formatNumber(first.followers)} au ${shortDate(first.recordedAt)} et ${formatNumber(last.followers)} au ${shortDate(last.recordedAt)}.`}
        className="h-40 w-full overflow-visible"
      >
        <title>Évolution réelle du nombre d’abonnés</title>
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#00d4ff" stopOpacity=".25" />
            <stop offset="100%" stopColor="#00d4ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((tick, index) => {
          const y = top + tick * plotHeight;
          const value = max - tick * yRange;
          return (
            <g key={index}>
              <line x1={left} x2={width - right} y1={y} y2={y} stroke="rgba(255,255,255,.08)" strokeDasharray={index === 2 ? undefined : '3 5'} />
              <text x={left - 8} y={y + 3} textAnchor="end" fill="rgba(203,213,225,.62)" fontSize="10">{formatNumber(value)}</text>
            </g>
          );
        })}
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="#00d4ff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <circle cx={coords[coords.length - 1].x} cy={coords[coords.length - 1].y} r="4" fill="#00d4ff" stroke="#08101c" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <text x={left} y={height - 7} fill="rgba(203,213,225,.62)" fontSize="10">{shortDate(first.recordedAt)}</text>
        <text x={width - right} y={height - 7} textAnchor="end" fill="rgba(203,213,225,.62)" fontSize="10">{shortDate(last.recordedAt)}</text>
      </svg>
      <p className="mt-1 text-[10px] text-ink-500">Comptes abonnés actifs · évolution suivie depuis le {new Date(trackingStartedAt).toLocaleDateString('fr-FR')}</p>
    </div>
  );
}
