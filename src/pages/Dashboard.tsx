import { useState } from "react";
import { Database, FilePlus, Users } from "lucide-react";
import { Button } from "../components/ui/button";
import { StatusBadge } from "../components/StatusBadge";
import { formatPaise } from "../lib/money";
import { Link } from "../lib/router";
import { effectiveStatus, invoiceTotals, useStore } from "../lib/store";

export function Dashboard() {
  const { invoices, clients, line_items, loading, resetSampleData } = useStore();
  const [seeding, setSeeding] = useState(false);

  const rows = invoices.map((inv) => ({
    inv,
    st: effectiveStatus(inv),
    total: invoiceTotals(inv, line_items).total,
  }));
  const sum = (f: (s: string) => boolean) =>
    rows.filter((r) => f(r.st)).reduce((a, r) => a + r.total, 0);

  const stats = [
    { label: "Paid", value: sum((s) => s === "paid"), cls: "text-success" },
    { label: "Pending", value: sum((s) => s === "pending"), cls: "text-yellow-500" },
    { label: "Overdue", value: sum((s) => s === "overdue"), cls: "text-destructive" },
  ];

  const recent = [...rows]
    .sort((a, b) => b.inv.date.localeCompare(a.inv.date))
    .slice(0, 5);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await resetSampleData();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="rounded-xl border bg-card p-8 md:p-10 text-foreground">
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight [text-wrap:balance]">
          Invoice in under a minute.
        </h1>
        <p className="mt-2.5 max-w-xl text-base text-muted-foreground leading-relaxed">
          Invoicing, De-bloated
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild className="btn-shine">
            <Link to="/invoices/new" search={{}}>
              <FilePlus className="size-4" /> New invoice
            </Link>
          </Button>
          <Button asChild className="btn-shine">
            <Link to="/clients">
              <Users className="size-4" /> Clients ({clients.length})
            </Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border bg-card p-5">
            <p className="text-sm text-muted-foreground">{s.label}</p>
            {loading ? (
              <div className="mt-2 h-7 w-32 rounded bg-muted animate-pulse" />
            ) : (
              <p className={`mt-1 text-2xl font-semibold font-mono tabular-nums ${s.cls}`}>
                {formatPaise(s.value)}
              </p>
            )}
          </div>
        ))}
      </section>

      <section className="rounded-lg border bg-card overflow-hidden">
        <div className="flex items-center justify-between border-b px-5 py-3.5">
          <h2 className="font-medium text-foreground">Recent invoices</h2>
          <Link to="/invoices" search={{}} className="text-sm font-medium text-primary hover:underline">
            View all
          </Link>
        </div>
        {loading ? (
          <ul className="divide-y">
            {[0, 1, 2].map((idx) => (
              <li key={idx} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="h-4 w-28 rounded bg-muted animate-pulse" />
                  <div className="h-3 w-48 rounded bg-muted animate-pulse" />
                </div>
                <div className="h-4 w-24 rounded bg-muted animate-pulse" />
              </li>
            ))}
          </ul>
        ) : recent.length === 0 ? (
          <div className="p-10 text-center space-y-4">
            <p className="text-muted-foreground">No invoices yet.</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="sm">
                <Link to="/invoices/new" search={{}}>
                  <FilePlus className="size-4" /> Create your first invoice
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={seeding}
                onClick={() => void handleSeed()}
              >
                <Database className="size-4" />
                {seeding ? "Loading samples..." : "Load sample invoices"}
              </Button>
            </div>
          </div>
        ) : (
          <ul>
            {recent.map(({ inv, st, total }) => {
              const client = clients.find((c) => c.id === inv.client_id);
              const clientParts = [client?.company, client?.name].filter(
                (v, i, arr): v is string => Boolean(v && v.trim()) && arr.indexOf(v) === i,
              );
              const clientDisplay = clientParts.length > 0 ? clientParts.join(" · ") : "—";
              return (
                <li key={inv.id} className="border-b last:border-0">
                  <Link
                    to="/invoices/$id"
                    params={{ id: inv.id }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5 hover:bg-muted/50 transition-colors sm:flex"
                  >
                    <div className="min-w-0 sm:flex-1">
                      <p className="font-medium font-mono text-sm text-foreground">{inv.number}</p>
                      <p className="truncate text-sm text-muted-foreground mt-0.5">
                        {clientDisplay} ·{" "}
                        <span className="font-mono tabular-nums text-xs">{inv.date}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-medium font-mono tabular-nums text-sm text-foreground">
                        {formatPaise(total)}
                      </span>
                      <StatusBadge status={st} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
