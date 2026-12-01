export type MetricTone = "blue" | "amber" | "green" | "emerald" | "rose" | "slate" | "neutral" | "indigo";

const accents: Record<MetricTone, string> = {
  blue: "border-t-blue-400",
  amber: "border-t-amber-400",
  green: "border-t-emerald-400",
  emerald: "border-t-emerald-400",
  rose: "border-t-rose-400",
  slate: "border-t-slate-400",
  neutral: "border-t-slate-400",
  indigo: "border-t-indigo-400",
};

export default function MetricCard({ title, value, subtitle, tone = "slate" }: {
  title: string;
  value: string | number;
  subtitle?: string;
  tone?: MetricTone;
}) {
  return (
    <div className={`fni-data-panel border-t-4 ${accents[tone]}`}>
      <div className="text-sm font-medium text-slate-600">{title}</div>
      <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{value}</div>
      {subtitle && <div className="mt-2 text-sm leading-6 text-slate-600">{subtitle}</div>}
    </div>
  );
}
