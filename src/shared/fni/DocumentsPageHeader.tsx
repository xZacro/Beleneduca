import type { ReactNode } from "react";

export default function DocumentsPageHeader({ title, schoolLabel, description, children }: {
  title: string;
  schoolLabel?: string;
  description: string;
  children?: ReactNode;
}) {
  return <header className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
    <div className="min-w-0 space-y-2">
      <h1 className="fni-page-title">{title}</h1>
      {schoolLabel && <p className="break-words text-sm text-slate-600">{schoolLabel}</p>}
      <p className="max-w-[75ch] text-sm text-slate-600">{description}</p>
    </div>
    {children && <div className="flex min-w-0 flex-wrap items-end gap-2 lg:justify-end">{children}</div>}
  </header>;
}
