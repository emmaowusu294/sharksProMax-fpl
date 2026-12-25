import Link from "next/link";
import TeamName from "@/components/ui/TeamName";
import { OpeningArt, Wave } from "@/components/art/Art";
import styles from "./panel.module.css";

interface PagePanelProps {
  title: string;
  children?: React.ReactNode;
  // The colour of the story below it, so the wave runs into it.
  edge?: "green" | "calm";
}

// The purple panel at the top of every page except Home, which has a big one.
export default function PagePanel({ title, children, edge }: PagePanelProps) {
  return (
    <header className={`${styles.panel} on-purple`}>
      <OpeningArt styles={styles} />
      <div className="container-content relative">
        <Brand />
        <h1 className="mt-3 max-w-[20ch] text-[34px] sm:text-5xl">
          <TeamName name={title} />
        </h1>
        {children && <div className="mt-3">{children}</div>}
      </div>
      <Wave className={`${styles.edge} ${edge ? styles[edge] : ""}`} />
    </header>
  );
}

export function Brand() {
  return (
    <Link href="/" className="inline-flex min-h-14 items-center text-lg font-black [font-stretch:106%]">
      Sharks Pro Max
    </Link>
  );
}
