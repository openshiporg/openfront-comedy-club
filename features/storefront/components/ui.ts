// Shared storefront look: the club at night. Dark plum surfaces, warm neutrals (inverted in .sf, app/globals.css) and one gold accent, --brand-accent, set in app/(storefront)/layout.tsx.
export const ACCENT = 'bg-[var(--brand-accent)] text-[var(--brand-ink)] hover:bg-[var(--brand-accent-hover)]';
export const btnPrimary = `inline-flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold shadow-[0_8px_24px_-10px_rgba(217,164,65,0.7)] transition hover:-translate-y-px disabled:translate-y-0 disabled:opacity-50 ${ACCENT}`;
export const btnSoft = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[var(--brand-accent)]/60 px-5 text-sm font-semibold text-[var(--brand-accent)] transition hover:bg-[var(--brand-accent)]/10 disabled:opacity-50';
export const card = 'rounded-2xl border border-neutral-200 bg-[var(--sf-surface)] shadow-[0_20px_40px_-24px_rgba(0,0,0,0.8)]';
// 16px text: anything smaller makes an iPhone zoom the page when the field is tapped.
export const inputCls = 'h-11 w-full rounded-lg border border-neutral-200 bg-[var(--sf-raised)] px-4 text-base text-neutral-950 placeholder:text-neutral-400 focus:border-[var(--brand-accent)] focus:outline-none';
export const btnOutline = 'inline-flex h-11 items-center justify-center rounded-lg border border-neutral-300 px-4 text-sm font-medium text-neutral-900 transition hover:border-neutral-500 disabled:opacity-50';
export const sectionTitle = 'mb-4 font-display text-2xl font-medium tracking-tight text-neutral-950 sm:text-3xl';
export const pageTitle = 'font-display text-4xl font-medium tracking-tight text-neutral-950 sm:text-5xl';
export const eyebrow = 'text-xs font-semibold uppercase tracking-[0.25em] text-[var(--brand-accent)]';
