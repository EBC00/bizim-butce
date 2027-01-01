'use client';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps, type TooltipValueType } from 'recharts';
import { signedTL } from '@/components/ui/misc';
import type { MonthPoint } from '@/data/reports';
import { axisTickFormatter, formatTL } from '@/lib/money';
import { CHART, Legend, TooltipBox, td, tdRight, th, thRight } from './chart-parts';

export const MONTHLY_LEGEND = [
  { label: 'Gelir', color: CHART.income },
  { label: 'Gider', color: CHART.expense },
];

export function MonthlyLegend() {
  return <Legend items={MONTHLY_LEGEND} />;
}

function MonthTooltip({ active, payload }: TooltipContentProps<TooltipValueType, string | number>) {
  const point = payload?.[0]?.payload as MonthPoint | undefined;
  if (!active || !point) return null;
  return (
    <TooltipBox
      title={point.fullLabel}
      rows={[
        { label: 'Gelir', value: formatTL(point.income), color: CHART.income },
        { label: 'Gider', value: formatTL(point.expense), color: CHART.expense },
        { label: 'Fark', value: signedTL(point.balance) },
      ]}
    />
  );
}

/** Aylık gelir-gider sütun grafiği */
export function MonthlyChart({ data, height = 260 }: { data: MonthPoint[]; height?: number }) {
  const max = data.reduce((m, d) => Math.max(m, d.income, d.expense), 0);
  const tick = axisTickFormatter(max);
  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Aylık gelir ve gider grafiği">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: CHART.axis }}
            tick={{ fill: CHART.muted, fontSize: 12 }}
            interval={0}
          />
          <YAxis
            tickFormatter={(value: number) => tick(value)}
            tickLine={false}
            axisLine={false}
            tick={{ fill: CHART.muted, fontSize: 12 }}
            width={60}
            allowDecimals={false}
          />
          <Tooltip cursor={{ fill: 'rgba(15, 23, 42, 0.05)' }} content={MonthTooltip} />
          <Bar dataKey="income" name="Gelir" fill={CHART.income} radius={[4, 4, 0, 0]} maxBarSize={24} />
          <Bar dataKey="expense" name="Gider" fill={CHART.expense} radius={[4, 4, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyTable({ data }: { data: MonthPoint[] }) {
  return (
    <table className="w-full text-sm">
      <thead className="border-b border-slate-200">
        <tr>
          <th scope="col" className={th}>
            Ay
          </th>
          <th scope="col" className={thRight}>
            Gelir
          </th>
          <th scope="col" className={thRight}>
            Gider
          </th>
          <th scope="col" className={thRight}>
            Fark
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {data.map((d) => (
          <tr key={d.key}>
            <td className={td}>{d.fullLabel}</td>
            <td className={tdRight}>{formatTL(d.income)}</td>
            <td className={tdRight}>{formatTL(d.expense)}</td>
            <td className={tdRight}>{signedTL(d.balance)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
