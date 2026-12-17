import {
  Baby, Bike, Book, Dumbbell, Heart, Home, Music, Package, Palette, Shirt, Smartphone, Wrench,
  type LucideIcon,
} from 'lucide-react';

// Nombres de ícono guardados en la base (Category.get_default_categories)
const ICONS: Record<string, LucideIcon> = {
  smartphone: Smartphone,
  book: Book,
  shirt: Shirt,
  home: Home,
  sports: Dumbbell,
  directions_bike: Bike,
  palette: Palette,
  child_care: Baby,
  spa: Heart,
  music: Music,
  tools: Wrench,
  category: Package,
};

interface CategoryIconProps {
  icon: string | null;
  color: string | null;
}

export function CategoryIcon({ icon, color }: CategoryIconProps) {
  const isHex = !!color && /^#[0-9a-f]{6}$/i.test(color);
  const isEmoji = !!icon && !/^[\w-]+$/.test(icon);
  const Icon = ICONS[icon ?? ''] ?? Package;
  return (
    <div
      className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300"
      style={isHex ? { backgroundColor: `${color}22`, color } : undefined}
    >
      {isEmoji ? <span className="text-2xl">{icon}</span> : <Icon className="h-6 w-6" />}
    </div>
  );
}
