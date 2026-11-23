interface LogoProps {
  /** Light = for light backgrounds (ink text). Dark = for dark backgrounds (white text). */
  theme?: 'light' | 'dark';
  className?: string;
}

/** "GoFleet" in Playfair with a gold full stop. (Logotypes are exempt from text contrast rules.) */
export function Logo({ theme = 'light', className = '' }: LogoProps) {
  return (
    <span
      className={`font-serif text-[1.625rem] leading-none tracking-[-0.5px] ${theme === 'dark' ? 'text-fg-inverse' : 'text-fg'} ${className}`}
    >
      GoFleet<span className="text-accent">.</span>
    </span>
  );
}
