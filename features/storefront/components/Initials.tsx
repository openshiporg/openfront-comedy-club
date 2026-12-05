const TONES = ['bg-[var(--brand-accent)] text-[var(--brand-ink)]', 'bg-[#4a1f2e] text-[#f6dfe6]', 'bg-[#2c1d3f] text-[#e5dbf5]', 'bg-[#3d2a14] text-[#f5e3c4]', 'bg-[#1d2d33] text-[#d6eaf0]'];

/** A performer's mark when the club has not uploaded a headshot: their initials. */
export function Initials({ name, className = '' }: { name: string; className?: string }) {
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  const tone = TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];
  return <span aria-hidden className={`flex items-center justify-center font-semibold tracking-tight ${tone} ${className}`}>{letters}</span>;
}
