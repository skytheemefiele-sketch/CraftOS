/** Resolve the displayed frame from a monotonic playback clock. Loop end is inclusive. */
export function playbackFrame(
  baseFrame: number, elapsedMs: number, fps: number, duration: number,
  loop?: { enabled: boolean; start: number; end: number }
): { frame: number; finished: boolean } {
  const lastDocumentFrame = Math.max(0, Math.floor(duration) - 1);
  const first = loop?.enabled ? Math.max(0, Math.min(lastDocumentFrame, Math.floor(loop.start))) : 0;
  const last = loop?.enabled ? Math.max(first, Math.min(lastDocumentFrame, Math.floor(loop.end))) : lastDocumentFrame;
  const next = Math.max(0, Math.floor(baseFrame)) + Math.floor(Math.max(0, elapsedMs) * Math.max(1, fps) / 1000);
  if (next <= last) return { frame: next, finished: false };
  if (!loop?.enabled) return { frame: last, finished: true };
  return { frame: first + (next - first) % (last - first + 1), finished: false };
}
