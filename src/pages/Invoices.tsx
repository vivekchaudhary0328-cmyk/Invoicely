import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Eye,
  FilePlus,
  Pencil,
  Printer,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { StatusBadge } from "../components/StatusBadge";
import { formatPaise, paiseToWordsINR } from "../lib/money";
import { Link, useRouter } from "../lib/router";
import { effectiveStatus, invoiceTotals, useStore, type InvoiceStatus } from "../lib/store";

type StatusFilter = "all" | InvoiceStatus;

const FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "paid", label: "Paid" },
  { id: "pending", label: "Pending" },
  { id: "overdue", label: "Overdue" },
  { id: "draft", label: "Draft" },
];

export function Invoices() {
  const {
    invoices,
    clients,
    line_items,
    profile,
    loading,
    setInvoiceStatus,
    duplicateInvoice,
    deleteInvoice,
  } = useStore();
  const { navigate, search: urlSearch } = useRouter();

  const initialStatus = (urlSearch.status as StatusFilter) || "all";
  const [filter, setFilter] = useState<StatusFilter>(
    FILTERS.some((f) => f.id === initialStatus) ? initialStatus : "all",
  );
  const [query, setQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewQrUrl, setPreviewQrUrl] = useState("");

  const enriched = useMemo(() => {
    return invoices
      .map((inv) => {
        const st = effectiveStatus(inv);
        const totals = invoiceTotals(inv, line_items);
        const client = clients.find((c) => c.id === inv.client_id);
        return { inv, st, totals, client };
      })
      .sort((a, b) => b.inv.date.localeCompare(a.inv.date));
  }, [invoices, clients, line_items]);

  const previewRow = useMemo(
    () => (previewId ? enriched.find((row) => row.inv.id === previewId) ?? null : null),
    [previewId, enriched],
  );

  useEffect(() => {
    let cancelled = false;
    if (!previewRow || !profile.upi_id.trim() || previewRow.totals.total <= 0) {
      setPreviewQrUrl("");
      return;
    }
    const amountRupees = (previewRow.totals.total / 100).toFixed(2);
    const params = new URLSearchParams({
      pa: profile.upi_id.trim(),
      pn: profile.name.trim() || "Invoicely",
      am: amountRupees,
      cu: "INR",
      tn: `Invoice ${previewRow.inv.number}`,
    });
    QRCode.toDataURL(`upi://pay?${params.toString()}`, {
      width: 144,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setPreviewQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewQrUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [previewRow, profile.upi_id, profile.name]);

  useEffect(() => {
    if (!previewId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewId]);

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      all: enriched.length,
      paid: 0,
      pending: 0,
      overdue: 0,
      draft: 0,
    };
    for (const row of enriched) {
      map[row.st] += 1;
    }
    return map;
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((row) => {
      if (filter !== "all" && row.st !== filter) return false;
      if (!q) return true;
      const clientText = `${row.client?.name ?? ""} ${row.client?.company ?? ""}`.toLowerCase();
      return (
        row.inv.number.toLowerCase().includes(q) ||
        clientText.includes(q) ||
        row.inv.date.includes(q)
      );
    });
  }, [enriched, filter, query]);

  const filteredSum = useMemo(
    () => filtered.reduce((acc, row) => acc + row.totals.total, 0),
    [filtered],
  );

  return (
    <>
      <div className={`space-y-6 ${previewRow ? "no-print" : ""}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
              Invoices
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Search, filter, preview, update payment status, or print any invoice on A4.
            </p>
          </div>
          <Button asChild className="btn-shine">
            <Link to="/invoices/new" search={{}}>
              <FilePlus className="size-4" /> New invoice
            </Link>
          </Button>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1 border"
            role="group"
            aria-label="Filter invoices by status"
          >
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {f.label} <span className="font-mono tabular-nums opacity-75">({counts[f.id]})</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search invoice # or client..."
              aria-label="Search invoices"
              className="h-10 w-full rounded-lg border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <section className="rounded-lg border bg-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3 text-xs text-muted-foreground">
            <span>
              Showing <strong className="font-medium text-foreground tabular-nums">{filtered.length}</strong>{" "}
              {filtered.length === 1 ? "invoice" : "invoices"}
            </span>
            <span>
              Filtered total:{" "}
              <strong className="font-mono font-semibold text-foreground tabular-nums">
                {formatPaise(filteredSum)}
              </strong>
            </span>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-11 w-full rounded bg-muted animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                {invoices.length === 0
                  ? "You have not created any invoices yet."
                  : "No invoices match your current filter."}
              </p>
              {invoices.length === 0 ? (
                <Button asChild size="sm">
                  <Link to="/invoices/new" search={{}}>
                    <FilePlus className="size-4" /> Create first invoice
                  </Link>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFilter("all");
                    setQuery("");
                  }}
                >
                  Reset filters
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                    <th className="py-3 px-5 whitespace-nowrap">Invoice</th>
                    <th className="py-3 px-4 whitespace-nowrap">Client</th>
                    <th className="py-3 px-4 whitespace-nowrap">Issued / Due</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                    <th className="py-3 px-5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map(({ inv, st, totals, client }) => {
                    const isBusy = busyId === inv.id;
                    return (
                      <tr key={inv.id} className="hover:bg-muted/35 transition-colors">
                        <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                          <Link
                            to="/invoices/$id"
                            params={{ id: inv.id }}
                            className="font-mono text-sm font-semibold text-foreground hover:text-primary"
                          >
                            {inv.number}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 align-middle">
                          <p className="text-sm font-medium text-foreground truncate max-w-[220px]">
                            {client?.company || client?.name || "—"}
                          </p>
                          {client?.company && (
                            <p className="text-xs text-muted-foreground truncate max-w-[220px]">
                              {client.name}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap text-xs font-mono tabular-nums text-muted-foreground">
                          <span>{inv.date}</span>
                          <span className="mx-1.5" aria-hidden="true">
                            /
                          </span>
                          <span>{inv.due_date}</span>
                        </td>
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <StatusBadge status={st} />
                        </td>
                        <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap font-mono text-sm font-semibold tabular-nums text-foreground">
                          {formatPaise(totals.total)}
                        </td>
                        <td className="py-3.5 px-5 align-middle text-right whitespace-nowrap">
                          {confirmDeleteId === inv.id ? (
                            <div className="inline-flex items-center gap-2">
                              <span className="text-xs text-destructive">Delete?</span>
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusyId(inv.id);
                                  try {
                                    await deleteInvoice(inv.id);
                                    setConfirmDeleteId(null);
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                              >
                                Confirm
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                title="Preview invoice"
                                onClick={() => setPreviewId(inv.id)}
                              >
                                <Eye className="size-3.5" />
                                <span>Preview</span>
                              </Button>
                              {st !== "paid" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  title="Mark as paid"
                                  disabled={isBusy}
                                  onClick={async () => {
                                    setBusyId(inv.id);
                                    try {
                                      await setInvoiceStatus(inv.id, "paid");
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                >
                                  <Check className="size-3.5 text-success" />
                                  <span className="hidden xl:inline">Mark paid</span>
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Duplicate invoice"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusyId(inv.id);
                                  try {
                                    const newId = await duplicateInvoice(inv.id);
                                    if (newId) navigate(`/invoices/${newId}/edit`);
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                              >
                                <Copy className="size-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Delete invoice"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(inv.id)}
                              >
                                <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {previewRow && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 p-4 sm:p-6 print:static print:bg-transparent print:p-0"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invoice-preview-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewId(null);
          }}
        >
          <div className="mx-auto max-w-[840px] space-y-4 print:max-w-full">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-lg">
              <div className="flex items-center gap-3">
                <h2
                  id="invoice-preview-title"
                  className="font-mono text-sm font-semibold text-foreground"
                >
                  Preview · {previewRow.inv.number}
                </h2>
                <StatusBadge status={previewRow.st} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link to="/invoices/$id/edit" params={{ id: previewRow.inv.id }}>
                    <Pencil className="size-3.5" /> Edit
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to="/invoices/$id" params={{ id: previewRow.inv.id }}>
                    Open full page
                  </Link>
                </Button>
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="size-3.5" /> Print / Save A4 PDF
                </Button>
                <button
                  type="button"
                  onClick={() => setPreviewId(null)}
                  className="p-2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <article className="print-sheet rounded-xl border bg-white p-8 sm:p-12 text-slate-900 shadow-xl">
              <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 pb-8 border-b border-slate-200">
                <div className="space-y-1.5">
                  <h3 className="font-display text-2xl font-bold tracking-tight text-slate-950">
                    {profile.name || "Your Studio"}
                  </h3>
                  <div className="text-xs text-slate-600 space-y-0.5 max-w-sm">
                    {profile.address && <p>{profile.address}</p>}
                    <p>
                      {profile.email}
                      {profile.phone ? ` · ${profile.phone}` : ""}
                    </p>
                    {profile.gstin && (
                      <p className="font-mono text-slate-800 pt-0.5">GSTIN: {profile.gstin}</p>
                    )}
                  </div>
                </div>

                <div className="sm:text-right space-y-1">
                  <p className="text-xs font-medium tracking-wider uppercase text-slate-500">
                    Tax Invoice
                  </p>
                  <p className="font-mono text-xl font-semibold text-slate-950">
                    {previewRow.inv.number}
                  </p>
                  <div className="text-xs text-slate-600 font-mono tabular-nums space-y-0.5 pt-1">
                    <p>Issued: {previewRow.inv.date}</p>
                    <p>Due: {previewRow.inv.due_date}</p>
                    {previewRow.inv.paid_at && previewRow.st === "paid" && (
                      <p className="text-success font-medium">Paid: {previewRow.inv.paid_at}</p>
                    )}
                  </div>
                </div>
              </header>

              <section className="py-6 grid sm:grid-cols-2 gap-6 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Bill To
                  </p>
                  {previewRow.client ? (
                    <div className="mt-2 space-y-0.5 text-sm text-slate-700">
                      <p className="font-semibold text-slate-950">
                        {previewRow.client.company || previewRow.client.name}
                      </p>
                      {previewRow.client.company && <p>{previewRow.client.name}</p>}
                      {previewRow.client.address && (
                        <p className="text-xs text-slate-600 max-w-xs pt-0.5">
                          {previewRow.client.address}
                        </p>
                      )}
                      {(previewRow.client.email || previewRow.client.phone) && (
                        <p className="text-xs text-slate-600 pt-0.5">
                          {[previewRow.client.email, previewRow.client.phone]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                      {previewRow.client.gstin && (
                        <p className="text-xs font-mono text-slate-800 pt-1">
                          GSTIN: {previewRow.client.gstin}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">No client selected</p>
                  )}
                </div>

                <div className="sm:text-right flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Amount Due
                    </p>
                    <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-slate-950">
                      {formatPaise(previewRow.totals.total)}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {previewRow.st === "paid"
                        ? "Settled in full"
                        : `Payable by ${previewRow.inv.due_date}`}
                    </p>
                  </div>
                </div>
              </section>

              <section className="py-6">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pr-4">Description</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Qty</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Rate</th>
                      <th className="py-2.5 pl-3 text-right whitespace-nowrap">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {previewRow.totals.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3.5 pr-4 align-top text-slate-900">
                          <p className="font-medium">{item.description}</p>
                          <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
                            {item.quantity} × {formatPaise(item.unit_price_paise)} ={" "}
                            {formatPaise(item.lineTotal)}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {item.quantity}
                        </td>
                        <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatPaise(item.unit_price_paise)}
                        </td>
                        <td className="py-3.5 pl-3 align-top text-right font-mono tabular-nums font-medium text-slate-950 whitespace-nowrap">
                          {formatPaise(item.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="pt-6 border-t border-slate-200 grid sm:grid-cols-12 gap-8 items-start">
                <div className="sm:col-span-7 space-y-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Amount in Words
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-800">
                      {paiseToWordsINR(previewRow.totals.total)}
                    </p>
                  </div>

                  {(profile.upi_id || profile.bank_name || profile.account_number) && (
                    <div className="flex items-start gap-4">
                      {previewQrUrl && previewRow.st !== "paid" && (
                        <div className="shrink-0 rounded-md border border-slate-200 p-1.5 bg-white">
                          <img
                            src={previewQrUrl}
                            alt={`UPI QR code for ${previewRow.inv.number}`}
                            className="size-20 block"
                          />
                          <p className="mt-1 text-[10px] text-center font-mono text-slate-500">
                            Scan to pay
                          </p>
                        </div>
                      )}
                      <div className="space-y-0.5 text-xs text-slate-700">
                        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 pb-0.5">
                          Payment Details
                        </p>
                        {profile.upi_id && (
                          <p>
                            UPI ID: <span className="font-mono font-medium">{profile.upi_id}</span>
                          </p>
                        )}
                        {profile.bank_name && <p>Bank: {profile.bank_name}</p>}
                        {profile.account_number && (
                          <p className="font-mono">
                            A/C: {profile.account_number}
                            {profile.ifsc ? ` · IFSC: ${profile.ifsc}` : ""}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {previewRow.inv.notes && (
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                        Notes
                      </p>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                        {previewRow.inv.notes}
                      </p>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-5 space-y-2 text-sm">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">
                      {formatPaise(previewRow.totals.subtotal)}
                    </span>
                  </div>

                  {previewRow.totals.discount > 0 && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Discount</span>
                      <span className="font-mono tabular-nums">
                        −{formatPaise(previewRow.totals.discount)}
                      </span>
                    </div>
                  )}

                  {previewRow.totals.discount > 0 && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Taxable Value</span>
                      <span className="font-mono tabular-nums">
                        {formatPaise(previewRow.totals.taxable)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-slate-600">
                    <span>GST ({previewRow.totals.taxRate}%)</span>
                    <span className="font-mono tabular-nums">
                      {formatPaise(previewRow.totals.tax)}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between pt-3 mt-2 border-t border-slate-900 text-slate-950">
                    <span className="font-semibold">Total</span>
                    <span className="font-mono text-xl font-bold tabular-nums">
                      {formatPaise(previewRow.totals.total)}
                    </span>
                  </div>
                </div>
              </section>
            </article>
          </div>
        </div>
      )}
    </>
  );
}
