import Link from "next/link";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";

// Shown for every address that does not exist.
export default function NotFound() {
  return (
    <main>
      <PagePanel title="Offside! This page does not exist.">
        <p>The link may be old, or a letter is missing.</p>
      </PagePanel>
      <PageContainer className="flex flex-wrap gap-3">
        <Link href="/" className="btn-primary">
          Go to Home
        </Link>
        <Link href="/table" className="btn-secondary">
          See the table
        </Link>
      </PageContainer>
    </main>
  );
}
