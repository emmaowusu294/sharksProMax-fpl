import type { ReactNode } from "react";
import AdminGate from "./components/AdminGate";
import AdminMenu from "./components/AdminMenu";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AdminMenu />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <AdminGate>{children}</AdminGate>
      </main>
    </>
  );
}
