import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabase, createServiceRoleSupabase } from "@/lib/supabase/server";

const statusSchema = z.object({
  status: z.enum(["CONFIRMED_BY_SELLER", "IN_TAILORING", "OUT_FOR_DELIVERY", "COMPLETED", "REJECTED"]),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = statusSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data: seller } = await supabase.from("seller_profiles").select("id").eq("user_id", user.id).single();
  if (!seller) return NextResponse.json({ error: "Seller account required" }, { status: 403 });

  const { data: order } = await supabase.from("orders")
    .select("id, seller_id, status").eq("id", params.id).single();
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.seller_id !== seller.id) return NextResponse.json({ error: "You can only update your own orders" }, { status: 403 });

  const allowed: Record<string, string[]> = {
    PENDING_SELLER_CONFIRMATION: ["CONFIRMED_BY_SELLER", "REJECTED"],
    CONFIRMED_BY_SELLER: ["IN_TAILORING"],
    IN_TAILORING: ["OUT_FOR_DELIVERY"],
    OUT_FOR_DELIVERY: ["COMPLETED"],
  };
  if (!allowed[order.status]?.includes(parsed.data.status)) {
    return NextResponse.json({ error: "That order status transition is not allowed" }, { status: 409 });
  }

  const admin = createServiceRoleSupabase();
  const { data: updated, error } = await admin.from("orders")
    .update({ status: parsed.data.status, updated_at: new Date().toISOString() })
    .eq("id", params.id).select().single();
  if (error) return NextResponse.json({ error: "Could not update order" }, { status: 400 });
  return NextResponse.json({ order: updated });
}
