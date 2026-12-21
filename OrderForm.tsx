"use client";
import { useState } from "react";
import { useFormState } from "react-dom";
import { placeOrderAction } from "@/app/actions";

async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/jpeg", 0.85));
}

export default function OrderForm({ productId, source, campaign, sizes }: {
  productId: string; source?: string; campaign?: string; sizes: string[];
}) {
  const [state, action] = useFormState(placeOrderAction, null as any);
  const [typed, setTyped] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [h, setH] = useState(""); const [w, setW] = useState("");
  const [ai, setAi] = useState<any>(null);
  const [busy, setBusy] = useState(false); const [aiErr, setAiErr] = useState("");

  async function analyze() {
    if (!file || !h) { setAiErr("اكتب طولك واختار صورة"); return; }
    setBusy(true); setAiErr(""); setAi(null);
    const fd = new FormData();
    fd.append("image", await shrink(file), "photo.jpg");
    fd.append("height", h); fd.append("weight", w); fd.append("productId", productId);
    const r = await fetch("/api/size", { method: "POST", body: fd });
    const j = await r.json();
    if (!r.ok) setAiErr(j.error); else setAi(j);
    setBusy(false);
  }

  const verdict = ai?.size && typed
    ? ai.size === typed
      ? { ok: true, msg: `✅ الذكاء الاصطناعي أكّد إن مقاسك ${typed} مناسب.` }
      : { ok: false, msg: `⚠️ كتبت ${typed} لكن التحليل بيقترح ${ai.size}. تقدر تكمل بالمقاس اللي تختاره.` }
    : null;

  return (
    <form action={action}>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="source" value={source ?? ""} />
      <input type="hidden" name="campaign" value={campaign ?? ""} />
      <input type="hidden" name="size" value={typed} />
      <input type="hidden" name="aiSize" value={ai?.size ?? ""} />

      {sizes.length > 0 && (
        <>
          <label>مقاسك:</label>
          <select value={typed} onChange={(e) => setTyped(e.target.value)} required>
            <option value="">اختار المقاس</option>
            {sizes.map((s) => <option key={s}>{s}</option>)}
          </select>

          <details className="card">
            <summary>مش متأكد من مقاسك؟ خلّي الذكاء الاصطناعي يساعدك 📷</summary>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
              <input type="number" placeholder="طولك بالسنتي" value={h} onChange={(e) => setH(e.target.value)} />
              <input type="number" placeholder="وزنك بالكيلو (اختياري، بيحسّن الدقة)" value={w} onChange={(e) => setW(e.target.value)} />
              <input type="file" accept="image/*" capture="user" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <small>صوّر نفسك واقف بالكامل بهدوم مظبوطة على الجسم، والكاميرا قدامك. الصورة بتتحلل ومش بتتخزن.</small>
              <button type="button" onClick={analyze} disabled={busy}>{busy ? "بحلل..." : "حلّل مقاسي"}</button>
              {aiErr && <p className="err">{aiErr}</p>}
              {ai && (ai.retake
                ? <p className="err">الصورة مش كفاية: {ai.reason} جرّب صورة تانية أوضح.</p>
                : <p>المقاس المقترح: <b>{ai.size}</b> (ثقة: {ai.confidence === "high" ? "عالية" : ai.confidence === "medium" ? "متوسطة" : "منخفضة"})<br />{ai.reason}</p>)}
            </div>
          </details>
          {verdict && <p style={{ color: verdict.ok ? "#0a7d33" : "#b36b00" }}>{verdict.msg}</p>}
          <small>التقدير تقريبي، ولو بين مقاسين راجع جدول المقاسات.</small>
        </>
      )}

      <input name="quantity" type="number" min={1} max={20} defaultValue={1} required />
      <textarea name="address" placeholder="العنوان بالتفصيل" required />
      <input name="phone" placeholder="رقم الموبايل 01xxxxxxxxx" required />
      <small>الدفع عند الاستلام</small>
      {state?.error && <p className="err">{state.error}</p>}
      {state?.ok && <p style={{ color: "#0a7d33" }}>{state.ok}</p>}
      <button>اطلب دلوقتي</button>
    </form>
  );
}
