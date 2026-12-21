import { NextAuthOptions, getServerSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "./db";


export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(c) {
        if (!c?.email || !c?.password) return null;
        const u = await db.user.findUnique({ where: { email: c.email.toLowerCase() } });
        if (!u || !(await bcrypt.compare(c.password, u.passwordHash))) return null;
        return { id: u.id, email: u.email, name: u.name, role: u.role, brandId: u.brandId } as any;
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) { token.id = (user as any).id; token.role = (user as any).role; token.brandId = (user as any).brandId; }
      return token;
    },
    session({ session, token }) {
      (session.user as any).id = token.id;
      (session.user as any).role = token.role;
      (session.user as any).brandId = token.brandId;
      return session;
    },
  },
};

export const getSession = () => getServerSession(authOptions);
