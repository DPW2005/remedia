import type { NextAuthConfig } from "next-auth";
import type { Role } from "@prisma/client";

const cookieSecure = process.env.COOKIE_SECURE === "true";
const cookiePrefix = cookieSecure ? "__Secure-" : "";

export const authConfig: NextAuthConfig = {
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 12 * 60 * 60, // 12 heures
  },
  pages: {
    signIn: "/connexion",
  },
  cookies: {
    sessionToken: {
      name: `${cookiePrefix}remedia.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: cookieSecure,
      },
    },
  },
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.identifiant = user.identifiant;
        token.nom = user.nom;
        token.prenom = user.prenom;
        token.role = user.role;
        token.doitChangerMotDePasse = user.doitChangerMotDePasse;
        token.sessionDbId = user.sessionDbId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.uid) {
        session.user.id = String(token.uid);
        session.user.identifiant = String(token.identifiant ?? "");
        session.user.nom = String(token.nom ?? "");
        session.user.prenom = String(token.prenom ?? "");
        session.user.role = token.role as Role;
        session.user.doitChangerMotDePasse = Boolean(token.doitChangerMotDePasse);
        session.user.sessionDbId = String(token.sessionDbId ?? "");
      }
      return session;
    },
  },
};
