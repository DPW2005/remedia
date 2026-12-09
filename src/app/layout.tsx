import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { APP_IDENTITY } from "@/lib/constants";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${APP_IDENTITY.nom} — ${APP_IDENTITY.sousTitre}`,
    template: `%s | ${APP_IDENTITY.nom}`,
  },
  description: `${APP_IDENTITY.nom} : ${APP_IDENTITY.sousTitre}. ${APP_IDENTITY.signature}.`,
  icons: {
    icon: [{ url: "/logo.png" }],
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
