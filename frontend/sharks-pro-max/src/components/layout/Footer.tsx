import Logo from "@/components/ui/Logo";

export default function Footer() {
  return (
    <footer className="border-t border-line pb-24 pt-12 md:pb-12">
      <div className="container-content flex flex-col items-center gap-3 text-center">
        <Logo />

        <p className="text-sm text-ink-muted">
          FPL competition, run for the community.
        </p>

        <p className="mt-2 text-xs text-ink-muted">
          Developed by{" "}
          <a
            href="https://emmanuelowusu.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-cyan transition-colors hover:underline"
          >
            emmanuelowusu.dev
          </a>
        </p>

        <p className="mt-2 text-xs text-ink-faint">
          &copy; {new Date().getFullYear()} Sharks Pro Max
        </p>
      </div>
    </footer>
  );
}
