'use client';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from 'recharts';
import type { DayPoint } from '@/data/reports';
import { formatDateTR, weekdayTR } from '@/lib/dates';
import { axisTickFormatter, formatTL } from '@/lib/money';
import { CHART, TooltipBox, td, tdRight, th, thRight } from './chart-parts';

function DayTooltip({ active, payload }: TooltipContentProps<TooltipValueType, string | number>) {
  const point = payload?.[0]?.payload as DayPoint | undefined;
  if (!active || !point) return null;
  return (
    <TooltipBox
      title={`${formatDateTR(point.iso)} ${weekdayTR(point.iso)}`}
      rows={[{ label: 'Gider', value: formatTL(point.amount), color: CHART.expense }]}
    />
  );
}

/** Ayın günlerine göre gider grafiği; kesikli çizgi günlük ortalamadır */
export function DailyChart({ data, average, height = 240 }: { data: DayPoint[]; average: number; height?: number }) {
  const max = data.reduce((m, d) => Math.max(m, d.amount), average);
  const tick = axisTickFormatter(max);
  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Günlük gider grafiği">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 4, bottom: 0, left: 0 }} barCategoryGap="18%">
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={{ stroke: CHART.axis }}
            tick={{ fill: CHART.muted, fontSize: 12 }}
            interval={0}
            tickFormatter={(day: number) => (day === 1 || day % 5 === 0 ? String(day) : '')}
          />
          <YAxis
            tickFormatter={(value: number) => tick(value)}
            tickLine={false}
            axisLine={false}
            tick={{ fill: CHART.muted, fontSize: 12 }}
            width={60}
            allowDecimals={false}
          />
          <Tooltip cursor={{ fill: 'rgba(15, 23, 42, 0.05)' }} content={DayTooltip} />
          <Bar dataKey="amount" name="Gider" fill={CHART.expense} radius={[4, 4, 0, 0]} maxBarSize={24} />
          {average > 0 && (
            <ReferenceLine
              y={average}
              stroke={CHART.muted}
              strokeWidth={1.5}
              strokeDasharray="6 4"
              ifOverflow="extendDomain"
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DailyTable({ data }: { data: DayPoint[] }) {
  const rows = data.filter((d) => d.amount > 0);
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-slate-500">Bu ay gider yok.</p>;
  return (
    <table className="w-full text-sm">
      <thead className="border-b border-slate-200">
        <tr>
          <th scope="col" className={th}>
            Gün
          </th>
          <th scope="col" className={thRight}>
            Gider
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((d) => (
          <tr key={d.iso}>
            <td className={td}>
              {formatDateTR(d.iso)} <span className="text-slate-500">{weekdayTR(d.iso)}</span>
            </td>
            <td className={tdRight}>{formatTL(d.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
