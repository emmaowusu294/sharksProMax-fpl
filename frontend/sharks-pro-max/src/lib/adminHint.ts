const KEY = "sharks-admin";

// Remembers that somebody logged in as admin on this phone, so other pages know
// when it makes sense to ask the API. It gives no rights: only the API decides.
export function rememberAdmin(isAdmin: boolean) {
  try {
    if (isAdmin) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Without it, the admin choices only show up through the admin pages.
  }
}

export function mayBeAdmin(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}
