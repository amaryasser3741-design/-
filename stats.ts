import { db } from "./db";

// تسوية البراند: المبيعات المستلمة - عمولة رؤية - الإنفاق الإعلاني = المستحق للبراند
export async function brandStats(brandId: string) {
  const [items, ads] = await Promise.all([
    db.orderItem.findMany({ where: { brandId } }),
    db.adSpend.aggregate({ where: { brandId }, _sum: { amount: true } }),
  ]);
  const ok = items.filter((i) => i.status === "DELIVERED");
  const revenue = ok.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const commission = ok.reduce((s, i) => s + i.commission, 0);
  const adSpend = ads._sum.amount ?? 0;
  return {
    orders: items.length, delivered: ok.length, revenue, commission, adSpend,
    net: revenue - commission - adSpend,
    roas: adSpend ? +(revenue / adSpend).toFixed(2) : null, // عائد الإنفاق الإعلاني
  };
}
