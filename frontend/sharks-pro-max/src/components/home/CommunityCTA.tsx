import { FaWhatsapp } from "react-icons/fa";
import { WHATSAPP_GROUP } from "@/lib/links";

export default function CommunityCTA() {
  return (
    <section className="rounded-[4px_28px_4px_4px] bg-lilac-deep px-5 py-6">
      <h2 className="text-[28px]">Come and talk</h2>
      <p className="mt-2 max-w-[42ch]">
        Tactics, captains and friendly teasing, every gameweek in our WhatsApp group.
      </p>
      <a
        href={WHATSAPP_GROUP}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-secondary mt-4"
      >
        <FaWhatsapp className="h-5 w-5" aria-hidden="true" />
        Join the community
      </a>
    </section>
  );
}
