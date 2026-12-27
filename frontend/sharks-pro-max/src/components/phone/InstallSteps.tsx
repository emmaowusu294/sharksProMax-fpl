import styles from "./phone.module.css";

// The three taps on an iPhone, with the pictures that people see there.
const STEPS = [
  {
    title: "Tap Share",
    text: "It is at the bottom or the top of Safari. On newer iPhones, tap the three dots first.",
    picture: <path d="M12 15V3.5M8 7l4-4 4 4M7 10.5H5.5v10h13v-10H17" />,
  },
  {
    title: "Tap Add to Home Screen",
    text: "Scroll down a little if you do not see it. Then tap Add.",
    picture: <path d="M4.5 4.5h15v15h-15zM12 8.5v7M8.5 12h7" />,
  },
];

// withNotifications: only true when this phone can really turn them on.
export default function InstallSteps({ withNotifications = false }: { withNotifications?: boolean }) {
  return (
    <ol className={styles.steps}>
      {STEPS.map(({ title, text, picture }) => (
        <li key={title}>
          <span className={styles.picture}>
            <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">{picture}</svg>
          </span>
          <span>
            <b>{title}</b>
            <small>{text}</small>
          </span>
        </li>
      ))}
      <li>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.picture} src="/icons/icon-192.png" alt="" width="56" height="56" />
        <span>
          <b>Open Sharks from the icon</b>
          <small>It is on your Home Screen now.{withNotifications && " Notifications only work from there."}</small>
        </span>
      </li>
    </ol>
  );
}
