import {
  Brush,
  Droplets,
  Eye,
  Flower2,
  Hand,
  HeartPulse,
  Scissors,
  Sparkles,
  SunMedium,
  Zap,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  scissors: Scissors,
  hair: Scissors,
  sparkles: Sparkles,
  facial: Sparkles,
  skincare: Droplets,
  droplets: Droplets,
  hand: Hand,
  nails: Hand,
  flower: Flower2,
  spa: Flower2,
  massage: HeartPulse,
  wellness: HeartPulse,
  heart: HeartPulse,
  eye: Eye,
  lash: Eye,
  brow: Eye,
  brush: Brush,
  makeup: Brush,
  sun: SunMedium,
  tan: SunMedium,
  zap: Zap,
  laser: Zap,
};

export function CategoryIcon({
  icon,
  slug,
  className,
}: {
  icon: string | null;
  slug: string;
  className?: string;
}) {
  const iconKey = (icon ?? '').trim().toLowerCase();
  const matched =
    ICON_MAP[iconKey] ??
    Object.entries(ICON_MAP).find(([key]) => slug.toLowerCase().includes(key))?.[1] ??
    Sparkles;
  const Icon = matched;
  return <Icon className={className} aria-hidden="true" />;
}
