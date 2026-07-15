import React from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, ResponsiveContainer, Cell, Legend } from 'recharts';
import type { RiskHeatPoint } from '../types';
import { BarChart3, AlertTriangle } from 'lucide-react';

interface RiskHeatmapProps {
  data: RiskHeatPoint[];
}

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="glass-panel-strong p-3 rounded-lg text-xs max-w-[200px]">
      <p className="text-zinc-200 font-semibold text-[11px] mb-1 truncate">{d.name}</p>
      <div className="space-y-0.5 text-[10px] font-mono">
        <p className="text-zinc-400">Risk: <span className="text-zinc-200">{d.x_failure_risk}</span></p>
        <p className="text-zinc-400">Usage: <span className="text-zinc-200">{d.y_usage_intensity}</span></p>
        <p className="text-zinc-400">Severity: <span className="text-zinc-200">{d.severity_weight}</span></p>
        <p className="text-zinc-400">Status: <span className="text-zinc-200">{d.status}</span></p>
        <p className="text-zinc-500 text-[8px] truncate mt-1">{d.urn}</p>
      </div>
    </div>
  );
};

const severityColors: Record<string, string> = {
  CRITICAL: '#ef4444',
  HIGH: '#f97316',
  MEDIUM: '#f59e0b',
  LOW: '#22c55e',
};

export const RiskHeatmap: React.FC<RiskHeatmapProps> = ({ data }) => {
  const hasData = data.length > 0;
  const chartData = data.map(d => ({
    ...d,
    fill: severityColors[d.severity_weight] || '#6366f1',
  }));

  return (
    <div className="glass-panel p-5 rounded-xl">
      <div className="flex items-center justify-between mb-4">
        <h3 className="section-header mb-0">
          <BarChart3 className="h-3.5 w-3.5" />
          Asset Risk Map
        </h3>
        <span className="text-[9px] text-zinc-600 font-mono">{data.length} assets</span>
      </div>
      {!hasData ? (
        <div className="flex flex-col items-center justify-center py-12 text-zinc-600">
          <AlertTriangle className="h-8 w-8 mb-3 text-zinc-700" />
          <p className="text-xs font-medium text-zinc-500 mb-1">No risk data available</p>
          <p className="text-[10px] font-mono">Trigger an incident to generate risk heatmap data.</p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 10 }}>
            <XAxis type="number" dataKey="x_failure_risk" name="Failure Risk" unit="%" tick={{ fill: '#52525b', fontSize: 10 }}
              domain={[0, 1]} tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`} axisLine={{ stroke: '#27272a' }} tickLine={false} />
            <YAxis type="number" dataKey="y_usage_intensity" name="Usage Intensity" tick={{ fill: '#52525b', fontSize: 10 }}
              domain={[0, 1]} tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`} axisLine={{ stroke: '#27272a' }} tickLine={false} />
            <ZAxis type="number" range={[60, 400]} />
            <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3', stroke: '#3f3f46' }} />
            <Legend formatter={(value: string) => <span className="text-[10px] text-zinc-500">{value}</span>} />
            <Scatter data={chartData} shape="circle" animationBegin={0} animationDuration={800}>
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.fill} fillOpacity={0.7} />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};

export default RiskHeatmap;
