import type { ReactNode } from "react";

export default function DocumentsPageHeader({ title, schoolLabel, description, children }: {
  title: string;
  schoolLabel?: string;
  description: string;
  children?: ReactNode;
}) {
  return <header className="flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0 space-y-2">
      <h1 className="fni-page-title">{title}</h1>
      {schoolLabel && <p className="break-words text-sm text-slate-600">{schoolLabel}</p>}
      <p className="text-sm text-slate-600">{description}</p>
    </div>
    {children && <div className="flex w-full min-w-0 flex-wrap items-end gap-3 sm:w-auto">{children}</div>}
  </header>;
}
