import React from 'react';
import type { Card, DrawingContent } from '../../types/domain';

function pointsToPath(points: [number, number][]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const [x, y] = points[0];
    return `M ${x} ${y} L ${x + 0.1} ${y + 0.1}`;
  }
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i][0] + points[i + 1][0]) / 2;
    const midY = (points[i][1] + points[i + 1][1]) / 2;
    d += ` Q ${points[i][0]} ${points[i][1]} ${midX} ${midY}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last[0]} ${last[1]}`;
  return d;
}

export const DrawingCard: React.FC<{ card: Card<DrawingContent> }> = ({ card }) => {
  const { strokes, viewBoxWidth, viewBoxHeight } = card.content;
  const vbW = Math.max(1, viewBoxWidth || card.width);
  const vbH = Math.max(1, viewBoxHeight || card.height);

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      className="h-full w-full overflow-visible"
      preserveAspectRatio="none"
    >
      {strokes.map((stroke, idx) => (
        <path
          key={idx}
          d={pointsToPath(stroke.points)}
          stroke={stroke.color}
          strokeWidth={stroke.size}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
    </svg>
  );
};
