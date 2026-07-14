import React from 'react';
import { 
  ScatterChart, 
  Scatter, 
  XAxis, 
  YAxis, 
  ZAxis, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { RiskHeatPoint } from '../types';

interface RiskHeatmapProps {
  data: RiskHeatPoint[];
}

export const RiskHeatmap: React.FC<RiskHeatmapProps> = ({ data }) => {
  const getSeverityColor = (weight: string) => {
    switch (weight.toUpperCase()) {
      case 'CRITICAL':
        return '#ef4444'; // Red
      case 'HIGH':
        return '#f59e0b'; // Orange/Amber
      case 'MEDIUM':
        return '#eab308'; // Yellow
      default:
        return '#10b981'; // Green
    }
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const dataPoint = payload[0].payload as RiskHeatPoint;
      return (
        <div className="bg-zinc-900 border border-zinc-800 p-3 rounded text-[11px] font-sans shadow-lg space-y-1">
          <p className="font-semibold text-zinc-200">{dataPoint.name}</p>
          <p className="text-zinc-500 font-mono break-all max-w-[200px]">{dataPoint.urn}</p>
          <div className="grid grid-cols-2 gap-x-2 text-[10px] mt-1 pt-1 border-t border-zinc-800">
            <span className="text-zinc-400">Failure Prob:</span>
            <span className="font-mono text-zinc-200 text-right">{dataPoint.x_failure_risk * 100}%</span>
            <span className="text-zinc-400">Usage factor:</span>
            <span className="font-mono text-zinc-200 text-right">{dataPoint.y_usage_intensity * 100}%</span>
            <span className="text-zinc-400">Level:</span>
            <span className="font-mono font-semibold text-right" style={{ color: getSeverityColor(dataPoint.severity_weight) }}>
              {dataPoint.severity_weight}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="glass-panel p-5 rounded-lg space-y-4">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Asset Risk Threat Heatmap</h3>
        <span className="text-[10px] text-zinc-500 font-mono">Failure probability versus runtime sync query intensity.</span>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 10 }}>
            <XAxis 
              type="number" 
              dataKey="x_failure_risk" 
              name="Failure Risk" 
              domain={[0, 1]} 
              stroke="#52525b"
              tickFormatter={(v) => `${v * 100}%`}
              style={{ fontSize: 9, fontFamily: 'monospace' }}
            />
            <YAxis 
              type="number" 
              dataKey="y_usage_intensity" 
              name="Usage Intensity" 
              domain={[0, 1]}
              stroke="#52525b"
              tickFormatter={(v) => `${v * 100}%`}
              style={{ fontSize: 9, fontFamily: 'monospace' }}
            />
            <ZAxis type="number" range={[100, 400]} />
            <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />
            <Scatter name="Assets" data={data}>
              {data.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={getSeverityColor(entry.severity_weight)} 
                  className="cursor-pointer"
                />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      {/* Legend */}
      <div className="flex justify-center items-center space-x-6 text-[10px] text-zinc-500 font-mono pt-2">
        <div className="flex items-center space-x-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]"></span>
          <span>Critical Risk</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]"></span>
          <span>High Risk</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#eab308]"></span>
          <span>Medium Risk</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]"></span>
          <span>Low Risk</span>
        </div>
      </div>
    </div>
  );
};
export default RiskHeatmap;
