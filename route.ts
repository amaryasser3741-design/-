import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

const hits = new Map<string, number[]>(); // حد بسيط للطلبات عشان التكلفة
const OK = ["image/jpeg", "image/png", "image/webp"];
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function POST(req: Request) {
  const u = (await getSession())?.user as any;
  if (!u) return err("سجّل دخول الأول", 401);
  const now = Date.now();
  const recent = (hits.get(u.id) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 4) return err("حاول تاني بعد دقيقة", 429);
  hits.set(u.id, [...recent, now]);
  if (!process.env.ANTHROPIC_API_KEY) return err("ميزة المقاس بالصورة غير مفعّلة", 500);

  const fd = await req.formData();
  const file = fd.get("image");
  if (!(file instanceof File) || !OK.includes(file.type) || file.size > 4_000_000) return err("صورة غير صالحة");
  const height = Number(fd.get("height")), weight = Number(fd.get("weight") || 0);
  if (!(height >= 100 && height <= 230)) return err("الطول لازم يكون بين 100 و230 سم");
  const prod = await db.product.findUnique({ where: { id: String(fd.get("productId")) } });
  if (!prod?.sizes) return err("المنتج ده مالوش مقاسات");

  const b64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const prompt = `أنت مساعد مقاسات لمتجر ملابس. المنتج: ${prod.name}.
المقاسات المتاحة: ${prod.sizes}.
${prod.sizeChart ? "جدول المقاسات:\n" + prod.sizeChart : "مفيش جدول مقاسات، استخدم المقاسات القياسية."}
بيانات العميل: الطول ${height} سم${weight ? "، الوزن " + weight + " كجم" : ""}.
حلل الصورة لتقدير البنية الجسمية (عرض الكتفين والصدر والخصر نسبةً للطول) واقترح أنسب مقاس من المتاحة فقط.
لو الجسم مش ظاهر كامل أو الصورة مش واضحة أو الهدوم واسعة جدًا، خلّي size = null و retake = true.
متحاولش تتعرف على هوية الشخص ولا تعلّق على شكله، المطلوب المقاس بس.
رد بـ JSON فقط بدون أي نص تاني: {"size": "مقاس من المتاحة أو null", "confidence": "high|medium|low", "reason": "جملة أو اتنين بالعامية المصرية", "retake": true أو false}`;

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: "claude-sonnet-5-5", max_tokens: 500,
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: file.type, data: b64 } },
        { type: "text", text: prompt },
      ] }],
    }),
  });
  if (!r.ok) return err("تعذّر تحليل الصورة دلوقتي، اكتب مقاسك بإيدك", 502);
  const text = (await r.json()).content?.[0]?.text ?? "";
  try {
    const j = JSON.parse(text.match(/\{[\s\S]*\}/)![0]);
    const size = prod.sizes.split(",").includes(String(j.size).toUpperCase()) ? String(j.size).toUpperCase() : null;
    return NextResponse.json({ size, confidence: j.confidence, reason: j.reason, retake: !size || !!j.retake });
  } catch { return err("النتيجة مش واضحة، جرّب صورة تانية", 502); }
  // الصورة بتتعالج في الذاكرة بس ومش بتتخزن في أي مكان
}
