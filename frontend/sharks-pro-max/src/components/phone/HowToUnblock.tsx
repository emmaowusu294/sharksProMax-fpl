import type { Device } from "@/lib/phone/device";

// A phone that said no once does not let us ask again. Only its owner can
// change that, so we show where.
export default function HowToUnblock({ device }: { device: Device }) {
  const steps = device.isIphone
    ? ["Open the Settings of your iPhone.", "Tap Notifications, then Sharks FPL.", "Turn on Allow Notifications."]
    : device.isInstalled
      ? ["Hold your finger on the Sharks icon, and tap App info.", "Tap Notifications, and turn them on.", "Open Sharks again."]
      : ["Tap the icon to the left of the address at the top.", "Tap Permissions, then Notifications.", "Choose Allow, and load the page again."];

  return (
    <>
      <p>Your phone blocks our notifications. You can change that:</p>
      <ol className="mt-3 list-decimal space-y-1.5 pl-6">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </>
  );
}
