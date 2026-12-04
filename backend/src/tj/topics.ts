// Port topik hardcode halaman v13.26 (area level) + topik rute (v13.26 I.3).
export type AreaLevel = 1 | 2 | 3;

export function buildTopics(level: AreaLevel): string[] {
  const topics = new Set<string>();
  const rect = (x0: number, x1: number, y0: number, y1: number) => {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) topics.add(`/mobile_armada/00${x}-00${y}/#`);
  };
  if (level === 2) rect(20, 25, 16, 23);
  else if (level === 3) rect(18, 27, 14, 25);
  else {
    rect(21, 23, 20, 22);
    rect(21, 23, 17, 19);
    rect(22, 24, 20, 22);
  }
  return [...topics];
}

export function buildRouteTopics(routes: string[] | undefined): string[] {
  const out: string[] = [];
  for (const r of routes || []) {
    const t = "/mobile_armada/+/" + r + "/#";
    if (out.indexOf(t) === -1) out.push(t);
  }
  return out;
}
