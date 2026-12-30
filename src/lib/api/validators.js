import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid.").transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Format email tidak valid.").transform((v) => v.toLowerCase()),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(6, "Kata sandi baru minimal 6 karakter.").max(128, "Kata sandi terlalu panjang."),
    confirmPassword: z.string().min(6, "Konfirmasi kata sandi minimal 6 karakter.").max(128),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirmPassword"],
  });

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(100, "Nama terlalu panjang."),
  email: z.string().trim().email("Format email tidak valid.").transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").max(128, "Kata sandi terlalu panjang."),
  phone: z
    .string()
    .trim()
    .max(25, "Nomor WhatsApp terlalu panjang.")
    .optional()
    .default(""),
});

export const productCategoryEnum = z.enum(["HP", "Laptop", "Aksesoris", "Sparepart"]);
export const productConditionEnum = z.enum(["Baru", "Second"]);
export const paymentMethodEnum = z.enum(["Tunai", "QRIS", "Transfer", "Cicilan", "E-Wallet", "Kartu Kredit"]);
export const deviceTypeEnum = z.enum(["HP", "Laptop", "Lainnya"]);
export const serviceStatusEnum = z.enum([
  "diterima",
  "dicek_teknisi",
  "menunggu_persetujuan",
  "dikerjakan",
  "siap_diambil",
  "diambil",
  "dibatalkan",
]);

const productImagesSchema = z.object({
  front: z.string().trim().max(1000).optional().default(""),
  side: z.string().trim().max(1000).optional().default(""),
  back: z.string().trim().max(1000).optional().default(""),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Nama produk minimal 2 karakter.").max(160),
  category: productCategoryEnum,
  spec: z.string().trim().min(1, "Deskripsi/spesifikasi wajib diisi.").max(255),
  description: z.string().trim().max(2000).optional().default(""),
  condition: productConditionEnum.optional().default("Baru"),
  price: z.coerce.number().int().positive("Harga jual harus lebih dari 0."),
  cost_price: z.coerce.number().int().min(0).optional(),
  stock: z.coerce.number().int().min(0).optional().default(0),
  warranty_label: z.string().trim().max(100).optional(),
  warranty_months: z.coerce.number().int().min(0).max(60).optional(),
  show_in_storefront: z.boolean().optional(),
  image_url: z.string().trim().max(1000).optional().default(""),
  images: productImagesSchema.optional(),
});

export const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  category: productCategoryEnum.optional(),
  spec: z.string().trim().min(1, "Deskripsi wajib diisi.").max(255).optional(),
  description: z.string().trim().max(2000).optional(),
  condition: productConditionEnum.optional(),
  price: z.coerce.number().int().positive("Harga jual harus lebih dari 0.").optional(),
  cost_price: z.coerce.number().int().min(0).optional(),
  warranty_label: z.string().trim().max(100).optional(),
  show_in_storefront: z.boolean().optional(),
  image_url: z.string().trim().max(1000).optional(),
  images: productImagesSchema.optional(),
});

export const restockSchema = z.object({
  amount: z.coerce.number().int().positive("Jumlah stok masuk harus minimal 1."),
  note: z.string().trim().max(255).optional().default("Stok masuk"),
});

export const returnDeliveryMethodEnum = z.enum([
  "Ambil di Tempat",
  "Antar Kurir NexService",
  "Kirim via Ekspedisi",
]);

export const serviceApprovalPaymentEnum = z.enum(["Tunai", "Transfer", "QRIS", "Cicilan"]);

export const installmentTenorSchema = z
  .coerce.number()
  .int()
  .refine((v) => v === 3 || v === 6 || v === 12, {
    message: "Tenor cicilan harus 3, 6, atau 12 bulan.",
  });

export const createServiceSchema = z
  .object({
    customer_name: z.string().trim().min(2, "Nama pelanggan minimal 2 karakter.").max(120),
    customer_phone: z.string().trim().min(8, "Nomor WhatsApp minimal 8 digit.").max(30),
    device_type: deviceTypeEnum.optional().default("HP"),
    unit_name: z.string().trim().min(2, "Nama perangkat wajib diisi.").max(160),
    complaint: z.string().trim().min(2, "Keluhan wajib diisi.").max(1000),
    delivery_method: z.string().trim().max(100).optional().default("Antar Sendiri ke Toko"),
    pickup_address: z.string().trim().max(500).optional().default(""),
    return_delivery_method: returnDeliveryMethodEnum.optional().default("Ambil di Tempat"),
    return_address: z.string().trim().max(500, "Alamat pengiriman terlalu panjang.").optional().default(""),
    scheduled_date: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    customer_note: z.string().trim().max(1000).optional().default(""),
    estimated_cost: z.coerce.number().int().min(0).optional().default(0),
    photo_url: z.string().trim().max(1000).optional().default(""),
    photo_note: z.string().trim().max(500).optional().default(""),
  })
  .superRefine((data, ctx) => {
    const needsShipping =
      data.return_delivery_method === "Antar Kurir NexService" ||
      data.return_delivery_method === "Kirim via Ekspedisi";
    const effectiveAddr = (data.return_address || data.pickup_address || "").trim();
    if (needsShipping && effectiveAddr.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["return_address"],
        message: "Alamat pengiriman unit selesai wajib diisi lengkap untuk kurir atau ekspedisi.",
      });
    }
  });

export const updateServiceSchema = z
  .object({
    status: serviceStatusEnum.optional(),
    step: z.coerce.number().int().min(0).max(6).optional(),
    technician_name: z.string().trim().max(120).optional(),
    diagnosis_work: z.string().trim().max(1000).optional(),
    part_type: z.string().trim().max(100).optional(),
    final_cost: z.coerce.number().int().min(0).optional(),
    complaint: z.string().trim().min(2).max(1000).optional(),
    unit_name: z.string().trim().min(2).max(160).optional(),
    customer_name: z.string().trim().min(2).max(120).optional(),
    customer_phone: z.string().trim().min(8).max(30).optional(),
    return_delivery_method: returnDeliveryMethodEnum.optional(),
    return_address: z.string().trim().max(500, "Alamat pengiriman terlalu panjang.").optional(),
    preferred_payment_method: serviceApprovalPaymentEnum.optional(),
    photo_url: z.string().trim().max(1000).optional(),
    photo_note: z.string().trim().max(500).optional(),
    note: z.string().trim().max(500).optional(),
    items: z
      .array(
        z.object({
          label: z.string().trim().min(1),
          amount: z.coerce.number().int().min(0),
        }),
      )
      .optional(),
  })
  .superRefine((data, ctx) => {
    const needsShipping =
      data.return_delivery_method === "Antar Kurir NexService" ||
      data.return_delivery_method === "Kirim via Ekspedisi";
    if (needsShipping && data.return_address !== undefined && data.return_address.trim().length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["return_address"],
        message: "Alamat pengiriman unit selesai wajib diisi lengkap untuk kurir atau ekspedisi.",
      });
    }
    if (data.return_delivery_method === "Kirim via Ekspedisi" && data.preferred_payment_method === "Tunai") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["preferred_payment_method"],
        message: "Pengiriman via ekspedisi hanya mendukung pembayaran Transfer atau QRIS.",
      });
    }
  });

export const handoverServiceSchema = z.object({
  payment_method: paymentMethodEnum.optional().default("Tunai"),
  installment_tenor: installmentTenorSchema.nullable().optional(),
  note: z.string().trim().max(250).optional().default(""),
});

export const trackingDecisionSchema = z
  .object({
    code: z.string().trim().min(3, "Kode servis wajib diisi."),
    decision: z.enum(["approve", "reject"]),
    return_delivery_method: returnDeliveryMethodEnum.optional(),
    return_address: z.string().trim().max(500, "Alamat pengiriman terlalu panjang.").optional().default(""),
    payment_method: serviceApprovalPaymentEnum.optional(),
    installment_tenor: installmentTenorSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision !== "approve") return;
    const delivery = data.return_delivery_method || "Ambil di Tempat";
    const needsShipping = delivery === "Antar Kurir NexService" || delivery === "Kirim via Ekspedisi";
    if (needsShipping && data.return_address.trim().length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["return_address"],
        message: "Alamat pengiriman lengkap wajib diisi untuk pengantaran kurir atau ekspedisi.",
      });
    }
    if (delivery === "Kirim via Ekspedisi" && data.payment_method === "Tunai") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["payment_method"],
        message: "Pengiriman via ekspedisi hanya mendukung pembayaran Transfer, QRIS, atau Cicilan.",
      });
    }
    if (data.payment_method === "Cicilan" && !data.installment_tenor) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["installment_tenor"],
        message: "Pilih tenor cicilan 3, 6, atau 12 bulan.",
      });
    }
  });

export const createPosSaleSchema = z.object({
  items: z
    .array(
      z.object({
        product_id: z.coerce.number().int().positive(),
        qty: z.coerce.number().int().positive("Jumlah barang minimal 1."),
        variant: z.string().trim().max(80).optional().default("Standar"),
      }),
    )
    .min(1, "Keranjang belanja tidak boleh kosong."),
  payment_method: paymentMethodEnum,
  installment_tenor: installmentTenorSchema.nullable().optional(),
  amount_received: z.coerce.number().int().min(0).nullable().optional(),
  customer_name: z.string().trim().max(120).optional().default("Pelanggan Walk-in"),
  customer_phone: z.string().trim().max(30).optional().default(""),
  note: z.string().trim().max(250).optional().default(""),
});

export const createOnlineOrderSchema = z
  .object({
    product_id: z.coerce.number().int().positive("Produk tidak valid."),
    qty: z.coerce.number().int().positive("Jumlah minimal 1 unit."),
    variant: z.string().trim().max(80).optional().default("Standar"),
    customer_name: z.string().trim().min(2, "Nama lengkap wajib diisi.").max(120),
    customer_phone: z.string().trim().min(8, "Nomor WhatsApp minimal 8 digit.").max(30),
    delivery_method: z.string().trim().min(2).max(100).optional().default("Kurir / Kirim"),
    shipping_address: z
      .string()
      .trim()
      .min(5, "Alamat pengiriman wajib diisi lengkap untuk pengiriman via kurir.")
      .max(500),
    payment_method: z.enum(["Transfer", "Cicilan"]).optional().default("Transfer"),
    installment_tenor: installmentTenorSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.payment_method === "Cicilan" && !data.installment_tenor) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["installment_tenor"],
        message: "Pilih tenor cicilan 3, 6, atau 12 bulan.",
      });
    }
  });

export const resolveOnlineOrderSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  payment_method: paymentMethodEnum.optional(),
  installment_tenor: installmentTenorSchema.nullable().optional(),
  note: z.string().trim().max(250).optional().default(""),
});

export const payInstallmentSchema = z.object({
  payment_method: z.enum(["Tunai", "QRIS", "Transfer", "E-Wallet", "Kartu Kredit"]).default("Tunai"),
  note: z.string().trim().max(250).optional().default(""),
});

export const createReturnSchema = z.object({
  sale_item_id: z.coerce.number().int().positive("Item transaksi tidak valid."),
  qty: z.coerce.number().int().positive("Jumlah retur minimal 1 unit."),
  reason: z.string().trim().min(3, "Alasan pengembalian minimal 3 karakter.").max(500),
  restock_item: z.boolean().optional().default(true),
});

export const warrantyClaimStatusEnum = z.enum(["diajukan", "diproses", "disetujui", "selesai", "ditolak"]);

export const createWarrantyClaimSchema = z.object({
  source_type: z.enum(["Produk", "Servis"]),
  reference_code: z.string().trim().min(3, "Kode invoice / tiket wajib diisi.").max(60),
  item_name: z.string().trim().min(2, "Nama produk / unit wajib diisi.").max(160),
  issue: z.string().trim().min(4, "Keluhan klaim garansi minimal 4 karakter.").max(1000),
  customer_name: z.string().trim().min(2).max(120).optional(),
  customer_phone: z.string().trim().max(30).optional().default(""),
});

export const updateWarrantyClaimSchema = z.object({
  status: warrantyClaimStatusEnum,
  resolution_note: z.string().trim().max(1000).optional().default(""),
});

export const saveFinancialReportSchema = z.object({
  report_type: z.enum(["Laba Rugi", "Arus Kas", "Neraca"]),
  period_label: z.string().trim().min(2).max(80),
  total_income: z.coerce.number().int(),
  total_expense: z.coerce.number().int(),
  net_amount: z.coerce.number().int(),
  payload: z.record(z.string(), z.any()).optional().default({}),
});

export const createWalkinCustomerAccountSchema = z.object({
  full_name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(120),
  email: z.string().trim().email("Format email tidak valid.").transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").max(128, "Kata sandi terlalu panjang."),
  phone: z.string().trim().max(30, "Nomor WhatsApp terlalu panjang.").optional().default(""),
  address: z.string().trim().max(500).optional().default(""),
  city: z.string().trim().max(80).optional().default("Bandung"),
  ticket_ids: z.array(z.coerce.number().int().positive()).optional(),
});
