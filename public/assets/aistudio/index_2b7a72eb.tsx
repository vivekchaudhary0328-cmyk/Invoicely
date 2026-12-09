import { createFileRoute, Link } from "@tanstack/react-router";
import { FilePlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { formatPaise } from "@/lib/money";
import { effectiveStatus, invoiceTotals, useStore } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Invoicely — Simple invoices for freelancers" },
      { name: "description", content: "Create clear, print-ready invoices with transparent totals in seconds." },
      { property: "og:title", content: "Invoicely — Simple invoices for freelancers" },
      { property: "og:description", content: "Create clear, print-ready invoices with transparent totals in seconds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { invoices, clients, line_items } = useStore();
  const rows = invoices.map((inv) => ({ inv, st: effectiveStatus(inv), total: invoiceTotals(inv, line_items).total }));
  const sum = (f: (s: string) => boolean) => rows.filter((r) => f(r.st)).reduce((a, r) => a + r.total, 0);
  const stats = [
    { label: "Paid", value: sum((s) => s === "paid"), cls: "text-success" },
    { label: "Pending", value: sum((s) => s === "pending"), cls: "text-warning" },
    { label: "Overdue", value: sum((s) => s === "overdue"), cls: "text-destructive" },
  ];
  const recent = [...rows].sort((a, b) => b.inv.date.localeCompare(a.inv.date)).slice(0, 5);

  return (
    <div className="space-y-8">
      <section className="rounded-xl bg-hero p-8 text-hero-foreground">
        <h1 className="text-3xl font-semibold tracking-tight">Invoice in under a minute.</h1>
        <p className="mt-2 max-w-xl opacity-80">Every total shown with its math. Print-ready on A4. Saved right in your browser.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="secondary"><Link to="/invoices/new" search={{}}><FilePlus className="size-4" /> New invoice</Link></Button>
          <Button asChild variant="outline" className="border-hero-foreground/30 bg-transparent text-hero-foreground hover:bg-hero-foreground/10 hover:text-hero-foreground">
            <Link to="/clients"><Users className="size-4" /> Clients ({clients.length})</Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border bg-card p-5">
            <p className="text-sm text-muted-foreground">{s.label}</p>
            <p className={`mt-1 text-2xl font-semibold ${s.cls}`}>{formatPaise(s.value)}</p>
          </div>
        ))}
      </section>

      <section className="rounded-lg border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="font-medium">Recent invoices</h2>
          <Link to="/invoices" search={{}} className="text-sm text-primary hover:underline">View all</Link>
        </div>
        {recent.length === 0 ? (
          <p className="p-8 text-center text-muted-foreground">No invoices yet.</p>
        ) : (
          <ul>
            {recent.map(({ inv, st, total }) => (
              <li key={inv.id} className="border-b last:border-0">
                <Link to="/invoices/$id" params={{ id: inv.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 hover:bg-muted/40 sm:flex">
                  <div className="min-w-0 sm:flex-1">
                    <p className="font-medium">{inv.number}</p>
                    <p className="truncate text-sm text-muted-foreground">{clients.find((c) => c.id === inv.client_id)?.name ?? "—"} · {inv.date}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-medium">{formatPaise(total)}</span>
                    <StatusBadge status={st} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
