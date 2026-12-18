import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabase, createServiceRoleSupabase } from "@/lib/supabase/server";

const createOrderSchema = z.object({
  product_id: z.string().uuid(),
  size_type: z.enum(["standard", "custom"]),
  standard_size: z.string().nullable().optional(),
  custom_measurements: z.object({
    bust_cm: z.number().min(50).max(180),
    waist_cm: z.number().min(45).max(170),
    hip_cm: z.number().min(55).max(190),
    height_cm: z.number().min(120).max(220),
    sleeve_cm: z.number().min(30).max(100),
    notes: z.string().optional(),
  }).nullable().optional(),
  delivery_address: z.object({
    city: z.string().min(2),
    sub_city: z.string().min(2),
    landmark: z.string().min(2),
  }),
  payment_reference: z.string().min(3).max(100),
});

export async function GET() {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("orders")
    .select("*, product:products(id, title, title_am, image_urls), seller:seller_profiles(id, shop_name, city, is_verified), custom_measurements(*)")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Unable to load orders" }, { status: 500 });
  return NextResponse.json({ orders: data || [] });
}

export async function POST(req: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createOrderSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const body = parsed.data;

  const { data: product } = await supabase.from("products")
    .select("id, seller_id, price_etb, delivery_fee_etb, is_active")
    .eq("id", body.product_id).eq("is_active", true).single();
  if (!product) return NextResponse.json({ error: "Product not found or unavailable" }, { status: 404 });
  const { data: buyerSellerProfile } = await supabase.from("seller_profiles").select("id").eq("user_id", user.id).maybeSingle();
  if (buyerSellerProfile?.id === product.seller_id) {
    return NextResponse.json({ error: "You cannot order your own listing" }, { status: 400 });
  }

  const totalEtb = product.price_etb + product.delivery_fee_etb;
  const orderCode = `ZM-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const admin = createServiceRoleSupabase();
  const { data: order, error: ordErr } = await admin.from("orders").insert({
    order_code: orderCode,
    customer_id: user.id,
    seller_id: product.seller_id,
    product_id: product.id,
    size_type: body.size_type,
    standard_size: body.size_type === "standard" ? body.standard_size : null,
    item_price_etb: product.price_etb,
    delivery_fee_etb: product.delivery_fee_etb,
    total_etb: totalEtb,
    commission_rate: 0,
    delivery_address: body.delivery_address,
    payment_reference: body.payment_reference.trim(),
    status: "PENDING_SELLER_CONFIRMATION",
  }).select().single();

  if (ordErr || !order) return NextResponse.json({ error: "Order could not be created" }, { status: 400 });

  if (body.size_type === "custom" && body.custom_measurements) {
    const { error } = await admin.from("custom_measurements").insert({ order_id: order.id, ...body.custom_measurements });
    if (error) return NextResponse.json({ error: "Order saved, but measurements could not be saved" }, { status: 400 });
  }

  return NextResponse.json({ order }, { status: 201 });
}
