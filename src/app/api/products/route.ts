import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabase } from "@/lib/supabase/server";

const createProductSchema = z.object({
  title: z.string().min(3).max(180),
  title_am: z.string().max(180).optional(),
  category: z.enum(["chiffon", "tibeb", "coats"]),
  price_etb: z.number().int().min(1),
  delivery_fee_etb: z.number().int().min(0).default(0),
  fulfillment_type: z.enum(["ready_to_wear", "made_to_order"]),
  available_sizes: z.array(z.string()).default(["S", "M", "L", "XL"]),
  allow_custom_fit: z.boolean().default(true),
  lead_time_days: z.number().int().min(1).max(60).default(7),
  city: z.string().min(2).max(60).default("Addis Ababa"),
  fabric_details: z.string().min(5),
  image_urls: z.array(z.string().url()).min(1),
  payment_method: z.string().min(2).max(60),
  payment_account_name: z.string().min(2).max(140),
  payment_account_number: z.string().min(2).max(100),
  payment_instructions: z.string().max(1000).optional().default(""),
});

export async function GET(req: Request) {
  const supabase = await createServerSupabase();
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const city = searchParams.get("city");
  const fulfillment = searchParams.get("fulfillment");

  let query = supabase
    .from("products")
    .select("*, seller:seller_profiles(id, shop_name, shop_name_am, city, sub_city, is_verified, rating_avg)")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (category && category !== "all") query = query.eq("category", category);
  if (city && city !== "all") query = query.eq("city", city);
  if (fulfillment && fulfillment !== "all") query = query.eq("fulfillment_type", fulfillment);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Unable to load products" }, { status: 500 });
  return NextResponse.json({ products: data || [] });
}

export async function POST(req: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: seller } = await supabase
    .from("seller_profiles").select("id").eq("user_id", user.id).single();
  if (!seller) return NextResponse.json({ error: "Seller profile required" }, { status: 403 });

  const parsed = createProductSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { data, error } = await supabase
    .from("products")
    .insert({ ...parsed.data, seller_id: seller.id, is_active: true })
    .select()
    .single();

  if (error) return NextResponse.json({ error: "Could not publish product" }, { status: 400 });
  return NextResponse.json({ product: data }, { status: 201 });
}
