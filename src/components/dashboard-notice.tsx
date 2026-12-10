import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

export const dashboardNoticeActionClassName = "ml-12 inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-[#765016] hover:text-[#4f350d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b5a13] sm:ml-0";

type DashboardNoticeProps = {
  title: string;
  message: string;
  action?: ReactNode;
  label?: string;
};

export function DashboardNotice({ title, message, action, label }: DashboardNoticeProps) {
  const Title = label ? "h2" : "p";
  return <div role={label ? "region" : "status"} aria-label={label} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ecd9ad] bg-[#fffbf2] px-4 py-3.5">
    <div className="flex min-w-0 items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f7ebd0] text-[#8b5a13]"><CircleAlert size={18} aria-hidden="true" /></span><div className="min-w-0"><Title className="text-sm font-semibold text-[#684a20]">{title}</Title><p className="mt-1 text-xs leading-5 text-[#735f42]">{message}</p></div></div>
    {action}
  </div>;
}
