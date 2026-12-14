import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Archivo, Fraunces } from "next/font/google";
import PwaRegister from "@/components/PwaRegister";
import FarewellOverlay from "@/components/FarewellOverlay";
import { APP_CLOSED } from "@/lib/closure";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  display: "swap",
  preload: true,
  weight: ["400", "500", "600", "700"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "optional",
  preload: false,
  weight: "600",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pereiraunida.com";
const SITE_DESCRIPTION =
  "Gracias, Pereira. Miles de vecinos se unieron para ayudar tras el terremoto. Pereira Unida cerró operaciones y queda abierta como recuerdo de lo que hicimos juntos.";

function originFromEnv(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

const supabaseOrigin = originFromEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Pereira Unida — Gracias, Pereira",
  description: SITE_DESCRIPTION,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Pereira Unida",
  },
  openGraph: {
    title: "Pereira Unida",
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: "Pereira Unida",
    locale: "es_CO",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pereira Unida",
    description: SITE_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1c1410",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${archivo.variable} ${fraunces.variable} h-full antialiased`}
    >
      {supabaseOrigin ? <link rel="preconnect" href={supabaseOrigin} /> : null}
      <link rel="preconnect" href="https://tiles.openfreemap.org" />
      <link rel="dns-prefetch" href="https://tiles.openfreemap.org" />
      <body className="min-h-full flex flex-col">
        <Script id="pu-purge-old-cache" strategy="beforeInteractive">
          {`try{if("caches"in window){caches.keys().then(function(k){k.forEach(function(n){if(n.indexOf("pereiraunida-v5")!==0)caches.delete(n)})})}}catch(e){}`}
        </Script>
        {children}
        <PwaRegister />
        {APP_CLOSED ? <FarewellOverlay /> : null}
      </body>
    </html>
  );
}
