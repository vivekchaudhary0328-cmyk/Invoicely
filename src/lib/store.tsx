import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import { useAuth } from "./auth";
import { db, handleFirestoreError, OperationType } from "./firebase";
import { computeLineTotalPaise } from "./money";
import {
  backupImportSchema,
  clientWriteSchema,
  invoiceWriteSchema,
  lineItemWriteSchema,
  profileWriteSchema,
} from "./validation";

export type InvoiceBaseStatus = "paid" | "pending" | "draft";
export type InvoiceStatus = InvoiceBaseStatus | "overdue";

export interface Client {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
  createdAt?: Timestamp;
}

export interface Invoice {
  id: string;
  number: string;
  client_id: string;
  date: string;
  due_date: string;
  status: InvoiceBaseStatus;
  tax_rate: number;
  discount_paise: number;
  notes: string;
  paid_at?: string;
  createdAt?: Timestamp;
}

export interface LineItem {
  id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price_paise: number;
  sort_order?: number;
}

export interface BusinessProfile {
  name: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
  upi_id: string;
  bank_name: string;
  account_number: string;
  ifsc: string;
  invoice_prefix: string;
  default_tax_rate: number;
  default_notes: string;
}

export interface StoreData {
  clients: Client[];
  invoices: Invoice[];
  line_items: LineItem[];
  profile: BusinessProfile;
}

function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function defaultProfile(displayName?: string | null, email?: string | null): BusinessProfile {
  return {
    name: displayName?.trim() || "My Freelance Studio",
    email: email?.trim() || "",
    phone: "",
    address: "",
    gstin: "",
    upi_id: "",
    bank_name: "",
    account_number: "",
    ifsc: "",
    invoice_prefix: "INV-2026-",
    default_tax_rate: 18,
    default_notes:
      "Payment due within 14 days via UPI or NEFT/IMPS. Please quote invoice number in transfer remarks.",
  };
}

export function createSeedData(): StoreData {
  return {
    profile: {
      name: "Aarav Studio & Systems",
      email: "billing@aaravstudio.in",
      phone: "+91 98110 42190",
      address: "42 Indiranagar 100ft Road, Bengaluru, Karnataka 560038",
      gstin: "29AABCA4812F1Z4",
      upi_id: "aaravstudio@okicici",
      bank_name: "ICICI Bank, Indiranagar Branch",
      account_number: "004205019284",
      ifsc: "ICIC0000042",
      invoice_prefix: "INV-2026-",
      default_tax_rate: 18,
      default_notes:
        "Payment due within 14 days via UPI or NEFT/IMPS. Please quote invoice number in transfer remarks.",
    },
    clients: [
      {
        id: "cli_kestrel",
        name: "Neha Kapoor",
        company: "Kestrel Logistics Pvt Ltd",
        email: "accounts@kestrellogistics.in",
        phone: "+91 98204 11820",
        address: "Level 6, Peninsula Corporate Park, Lower Parel, Mumbai 400013",
        gstin: "27AAACK9241D1Z8",
      },
      {
        id: "cli_veridian",
        name: "Rohan Deshmukh",
        company: "Veridian Climate Tech",
        email: "finance@veridian.earth",
        phone: "+91 99001 77412",
        address: "18 Koregaon Park Annex, Pune, Maharashtra 411001",
        gstin: "27AABCV3819M1Z2",
      },
      {
        id: "cli_sattva",
        name: "Meera Nair",
        company: "Sattva Health Labs",
        email: "ap@sattvalabs.co.in",
        phone: "+91 98450 63109",
        address: "712 Residency Road, Ashok Nagar, Bengaluru 560025",
        gstin: "29AADCS7720R1Z1",
      },
    ],
    invoices: [
      {
        id: "inv_001",
        number: "INV-2026-001",
        client_id: "cli_kestrel",
        date: todayISO(-28),
        due_date: todayISO(-14),
        status: "paid",
        tax_rate: 18,
        discount_paise: 0,
        notes: "Paid via NEFT. Thank you for the prompt settlement.",
        paid_at: todayISO(-16),
      },
      {
        id: "inv_002",
        number: "INV-2026-002",
        client_id: "cli_veridian",
        date: todayISO(-20),
        due_date: todayISO(-4),
        status: "pending",
        tax_rate: 18,
        discount_paise: 500000,
        notes: "Payment due within 14 days via UPI or NEFT/IMPS. Early milestone discount applied.",
      },
      {
        id: "inv_003",
        number: "INV-2026-003",
        client_id: "cli_sattva",
        date: todayISO(-5),
        due_date: todayISO(9),
        status: "pending",
        tax_rate: 18,
        discount_paise: 0,
        notes: "Payment due within 14 days via UPI or NEFT/IMPS. Please quote invoice number in transfer remarks.",
      },
      {
        id: "inv_004",
        number: "INV-2026-004",
        client_id: "cli_kestrel",
        date: todayISO(-1),
        due_date: todayISO(13),
        status: "draft",
        tax_rate: 18,
        discount_paise: 0,
        notes: "Draft scope for Q1 telemetry dashboard retainer.",
      },
    ],
    line_items: [
      {
        id: "li_001",
        invoice_id: "inv_001",
        description: "Shipment tracking UI architecture & component library",
        quantity: 40,
        unit_price_paise: 220000,
      },
      {
        id: "li_002",
        invoice_id: "inv_001",
        description: "Performance audit & print-ready waybill PDF templates",
        quantity: 1,
        unit_price_paise: 1800000,
      },
      {
        id: "li_003",
        invoice_id: "inv_002",
        description: "Carbon ledger data table & CSV export engine",
        quantity: 32,
        unit_price_paise: 250000,
      },
      {
        id: "li_004",
        invoice_id: "inv_002",
        description: "Design system tokens & WCAG AA accessibility pass",
        quantity: 12,
        unit_price_paise: 200000,
      },
      {
        id: "li_005",
        invoice_id: "inv_003",
        description: "Patient intake workflow & prescription print layout",
        quantity: 28,
        unit_price_paise: 240000,
      },
      {
        id: "li_006",
        invoice_id: "inv_004",
        description: "Monthly frontend retainer & uptime monitoring hooks",
        quantity: 1,
        unit_price_paise: 4500000,
      },
    ],
  };
}

export function effectiveStatus(inv: Invoice): InvoiceStatus {
  if (inv.status === "pending" && inv.due_date && inv.due_date < todayISO(0)) {
    return "overdue";
  }
  return inv.status;
}

export interface InvoiceTotals {
  items: Array<LineItem & { lineTotal: number }>;
  subtotal: number;
  discount: number;
  taxable: number;
  taxRate: number;
  tax: number;
  total: number;
}

export function invoiceTotals(
  inv: Pick<Invoice, "id" | "tax_rate" | "discount_paise">,
  lineItems: LineItem[],
): InvoiceTotals {
  const matched = lineItems
    .filter((li) => li.invoice_id === inv.id)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((li) => ({
      ...li,
      lineTotal: computeLineTotalPaise(li.quantity, li.unit_price_paise),
    }));

  const subtotal = matched.reduce((sum, item) => sum + item.lineTotal, 0);
  const discount = Math.min(subtotal, Math.max(0, Math.round(inv.discount_paise || 0)));
  const taxable = Math.max(0, subtotal - discount);
  const taxRate = Number.isFinite(inv.tax_rate) && inv.tax_rate >= 0 ? inv.tax_rate : 0;
  const tax = Math.round((taxable * taxRate) / 100);
  const total = taxable + tax;

  return {
    items: matched,
    subtotal,
    discount,
    taxable,
    taxRate,
    tax,
    total,
  };
}

export interface LineItemDraft {
  id?: string;
  description: string;
  quantity: number;
  unit_price_paise: number;
}

export interface StoreContextValue extends StoreData {
  loading: boolean;
  hasProfileSaved: boolean;
  createInvoice: (
    invoice: Omit<Invoice, "id" | "createdAt">,
    items: LineItemDraft[],
  ) => Promise<string>;
  updateInvoice: (
    id: string,
    patch: Partial<Omit<Invoice, "id" | "createdAt">>,
    items?: LineItemDraft[],
  ) => Promise<void>;
  setInvoiceStatus: (id: string, status: InvoiceBaseStatus) => Promise<void>;
  duplicateInvoice: (id: string) => Promise<string | null>;
  deleteInvoice: (id: string) => Promise<void>;
  upsertClient: (client: Omit<Client, "id" | "createdAt"> & { id?: string }) => Promise<string>;
  deleteClient: (id: string) => Promise<void>;
  updateProfile: (patch: Partial<BusinessProfile>) => Promise<void>;
  resetSampleData: () => Promise<void>;
  clearAllData: () => Promise<void>;
  importStoreData: (data: unknown) => Promise<void>;
  nextInvoiceNumber: () => string;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function makeId(prefix: string): string {
  const raw =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 10)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `${prefix}_${raw}`;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;

  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [profile, setProfile] = useState<BusinessProfile>(() =>
    defaultProfile(user?.displayName, user?.email),
  );
  const [hasProfileSaved, setHasProfileSaved] = useState(false);

  const [profileLoaded, setProfileLoaded] = useState(false);
  const [clientsLoaded, setClientsLoaded] = useState(false);
  const [invoicesLoaded, setInvoicesLoaded] = useState(false);
  const [lineItemsRevision, setLineItemsRevision] = useState(0);

  const fetchAllLineItems = useCallback(
    async (userId: string, invoiceIds: string[]) => {
      if (invoiceIds.length === 0) {
        setLineItems([]);
        return;
      }
      const chunks = await Promise.all(
        invoiceIds.map(async (invId) => {
          const path = `users/${userId}/invoices/${invId}/line_items`;
          try {
            const q = query(
              collection(db, path),
              where("user_id", "==", userId),
              limit(100),
            );
            const snap = await getDocs(q);
            return snap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                invoice_id: String(raw.invoice_id ?? invId),
                description: String(raw.description ?? ""),
                quantity: Number(raw.quantity ?? 1),
                unit_price_paise: Number(raw.unit_price_paise ?? 0),
                sort_order: Number(raw.sort_order ?? 0),
              } satisfies LineItem;
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.LIST, path);
          }
        }),
      );
      setLineItems(chunks.flat());
    },
    [],
  );

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setClients([]);
      setInvoices([]);
      setLineItems([]);
      setProfile(defaultProfile(null, null));
      setHasProfileSaved(false);
      setProfileLoaded(true);
      setClientsLoaded(true);
      setInvoicesLoaded(true);
      return;
    }

    setProfileLoaded(false);
    setClientsLoaded(false);
    setInvoicesLoaded(false);

    const profilePath = `users/${uid}/profile/main`;
    const unsubProfile = onSnapshot(
      doc(db, profilePath),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setProfile({
            name: String(d.name ?? ""),
            email: String(d.email ?? ""),
            phone: String(d.phone ?? ""),
            address: String(d.address ?? ""),
            gstin: String(d.gstin ?? ""),
            upi_id: String(d.upi_id ?? ""),
            bank_name: String(d.bank_name ?? ""),
            account_number: String(d.account_number ?? ""),
            ifsc: String(d.ifsc ?? ""),
            invoice_prefix: String(d.invoice_prefix ?? "INV-2026-"),
            default_tax_rate: Number(d.default_tax_rate ?? 18),
            default_notes: String(d.default_notes ?? ""),
          });
          setHasProfileSaved(true);
        } else {
          setProfile(defaultProfile(user?.displayName, user?.email));
          setHasProfileSaved(false);
        }
        setProfileLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, profilePath);
      },
    );

    const clientsPath = `users/${uid}/clients`;
    const unsubClients = onSnapshot(
      query(collection(db, clientsPath), where("user_id", "==", uid), limit(200)),
      (snap) => {
        const list: Client[] = snap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            name: String(raw.name ?? ""),
            company: String(raw.company ?? ""),
            email: String(raw.email ?? ""),
            phone: String(raw.phone ?? ""),
            address: String(raw.address ?? ""),
            gstin: String(raw.gstin ?? ""),
            createdAt: raw.createdAt as Timestamp | undefined,
          };
        });
        setClients(list);
        setClientsLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, clientsPath);
      },
    );

    const invoicesPath = `users/${uid}/invoices`;
    const unsubInvoices = onSnapshot(
      query(collection(db, invoicesPath), where("user_id", "==", uid), limit(200)),
      (snap) => {
        const list: Invoice[] = snap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            number: String(raw.number ?? ""),
            client_id: String(raw.client_id ?? ""),
            date: String(raw.date ?? todayISO(0)),
            due_date: String(raw.due_date ?? todayISO(14)),
            status: (raw.status as InvoiceBaseStatus) ?? "draft",
            tax_rate: Number(raw.tax_rate ?? 18),
            discount_paise: Number(raw.discount_paise ?? 0),
            notes: String(raw.notes ?? ""),
            paid_at: raw.paid_at ? String(raw.paid_at) : undefined,
            createdAt: raw.createdAt as Timestamp | undefined,
          };
        });
        setInvoices(list);
        void fetchAllLineItems(
          uid,
          list.map((inv) => inv.id),
        ).finally(() => setInvoicesLoaded(true));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, invoicesPath);
      },
    );

    return () => {
      unsubProfile();
      unsubClients();
      unsubInvoices();
    };
  }, [authReady, uid, user?.displayName, user?.email, fetchAllLineItems]);

  useEffect(() => {
    if (!uid || lineItemsRevision === 0) return;
    void fetchAllLineItems(
      uid,
      invoices.map((inv) => inv.id),
    );
  }, [uid, lineItemsRevision, invoices, fetchAllLineItems]);

  const loading = !authReady || (Boolean(uid) && (!profileLoaded || !clientsLoaded || !invoicesLoaded));

  const value = useMemo<StoreContextValue>(() => {
    const nextInvoiceNumberFromState = (list: Invoice[], prefix: string): string => {
      const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`^${escaped}(\\d+)$`);
      let maxNum = 0;
      for (const inv of list) {
        const match = inv.number.match(re);
        if (match) {
          const n = Number.parseInt(match[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
      return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
    };

    const requireUid = () => {
      if (!uid) throw new Error("You must be signed in to save changes.");
      return uid;
    };

    return {
      clients,
      invoices,
      line_items: lineItems,
      profile,
      loading,
      hasProfileSaved,
      nextInvoiceNumber: () =>
        nextInvoiceNumberFromState(invoices, profile.invoice_prefix),

      createInvoice: async (invoiceInput, itemsInput) => {
        const activeUid = requireUid();
        const id = makeId("inv");
        const paidAt =
          invoiceInput.status === "paid" ? invoiceInput.paid_at || todayISO(0) : "";

        const validInvoice = invoiceWriteSchema.parse({
          user_id: activeUid,
          number: invoiceInput.number,
          client_id: invoiceInput.client_id,
          date: invoiceInput.date,
          due_date: invoiceInput.due_date,
          status: invoiceInput.status,
          tax_rate: invoiceInput.tax_rate,
          discount_paise: Math.max(0, Math.round(invoiceInput.discount_paise)),
          notes: invoiceInput.notes ?? "",
          paid_at: paidAt,
        });

        const batch = writeBatch(db);
        const invPath = `users/${activeUid}/invoices/${id}`;
        batch.set(doc(db, invPath), {
          ...validInvoice,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        itemsInput.forEach((item, idx) => {
          const itemId = item.id && item.id.trim() ? item.id.trim() : makeId("li");
          const validItem = lineItemWriteSchema.parse({
            user_id: activeUid,
            invoice_id: id,
            description: item.description.trim() || "Service item",
            quantity: item.quantity > 0 ? item.quantity : 1,
            unit_price_paise: Math.max(0, Math.round(item.unit_price_paise)),
            sort_order: idx,
          });
          batch.set(doc(db, `users/${activeUid}/invoices/${id}/line_items/${itemId}`), {
            ...validItem,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        try {
          await batch.commit();
          setLineItemsRevision((r) => r + 1);
          return id;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, invPath);
        }
      },

      updateInvoice: async (id, patch, itemsInput) => {
        const activeUid = requireUid();
        const existing = invoices.find((inv) => inv.id === id);
        if (!existing) throw new Error("Invoice not found.");

        const nextStatus = patch.status ?? existing.status;
        const paidAt =
          nextStatus === "paid"
            ? patch.paid_at ?? existing.paid_at ?? todayISO(0)
            : "";

        const validInvoice = invoiceWriteSchema.parse({
          user_id: activeUid,
          number: patch.number ?? existing.number,
          client_id: patch.client_id ?? existing.client_id,
          date: patch.date ?? existing.date,
          due_date: patch.due_date ?? existing.due_date,
          status: nextStatus,
          tax_rate: patch.tax_rate ?? existing.tax_rate,
          discount_paise: Math.max(
            0,
            Math.round(patch.discount_paise ?? existing.discount_paise),
          ),
          notes: patch.notes ?? existing.notes,
          paid_at: paidAt,
        });

        const invPath = `users/${activeUid}/invoices/${id}`;
        const batch = writeBatch(db);
        batch.update(doc(db, invPath), {
          number: validInvoice.number,
          client_id: validInvoice.client_id,
          date: validInvoice.date,
          due_date: validInvoice.due_date,
          status: validInvoice.status,
          tax_rate: validInvoice.tax_rate,
          discount_paise: validInvoice.discount_paise,
          notes: validInvoice.notes,
          paid_at: validInvoice.paid_at,
          updatedAt: serverTimestamp(),
        });

        if (itemsInput) {
          const oldItems = lineItems.filter((li) => li.invoice_id === id);
          for (const old of oldItems) {
            batch.delete(
              doc(db, `users/${activeUid}/invoices/${id}/line_items/${old.id}`),
            );
          }
          itemsInput.forEach((item, idx) => {
            const itemId = makeId("li");
            const validItem = lineItemWriteSchema.parse({
              user_id: activeUid,
              invoice_id: id,
              description: item.description.trim() || "Service item",
              quantity: item.quantity > 0 ? item.quantity : 1,
              unit_price_paise: Math.max(0, Math.round(item.unit_price_paise)),
              sort_order: idx,
            });
            batch.set(
              doc(db, `users/${activeUid}/invoices/${id}/line_items/${itemId}`),
              {
                ...validItem,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
            );
          });
        }

        try {
          await batch.commit();
          setLineItemsRevision((r) => r + 1);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, invPath);
        }
      },

      setInvoiceStatus: async (id, status) => {
        const activeUid = requireUid();
        const invPath = `users/${activeUid}/invoices/${id}`;
        try {
          await updateDoc(doc(db, invPath), {
            status,
            paid_at: status === "paid" ? todayISO(0) : "",
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, invPath);
        }
      },

      duplicateInvoice: async (id) => {
        const activeUid = requireUid();
        const source = invoices.find((inv) => inv.id === id);
        if (!source) return null;
        const sourceItems = lineItems.filter((li) => li.invoice_id === id);
        const newId = makeId("inv");
        const nextNum = nextInvoiceNumberFromState(invoices, profile.invoice_prefix);

        const validInvoice = invoiceWriteSchema.parse({
          user_id: activeUid,
          number: nextNum,
          client_id: source.client_id,
          date: todayISO(0),
          due_date: todayISO(14),
          status: "draft",
          tax_rate: source.tax_rate,
          discount_paise: source.discount_paise,
          notes: source.notes,
          paid_at: "",
        });

        const batch = writeBatch(db);
        const invPath = `users/${activeUid}/invoices/${newId}`;
        batch.set(doc(db, invPath), {
          ...validInvoice,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        sourceItems.forEach((item, idx) => {
          const itemId = makeId("li");
          const validItem = lineItemWriteSchema.parse({
            user_id: activeUid,
            invoice_id: newId,
            description: item.description,
            quantity: item.quantity,
            unit_price_paise: item.unit_price_paise,
            sort_order: idx,
          });
          batch.set(
            doc(db, `users/${activeUid}/invoices/${newId}/line_items/${itemId}`),
            {
              ...validItem,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          );
        });

        try {
          await batch.commit();
          setLineItemsRevision((r) => r + 1);
          return newId;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, invPath);
        }
      },

      deleteInvoice: async (id) => {
        const activeUid = requireUid();
        const invPath = `users/${activeUid}/invoices/${id}`;
        const batch = writeBatch(db);
        const childItems = lineItems.filter((li) => li.invoice_id === id);
        for (const item of childItems) {
          batch.delete(
            doc(db, `users/${activeUid}/invoices/${id}/line_items/${item.id}`),
          );
        }
        batch.delete(doc(db, invPath));

        try {
          await batch.commit();
          setLineItemsRevision((r) => r + 1);
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, invPath);
        }
      },

      upsertClient: async (clientInput) => {
        const activeUid = requireUid();
        const isEdit = Boolean(clientInput.id && clientInput.id.trim());
        const id = isEdit ? clientInput.id!.trim() : makeId("cli");
        const path = `users/${activeUid}/clients/${id}`;

        const validClient = clientWriteSchema.parse({
          user_id: activeUid,
          name: clientInput.name.trim(),
          company: clientInput.company.trim(),
          email: clientInput.email.trim(),
          phone: clientInput.phone.trim(),
          address: clientInput.address.trim(),
          gstin: clientInput.gstin.trim().toUpperCase(),
        });

        try {
          if (isEdit && clients.some((c) => c.id === id)) {
            await updateDoc(doc(db, path), {
              name: validClient.name,
              company: validClient.company,
              email: validClient.email,
              phone: validClient.phone,
              address: validClient.address,
              gstin: validClient.gstin,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, path), {
              ...validClient,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          return id;
        } catch (error) {
          handleFirestoreError(
            error,
            isEdit ? OperationType.UPDATE : OperationType.CREATE,
            path,
          );
        }
      },

      deleteClient: async (id) => {
        const activeUid = requireUid();
        const path = `users/${activeUid}/clients/${id}`;
        try {
          await deleteDoc(doc(db, path));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      },

      updateProfile: async (patch) => {
        const activeUid = requireUid();
        const path = `users/${activeUid}/profile/main`;
        const merged = {
          ...profile,
          ...patch,
          gstin: (patch.gstin ?? profile.gstin).trim().toUpperCase(),
          ifsc: (patch.ifsc ?? profile.ifsc).trim().toUpperCase(),
        };

        const validProfile = profileWriteSchema.parse({
          user_id: activeUid,
          name: merged.name.trim() || "My Studio",
          email: merged.email.trim(),
          phone: merged.phone.trim(),
          address: merged.address.trim(),
          gstin: merged.gstin,
          upi_id: merged.upi_id.trim(),
          bank_name: merged.bank_name.trim(),
          account_number: merged.account_number.trim(),
          ifsc: merged.ifsc,
          invoice_prefix: merged.invoice_prefix.trim() || "INV-2026-",
          default_tax_rate: Math.max(0, Math.min(100, Number(merged.default_tax_rate) || 0)),
          default_notes: merged.default_notes.trim(),
        });

        try {
          if (hasProfileSaved) {
            await updateDoc(doc(db, path), {
              name: validProfile.name,
              email: validProfile.email,
              phone: validProfile.phone,
              address: validProfile.address,
              gstin: validProfile.gstin,
              upi_id: validProfile.upi_id,
              bank_name: validProfile.bank_name,
              account_number: validProfile.account_number,
              ifsc: validProfile.ifsc,
              invoice_prefix: validProfile.invoice_prefix,
              default_tax_rate: validProfile.default_tax_rate,
              default_notes: validProfile.default_notes,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, path), {
              ...validProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(
            error,
            hasProfileSaved ? OperationType.UPDATE : OperationType.CREATE,
            path,
          );
        }
      },

      resetSampleData: async () => {
        const activeUid = requireUid();
        const seed = createSeedData();
        const batch = writeBatch(db);

        const profilePath = `users/${activeUid}/profile/main`;
        if (hasProfileSaved) {
          batch.update(doc(db, profilePath), {
            ...seed.profile,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(doc(db, profilePath), {
            user_id: activeUid,
            ...seed.profile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        for (const c of seed.clients) {
          batch.set(doc(db, `users/${activeUid}/clients/${c.id}`), {
            user_id: activeUid,
            name: c.name,
            company: c.company,
            email: c.email,
            phone: c.phone,
            address: c.address,
            gstin: c.gstin,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        for (const inv of seed.invoices) {
          batch.set(doc(db, `users/${activeUid}/invoices/${inv.id}`), {
            user_id: activeUid,
            number: inv.number,
            client_id: inv.client_id,
            date: inv.date,
            due_date: inv.due_date,
            status: inv.status,
            tax_rate: inv.tax_rate,
            discount_paise: inv.discount_paise,
            notes: inv.notes,
            paid_at: inv.paid_at ?? "",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        seed.line_items.forEach((li, idx) => {
          batch.set(
            doc(
              db,
              `users/${activeUid}/invoices/${li.invoice_id}/line_items/${li.id}`,
            ),
            {
              user_id: activeUid,
              invoice_id: li.invoice_id,
              description: li.description,
              quantity: li.quantity,
              unit_price_paise: li.unit_price_paise,
              sort_order: idx,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          );
        });

        try {
          await batch.commit();
          setLineItemsRevision((r) => r + 1);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${activeUid}`);
        }
      },

      clearAllData: async () => {
        const activeUid = requireUid();
        const batch = writeBatch(db);
        for (const li of lineItems) {
          batch.delete(
            doc(db, `users/${activeUid}/invoices/${li.invoice_id}/line_items/${li.id}`),
          );
        }
        for (const inv of invoices) {
          batch.delete(doc(db, `users/${activeUid}/invoices/${inv.id}`));
        }
        for (const c of clients) {
          batch.delete(doc(db, `users/${activeUid}/clients/${c.id}`));
        }
        try {
          await batch.commit();
          setLineItemsRevision((r) => r + 1);
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `users/${activeUid}`);
        }
      },

      importStoreData: async (rawInput) => {
        const activeUid = requireUid();
        const parsed = backupImportSchema.parse(rawInput);
        const batch = writeBatch(db);

        if (parsed.profile) {
          const merged = { ...profile, ...parsed.profile };
          const validProfile = profileWriteSchema.parse({
            user_id: activeUid,
            name: merged.name.trim() || "My Studio",
            email: merged.email.trim(),
            phone: merged.phone.trim(),
            address: merged.address.trim(),
            gstin: merged.gstin.trim().toUpperCase(),
            upi_id: merged.upi_id.trim(),
            bank_name: merged.bank_name.trim(),
            account_number: merged.account_number.trim(),
            ifsc: merged.ifsc.trim().toUpperCase(),
            invoice_prefix: merged.invoice_prefix.trim() || "INV-2026-",
            default_tax_rate: merged.default_tax_rate,
            default_notes: merged.default_notes.trim(),
          });
          const profilePath = `users/${activeUid}/profile/main`;
          if (hasProfileSaved) {
            batch.update(doc(db, profilePath), {
              ...validProfile,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(doc(db, profilePath), {
              ...validProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }

        for (const c of parsed.clients) {
          const validClient = clientWriteSchema.parse({
            user_id: activeUid,
            name: c.name.trim() || "Client",
            company: c.company.trim(),
            email: c.email.trim(),
            phone: c.phone.trim(),
            address: c.address.trim(),
            gstin: c.gstin.trim().toUpperCase(),
          });
          batch.set(doc(db, `users/${activeUid}/clients/${c.id}`), {
            ...validClient,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        for (const inv of parsed.invoices) {
          const validInvoice = invoiceWriteSchema.parse({
            user_id: activeUid,
            number: inv.number,
            client_id: inv.client_id,
            date: inv.date,
            due_date: inv.due_date,
            status: inv.status,
            tax_rate: inv.tax_rate,
            discount_paise: inv.discount_paise,
            notes: inv.notes,
            paid_at: inv.status === "paid" ? inv.paid_at ?? todayISO(0) : "",
          });
          batch.set(doc(db, `users/${activeUid}/invoices/${inv.id}`), {
            ...validInvoice,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        parsed.line_items.forEach((li, idx) => {
          const validItem = lineItemWriteSchema.parse({
            user_id: activeUid,
            invoice_id: li.invoice_id,
            description: li.description.trim() || "Service item",
            quantity: li.quantity,
            unit_price_paise: li.unit_price_paise,
            sort_order: idx,
          });
          batch.set(
            doc(
              db,
              `users/${activeUid}/invoices/${li.invoice_id}/line_items/${li.id}`,
            ),
            {
              ...validItem,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          );
        });

        try {
          await batch.commit();
          setLineItemsRevision((r) => r + 1);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${activeUid}`);
        }
      },
    };
  }, [uid, clients, invoices, lineItems, profile, loading, hasProfileSaved]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
