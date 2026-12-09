import { AlertTriangle, CheckCircle2, Clock, FileText } from "lucide-react";
import type { InvoiceStatus } from "../lib/store";

const STATUS_META: Record<
  InvoiceStatus,
  { label: string; cls: string; darkCls: string; Icon: typeof CheckCircle2 }
> = {
  paid: {
    label: "Paid",
    cls: "text-success",
    darkCls: "text-emerald-400",
    Icon: CheckCircle2,
  },
  pending: {
    label: "Pending",
    cls: "text-yellow-500",
    darkCls: "text-yellow-400",
    Icon: Clock,
  },
  overdue: {
    label: "Overdue",
    cls: "text-destructive",
    darkCls: "text-rose-400",
    Icon: AlertTriangle,
  },
  draft: {
    label: "Draft",
    cls: "text-muted-foreground",
    darkCls: "text-blue-200",
    Icon: FileText,
  },
};

export function StatusBadge({
  status,
  tone = "light",
}: {
  status: InvoiceStatus;
  tone?: "light" | "dark";
}) {
  const { label, cls, darkCls, Icon } = STATUS_META[status] ?? STATUS_META.draft;
  const colorCls = tone === "dark" ? darkCls : cls;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${colorCls}`}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
