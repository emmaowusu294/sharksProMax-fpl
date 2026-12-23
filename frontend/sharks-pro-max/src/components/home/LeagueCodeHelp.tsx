import { WHATSAPP_GROUP } from "@/lib/links";

export default function LeagueCodeHelp() {
  return (
    <p>
      Need the league code?{" "}
      <a href={WHATSAPP_GROUP} target="_blank" rel="noopener noreferrer" className="text-link">
        Ask in our WhatsApp group
      </a>
    </p>
  );
}
