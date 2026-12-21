import "./globals.css";
import Link from "next/link";
import { Aref_Ruqaa, Cairo } from "next/font/google";
import { getSession } from "@/lib/auth";
import { signOutAction } from "./actions";

const display = Aref_Ruqaa({ subsets: ["arabic"], weight: ["700"], variable: "--font-display" });
const body = Cairo({ subsets: ["arabic", "latin"], variable: "--font-body" });

export const metadata = { title: "رؤية", description: "منصة رؤية للبيع والتسويق" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const role = (session?.user as any)?.role;
  return (
    <html lang="ar" dir="rtl" className={`${display.variable} ${body.variable}`}>
      <body>
        <header className="top">
          <Link href="/" className="logo">رؤية</Link>
          <nav>
            {role === "ADMIN" && <Link href="/admin">الأدمن</Link>}
            {role === "BRAND" && <Link href="/brand">لوحة البراند</Link>}
            {session ? (
              <>
                <span>{session.user?.name}</span>
                <form action={signOutAction} style={{ flexDirection: "row", margin: 0 }}><button>خروج</button></form>
              </>
            ) : (
              <><Link href="/login">دخول</Link><Link href="/register">حساب جديد</Link></>
            )}
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
