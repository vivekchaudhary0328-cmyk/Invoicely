import { FormEvent, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus, Save, Trash2, UserPlus } from "lucide-react";
import { Button } from "../components/ui/button";
import {
  computeLineTotalPaise,
  formatPaise,
  paiseToRupeesInput,
  rupeesToPaise,
} from "../lib/money";
import { Link, useRouter } from "../lib/router";
import { useStore, type InvoiceBaseStatus } from "../lib/store";

interface EditableLineItem {
  key: string;
  id?: string;
  description: string;
  quantity: string;
  unitPriceRupees: string;
}

function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function InvoiceEditor({ invoiceId }: { invoiceId?: string }) {
  const {
    invoices,
    clients,
    line_items,
    profile,
    loading,
    nextInvoiceNumber,
    createInvoice,
    updateInvoice,
    upsertClient,
  } = useStore();
  const { navigate, search } = useRouter();

  const existing = invoiceId ? invoices.find((inv) => inv.id === invoiceId) : undefined;
  const existingItems = useMemo(
    () =>
      existing
        ? line_items
            .filter((li) => li.invoice_id === existing.id)
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        : [],
    [existing, line_items],
  );

  const [number, setNumber] = useState(() => existing?.number ?? nextInvoiceNumber());
  const [clientId, setClientId] = useState(
    () => existing?.client_id ?? search.clientId ?? clients[0]?.id ?? "",
  );
  const [date, setDate] = useState(() => existing?.date ?? todayISO(0));
  const [dueDate, setDueDate] = useState(() => existing?.due_date ?? todayISO(14));
  const [status, setStatus] = useState<InvoiceBaseStatus>(
    () => existing?.status ?? "pending",
  );
  const [taxRate, setTaxRate] = useState(() =>
    String(existing?.tax_rate ?? profile.default_tax_rate ?? 18),
  );
  const [discountRupees, setDiscountRupees] = useState(() =>
    existing ? paiseToRupeesInput(existing.discount_paise) : "0",
  );
  const [notes, setNotes] = useState(() => existing?.notes ?? profile.default_notes);

  const [items, setItems] = useState<EditableLineItem[]>(() => {
    if (existingItems.length > 0) {
      return existingItems.map((li, idx) => ({
        key: `${li.id}_${idx}`,
        id: li.id,
        description: li.description,
        quantity: String(li.quantity),
        unitPriceRupees: paiseToRupeesInput(li.unit_price_paise),
      }));
    }
    return [
      {
        key: "new_0",
        description: "",
        quantity: "1",
        unitPriceRupees: "0",
      },
    ];
  });

  useEffect(() => {
    if (!invoiceId && !clientId && clients.length > 0) {
      setClientId(search.clientId ?? clients[0].id);
    }
  }, [invoiceId, clientId, clients, search.clientId]);

  const [showQuickClient, setShowQuickClient] = useState(false);
  const [quickClientName, setQuickClientName] = useState("");
  const [quickClientCompany, setQuickClientCompany] = useState("");
  const [quickClientEmail, setQuickClientEmail] = useState("");
  const [quickClientGstin, setQuickClientGstin] = useState("");
  const [savingClient, setSavingClient] = useState(false);
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [error, setError] = useState("");

  const parsedItems = useMemo(() => {
    return items.map((item) => {
      const qty = Math.max(0, Number.parseFloat(item.quantity) || 0);
      const unitPaise = rupeesToPaise(item.unitPriceRupees);
      const lineTotal = computeLineTotalPaise(qty, unitPaise);
      return {
        ...item,
        qty,
        unitPaise,
        lineTotal,
      };
    });
  }, [items]);

  const math = useMemo(() => {
    const subtotal = parsedItems.reduce((sum, li) => sum + li.lineTotal, 0);
    const rawDiscount = rupeesToPaise(discountRupees);
    const discount = Math.min(subtotal, rawDiscount);
    const taxable = Math.max(0, subtotal - discount);
    const rate = Math.max(0, Math.min(100, Number.parseFloat(taxRate) || 0));
    const tax = Math.round((taxable * rate) / 100);
    const total = taxable + tax;
    return { subtotal, discount, taxable, rate, tax, total };
  }, [parsedItems, discountRupees, taxRate]);

  const addLineItem = () => {
    setItems((prev) => [
      ...prev,
      {
        key: `new_${Date.now()}_${prev.length}`,
        description: "",
        quantity: "1",
        unitPriceRupees: "0",
      },
    ]);
  };

  const removeLineItem = (key: string) => {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((item) => item.key !== key)));
  };

  const updateLineItem = (key: string, patch: Partial<EditableLineItem>) => {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const handleQuickAddClient = async () => {
    if (!quickClientName.trim() && !quickClientCompany.trim()) return;
    setSavingClient(true);
    try {
      const newClientId = await upsertClient({
        name: quickClientName.trim() || quickClientCompany.trim(),
        company: quickClientCompany.trim(),
        email: quickClientEmail.trim(),
        phone: "",
        address: "",
        gstin: quickClientGstin.trim(),
      });
      setClientId(newClientId);
      setQuickClientName("");
      setQuickClientCompany("");
      setQuickClientEmail("");
      setQuickClientGstin("");
      setShowQuickClient(false);
    } finally {
      setSavingClient(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!number.trim()) {
      setError("Invoice number is required.");
      return;
    }
    if (!clientId) {
      setError("Please select or add a client.");
      return;
    }
    const validItems = parsedItems.filter(
      (item) => item.description.trim() !== "" || item.lineTotal > 0,
    );
    if (validItems.length === 0) {
      setError("Add at least one line item with a description or rate.");
      return;
    }

    setError("");
    setSavingInvoice(true);
    try {
      const payload = {
        number: number.trim(),
        client_id: clientId,
        date,
        due_date: dueDate,
        status,
        tax_rate: math.rate,
        discount_paise: math.discount,
        notes: notes.trim(),
      };
      const itemDrafts = validItems.map((li) => ({
        id: li.id,
        description: li.description.trim() || "Service item",
        quantity: li.qty > 0 ? li.qty : 1,
        unit_price_paise: li.unitPaise,
      }));

      if (existing) {
        await updateInvoice(existing.id, payload, itemDrafts);
        navigate(`/invoices/${existing.id}`);
      } else {
        const createdId = await createInvoice(payload, itemDrafts);
        navigate(`/invoices/${createdId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save invoice.");
    } finally {
      setSavingInvoice(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-48 rounded bg-muted animate-pulse" />
        <div className="h-80 rounded-lg border bg-card animate-pulse" />
      </div>
    );
  }

  if (invoiceId && !existing) {
    return (
      <div className="rounded-lg border bg-card p-10 text-center space-y-4">
        <h1 className="text-xl font-semibold">Invoice not found</h1>
        <p className="text-sm text-muted-foreground">
          This invoice may have been deleted from your workspace.
        </p>
        <Button asChild variant="outline">
          <Link to="/invoices" search={{}}>
            <ArrowLeft className="size-4" /> Back to invoices
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link
              to={existing ? "/invoices/$id" : "/invoices"}
              params={existing ? { id: existing.id } : undefined}
            >
              <ArrowLeft className="size-4" /> Back
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {existing ? `Edit ${existing.number}` : "New invoice"}
            </h1>
            <p className="text-xs text-muted-foreground">
              Every line item and tax calculation updates live with transparent math.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-lg border bg-card p-6 space-y-5">
            <h2 className="text-base font-semibold text-foreground">Invoice details</h2>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Invoice Number
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  className="h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Issue Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-foreground">Bill To Client</label>
                  <button
                    type="button"
                    onClick={() => setShowQuickClient((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    <UserPlus className="size-3.5" />
                    {showQuickClient ? "Close quick add" : "Quick add client"}
                  </button>
                </div>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="">Select a client...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company ? `${c.company} (${c.name})` : c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as InvoiceBaseStatus)}
                  className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="draft">Draft</option>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
            </div>

            {showQuickClient && (
              <div className="rounded-lg bg-muted/60 border p-4 space-y-3">
                <p className="text-xs font-medium text-foreground">Quick-add client</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="Contact name *"
                    value={quickClientName}
                    onChange={(e) => setQuickClientName(e.target.value)}
                    className="h-9 rounded-md border bg-card px-3 text-sm focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    maxLength={160}
                    placeholder="Company name"
                    value={quickClientCompany}
                    onChange={(e) => setQuickClientCompany(e.target.value)}
                    className="h-9 rounded-md border bg-card px-3 text-sm focus:outline-none focus:border-primary"
                  />
                  <input
                    type="email"
                    maxLength={160}
                    placeholder="Billing email"
                    value={quickClientEmail}
                    onChange={(e) => setQuickClientEmail(e.target.value)}
                    className="h-9 rounded-md border bg-card px-3 text-sm focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    maxLength={32}
                    placeholder="GSTIN (optional)"
                    value={quickClientGstin}
                    onChange={(e) => setQuickClientGstin(e.target.value.toUpperCase())}
                    className="h-9 rounded-md border bg-card px-3 font-mono text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingClient}
                    onClick={() => void handleQuickAddClient()}
                  >
                    {savingClient ? "Saving..." : "Save & select client"}
                  </Button>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-lg border bg-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Line items</h2>
              <Button type="button" variant="outline" size="sm" onClick={addLineItem}>
                <Plus className="size-3.5" /> Add item
              </Button>
            </div>

            <div className="space-y-3">
              <div className="hidden sm:grid sm:grid-cols-12 gap-3 text-xs font-medium text-muted-foreground px-1">
                <span className="col-span-6">Description</span>
                <span className="col-span-2 text-right">Qty</span>
                <span className="col-span-2 text-right">Rate (₹)</span>
                <span className="col-span-2 text-right">Amount</span>
              </div>

              {parsedItems.map((item, idx) => (
                <div
                  key={item.key}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start border-b pb-3 last:border-0 last:pb-0"
                >
                  <div className="sm:col-span-6">
                    <label className="sm:hidden block text-xs text-muted-foreground mb-1">
                      Item {idx + 1} Description
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={item.description}
                      onChange={(e) =>
                        updateLineItem(item.key, { description: e.target.value })
                      }
                      placeholder="Frontend design & React architecture (hours)"
                      className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:contents gap-3">
                    <div className="sm:col-span-2">
                      <label className="sm:hidden block text-xs text-muted-foreground mb-1">
                        Qty
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={item.quantity}
                        onChange={(e) =>
                          updateLineItem(item.key, { quantity: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border bg-background px-3 text-right font-mono tabular-nums text-sm focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="sm:hidden block text-xs text-muted-foreground mb-1">
                        Rate (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unitPriceRupees}
                        onChange={(e) =>
                          updateLineItem(item.key, { unitPriceRupees: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border bg-background px-3 text-right font-mono tabular-nums text-sm focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2 h-10">
                    <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                      {formatPaise(item.lineTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeLineItem(item.key)}
                      disabled={items.length <= 1}
                      title="Remove line item"
                      className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-muted disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border bg-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-foreground">Tax, discount & notes</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  Discount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountRupees}
                  onChange={(e) => setDiscountRupees(e.target.value)}
                  className="h-10 w-full rounded-lg border bg-background px-3 font-mono tabular-nums text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-foreground">GST / Tax Rate (%)</label>
                  <div className="flex items-center gap-1.5 text-xs">
                    {[0, 5, 12, 18].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTaxRate(String(preset))}
                        className={`px-1.5 py-0.5 rounded font-mono cursor-pointer transition-colors ${
                          Number(taxRate) === preset
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="h-10 w-full rounded-lg border bg-background px-3 font-mono tabular-nums text-sm focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Payment Terms / Notes
              </label>
              <textarea
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Payment instructions, milestone details, or bank remarks..."
                className="w-full rounded-lg border bg-background p-3 text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </section>
        </div>

        <aside className="lg:col-span-4 lg:sticky lg:top-22 space-y-4">
          <div className="rounded-lg border bg-card p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">Transparent math</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Every subtotal, deduction, and tax step shown explicitly.
              </p>
            </div>

            <div className="space-y-2.5 border-t pt-4 text-xs">
              {parsedItems.map((li, idx) => (
                <div key={li.key} className="flex items-baseline justify-between gap-3">
                  <span className="text-muted-foreground truncate">
                    #{idx + 1}: {li.qty} × {formatPaise(li.unitPaise)}
                  </span>
                  <span className="font-mono tabular-nums text-foreground shrink-0">
                    {formatPaise(li.lineTotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t pt-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Subtotal ({parsedItems.length} items)</span>
                <span className="font-mono tabular-nums font-medium">
                  {formatPaise(math.subtotal)}
                </span>
              </div>

              {math.discount > 0 && (
                <div className="flex items-center justify-between text-success">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">−{formatPaise(math.discount)}</span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Taxable base</span>
                <span className="font-mono tabular-nums">{formatPaise(math.taxable)}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  GST ({math.rate}% × {formatPaise(math.taxable)})
                </span>
                <span className="font-mono tabular-nums">{formatPaise(math.tax)}</span>
              </div>

              <div className="flex items-baseline justify-between border-t pt-3 mt-1">
                <span className="font-semibold text-foreground">Grand Total</span>
                <span className="font-mono tabular-nums text-xl font-semibold text-foreground">
                  {formatPaise(math.total)}
                </span>
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-destructive" role="alert">
                {error}
              </p>
            )}

            <div className="space-y-2 pt-1">
              <Button type="submit" className="w-full" disabled={savingInvoice}>
                <Save className="size-4" />
                {savingInvoice
                  ? "Saving..."
                  : existing
                    ? "Save changes"
                    : "Save & preview A4"}
              </Button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
