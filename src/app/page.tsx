import MarketplaceClient from "@/components/MarketplaceClient";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialProducts = [];
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createServerSupabase();
      const { data } = await supabase
        .from("products")
        .select("*, seller:seller_profiles(id, shop_name, shop_name_am, city, sub_city, is_verified, rating_avg)")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (data) initialProducts = data;
    } catch {
      initialProducts = [];
    }
  }

  return <MarketplaceClient initialProducts={initialProducts} />;
}
