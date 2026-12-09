import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowLeft, Check, Clock, Copy, Pencil, Printer, Trash2 } from "lucide-react";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { formatPaise, paiseToWordsINR } from "../lib/money";
import { Link, useRouter } from "../lib/router";
import { effectiveStatus, invoiceTotals, useStore } from "../lib/store";

export function InvoiceDetail({ invoiceId }: { invoiceId: string }) {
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
  const { navigate } = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>("");

  const invoice = invoices.find((inv) => inv.id === invoiceId);
  const totals = invoice ? invoiceTotals(invoice, line_items) : null;

  useEffect(() => {
    let cancelled = false;
    if (!invoice || !totals || !profile.upi_id.trim() || totals.total <= 0) {
      setUpiQrDataUrl("");
      return;
    }

    const amountRupees = (totals.total / 100).toFixed(2);
    const params = new URLSearchParams({
      pa: profile.upi_id.trim(),
      pn: profile.name.trim() || "Invoicely",
      am: amountRupees,
      cu: "INR",
      tn: `Invoice ${invoice.number}`,
    });
    const upiUri = `upi://pay?${params.toString()}`;

    QRCode.toDataURL(upiUri, {
      width: 160,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setUpiQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setUpiQrDataUrl("");
      });

    return () => {
      cancelled = true;
    };
  }, [invoice, totals, profile.upi_id, profile.name]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 rounded bg-muted animate-pulse" />
        <div className="h-[520px] max-w-[820px] mx-auto rounded-xl border bg-card animate-pulse" />
      </div>
    );
  }

  if (!invoice || !totals) {
    return (
      <div className="rounded-lg border bg-card p-10 text-center space-y-4">
        <h1 className="text-xl font-semibold">Invoice not found</h1>
        <p className="text-sm text-muted-foreground">
          It may have been deleted from your cloud workspace.
        </p>
        <Button asChild variant="outline">
          <Link to="/invoices" search={{}}>
            <ArrowLeft className="size-4" /> Back to invoices
          </Link>
        </Button>
      </div>
    );
  }

  const client = clients.find((c) => c.id === invoice.client_id);
  const st = effectiveStatus(invoice);

  return (
    <div className="space-y-6">
      {/* Screen-only toolbar */}
      <div className="no-print rounded-lg border bg-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/invoices" search={{}}>
              <ArrowLeft className="size-4" /> Invoices
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-lg font-semibold text-foreground">
              {invoice.number}
            </h1>
            <StatusBadge status={st} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {st === "paid" ? (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await setInvoiceStatus(invoice.id, "pending");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Clock className="size-4 text-yellow-500" /> Mark pending
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await setInvoiceStatus(invoice.id, "paid");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Check className="size-4 text-success" /> Mark paid
            </Button>
          )}

          <Button asChild variant="outline" size="sm">
            <Link to="/invoices/$id/edit" params={{ id: invoice.id }}>
              <Pencil className="size-4" /> Edit
            </Link>
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const newId = await duplicateInvoice(invoice.id);
                if (newId) navigate(`/invoices/${newId}/edit`);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Copy className="size-4" /> Duplicate
          </Button>

          {confirmDelete ? (
            <div className="inline-flex items-center gap-1.5">
              <Button
                variant="destructive"
                size="sm"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await deleteInvoice(invoice.id);
                    navigate("/invoices");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Confirm delete
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4 text-muted-foreground" />
            </Button>
          )}

          <Button size="sm" onClick={() => window.print()}>
            <Printer className="size-4" /> Print / Save A4 PDF
          </Button>
        </div>
      </div>

      {/* Screen-only transparent math audit bar */}
      <div className="no-print rounded-lg border bg-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-medium text-foreground">Math check:</span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-muted-foreground">
          <span>Subtotal {formatPaise(totals.subtotal)}</span>
          {totals.discount > 0 && (
            <>
              <span aria-hidden="true">−</span>
              <span>Discount {formatPaise(totals.discount)}</span>
            </>
          )}
          <span aria-hidden="true">=</span>
          <span>Taxable {formatPaise(totals.taxable)}</span>
          <span aria-hidden="true">+</span>
          <span>
            GST {totals.taxRate}% ({formatPaise(totals.tax)})
          </span>
          <span aria-hidden="true">=</span>
          <span className="font-semibold text-foreground">
            Total {formatPaise(totals.total)}
          </span>
        </div>
      </div>

      {/* Print-ready A4 Invoice Sheet */}
      <article className="print-sheet mx-auto max-w-[820px] rounded-xl border bg-white p-8 sm:p-12 text-slate-900 shadow-xs">
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 pb-8 border-b border-slate-200">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950">
              {profile.name || "Your Studio"}
            </h2>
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
              {invoice.number}
            </p>
            <div className="text-xs text-slate-600 font-mono tabular-nums space-y-0.5 pt-1">
              <p>Issued: {invoice.date}</p>
              <p>Due: {invoice.due_date}</p>
              {invoice.paid_at && st === "paid" && (
                <p className="text-success font-medium">Paid: {invoice.paid_at}</p>
              )}
            </div>
          </div>
        </header>

        <section className="py-6 grid sm:grid-cols-2 gap-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Bill To
            </p>
            {client ? (
              <div className="mt-2 space-y-0.5 text-sm text-slate-700">
                <p className="font-semibold text-slate-950">
                  {client.company || client.name}
                </p>
                {client.company && <p>{client.name}</p>}
                {client.address && (
                  <p className="text-xs text-slate-600 max-w-xs pt-0.5">
                    {client.address}
                  </p>
                )}
                {(client.email || client.phone) && (
                  <p className="text-xs text-slate-600 pt-0.5">
                    {[client.email, client.phone].filter(Boolean).join(" · ")}
                  </p>
                )}
                {client.gstin && (
                  <p className="text-xs font-mono text-slate-800 pt-1">
                    GSTIN: {client.gstin}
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
                {formatPaise(totals.total)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {st === "paid" ? "Settled in full" : `Payable by ${invoice.due_date}`}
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
              {totals.items.map((item) => (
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
                {paiseToWordsINR(totals.total)}
              </p>
            </div>

            {(profile.upi_id || profile.bank_name || profile.account_number) && (
              <div className="flex items-start gap-4">
                {upiQrDataUrl && st !== "paid" && (
                  <div className="shrink-0 rounded-md border border-slate-200 p-1.5 bg-white">
                    <img
                      src={upiQrDataUrl}
                      alt={`UPI QR code for ${invoice.number}`}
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

            {invoice.notes && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Notes
                </p>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {invoice.notes}
                </p>
              </div>
            )}
          </div>

          <div className="sm:col-span-5 space-y-2 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatPaise(totals.subtotal)}</span>
            </div>

            {totals.discount > 0 && (
              <div className="flex items-center justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-mono tabular-nums">
                  −{formatPaise(totals.discount)}
                </span>
              </div>
            )}

            {totals.discount > 0 && (
              <div className="flex items-center justify-between text-slate-600">
                <span>Taxable Value</span>
                <span className="font-mono tabular-nums">{formatPaise(totals.taxable)}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-slate-600">
              <span>GST ({totals.taxRate}%)</span>
              <span className="font-mono tabular-nums">{formatPaise(totals.tax)}</span>
            </div>

            <div className="flex items-baseline justify-between pt-3 mt-2 border-t border-slate-900 text-slate-950">
              <span className="font-semibold">Total</span>
              <span className="font-mono text-xl font-bold tabular-nums">
                {formatPaise(totals.total)}
              </span>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}
