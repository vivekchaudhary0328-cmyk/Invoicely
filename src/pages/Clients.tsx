import { FormEvent, useMemo, useState } from "react";
import { Building2, FilePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "../components/ui/button";
import { formatPaise } from "../lib/money";
import { Link } from "../lib/router";
import { effectiveStatus, invoiceTotals, useStore, type Client } from "../lib/store";

interface ClientDraft {
  id?: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
}

const EMPTY_CLIENT: ClientDraft = {
  name: "",
  company: "",
  email: "",
  phone: "",
  address: "",
  gstin: "",
};

export function Clients() {
  const { clients, invoices, line_items, loading, upsertClient, deleteClient } = useStore();
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<ClientDraft>(EMPTY_CLIENT);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const clientStats = useMemo(() => {
    const map = new Map<
      string,
      { count: number; paid: number; outstanding: number }
    >();
    for (const c of clients) {
      map.set(c.id, { count: 0, paid: 0, outstanding: 0 });
    }
    for (const inv of invoices) {
      const bucket = map.get(inv.client_id);
      if (!bucket) continue;
      const total = invoiceTotals(inv, line_items).total;
      const st = effectiveStatus(inv);
      bucket.count += 1;
      if (st === "paid") bucket.paid += total;
      if (st === "pending" || st === "overdue") bucket.outstanding += total;
    }
    return map;
  }, [clients, invoices, line_items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.gstin.toLowerCase().includes(q),
    );
  }, [clients, query]);

  const openNew = () => {
    setDraft(EMPTY_CLIENT);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setDraft({ ...c });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim() && !draft.company.trim()) {
      setFormError("Please enter a contact name or company name.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await upsertClient({
        ...draft,
        name: draft.name.trim() || draft.company.trim(),
        company: draft.company.trim(),
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save client.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
            Clients
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Store client billing addresses and GSTINs once to pre-fill future invoices.
          </p>
        </div>
        <Button onClick={openNew} className="btn-shine">
          <Plus className="size-4" /> Add client
        </Button>
      </div>

      <div className="relative w-full sm:w-80">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, company, GSTIN..."
          aria-label="Search clients"
          className="h-10 w-full rounded-lg border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
        />
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-52 rounded-lg border bg-card p-5 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border bg-card p-12 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            {clients.length === 0 ? "No clients saved yet." : "No clients match your search."}
          </p>
          <Button size="sm" onClick={openNew}>
            <Plus className="size-4" /> Add your first client
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => {
            const stats = clientStats.get(c.id) ?? { count: 0, paid: 0, outstanding: 0 };
            return (
              <div
                key={c.id}
                className="rounded-lg border bg-card p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-medium text-foreground truncate">
                        {c.company || c.name}
                      </h2>
                      {c.company && (
                        <p className="text-sm text-muted-foreground truncate">{c.name}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        title="Edit client"
                        className="p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId((prev) => (prev === c.id ? null : c.id))
                        }
                        title="Delete client"
                        className="p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-destructive transition-colors cursor-pointer"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>

                  <div className="text-xs text-muted-foreground space-y-1">
                    {c.email && <p className="truncate">{c.email}</p>}
                    {c.phone && <p className="font-mono tabular-nums">{c.phone}</p>}
                    {c.gstin && (
                      <p className="font-mono text-foreground/80">GSTIN: {c.gstin}</p>
                    )}
                    {c.address && <p className="line-clamp-2 pt-1">{c.address}</p>}
                  </div>
                </div>

                <div className="pt-4 border-t space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <p className="text-muted-foreground">Invoices</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                        {stats.count}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Paid</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-success">
                        {formatPaise(stats.paid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Due</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-yellow-500">
                        {formatPaise(stats.outstanding)}
                      </p>
                    </div>
                  </div>

                  {confirmDeleteId === c.id ? (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-destructive">Remove client?</span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            await deleteClient(c.id);
                            setConfirmDeleteId(null);
                          }}
                        >
                          Delete
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button asChild size="sm" variant="outline" className="w-full">
                      <Link to="/invoices/new" search={{ clientId: c.id }}>
                        <FilePlus className="size-3.5" /> New invoice for client
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b">
              <div className="flex items-center gap-2">
                <Building2 className="size-5 text-primary" />
                <h2 id="client-modal-title" className="text-lg font-semibold text-foreground">
                  {draft.id ? "Edit client" : "Add new client"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-md text-muted-foreground hover:bg-muted cursor-pointer"
                aria-label="Close modal"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Contact Name *
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Neha Kapoor"
                    className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Company / Entity
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={draft.company}
                    onChange={(e) => setDraft({ ...draft, company: e.target.value })}
                    placeholder="Kestrel Logistics Pvt Ltd"
                    className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Billing Email
                  </label>
                  <input
                    type="email"
                    maxLength={160}
                    value={draft.email}
                    onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                    placeholder="accounts@company.in"
                    className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Phone
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draft.phone}
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                    placeholder="+91 98204 11820"
                    className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  GSTIN / Tax ID (optional)
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={draft.gstin}
                  onChange={(e) => setDraft({ ...draft, gstin: e.target.value.toUpperCase() })}
                  placeholder="27AAACK9241D1Z8"
                  className="h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Billing Address
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={draft.address}
                  onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                  placeholder="Street, suite, city, state, PIN"
                  className="w-full rounded-lg border bg-background p-3 text-sm focus:outline-none focus:border-primary"
                />
              </div>

              {formError && <p className="text-xs font-medium text-destructive">{formError}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : draft.id ? "Save client" : "Add client"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
