import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-court-green-fixed text-center px-6">
      <p className="font-display-lg text-display-lg text-pickle-volt uppercase leading-none">404</p>
      <h1 className="font-headline-md text-headline-md text-white uppercase mt-4 mb-6">
        This court doesn&apos;t exist
      </h1>
      <Link
        href="/"
        className="bg-pickle-volt text-deep-ink-fixed border-2 border-deep-ink font-button-text text-button-text uppercase px-6 py-3 shadow-hard hover:bg-surface-container-lowest transition-colors"
      >
        Back to PickleWhere
      </Link>
    </main>
  );
}
