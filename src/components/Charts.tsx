/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, Radar, Legend,
} from "recharts";

const COLORS = ["#facc15", "#3b82f6", "#ef4444", "#22c55e", "#a855f7", "#ec4899", "#06b6d4", "#f97316"];
const TIP = { background: "#111119", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, color: "#fff", fontSize: 12 };

export function CardReasonsPie({ data }: { data: { reason: string; count: number }[] }) {
  const total = data.reduce((s, d) => s + Number(d.count), 0);
  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie data={data} dataKey="count" nameKey="reason" cx="50%" cy="50%" outerRadius={100} innerRadius={40}
          label={(p: any) => `${p.name || ""} ${((Number(p.value) / total) * 100).toFixed(0)}%`}
          labelLine fontSize={11} strokeWidth={0}>
          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Pie>
        <Tooltip contentStyle={TIP} formatter={(v: any) => [`${v} (${((Number(v) / total) * 100).toFixed(1)}%)`, "Cards"]} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function CardsByMinuteBar({ data }: { data: { bucket: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data}>
        <XAxis dataKey="bucket" stroke="rgba(255,255,255,0.2)" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis stroke="rgba(255,255,255,0.2)" fontSize={11} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={TIP} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
        <Bar dataKey="count" fill="#facc15" radius={[4, 4, 0, 0]} name="Cards" fillOpacity={0.85} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function HomeAwayBar({ data }: { data: { label: string; home: number; away: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical" barGap={4}>
        <XAxis type="number" stroke="rgba(255,255,255,0.2)" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis dataKey="label" type="category" stroke="rgba(255,255,255,0.2)" fontSize={11} width={100} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={TIP} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="home" fill="#facc15" name="Home" radius={[0, 4, 4, 0]} fillOpacity={0.85} />
        <Bar dataKey="away" fill="#3b82f6" name="Away" radius={[0, 4, 4, 0]} fillOpacity={0.85} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PercentileRadar({ data }: { data: { stat: string; percentile: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <RadarChart data={data} cx="50%" cy="50%" outerRadius="70%">
        <PolarGrid stroke="rgba(255,255,255,0.07)" />
        <PolarAngleAxis dataKey="stat" stroke="rgba(255,255,255,0.4)" fontSize={11} />
        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
        <Radar name="Percentile" dataKey="percentile" stroke="#facc15" fill="#facc15" fillOpacity={0.15} strokeWidth={2} />
        <Tooltip contentStyle={TIP} formatter={(v: any) => [`P${Number(v).toFixed(0)}`, "Percentile"]} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

export function ResultsDonut({ data }: { data: { name: string; value: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={4} strokeWidth={0}>
          {data.map((d, i) => <Cell key={i} fill={d.color} />)}
        </Pie>
        <Tooltip contentStyle={TIP} formatter={(v: any, n: any) => [`${v} (${total > 0 ? ((Number(v) / total) * 100).toFixed(1) : 0}%)`, n]} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
