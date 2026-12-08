import { ArrowLeftRight } from "lucide-react";

/** Inside the PSS demo the member site is served by the FFP admin at /skystar/; this switches back to the admin. */
export default function AdminSwitch() {
  return (
    <a
      href="../"
      title="Switch to the FFP admin"
      className="fixed bottom-4 left-4 z-[100] inline-flex items-center gap-2 rounded-full bg-slate-900/85 px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur hover:bg-slate-900"
    >
      <ArrowLeftRight className="h-3.5 w-3.5" />
      FFP Admin
    </a>
  );
}
