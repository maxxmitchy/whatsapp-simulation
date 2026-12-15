export interface MapPinLabelLayoutInput {
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
}

export interface MapPinLabelLayout extends MapPinLabelLayoutInput {
  x: number;
  y: number;
}

/**
 * Places map pin badges deterministically around their anchors while minimizing
 * overlap with already placed labels. The caller supplies measured badge sizes.
 */
export function layoutMapPinLabels(
  labels: MapPinLabelLayoutInput[],
  viewportWidth: number,
  viewportHeight: number,
  padding = 10,
  anchorGap = 16,
): MapPinLabelLayout[] {
  const placed: MapPinLabelLayout[] = [];
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const intersectionArea = (a: MapPinLabelLayout, b: MapPinLabelLayout) => {
    const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
    const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
    return width * height;
  };

  for (const label of labels) {
    const maxX = Math.max(padding, viewportWidth - label.width - padding);
    const maxY = Math.max(padding, viewportHeight - label.height - padding);
    const rawCandidates = [
      { x: label.anchorX + anchorGap, y: label.anchorY - label.height / 2 },
      { x: label.anchorX - label.width - anchorGap, y: label.anchorY - label.height / 2 },
      { x: label.anchorX - label.width / 2, y: label.anchorY - label.height - anchorGap },
      { x: label.anchorX - label.width / 2, y: label.anchorY + anchorGap },
      // Wider lateral offsets let a dense cluster place badges beside, rather than
      // partially over, the top/bottom badges already anchored at the same point.
      { x: label.anchorX + label.width / 2 + anchorGap, y: label.anchorY - label.height / 2 },
      { x: label.anchorX - label.width * 1.5 - anchorGap, y: label.anchorY - label.height / 2 },
      { x: label.anchorX - label.width / 2, y: label.anchorY - label.height * 2 - anchorGap },
      { x: label.anchorX - label.width / 2, y: label.anchorY + label.height + anchorGap },
    ];
    const candidates = rawCandidates.map(candidate => ({
      ...label,
      x: clamp(candidate.x, padding, maxX),
      y: clamp(candidate.y, padding, maxY),
    }));

    let best = candidates[0];
    let bestScore = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) {
      const overlap = placed.reduce((sum, previous) => sum + intersectionArea(candidate, previous), 0);
      const distance = Math.hypot(
        candidate.x + candidate.width / 2 - label.anchorX,
        candidate.y + candidate.height / 2 - label.anchorY,
      );
      const score = overlap * 100 + distance;
      if (score < bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    placed.push(best);
  }

  return placed;
}
