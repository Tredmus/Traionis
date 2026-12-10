/**
 * Does this browser paint canvases on a GPU?
 *
 * Without one (a blocklisted driver, a VM or remote desktop, and the headless
 * Chrome that PageSpeed Insights tests with), Chrome copies every changed
 * canvas pixel by pixel on the main thread when it commits a frame. For the
 * hero and depth canvases that measured ~80ms a frame on a desktop CPU, so an
 * animation loop there turns the whole visit into one long freeze. Those
 * browsers get still frames instead, as prefers-reduced-motion already does.
 *
 * The test asks for WebGL with failIfMajorPerformanceCaveat, which refuses a
 * software renderer. It runs in a worker: creating the first WebGL context
 * took 0.1-0.5s on a cold browser, and on the main thread that would be a
 * freeze of its own at start-up.
 */

const PROBE = `
let ok = false;
try {
  const gl = new OffscreenCanvas(1, 1).getContext("webgl", { failIfMajorPerformanceCaveat: true });
  ok = !!gl;
  if (gl) gl.getExtension("WEBGL_lose_context")?.loseContext();
} catch {}
postMessage(ok);
`;

/** If the probe never answers, animate: that is how the page behaved before. */
const PROBE_TIMEOUT = 3000;

let answer: Promise<boolean> | null = null;

/** Resolves once per page: true to animate the canvases, false to paint still frames. */
export function canvasHasGpu(): Promise<boolean> {
  if (answer) return answer;
  answer = new Promise<boolean>((resolve) => {
    // Only Chromium paints canvases in software often enough to matter, and
    // elsewhere a missing worker WebGL (Safari before 17) would read as "no GPU".
    const chromium = "userAgentData" in navigator;
    if (!chromium || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") {
      resolve(true);
      return;
    }

    let worker: Worker | null = null;
    let url = "";
    const finish = (gpu: boolean) => {
      window.clearTimeout(timer);
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
      resolve(gpu);
    };
    const timer = window.setTimeout(() => finish(true), PROBE_TIMEOUT);

    try {
      url = URL.createObjectURL(new Blob([PROBE], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = (event: MessageEvent) => finish(event.data === true);
      worker.onerror = () => finish(true);
    } catch {
      finish(true);
    }
  });
  return answer;
}
