// Home says here when everything is on the screen, so that a card never comes up
// over a page that is still loading.
let isLoaded = false;
const listeners = new Set<() => void>();

export function tellHomeIsLoaded(value: boolean) {
  isLoaded = value;
  listeners.forEach((listener) => listener());
}

export const isHomeLoaded = () => isLoaded;

export function onHomeLoaded(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
