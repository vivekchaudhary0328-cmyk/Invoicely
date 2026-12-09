import { z } from "zod";

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const ISO_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export const profileWriteSchema = z.object({
  user_id: z.string().min(1).max(128),
  name: z.string().trim().min(1, "Business name is required").max(120),
  email: z.string().trim().max(160),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(400),
  gstin: z.string().trim().max(32),
  upi_id: z.string().trim().max(100),
  bank_name: z.string().trim().max(140),
  account_number: z.string().trim().max(40),
  ifsc: z.string().trim().max(20),
  invoice_prefix: z.string().trim().min(1, "Invoice prefix is required").max(24),
  default_tax_rate: z.number().min(0).max(100),
  default_notes: z.string().trim().max(800),
});

export const clientWriteSchema = z.object({
  user_id: z.string().min(1).max(128),
  name: z.string().trim().min(1, "Contact name is required").max(120),
  company: z.string().trim().max(160),
  email: z.string().trim().max(160),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(400),
  gstin: z.string().trim().max(32),
});

export const invoiceWriteSchema = z.object({
  user_id: z.string().min(1).max(128),
  number: z.string().trim().min(1, "Invoice number is required").max(40),
  client_id: z.string().min(1).max(128).regex(ID_PATTERN),
  date: z.string().regex(ISO_DATE_PATTERN, "Date must be YYYY-MM-DD"),
  due_date: z.string().regex(ISO_DATE_PATTERN, "Due date must be YYYY-MM-DD"),
  status: z.enum(["draft", "pending", "paid"]),
  tax_rate: z.number().min(0).max(100),
  discount_paise: z.number().int().min(0).max(100_000_000_000),
  notes: z.string().trim().max(1000),
  paid_at: z.union([z.literal(""), z.string().regex(ISO_DATE_PATTERN)]),
});

export const lineItemWriteSchema = z.object({
  user_id: z.string().min(1).max(128),
  invoice_id: z.string().min(1).max(128).regex(ID_PATTERN),
  description: z.string().trim().min(1).max(300),
  quantity: z.number().gt(0).max(1_000_000),
  unit_price_paise: z.number().int().min(0).max(100_000_000_000),
  sort_order: z.number().int().min(0).max(500),
});

export const backupImportSchema = z.object({
  profile: z
    .object({
      name: z.string().max(120).optional(),
      email: z.string().max(160).optional(),
      phone: z.string().max(40).optional(),
      address: z.string().max(400).optional(),
      gstin: z.string().max(32).optional(),
      upi_id: z.string().max(100).optional(),
      bank_name: z.string().max(140).optional(),
      account_number: z.string().max(40).optional(),
      ifsc: z.string().max(20).optional(),
      invoice_prefix: z.string().max(24).optional(),
      default_tax_rate: z.number().min(0).max(100).optional(),
      default_notes: z.string().max(800).optional(),
    })
    .optional(),
  clients: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        name: z.string().max(120),
        company: z.string().max(160).optional().default(""),
        email: z.string().max(160).optional().default(""),
        phone: z.string().max(40).optional().default(""),
        address: z.string().max(400).optional().default(""),
        gstin: z.string().max(32).optional().default(""),
      }),
    )
    .max(200),
  invoices: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        number: z.string().min(1).max(40),
        client_id: z.string().min(1).max(128),
        date: z.string().regex(ISO_DATE_PATTERN),
        due_date: z.string().regex(ISO_DATE_PATTERN),
        status: z.enum(["draft", "pending", "paid"]),
        tax_rate: z.number().min(0).max(100),
        discount_paise: z.number().int().min(0),
        notes: z.string().max(1000).optional().default(""),
        paid_at: z.string().max(20).optional(),
      }),
    )
    .max(200),
  line_items: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        invoice_id: z.string().min(1).max(128),
        description: z.string().max(300),
        quantity: z.number().gt(0).max(1_000_000),
        unit_price_paise: z.number().int().min(0),
      }),
    )
    .max(500),
});
