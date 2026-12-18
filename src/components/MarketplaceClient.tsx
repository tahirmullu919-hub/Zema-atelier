"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Globe, Package, Scissors, ShoppingBag, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DICT, type Lang } from "@/lib/i18n";

type Product = {
  id: string; seller_id: string; title: string; title_am?: string; category: "chiffon" | "tibeb" | "coats";
  price_etb: number; delivery_fee_etb: number; fulfillment_type: "ready_to_wear" | "made_to_order";
  available_sizes: string[]; allow_custom_fit: boolean; lead_time_days: number; city: string;
  fabric_details: string; image_urls: string[]; payment_method: string; payment_account_name: string;
  payment_account_number: string; payment_instructions: string; is_active?: boolean;
  seller?: { id: string; shop_name: string; city: string; is_verified: boolean };
};
type Order = {
  id: string; order_code: string; total_etb: number; item_price_etb: number; status: string;
  size_type: string; standard_size?: string; payment_reference?: string; created_at: string;
  product?: { title: string; image_urls: string[] }; seller?: { shop_name: string };
  delivery_address?: { city: string; sub_city: string; landmark: string };
};

export default function MarketplaceClient({ initialProducts }: { initialProducts: Product[] }) {
  const supabase = createClient();
  const [lang, setLang] = useState<Lang>("en");
  const [view, setView] = useState<"discover" | "orders" | "seller">("discover");
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [orders, setOrders] = useState<Order[]>([]);
  const [userProfile, setUserProfile] = useState<{ id: string; role: string; full_name: string } | null>(null);
  const [sellerProducts, setSellerProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [sizeType, setSizeType] = useState<"standard" | "custom">("standard");
  const [standardSize, setStandardSize] = useState("M");
  const [measurements, setMeasurements] = useState({ bust_cm: 90, waist_cm: 72, hip_cm: 98, height_cm: 168, sleeve_cm: 58, notes: "" });
  const [address, setAddress] = useState({ city: "", sub_city: "", landmark: "" });
  const [paymentReference, setPaymentReference] = useState("");

  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authRole, setAuthRole] = useState<"customer" | "seller">("customer");

  const [newProduct, setNewProduct] = useState({
    title: "", category: "chiffon" as Product["category"], price_etb: 1000, delivery_fee_etb: 0,
    fulfillment_type: "made_to_order" as Product["fulfillment_type"], lead_time_days: 7,
    city: "Addis Ababa", fabric_details: "", image_url: "",
    payment_method: "Telebirr", payment_account_name: "", payment_account_number: "", payment_instructions: "",
  });

  const notify = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };
  const refreshData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase.from("users").select("id, role, full_name").eq("id", user.id).single();
      setUserProfile(profile || null);
      const ordersRes = await fetch("/api/orders");
      if (ordersRes.ok) setOrders((await ordersRes.json()).orders || []);
      const { data: seller } = await supabase.from("seller_profiles").select("id").eq("user_id", user.id).maybeSingle();
      if (seller) {
        const { data } = await supabase.from("products").select("*").eq("seller_id", seller.id).order("created_at", { ascending: false });
        setSellerProducts(data || []);
      } else setSellerProducts([]);
    } else {
      setUserProfile(null); setOrders([]); setSellerProducts([]);
    }
    const pRes = await fetch("/api/products");
    if (pRes.ok) setProducts((await pRes.json()).products || []);
  }, [supabase]);

  useEffect(() => { refreshData(); }, [refreshData]);
  const t = (key: string) => DICT[lang][key] || DICT.en[key] || key;

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault(); setSubmitting(true);
    try {
      if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: authEmail, password: authPassword,
          options: { data: { full_name: authName, phone_e164: authPhone, role: authRole } },
        });
        if (error) throw error;
        notify("Account created. Sign in after email confirmation if required.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
        if (error) throw error;
        notify("Signed in.");
      }
      setAuthModalOpen(false); await refreshData();
    } catch (err) { notify(err instanceof Error ? err.message : "Authentication failed"); }
    finally { setSubmitting(false); }
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProduct) return;
    if (!userProfile) { setAuthModalOpen(true); notify("Sign in to place an order."); return; }
    if (!address.city.trim() || !address.sub_city.trim() || !address.landmark.trim() || !paymentReference.trim()) {
      notify("Complete your delivery address and payment reference."); return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: selectedProduct.id, size_type: sizeType,
          standard_size: sizeType === "standard" ? standardSize : null,
          custom_measurements: sizeType === "custom" ? measurements : null,
          delivery_address: address, payment_reference: paymentReference,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Order failed");
      notify(`Order ${json.order.order_code} sent to the seller.`);
      setSelectedProduct(null); setPaymentReference(""); setView("orders"); await refreshData();
    } catch (err) { notify(err instanceof Error ? err.message : "Could not place order"); }
    finally { setSubmitting(false); }
  }

  async function publishProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!userProfile || userProfile.role !== "seller") { notify("Create or sign in with a seller account."); return; }
    setSubmitting(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newProduct, available_sizes: ["S", "M", "L", "XL"],
          allow_custom_fit: true, image_urls: [newProduct.image_url],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || "Could not publish listing");
      notify("Your product is now listed.");
      setNewProduct({ ...newProduct, title: "", fabric_details: "", image_url: "" });
      await refreshData();
    } catch (err) { notify(err instanceof Error ? err.message : "Could not publish product"); }
    finally { setSubmitting(false); }
  }

  async function updateOrder(orderId: string, status: string) {
    const res = await fetch(`/api/orders/${orderId}/status`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok) notify(json.error || "Order update failed");
    else { notify("Order updated."); await refreshData(); }
  }

  const filtered = products.filter(p =>
    (category === "all" || p.category === category) &&
    (!search.trim() || `${p.title} ${p.city} ${p.fabric_details} ${p.seller?.shop_name || ""}`.toLowerCase().includes(search.toLowerCase()))
  );

  return <div className="min-h-screen flex flex-col">
    <div className="tibeb-border sticky top-0 z-50" />
    <header className="bg-ivory/95 backdrop-blur-md border-b border-sand sticky top-[6px] z-40">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
        <button onClick={() => setView("discover")} className="flex items-center gap-2.5 text-left">
          <div className="w-9 h-9 rounded-lg bg-emerald text-ivory flex items-center justify-center font-serif font-bold text-lg border border-gold/40">Z</div>
          <div><div className="font-serif font-bold text-lg leading-tight">Zema Atelier</div><div className="text-[10px] uppercase tracking-[0.15em] text-gold-dark font-semibold">Direct Seller Marketplace</div></div>
        </button>
        <nav className="hidden md:flex items-center gap-2 text-xs font-medium">
          <button onClick={() => setView("discover")} className="px-3 py-2 rounded-lg hover:bg-linen"><ShoppingBag className="inline w-3.5 h-3.5 mr-1" />Marketplace</button>
          <button onClick={() => setView("orders")} className="px-3 py-2 rounded-lg hover:bg-linen"><Package className="inline w-3.5 h-3.5 mr-1" />My Orders ({orders.length})</button>
          {userProfile?.role === "seller" && <button onClick={() => setView("seller")} className="px-3 py-2 rounded-lg hover:bg-linen"><Scissors className="inline w-3.5 h-3.5 mr-1" />Seller Studio</button>}
        </nav>
        <div className="flex items-center gap-2">
          <button onClick={() => setLang(lang === "en" ? "am" : "en")} className="px-2.5 py-1.5 rounded-lg border border-sand bg-white text-xs font-semibold"><Globe className="inline w-3.5 h-3.5 mr-1" />{lang === "en" ? "አማ" : "EN"}</button>
          {userProfile ? <button onClick={async () => { await supabase.auth.signOut(); await refreshData(); }} className="px-3 py-1.5 rounded-lg bg-charcoal text-ivory text-xs"><User className="inline w-3.5 h-3.5 mr-1" />{userProfile.full_name.split(" ")[0]} · Sign out</button> : <button onClick={() => setAuthModalOpen(true)} className="px-3.5 py-1.5 rounded-lg bg-emerald text-ivory text-xs font-semibold">Sign In / Register</button>}
        </div>
      </div>
    </header>

    <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
      {view === "discover" && <>
        <section className="relative rounded-2xl overflow-hidden bg-charcoal text-ivory border border-sand">
          <img src="/images/hero.jpg" alt="Ethiopian traditional fashion" className="w-full h-[300px] object-cover object-top opacity-75" />
          <div className="absolute inset-0 bg-gradient-to-r from-charcoal/90 via-charcoal/60 to-transparent flex items-center p-6 sm:p-10">
            <div className="max-w-xl space-y-3"><div className="text-xs text-gold-light font-semibold uppercase tracking-widest">Shop directly from Ethiopian sellers</div><h1 className="font-serif text-3xl sm:text-4xl font-bold">Ethiopian Craft, Direct from the Atelier</h1><p className="text-sm text-ivory/85">Discover Habesha chiffon, Tibeb and Kaba designs. Each seller sets their own price and provides their own payment instructions.</p></div>
          </div>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 overflow-x-auto">{(["all", "chiffon", "tibeb", "coats"]).map(cat => <button key={cat} onClick={() => setCategory(cat)} className={`px-4 py-2 rounded-full text-xs font-semibold border ${category === cat ? "bg-emerald text-ivory border-emerald" : "bg-white border-sand"}`}>{cat === "all" ? "All" : cat}</button>)}</div>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products, sellers or city..." className="px-3.5 py-2 rounded-xl bg-white border border-sand text-xs w-full sm:w-64" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(p => <article key={p.id} className="bg-white rounded-2xl border border-sand overflow-hidden shadow-sm flex flex-col">
            <div className="aspect-[4/3] bg-linen overflow-hidden"><img src={p.image_urls?.[0] || "/images/hero.jpg"} alt={p.title} className="w-full h-full object-cover object-top" /></div>
            <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
              <div><div className="flex items-center justify-between text-[11px] text-slatewarm"><span className="flex items-center gap-1 font-medium">{p.seller?.shop_name || "Independent Seller"}{p.seller?.is_verified && <BadgeCheck className="w-3.5 h-3.5 text-emerald" />}</span><span>{p.city}</span></div><h3 className="font-serif font-bold text-base mt-1">{lang === "am" && p.title_am ? p.title_am : p.title}</h3><p className="text-xs text-slatewarm line-clamp-2 mt-1">{p.fabric_details}</p></div>
              <div className="pt-2 border-t border-linen flex items-center justify-between"><div><div className="font-bold text-base">{p.price_etb.toLocaleString()} ETB</div><div className="text-[10px] text-slatewarm">Delivery: {p.delivery_fee_etb.toLocaleString()} ETB</div></div><button onClick={() => setSelectedProduct(p)} className="px-3.5 py-2 rounded-xl bg-charcoal hover:bg-emerald text-ivory text-xs font-semibold">View & Order</button></div>
            </div>
          </article>)}
          {filtered.length === 0 && <div className="col-span-full p-10 text-center text-sm text-slatewarm bg-white rounded-2xl border border-sand">No listings yet. Sellers can register and publish the first product.</div>}
        </div>
      </>}

      {view === "orders" && <section className="space-y-4">
        <h2 className="font-serif text-2xl font-bold">Orders</h2>
        {!userProfile ? <div className="p-8 bg-white rounded-2xl border border-sand text-center text-sm">Sign in to view your orders.</div> :
          orders.length === 0 ? <div className="p-8 bg-white rounded-2xl border border-sand text-center text-sm">No orders yet.</div> :
          orders.map(o => <div key={o.id} className="bg-white rounded-2xl border border-sand p-4 flex flex-wrap items-center justify-between gap-3">
            <div><div className="font-mono text-xs font-bold text-emerald">{o.order_code} · {o.status.replaceAll("_", " ")}</div><div className="font-serif font-bold">{o.product?.title}</div><div className="text-xs text-slatewarm">Total: {o.total_etb.toLocaleString()} ETB · Payment reference: {o.payment_reference || "—"}</div><div className="text-xs text-slatewarm">Seller: {o.seller?.shop_name || "Seller"} · {o.delivery_address?.city || ""}</div></div>
            {userProfile.role === "seller" && o.status === "PENDING_SELLER_CONFIRMATION" && <div className="flex gap-2"><button onClick={() => updateOrder(o.id, "CONFIRMED_BY_SELLER")} className="px-3 py-2 rounded-lg bg-emerald text-white text-xs">Confirm order</button><button onClick={() => updateOrder(o.id, "REJECTED")} className="px-3 py-2 rounded-lg bg-linen text-xs">Reject</button></div>}
            {userProfile.role === "seller" && o.status === "CONFIRMED_BY_SELLER" && <button onClick={() => updateOrder(o.id, "IN_TAILORING")} className="px-3 py-2 rounded-lg bg-emerald text-white text-xs">Start work</button>}
            {userProfile.role === "seller" && o.status === "IN_TAILORING" && <button onClick={() => updateOrder(o.id, "OUT_FOR_DELIVERY")} className="px-3 py-2 rounded-lg bg-emerald text-white text-xs">Mark dispatched</button>}
            {userProfile.role === "seller" && o.status === "OUT_FOR_DELIVERY" && <button onClick={() => updateOrder(o.id, "COMPLETED")} className="px-3 py-2 rounded-lg bg-emerald text-white text-xs">Mark completed</button>}
          </div>)}
      </section>}

      {view === "seller" && userProfile?.role === "seller" && <section className="space-y-5">
        <h2 className="font-serif text-2xl font-bold">Seller Studio</h2>
        <form onSubmit={publishProduct} className="bg-white border border-sand rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <h3 className="sm:col-span-2 font-semibold text-base">Publish a product</h3>
          <input required value={newProduct.title} onChange={e => setNewProduct({ ...newProduct, title: e.target.value })} placeholder="Product title" className="px-3 py-2 rounded-lg border border-sand" />
          <select value={newProduct.category} onChange={e => setNewProduct({ ...newProduct, category: e.target.value as Product["category"] })} className="px-3 py-2 rounded-lg border border-sand"><option value="chiffon">Habesha Chiffon</option><option value="tibeb">Tibeb</option><option value="coats">Kaba / Coats</option></select>
          <input required type="number" min="1" value={newProduct.price_etb} onChange={e => setNewProduct({ ...newProduct, price_etb: Number(e.target.value) })} placeholder="Your price (ETB)" className="px-3 py-2 rounded-lg border border-sand" />
          <input required type="number" min="0" value={newProduct.delivery_fee_etb} onChange={e => setNewProduct({ ...newProduct, delivery_fee_etb: Number(e.target.value) })} placeholder="Delivery fee (ETB)" className="px-3 py-2 rounded-lg border border-sand" />
          <select value={newProduct.fulfillment_type} onChange={e => setNewProduct({ ...newProduct, fulfillment_type: e.target.value as Product["fulfillment_type"] })} className="px-3 py-2 rounded-lg border border-sand"><option value="made_to_order">Made to order</option><option value="ready_to_wear">Ready to wear</option></select>
          <input required value={newProduct.city} onChange={e => setNewProduct({ ...newProduct, city: e.target.value })} placeholder="City" className="px-3 py-2 rounded-lg border border-sand" />
          <textarea required value={newProduct.fabric_details} onChange={e => setNewProduct({ ...newProduct, fabric_details: e.target.value })} placeholder="Product description and fabric details" className="sm:col-span-2 px-3 py-2 rounded-lg border border-sand" />
          <input required type="url" value={newProduct.image_url} onChange={e => setNewProduct({ ...newProduct, image_url: e.target.value })} placeholder="Product image URL (https://...)" className="sm:col-span-2 px-3 py-2 rounded-lg border border-sand" />
          <h3 className="sm:col-span-2 font-semibold text-sm pt-2">Your payment details (shown to buyers for this listing)</h3>
          <input required value={newProduct.payment_method} onChange={e => setNewProduct({ ...newProduct, payment_method: e.target.value })} placeholder="Payment method (e.g. Telebirr, CBE)" className="px-3 py-2 rounded-lg border border-sand" />
          <input required value={newProduct.payment_account_name} onChange={e => setNewProduct({ ...newProduct, payment_account_name: e.target.value })} placeholder="Account holder name" className="px-3 py-2 rounded-lg border border-sand" />
          <input required value={newProduct.payment_account_number} onChange={e => setNewProduct({ ...newProduct, payment_account_number: e.target.value })} placeholder="Account / wallet number" className="px-3 py-2 rounded-lg border border-sand" />
          <textarea value={newProduct.payment_instructions} onChange={e => setNewProduct({ ...newProduct, payment_instructions: e.target.value })} placeholder="Additional payment instructions (optional)" className="sm:col-span-2 px-3 py-2 rounded-lg border border-sand" />
          <button disabled={submitting} className="sm:col-span-2 py-3 rounded-xl bg-emerald text-white font-semibold">{submitting ? "Publishing..." : "Publish listing"}</button>
        </form>
        <div className="space-y-3"><h3 className="font-semibold">Your listings ({sellerProducts.length})</h3>{sellerProducts.map(p => <div key={p.id} className="bg-white border border-sand rounded-xl p-3 flex items-center justify-between gap-3"><div><div className="font-semibold">{p.title}</div><div className="text-xs text-slatewarm">{p.price_etb.toLocaleString()} ETB · {p.payment_method} · {p.is_active ? "Active" : "Inactive"}</div></div></div>)}</div>
      </section>}
    </main>

    {selectedProduct && <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
      <form onSubmit={placeOrder} className="bg-ivory rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 border border-sand space-y-4 text-sm">
        <div className="flex items-center justify-between"><h3 className="font-serif text-xl font-bold">{selectedProduct.title}</h3><button type="button" onClick={() => setSelectedProduct(null)} className="w-8 h-8 rounded-full bg-linen">✕</button></div>
        <div className="rounded-xl bg-white border border-sand p-4 space-y-1 text-xs"><div className="font-bold">Pay the seller directly</div><div>Method: {selectedProduct.payment_method}</div><div>Account name: {selectedProduct.payment_account_name}</div><div className="font-mono">Account number: {selectedProduct.payment_account_number}</div>{selectedProduct.payment_instructions && <p>{selectedProduct.payment_instructions}</p>}<div className="font-bold pt-2">Total: {(selectedProduct.price_etb + selectedProduct.delivery_fee_etb).toLocaleString()} ETB</div><p className="text-slatewarm">Payment is arranged directly between you and the seller. Zema Atelier does not collect or hold the payment.</p></div>
        <div className="grid grid-cols-2 gap-2 bg-linen p-1 rounded-xl text-xs font-semibold"><button type="button" onClick={() => setSizeType("standard")} className={`py-2 rounded-lg ${sizeType === "standard" ? "bg-white" : ""}`}>Standard size</button><button type="button" onClick={() => setSizeType("custom")} className={`py-2 rounded-lg ${sizeType === "custom" ? "bg-white" : ""}`}>Custom measurements</button></div>
        {sizeType === "standard" ? <div className="flex gap-2">{selectedProduct.available_sizes.map(size => <button key={size} type="button" onClick={() => setStandardSize(size)} className={`w-10 h-10 rounded-xl text-xs font-bold border ${standardSize === size ? "bg-charcoal text-white" : "bg-white border-sand"}`}>{size}</button>)}</div> :
          <div className="grid grid-cols-3 gap-2 text-xs">{(["bust_cm", "waist_cm", "hip_cm", "height_cm", "sleeve_cm"] as const).map(field => <label key={field}><span>{field.replace("_cm", " (cm)")}</span><input type="number" value={measurements[field]} onChange={e => setMeasurements({ ...measurements, [field]: Number(e.target.value) })} className="w-full px-2 py-1.5 rounded-lg bg-white border border-sand" /></label>)}</div>}
        <div className="grid grid-cols-2 gap-2 text-xs"><input required value={address.city} onChange={e => setAddress({ ...address, city: e.target.value })} placeholder="City" className="px-3 py-2 rounded-xl bg-white border border-sand" /><input required value={address.sub_city} onChange={e => setAddress({ ...address, sub_city: e.target.value })} placeholder="Sub-city / area" className="px-3 py-2 rounded-xl bg-white border border-sand" /><input required value={address.landmark} onChange={e => setAddress({ ...address, landmark: e.target.value })} placeholder="Landmark / delivery details" className="col-span-2 px-3 py-2 rounded-xl bg-white border border-sand" /></div>
        <input required value={paymentReference} onChange={e => setPaymentReference(e.target.value)} placeholder="Your payment reference / transaction ID" className="w-full px-3 py-2 rounded-xl bg-white border border-sand font-mono text-xs" />
        <button disabled={submitting} className="w-full py-3 rounded-xl bg-emerald text-white text-sm font-semibold">{submitting ? "Submitting..." : "I have paid — send order to seller"}</button>
      </form>
    </div>}

    {authModalOpen && <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"><form onSubmit={handleAuthSubmit} className="bg-ivory rounded-3xl max-w-md w-full p-6 border border-sand space-y-3 text-xs">
      <div className="flex justify-between items-center"><h3 className="font-serif text-lg font-bold">{authMode === "signin" ? "Sign In" : "Create Account"}</h3><button type="button" onClick={() => setAuthModalOpen(false)} className="w-8 h-8 rounded-full bg-linen">✕</button></div>
      {authMode === "signup" && <><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setAuthRole("customer")} className={`py-2 rounded-xl border ${authRole === "customer" ? "bg-emerald text-white" : "bg-white border-sand"}`}>Customer</button><button type="button" onClick={() => setAuthRole("seller")} className={`py-2 rounded-xl border ${authRole === "seller" ? "bg-emerald text-white" : "bg-white border-sand"}`}>Seller</button></div><input required value={authName} onChange={e => setAuthName(e.target.value)} placeholder="Full name" className="w-full px-3 py-2 rounded-xl bg-white border border-sand" /><input value={authPhone} onChange={e => setAuthPhone(e.target.value)} placeholder="Phone number" className="w-full px-3 py-2 rounded-xl bg-white border border-sand" /></>}
      <input required type="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="Email address" className="w-full px-3 py-2 rounded-xl bg-white border border-sand" /><input required type="password" value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="Password" className="w-full px-3 py-2 rounded-xl bg-white border border-sand" />
      <button disabled={submitting} className="w-full py-2.5 rounded-xl bg-emerald text-white font-semibold">{submitting ? "Please wait..." : authMode === "signin" ? "Sign In" : "Register"}</button>
      <button type="button" onClick={() => setAuthMode(authMode === "signin" ? "signup" : "signin")} className="w-full text-center text-emerald font-semibold pt-1">{authMode === "signin" ? "Need an account? Register" : "Already registered? Sign in"}</button>
    </form></div>}
    {toast && <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-charcoal text-white text-xs shadow-xl">{toast}</div>}
  </div>;
}
