/**
 * The viewport height with a phone's browser toolbar showing (CSS `100svh`).
 *
 * `window.innerHeight` and `dvh` change on every frame while Chrome's toolbar
 * slides in and out, so anything sized or positioned from them visibly shifts
 * for the length of that animation. `svh` only changes on a real resize or
 * rotation. Read it through a probe element: CSS is the one place the value is
 * defined, so JS and the stylesheet can never disagree.
 */
let probe: HTMLElement | null = null;

export function stableViewportHeight(): number {
  if (typeof document === "undefined") return 0;

  if (!probe || !probe.isConnected) {
    probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText =
      "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
    document.documentElement.appendChild(probe);
  }

  // Browsers without svh drop the declaration and leave a zero-height probe.
  return probe.offsetHeight || window.innerHeight;
}
