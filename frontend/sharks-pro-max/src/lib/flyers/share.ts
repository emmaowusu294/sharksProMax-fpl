// Sends a picture to the share menu of the phone, or saves it.

// Some browsers can share a link but not a picture, so we ask about this file.
export function canShare(file: File): boolean {
  try {
    return typeof navigator.share === "function" && navigator.canShare?.({ files: [file] }) === true;
  } catch {
    return false;
  }
}

export async function share(file: File): Promise<"done" | "failed"> {
  try {
    // Only the picture. With a text next to it, some apps drop the picture.
    await navigator.share({ files: [file] });
    return "done";
  } catch (problem) {
    // Closing the share menu without choosing an app is fine.
    return problem instanceof DOMException && problem.name === "AbortError" ? "done" : "failed";
  }
}

export function download(file: File, url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
}
