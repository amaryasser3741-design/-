"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

async function need(...roles: string[]) {
  const u = (await getSession())?.user as any;
  if (!u || !roles.includes(u.role)) throw new Error("غير مصرح");
  return u;
}

export async function signOutAction() { redirect("/api/auth/signout"); }

const registerSchema = z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(8) });

export async function registerAction(_: any, fd: FormData) {
  const p = registerSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "راجع البيانات (الباسورد 8 حروف على الأقل)" };
  const email = p.data.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) return { error: "الإيميل مستخدم قبل كده" };
  await db.user.create({ data: { name: p.data.name, email, passwordHash: await bcrypt.hash(p.data.password, 12) } });
  redirect("/login");
}

const brandSchema = z.object({
  name: z.string().min(2),
  slug: z.string().regex(/^[a-z0-9-]+$/, "الرابط حروف إنجليزي صغيرة وأرقام وشرطة بس"),
  description: z.string().min(5),
  logoUrl: z.string().url().optional().or(z.literal("")),
  commissionRate: z.coerce.number().int().min(0).max(90),
  ownerEmail: z.string().email(),
  ownerPassword: z.string().min(8),
});

// الأدمن بس هو اللي بيضيف براند ويعمله حساب دخول
export async function createBrandAction(fd: FormData) {
  await need("ADMIN");
  const p = brandSchema.parse(Object.fromEntries(fd));
  const brand = await db.brand.create({
    data: { name: p.name, slug: p.slug, description: p.description, logoUrl: p.logoUrl || null, commissionRate: p.commissionRate },
  });
  await db.user.create({
    data: {
      name: p.name, email: p.ownerEmail.toLowerCase(), role: "BRAND", brandId: brand.id,
      passwordHash: await bcrypt.hash(p.ownerPassword, 12),
    },
  });
  revalidatePath("/admin"); revalidatePath("/");
}

const productSchema = z.object({
  brandId: z.string().optional(),
  name: z.string().min(2), description: z.string().min(5),
  price: z.coerce.number().int().positive(), stock: z.coerce.number().int().min(0),
  imageUrl: z.string().url().optional().or(z.literal("")),
  sizes: z.string().max(60).optional(), sizeChart: z.string().max(1000).optional(),
});

export async function addProductAction(fd: FormData) {
  const u = await need("ADMIN", "BRAND");
  const p = productSchema.parse(Object.fromEntries(fd));
  const brandId = u.role === "BRAND" ? u.brandId : p.brandId;
  if (!brandId) throw new Error("اختار البراند");
  await db.product.create({
    data: { name: p.name, description: p.description, price: p.price, stock: p.stock, imageUrl: p.imageUrl || null, brandId,
      sizes: (p.sizes ?? "").split(",").map((x) => x.trim().toUpperCase()).filter(Boolean).join(","), sizeChart: p.sizeChart || null },
  });
  revalidatePath("/admin"); revalidatePath("/brand"); revalidatePath("/");
}

const adSchema = z.object({ brandId: z.string(), campaign: z.string().min(2), amount: z.coerce.number().int().positive() });

export async function addAdSpendAction(fd: FormData) {
  await need("ADMIN");
  await db.adSpend.create({ data: adSchema.parse(Object.fromEntries(fd)) });
  revalidatePath("/admin"); revalidatePath("/brand");
}

const orderSchema = z.object({
  productId: z.string(),
  quantity: z.coerce.number().int().min(1).max(20),
  address: z.string().min(8),
  phone: z.string().regex(/^01[0-9]{9}$/, "رقم موبايل مصري غير صحيح"),
  source: z.string().max(40).optional(),
  campaign: z.string().max(80).optional(),
  size: z.string().max(10).optional(), aiSize: z.string().max(10).optional(),
});

export async function placeOrderAction(_: any, fd: FormData) {
  const u = (await getSession())?.user as any;
  if (!u) redirect("/login");
  const p = orderSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  try {
    await db.$transaction(async (tx) => {
      const prod = await tx.product.findUnique({ where: { id: p.data.productId }, include: { brand: true } });
      if (!prod) throw new Error("المنتج غير موجود");
      const list = prod.sizes ? prod.sizes.split(",") : [];
      if (list.length && !list.includes(p.data.size ?? "")) throw new Error("اختار المقاس");
      const r = await tx.product.updateMany({
        where: { id: prod.id, stock: { gte: p.data.quantity } },
        data: { stock: { decrement: p.data.quantity } },
      });
      if (r.count === 0) throw new Error("الكمية غير متاحة");
      const total = prod.price * p.data.quantity;
      await tx.order.create({
        data: {
          buyerId: u.id, address: p.data.address, phone: p.data.phone,
          source: p.data.source || null, campaign: p.data.campaign || null,
          items: { create: {
            productId: prod.id, brandId: prod.brandId, quantity: p.data.quantity, unitPrice: prod.price,
            size: p.data.size || null, aiSize: p.data.aiSize || null,
            commission: Math.round((total * prod.brand.commissionRate) / 100),
          } },
        },
      });
    });
  } catch (e: any) { return { error: e.message }; }
  return { ok: "تم تسجيل الطلب! هتدفع عند الاستلام." };
}

export async function updateItemStatusAction(fd: FormData) {
  const u = await need("ADMIN", "BRAND");
  const status = z.enum(["NEW", "SHIPPED", "DELIVERED", "CANCELLED"]).parse(fd.get("status"));
  await db.orderItem.updateMany({
    where: { id: String(fd.get("id")), ...(u.role === "BRAND" ? { brandId: u.brandId } : {}) },
    data: { status },
  });
  revalidatePath("/admin"); revalidatePath("/brand");
}
