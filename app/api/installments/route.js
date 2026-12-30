import { requireAuth } from "../../../src/lib/api/auth.js";
import { isStaffRole } from "../../../src/lib/roles.js";
import { fail, ok, translateDbError } from "../../../src/lib/api/http.js";

function normalizePlan(plan) {
  const schedules = Array.isArray(plan.installment_schedules)
    ? [...plan.installment_schedules]
        .sort((a, b) => Number(a.installment_no) - Number(b.installment_no))
        .map((s) => ({
          id: s.id,
          plan_id: s.plan_id,
          installment_no: Number(s.installment_no),
          due_date: s.due_date,
          amount: Number(s.amount || 0),
          status: s.status,
          payment_method: s.payment_method || null,
          paid_at: s.paid_at || null,
          note: s.note || "",
        }))
    : [];

  const totalAmount = Number(plan.total_amount || 0);
  const paidAmount = Number(plan.paid_amount || 0);
  const paidCount = schedules.filter((s) => s.status === "lunas").length;
  const nextSchedule = schedules.find((s) => s.status !== "lunas") || null;

  return {
    id: plan.id,
    plan_code: plan.plan_code,
    source_type: plan.source_type,
    sale_id: plan.sale_id,
    ticket_id: plan.ticket_id,
    reference_code: plan.reference_code,
    item_summary: plan.item_summary || "",
    customer_id: plan.customer_id,
    customer_name: plan.customer_name || "Pelanggan",
    customer_phone: plan.customer_phone || "",
    principal_amount: Number(plan.principal_amount || totalAmount),
    interest_rate: Number(plan.interest_rate || 0),
    interest_amount: Number(plan.interest_amount || 0),
    total_amount: totalAmount,
    tenor_months: Number(plan.tenor_months || 3),
    monthly_amount: Number(plan.monthly_amount || 0),
    paid_amount: paidAmount,
    remaining_amount: Math.max(0, totalAmount - paidAmount),
    paid_count: paidCount,
    status: plan.status,
    next_due_date: nextSchedule?.due_date || null,
    created_at: plan.created_at,
    schedules,
  };
}

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const isStaff = isStaffRole(auth.profile.role);

  let query = auth.supabase
    .from("installment_plans")
    .select("*, installment_schedules(*)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (!isStaff) {
    query = query.eq("customer_id", auth.user.id);
  }

  const { data, error } = await query;
  if (error) {
    return fail(translateDbError(error, "Gagal memuat jadwal cicilan."), 500);
  }

  return ok({ installments: (data || []).map(normalizePlan) });
}
