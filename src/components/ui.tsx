"use client";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type BtnProps = ComponentProps<"button"> & { variant?: "primary" | "secondary" | "ghost"; size?: "sm" | "md" };

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40";
const btnSize = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-4 text-sm" };
const btnVariant = {
  primary: "bg-ink text-paper hover:bg-brand",
  secondary: "border border-ink/80 bg-transparent text-ink hover:bg-ink hover:text-paper",
  ghost: "text-muted underline-offset-4 hover:text-ink hover:underline",
};

export function Button({ variant = "primary", size = "md", className, ...rest }: BtnProps) {
  return <button {...rest} className={cx(btnBase, btnSize[size], btnVariant[variant], className)} />;
}

export function LinkButton({ href, children, variant = "primary", className }: { href: string; children: ReactNode; variant?: "primary" | "secondary"; className?: string }) {
  return (
    <Link href={href} className={cx(btnBase, btnSize.md, btnVariant[variant], className)}>
      {children}
    </Link>
  );
}

/** A flat paper surface with a hairline border. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-md border border-line bg-paper", className)}>{children}</div>;
}

/**
 * A quiet tag: a coloured dot + text, no pill. Personal links are green,
 * relevance links are ink, warnings are rust.
 */
export function Badge({ children, tone = "neutral", title }: { children: ReactNode; tone?: "neutral" | "brand" | "good" | "warn"; title?: string }) {
  return (
    <span
      title={title}
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-[13px]",
        tone === "neutral" && "text-muted",
        tone === "brand" && "text-ink",
        tone === "good" && "text-good",
        tone === "warn" && "text-warn",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "inline-block h-1.5 w-1.5 shrink-0 rounded-full",
          tone === "neutral" && "bg-faint",
          tone === "brand" && "bg-ink",
          tone === "good" && "bg-good",
          tone === "warn" && "bg-warn",
        )}
      />
      {children}
    </span>
  );
}

/** Bordered chip for editable values (facts the user can remove). */
export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-sm border border-line bg-canvas px-1.5 py-0.5 text-[13px]", className)}>{children}</span>;
}

export function PageHeader({ step, title, subtitle, actions }: { step?: string; title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="max-w-2xl">
        {step && <p className="label mb-2">{step}</p>}
        <h1 className="text-[32px] font-semibold leading-tight">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 border-t border-line py-16">
      <p className="serif text-2xl">{title}</p>
      {children}
    </div>
  );
}

/** Initials in a small square: a monogram, not a cartoon avatar. */
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-sm border border-line bg-canvas font-mono text-[11px] text-muted"
      style={{ width: size, height: size }}
    >
      {initials}
    </span>
  );
}

/** Thin horizontal bar for a relative score. */
export function ScoreBar({ value, max }: { value: number; max: number }) {
  const pct = Math.max(4, Math.round((value / Math.max(max, 1)) * 100));
  return (
    <span className="flex items-center gap-2">
      <span className="relative h-1 w-14 bg-line">
        <span className="absolute inset-y-0 left-0 bg-ink" style={{ width: `${pct}%` }} />
      </span>
      <span className="font-mono text-xs tnum text-muted">{value}</span>
    </span>
  );
}
