import { formatPeople, formatPopulation, type createRankingFrame } from './ranking';

interface RankingChartProps {
  frame: ReturnType<typeof createRankingFrame>;
  visibleCount: number;
  scaleMax: number;
}

export function RankingChart({ frame, visibleCount, scaleMax }: RankingChartProps) {
  const pitch = Math.min(53, 382 / visibleCount);
  return (
    <g role="list" aria-label="Population ranking">
      {frame.rows.map(row => {
        const y = 173 + row.lane * pitch;
        return (
          <g key={row.id} role="listitem" aria-label={`${row.rank}. ${row.name}: ${formatPeople(row.value)}`}
            data-country={row.id} transform={`translate(0 ${y})`}>
            <title>{row.name}: {formatPeople(row.value)}</title>
            <text className="chart-rank" x="30" y="12">{String(row.rank).padStart(2, '0')}</text>
            <text className="chart-country" x="56" y="12">{row.name}</text>
            <text className="chart-value" x="330" y="12" textAnchor="end">{formatPopulation(row.value)}</text>
            <rect className="chart-track" x="56" y="18" width="274" height="6" rx="3" />
            <rect className="chart-bar" x="56" y="18"
              width={scaleMax ? 274 * row.value / scaleMax : 0} height="6" rx="3" />
          </g>
        );
      })}
      {!frame.rows.length && <text className="chart-country" x="30" y="185">No estimates at this position</text>}
    </g>
  );
}
