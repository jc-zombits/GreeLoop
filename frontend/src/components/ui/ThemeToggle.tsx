'use client';

import React from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useTheme, Theme } from '@/hooks/useTheme';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showDropdown?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className, size = 'sm', showDropdown = true }) => {
  const { resolvedTheme, theme, setTheme, toggleTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const sizeClasses = {
    sm: 'h-8 w-8 p-0',
    md: 'h-9 w-9 p-0',
    lg: 'h-10 w-10 p-0',
  }[size];

  const iconSize = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-5 w-5',
  }[size];

  const options: { value: Theme; label: string; Icon: typeof Sun }[] = [
    { value: 'light', label: 'Claro', Icon: Sun },
    { value: 'dark', label: 'Oscuro', Icon: Moon },
    { value: 'system', label: 'Sistema', Icon: Monitor },
  ];

  if (!showDropdown) {
    return (
      <Button
        variant="ghost"
        size={size}
        className={cn(sizeClasses, className)}
        onClick={toggleTheme}
        aria-label="Cambiar tema"
        title={resolvedTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      >
        {resolvedTheme === 'dark' ? (
          <Sun className={cn(iconSize, 'text-amber-400 transition-transform duration-300')} />
        ) : (
          <Moon className={cn(iconSize, 'text-slate-700 transition-transform duration-300')} />
        )}
      </Button>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <Button
        variant="ghost"
        size={size}
        className={cn(sizeClasses, className)}
        onClick={() => setOpen(v => !v)}
        aria-label="Opciones de tema"
        aria-expanded={open}
      >
        {resolvedTheme === 'dark' ? (
          <Sun className={cn(iconSize, 'text-amber-400 transition-all duration-300')} />
        ) : (
          <Moon className={cn(iconSize, 'text-slate-700 transition-all duration-300')} />
        )}
      </Button>

      {open && (
        <div
          className={cn(
            'absolute right-0 mt-2 w-40 rounded-md border border-card-border shadow-lg py-1 z-[60] animate-fade-in',
            'bg-dropdown-bg'
          )}
        >
          {options.map(({ value, label, Icon }) => {
            const active = theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setTheme(value);
                  setOpen(false);
                }}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 text-sm transition-colors',
                  active
                    ? 'bg-primary-50 text-primary font-medium'
                    : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                )}
              >
                <Icon className={cn('h-4 w-4', active && 'text-primary')} />
                {label}
                {active && <span className="ml-auto text-primary">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
