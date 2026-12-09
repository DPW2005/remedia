import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

const ROUTES_PUBLIQUES = new Set([
  "/connexion",
  "/api/health",
  "/api/certificat",
]);

export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/auth") || ROUTES_PUBLIQUES.has(pathname)) {
    return NextResponse.next();
  }

  if (!req.auth?.user) {
    const urlConnexion = new URL("/connexion", req.url);
    urlConnexion.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(urlConnexion);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|logo.png|fonts/).*)",
  ],
};
