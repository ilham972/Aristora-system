// A brain's name on the owner's pages (9 Dec 2026, Settings → Owl → Understanding test): claude-haiku-5-5 → Haiku 5.5.
// Its own small file: the page must not import convex/lib/owl.ts (the owl's whole prompt) into the class app.

export function modelName(m: string): string {
  const x = /claude-([a-z]+)-(\d+)-(\d+)/.exec(m);
  return x ? `${x[1][0].toUpperCase()}${x[1].slice(1)} ${x[2]}.${x[3]}` : m;
}
