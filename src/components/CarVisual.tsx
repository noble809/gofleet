import type { CarCategory } from '@/types/domain';

/**
 * Car visual — Figma "Car visual" (Body: Luxury, SUV, Electric, Van).
 * PLACEHOLDER ARTWORK (DESIGN.md §8): one silhouette per category on a warm
 * studio backdrop. Shows the first photo instead once cars have real photos.
 */

interface Shape {
  body: string;
  windows: string[];
  wheels: [number, number];
  wheelY: number;
  wheelR: number;
  accent?: string;
}

const SHAPES: Record<CarCategory, Shape> = {
  luxury: {
    body: 'M40 150 L40 130 Q42 119 60 115 L124 106 Q156 80 194 77 L262 77 Q292 79 314 104 L350 110 Q366 113 366 128 L366 150 Z',
    windows: ['M138 106 Q162 87 194 85 L224 85 L224 106 Z', 'M232 85 L260 85 Q282 87 300 106 L232 106 Z'],
    wheels: [108, 300],
    wheelY: 150,
    wheelR: 24,
  },
  suv: {
    body: 'M36 152 L36 118 Q38 106 56 102 L96 98 Q112 64 140 60 L292 60 Q314 62 328 96 L352 102 Q366 106 366 120 L366 152 Z',
    windows: ['M110 98 Q122 72 144 70 L208 70 L208 98 Z', 'M216 70 L288 70 Q304 72 316 98 L216 98 Z'],
    wheels: [106, 300],
    wheelY: 152,
    wheelR: 27,
  },
  electric: {
    body: 'M40 150 L40 131 Q44 119 66 115 L132 104 Q172 74 222 74 Q282 76 332 108 L352 114 Q366 118 366 132 L366 150 Z',
    windows: ['M148 104 Q178 84 216 82 L228 82 L228 104 Z', 'M236 82 Q272 86 302 104 L236 104 Z'],
    wheels: [108, 302],
    wheelY: 150,
    wheelR: 24,
    accent: 'M70 129 L338 129',
  },
  van: {
    body: 'M40 154 L40 74 Q40 56 58 56 L300 56 Q322 58 338 90 L356 110 Q366 116 366 130 L366 154 Z',
    windows: ['M60 68 h60 v32 h-60 Z', 'M128 68 h60 v32 h-60 Z', 'M196 68 h70 v32 h-70 Z', 'M276 68 L300 68 Q316 72 328 100 L276 100 Z'],
    wheels: [110, 300],
    wheelY: 154,
    wheelR: 26,
  },
};

interface CarVisualProps {
  body: CarCategory;
  /** Accessible description; omit when the visual is decorative next to the car name. */
  alt?: string;
  photo?: string;
  rounded?: 'card' | 'lg' | 'md' | 'none';
  className?: string;
}

const RADIUS = { card: 'rounded-card', lg: 'rounded-lg', md: 'rounded-md', none: '' } as const;

export function CarVisual({ body, alt, photo, rounded = 'card', className = '' }: CarVisualProps) {
  const frame = `relative aspect-video overflow-hidden bg-linear-to-br from-visual-from to-visual-to ${RADIUS[rounded]} ${className}`;

  if (photo) {
    return (
      <div className={frame}>
        <img src={photo} alt={alt ?? ''} className="size-full object-cover" loading="lazy" />
      </div>
    );
  }

  const shape = SHAPES[body];
  return (
    <div className={frame}>
      <svg
        viewBox="0 0 400 225"
        className="absolute inset-0 size-full"
        role={alt ? 'img' : undefined}
        aria-label={alt}
        aria-hidden={alt ? undefined : true}
        preserveAspectRatio="xMidYMid meet"
      >
        <ellipse cx="203" cy={shape.wheelY + shape.wheelR + 4} rx="178" ry="9" className="fill-visual-shadow" />
        <path d={shape.body} className="fill-visual-car" />
        {shape.windows.map((d) => (
          <path key={d} d={d} className="fill-visual-glass" opacity="0.55" />
        ))}
        {shape.accent && (
          <path d={shape.accent} className="stroke-status-electric" strokeWidth="3" strokeLinecap="round" fill="none" />
        )}
        {shape.wheels.map((x) => (
          <g key={x}>
            <circle cx={x} cy={shape.wheelY} r={shape.wheelR} className="fill-visual-car" />
            <circle cx={x} cy={shape.wheelY} r={shape.wheelR * 0.62} className="fill-visual-glass" />
            <circle cx={x} cy={shape.wheelY} r={shape.wheelR * 0.22} className="fill-visual-car" />
          </g>
        ))}
      </svg>
    </div>
  );
}
