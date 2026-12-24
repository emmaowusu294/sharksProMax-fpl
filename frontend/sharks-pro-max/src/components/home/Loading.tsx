import { OpeningArt, Wave } from "@/components/art/Art";
import { Brand } from "@/components/layout/PagePanel";
import styles from "./home.module.css";

// The same shape as Home, so nothing moves when the real page comes in.
export default function Loading() {
  return (
    <main>
      <header className={`${styles.opening} ${styles.loadingPanel} on-purple`}>
        <OpeningArt styles={styles} />
        <div className={styles.inside}>
          <Brand />
          <h1>One moment...</h1>
        </div>
        <Wave className={styles.edge} />
      </header>
      <div className={styles.columns} role="status" aria-label="Loading">
        <div className={styles.loadingPitch}>
          <div className={styles.waiting} />
        </div>
      </div>
    </main>
  );
}
