import { Navbar } from "@/components/shared/Navbar";
import { Footer } from "@/components/shared/Footer";
import { AuthProvider } from "@/components/shared/SessionProvider";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      {/* A full-screen page (it renders `.pw-fullscreen`, e.g. the /courts map)
          gets a shell exactly one dynamic viewport tall with no footer. Pure CSS
          via :has(), so it works in the prerendered HTML, before any JS. */}
      <div className="min-h-screen flex flex-col has-[.pw-fullscreen]:h-dvh has-[.pw-fullscreen]:min-h-0 has-[.pw-fullscreen]:overflow-hidden [&:has(.pw-fullscreen)>footer]:hidden">
        <Navbar />
        <div className="flex-grow flex flex-col min-h-0">{children}</div>
        <Footer />
      </div>
    </AuthProvider>
  );
}
