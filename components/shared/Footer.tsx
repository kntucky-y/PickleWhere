import Link from "next/link";

const links = [
  { href: "/about", label: "About" },
  { href: "/partner", label: "List Your Court" },
  { href: "/admin/login", label: "For Operators" },
  { href: "/help", label: "Help" },
];

export function Footer() {
  return (
    <footer className="bg-deep-ink border-t-4 border-court-green mt-auto">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter px-margin-mobile md:px-margin-desktop py-12 max-w-container-max mx-auto w-full">
        <div className="md:col-span-1 mb-8 md:mb-0">
          <span className="font-headline-md text-headline-md text-pickle-volt uppercase block mb-4">
            PickleWhere
          </span>
          <p className="font-body-md text-body-md text-surface-variant opacity-80">
            © {new Date().getFullYear()} PickleWhere. Find &amp; book pickleball courts in Metro Cebu.
          </p>
        </div>
        <div className="md:col-span-3 flex flex-col md:flex-row gap-6 md:gap-12 md:justify-end">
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
