import { cn } from "@/lib/utils";

export function PawMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-8", className)}>
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <g className="fill-primary-foreground">
        <ellipse cx="18" cy="29" rx="5" ry="7" transform="rotate(-18 18 29)" />
        <ellipse cx="27" cy="19" rx="5" ry="7.5" transform="rotate(-6 27 19)" />
        <ellipse cx="38" cy="19" rx="5" ry="7.5" transform="rotate(6 38 19)" />
        <ellipse cx="47" cy="29" rx="5" ry="7" transform="rotate(18 47 29)" />
        <path d="M32 30c-8 0-15 7.500-15 14 0 4.500 3.500 7 8 7 3 0 4.500-1.500 7-1.500s4 1.500 7 1.500c4.500 0 8-2.500 8-7 0-6.500-7-14-15-14z" />
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <PawMark />
      <span className="font-display text-xl font-semibold tracking-tight text-foreground">
        PETCARE
      </span>
    </span>
  );
}
