import type { ReactNode } from "react";

import AdminGate from "./components/AdminGate";
import AdminSidebar from "./components/AdminSidebar";

interface AdminLayoutProps {
  children: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <AdminSidebar />

      <main className="min-h-screen pt-16 lg:ml-[244px] lg:pt-0">
        <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
          <AdminGate>{children}</AdminGate>
        </div>
      </main>
    </div>
  );
}
