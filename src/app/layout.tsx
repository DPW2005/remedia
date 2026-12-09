import type { Metadata } from "next";
import { Toaster } from "sonner";
import { APP_IDENTITY } from "@/lib/constants";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${APP_IDENTITY.nom} — ${APP_IDENTITY.sousTitre}`,
    template: `%s | ${APP_IDENTITY.nom}`,
  },
  description: `${APP_IDENTITY.nom} : ${APP_IDENTITY.sousTitre}. ${APP_IDENTITY.signature}.`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
