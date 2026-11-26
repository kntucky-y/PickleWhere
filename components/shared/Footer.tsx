import Link from "next/link";

const links = [
  { href: "/about", label: "About" },
  { href: "/partner", label: "List Your Court" },
  { href: "/admin/login", label: "For Operators" },
  { href: "/help", label: "Help" },
];

export function Footer() {
  return (
    <footer className="bg-deep-ink-fixed border-t-2 border-court-green mt-auto">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-1.5 md:gap-6 px-margin-mobile md:px-margin-desktop py-2.5 max-w-container-max mx-auto w-full">
        <p className="font-body-md text-xs text-white/70">
          <span className="font-headline-md text-pickle-volt uppercase mr-1.5">PickleWhere</span>
          © {new Date().getFullYear()} · Find &amp; book pickleball courts in Metro Cebu.
        </p>
        <div className="flex flex-row flex-wrap gap-x-4 gap-y-1 md:justify-end">
          {links.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              className="inline-block py-2 md:py-1 font-label-bold text-label-bold text-white/70 hover:text-pickle-volt transition-colors uppercase"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
