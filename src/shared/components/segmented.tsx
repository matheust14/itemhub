import type { LucideIcon } from "lucide-react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

/** Seletor segmentado (abas/toggle) padronizado: item ativo destacado, contadores opcionais e cores semânticas por opção via `tone`. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = "Seções",
  className = "",
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex w-full items-center gap-1 rounded-xl border border-line bg-surface-muted/60 p-1 sm:inline-flex sm:w-auto ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 min-h-9 px-2 sm:px-3 rounded-lg text-xs font-semibold whitespace-nowrap motion-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:flex-none ${
              active
                ? "bg-surface text-ink shadow-ih-xs border border-line"
                : "text-ink-secondary hover:text-ink border border-transparent"
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />}
            <span className="truncate">{option.label}</span>
            {option.count !== undefined && (
              <span
                className={`ml-0.5 min-w-5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  active ? "bg-primary/10 text-primary-text" : "bg-surface-muted text-ink-muted"
                }`}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
