import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { Check, Download, LogOut, RotateCcw, Trash2, Upload } from "lucide-react";
import { Button } from "../components/ui/button";
import { useAuth } from "../lib/auth";
import { useStore, type StoreData } from "../lib/store";

export function Profile() {
  const { user, signOutUser } = useAuth();
  const {
    profile,
    clients,
    invoices,
    line_items,
    loading,
    updateProfile,
    resetSampleData,
    clearAllData,
    importStoreData,
  } = useStore();

  const [form, setForm] = useState(profile);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [dataBusy, setDataBusy] = useState(false);
  const [importStatus, setImportStatus] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await updateProfile({
        ...form,
        gstin: form.gstin.trim().toUpperCase(),
        ifsc: form.ifsc.trim().toUpperCase(),
        default_tax_rate: Math.max(0, Number(form.default_tax_rate) || 0),
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2400);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleExportJSON = () => {
    const payload: StoreData = { profile, clients, invoices, line_items };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `invoicely-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDataBusy(true);
    setImportStatus("");
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      await importStoreData(parsed);
      setImportStatus("Backup restored to your cloud workspace.");
    } catch {
      setImportStatus("Could not parse backup file. Please select a valid Invoicely JSON.");
    } finally {
      setDataBusy(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your sender details, tax defaults, and payment instructions appear on every A4 invoice.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user?.email && (
            <span className="text-xs text-muted-foreground truncate max-w-[220px]">
              {user.email}
            </span>
          )}
          <Button size="sm" className="btn-shine" onClick={() => void signOutUser()}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="h-96 rounded-lg border bg-card animate-pulse" />
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="rounded-lg border bg-card p-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Business / Freelancer Name
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Billing Email
              </label>
              <input
                type="email"
                maxLength={160}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Phone Number
              </label>
              <input
                type="text"
                maxLength={40}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                GSTIN / PAN
              </label>
              <input
                type="text"
                maxLength={32}
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Office Address
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border bg-background p-3 text-sm focus:outline-none focus:border-primary"
            />
          </div>

          <div className="border-t pt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                UPI ID (generates QR code on A4 invoices)
              </label>
              <input
                type="text"
                maxLength={100}
                value={form.upi_id}
                onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
                className="h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Bank Name & Branch
              </label>
              <input
                type="text"
                maxLength={140}
                value={form.bank_name}
                onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Account Number
              </label>
              <input
                type="text"
                maxLength={40}
                value={form.account_number}
                onChange={(e) => setForm({ ...form, account_number: e.target.value })}
                className="h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                IFSC Code
              </label>
              <input
                type="text"
                maxLength={20}
                value={form.ifsc}
                onChange={(e) => setForm({ ...form, ifsc: e.target.value.toUpperCase() })}
                className="h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="border-t pt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Invoice Number Prefix
              </label>
              <input
                type="text"
                maxLength={24}
                value={form.invoice_prefix}
                onChange={(e) => setForm({ ...form, invoice_prefix: e.target.value })}
                className="h-10 w-full rounded-lg border bg-background px-3 font-mono text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Default GST Rate (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={form.default_tax_rate}
                onChange={(e) =>
                  setForm({ ...form, default_tax_rate: Number(e.target.value) })
                }
                className="h-10 w-full rounded-lg border bg-background px-3 font-mono tabular-nums text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Default Payment Notes
            </label>
            <textarea
              rows={2}
              maxLength={800}
              value={form.default_notes}
              onChange={(e) => setForm({ ...form, default_notes: e.target.value })}
              className="w-full rounded-lg border bg-background p-3 text-sm focus:outline-none focus:border-primary"
            />
          </div>

          {formError && <p className="text-xs font-medium text-destructive">{formError}</p>}

          <div className="flex items-center justify-between gap-4 pt-2">
            <div className="text-xs text-success font-medium">
              {savedNotice && (
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-4" /> Profile saved to cloud
                </span>
              )}
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save profile"}
            </Button>
          </div>
        </form>
      )}

      <section className="rounded-lg border bg-card p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Cloud workspace & backups
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {invoices.length} invoices and {clients.length} clients synced to your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={handleExportJSON}>
            <Download className="size-4" /> Export JSON backup
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={dataBusy}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="size-4" /> Import JSON backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportJSON(e)}
            className="hidden"
          />

          <Button
            variant="outline"
            size="sm"
            disabled={dataBusy}
            onClick={async () => {
              setDataBusy(true);
              try {
                await resetSampleData();
                setImportStatus("Sample invoices and clients loaded.");
              } finally {
                setDataBusy(false);
              }
            }}
          >
            <RotateCcw className="size-4" /> Load sample data
          </Button>

          {confirmClear ? (
            <div className="inline-flex items-center gap-2">
              <Button
                variant="destructive"
                size="sm"
                disabled={dataBusy}
                onClick={async () => {
                  setDataBusy(true);
                  try {
                    await clearAllData();
                    setConfirmClear(false);
                    setImportStatus("All invoices and clients cleared.");
                  } finally {
                    setDataBusy(false);
                  }
                }}
              >
                Confirm clear all
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={dataBusy}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 className="size-4 text-destructive" /> Clear all records
            </Button>
          )}
        </div>

        {importStatus && (
          <p className="text-xs font-medium text-foreground">{importStatus}</p>
        )}
      </section>
    </div>
  );
}
