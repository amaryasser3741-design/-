import { updateItemStatusAction } from "../actions";
const L: Record<string, string> = { NEW: "جديد", SHIPPED: "اتشحن", DELIVERED: "اتسلم", CANCELLED: "ملغي" };

export function ItemsTable({ items }: { items: any[] }) {
  return (
    <table><thead><tr><th>المنتج</th><th>الكمية</th><th>المقاس</th><th>العميل</th><th>المصدر</th><th>الحالة</th></tr></thead>
      <tbody>{items.map((i) => (
        <tr key={i.id}>
          <td>{i.product.name}</td><td>{i.quantity}</td><td>{i.size ?? "-"}{i.aiSize && i.aiSize !== i.size ? ` (AI: ${i.aiSize})` : ""}</td>
          <td>{i.order.address}<br />{i.order.phone}</td>
          <td>{i.order.source ?? "-"}{i.order.campaign ? ` / ${i.order.campaign}` : ""}</td>
          <td>
            <form action={updateItemStatusAction} style={{ flexDirection: "row" }}>
              <input type="hidden" name="id" value={i.id} />
              <select name="status" defaultValue={i.status}>
                {Object.entries(L).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select><button>حفظ</button>
            </form>
          </td>
        </tr>))}
      </tbody></table>
  );
}

export function StatsRow({ s }: { s: any }) {
  const cells: [string, any][] = [
    ["طلبات مستلمة", `${s.delivered} / ${s.orders}`], ["المبيعات", `${s.revenue} ج`],
    ["عمولة رؤية", `${s.commission} ج`], ["إنفاق إعلاني", `${s.adSpend} ج`],
    ["ROAS", s.roas ?? "-"], ["المستحق للبراند", `${s.net} ج`],
  ];
  return <div className="grid" style={{ margin: "12px 0" }}>{cells.map(([k, v]) =>
    <div key={k} className="card"><small>{k}</small><div className="price">{v}</div></div>)}</div>;
}
