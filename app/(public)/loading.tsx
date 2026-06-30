import { Loader } from "@/components/shared/Loader";

export default function Loading() {
  return (
    <div className="flex-grow flex items-center justify-center py-24">
      <Loader />
    </div>
  );
}
