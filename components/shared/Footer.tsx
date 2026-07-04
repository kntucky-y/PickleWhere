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
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5 px-margin-mobile md:px-margin-desktop py-6 max-w-container-max mx-auto w-full">
        <div className="md:col-span-1">
          <span className="font-headline-md text-lg text-pickle-volt uppercase block mb-2">
            PickleWhere
          </span>
          <p className="font-body-md text-sm text-surface-variant opacity-80">
            © {new Date().getFullYear()} PickleWhere. Find &amp; book pickleball courts in Metro Cebu.
          </p>
        </div>
        <div className="md:col-span-3 flex flex-col md:flex-row gap-3 md:gap-8 md:justify-end md:items-start">
          {links.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              className="font-label-bold text-label-bold text-surface-variant hover:text-pickle-volt transition-colors uppercase opacity-80 hover:opacity-100"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
