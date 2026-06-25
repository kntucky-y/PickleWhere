export default function Loading() {
  return (
    <div className="flex-grow flex items-center justify-center py-24">
      <div className="flex items-center gap-3 font-headline-md text-headline-md uppercase text-court-green animate-pulse">
        <span className="material-symbols-outlined animate-spin">progress_activity</span>
        Loading…
      </div>
    </div>
  );
}
