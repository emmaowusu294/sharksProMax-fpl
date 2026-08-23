import { FaWhatsapp } from "react-icons/fa";

export default function CommunityCTA() {
  return (
    <section className="surface-card flex flex-col items-center gap-3 px-6 py-10 text-center sm:py-12">
      <h2 className="font-display text-2xl font-bold text-ink">
        Sharks Pro Max
      </h2>

      <p className="max-w-sm text-sm text-ink-muted">
        A community of FPL managers competing gameweek after gameweek. Talk
        tactics, rib your rivals, and follow the table.
      </p>

      <a
        href="https://chat.whatsapp.com/KBxt1swn6LrKkQ7qt8tI0Y"
        target="_blank"
        rel="noopener noreferrer"
        className="btn-secondary mt-2 inline-flex items-center gap-2"
      >
        <FaWhatsapp className="h-5 w-5" aria-hidden="true" />
        Join the community
      </a>
    </section>
  );
}
