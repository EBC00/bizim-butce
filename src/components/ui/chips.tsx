'use client';
import type { ReactNode } from 'react';
import { CategoryIcon } from '@/lib/category-icons';
import { cn } from '@/lib/cn';

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teal-700',
        active
          ? 'border-slate-900 bg-slate-900 text-white'
          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function ChipGroup<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  invalid,
}: {
  id?: string;
  label: string;
  value: T | '';
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
  invalid?: boolean;
}) {
  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={label}
      tabIndex={-1}
      className={cn('flex flex-wrap gap-2 rounded-xl outline-none', invalid && 'ring-2 ring-red-500/40 ring-offset-4')}
    >
      {options.map((option) => (
        <Chip key={option.value} active={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </Chip>
      ))}
    </div>
  );
}

export function CategoryPicker({
  id,
  categories,
  value,
  onChange,
  invalid,
}: {
  id?: string;
  categories: ReadonlyArray<{ id: string; name: string; icon: string }>;
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
}) {
  return (
    <div
      id={id}
      role="radiogroup"
      aria-label="Kategori"
      tabIndex={-1}
      className={cn(
        'grid grid-cols-3 gap-2 rounded-xl outline-none sm:grid-cols-4 lg:grid-cols-5',
        invalid && 'ring-2 ring-red-500/40 ring-offset-4',
      )}
    >
      {categories.map((category) => {
        const active = category.id === value;
        return (
          <button
            key={category.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(category.id)}
            className={cn(
              'flex min-h-[4.25rem] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center text-xs font-medium leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-teal-700',
              active
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400',
            )}
          >
            <CategoryIcon icon={category.icon} className="size-5 shrink-0" />
            <span className="line-clamp-2">{category.name}</span>
          </button>
        );
      })}
    </div>
  );
}
