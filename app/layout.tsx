import type { Metadata } from "next";
import { Sora, Space_Grotesk, Hanken_Grotesk } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const sora = Sora({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-sora",
  display: "swap",
});
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});
const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-hanken-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PickleWhere — Find & Book Pickleball Courts in Cebu",
  description:
    "Find and book pickleball courts across Metro Cebu. Search by location, compare courts, and reserve your slot — no account required.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="light">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/*
          Material Symbols, subset to ONLY the icons used (icon_names=…) — drops
          the font from ~1.1MB to ~15KB, which was the main LCP bottleneck on
          throttled mobile. NOTE: if you add a new <Icon name="…">, add that name
          to this list or the glyph won't render.
        */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0&icon_names=ac_unit,add,add_a_photo,analytics,arrow_back,arrow_forward,auto_awesome,calendar_month,calendar_today,call,cancel,check,check_circle,chevron_left,chevron_right,close,cloud_upload,compare_arrows,dashboard,delete,description,directions,done_all,event_available,event_busy,event_note,expand_more,explore,favorite,filter_alt,format_quote,group,groups,help,hourglass_top,inbox,info,lightbulb,link_off,list,local_drink,local_parking,location_on,lock_reset,logout,mail,map,menu,my_location,north_east,payments,person,person_add,qr_code_scanner,restaurant,save,schedule,search,search_off,shield_person,shower,sports_tennis,stadium,star,storefront,task_alt,tune,upload,verified,verified_user,visibility,visibility_off,wc,wifi&display=block"
        />
      </head>
      <body
        className={`${sora.variable} ${spaceGrotesk.variable} ${hankenGrotesk.variable} bg-background text-on-background font-body-md selection:bg-pickle-volt selection:text-deep-ink antialiased`}
      >
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              border: "1px solid #C0C9BE",
              borderRadius: 12,
              fontFamily: "var(--font-space-grotesk)",
            },
          }}
        />
      </body>
    </html>
  );
}
