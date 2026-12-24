import Link from "next/link";
import { flyerAddress, type FlyerWish } from "@/lib/flyers/address";
import styles from "./flyerLink.module.css";

interface FlyerIconProps {
  // What the flyer page opens with.
  wish: FlyerWish;
  // For people who cannot see the icon.
  label: string;
  // White, for on a pitch or on purple.
  isLight?: boolean;
}

// The small share icon in a corner. What it stands in must be
// "position: relative".
export default function FlyerIcon({ wish, label, isLight = false }: FlyerIconProps) {
  return (
    <Link href={flyerAddress(wish)} prefetch={false} className={styles.link} data-light={isLight || undefined} aria-label={label}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M12 15V4m0 0L8 8m4-4 4 4M7 11.5H5.5V20h13v-8.5H17" />
      </svg>
    </Link>
  );
}
