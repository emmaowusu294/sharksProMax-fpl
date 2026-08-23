export default function CommunityCTA() {
  return (
    <section className="surface-card flex flex-col items-center gap-3 px-6 py-10 text-center sm:py-12">
      {/* <div className="fin-divider" aria-hidden="true" /> */}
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
        className="btn-secondary mt-2"
      >
        Join the community
      </a>
    </section>
  );
}
