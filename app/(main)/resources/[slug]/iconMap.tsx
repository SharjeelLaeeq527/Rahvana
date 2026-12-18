import {
  Gauge,
  AlertTriangle,
  ListChecks,
  ShieldCheck,
  Map,
  FileCheck2,
  Clock,
  Compass,
  MessageSquare,
  Sparkles,
  Target,
  ClipboardCheck,
  Zap,
  Repeat,
  Brain,
  Wand2,
  FileText,
  Download,
  CheckCircle2,
  Calculator,
  TrendingUp,
  AlertCircle,
  Users,
  Camera,
  Scissors,
  Crop,
  Image as ImageIcon,
  FileSearch,
  MessageSquareText,
  Flag,
  Timer,
  Video,
  CalendarCheck,
  Lightbulb,
  Languages,
  FileBadge,
  ScrollText,
  Globe,
  MapPin,
  ListOrdered,
  BookOpen,
  UserCheck,
  Headphones,
  GitMerge,
  CalendarRange,
  LifeBuoy,
  FileUp,
  Stethoscope,
  Combine,
  Minimize2,
  RefreshCw,
  PenLine,
  Eraser,
  FileImage,
  Smartphone,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Gauge,
  AlertTriangle,
  ListChecks,
  ShieldCheck,
  Map,
  FileCheck2,
  Clock,
  Compass,
  MessageSquare,
  Sparkles,
  Target,
  ClipboardCheck,
  Zap,
  Repeat,
  Brain,
  Wand2,
  FileText,
  Download,
  CheckCircle2,
  Calculator,
  TrendingUp,
  AlertCircle,
  Users,
  Camera,
  Scissors,
  Crop,
  Image: ImageIcon,
  FileSearch,
  MessageSquareText,
  Flag,
  Timer,
  Video,
  CalendarCheck,
  Lightbulb,
  Languages,
  FileBadge,
  ScrollText,
  Globe,
  MapPin,
  ListOrdered,
  BookOpen,
  UserCheck,
  Headphones,
  GitMerge,
  CalendarRange,
  LifeBuoy,
  FileUp,
  Stethoscope,
  Combine,
  Minimize2,
  RefreshCw,
  PenLine,
  Eraser,
  FileImage,
  Smartphone,
};

export function getIcon(name?: string): LucideIcon {
  return (name && ICONS[name]) || Sparkles;
}

/**
 * Creates a theme-aware soft tint from the resource's accent colour.
 *
 * The accent remains consistent across light and dark modes.
 * The tint mixes the accent with the active theme's raised surface,
 * preventing light pastel backgrounds from appearing too bright in dark mode.
 */
function getThemeTint(accent: string): string {
  return `color-mix(in srgb, var(--surface-raised) 92%, ${accent})`;
}

// Per-slug accent + theme-aware soft tint, reused across hero, cards and gallery fallback.
export const SLUG_THEME: Record<string, { accent: string; tint: string; icon: string }> = {
  "case-strength": {
    accent: "#5C3DAA",
    tint: getThemeTint("#5C3DAA"),
    icon: "Brain",
  },
  "221g": {
    accent: "#5C3DAA",
    tint: getThemeTint("#5C3DAA"),
    icon: "LifeBuoy",
  },
  "interview-prep": {
    accent: "#1A5FA3",
    tint: getThemeTint("#1A5FA3"),
    icon: "MessageSquare",
  },
  photo: {
    accent: "#903030",
    tint: getThemeTint("#903030"),
    icon: "Camera",
  },
  smart: {
    accent: "#0E7490",
    tint: getThemeTint("#0E7490"),
    icon: "Wand2",
  },
  sponsor: {
    accent: "#3A6E4A",
    tint: getThemeTint("#3A6E4A"),
    icon: "Calculator",
  },
  pdf: {
    accent: "#9B2C4A",
    tint: getThemeTint("#9B2C4A"),
    icon: "Combine",
  },
  snap: {
    accent: "#0E7490",
    tint: getThemeTint("#0E7490"),
    icon: "PenLine",
  },
  "doc-review": {
    accent: "#9B6220",
    tint: getThemeTint("#9B6220"),
    icon: "FileSearch",
  },
  consultation: {
    accent: "#1A5FA3",
    tint: getThemeTint("#1A5FA3"),
    icon: "Users",
  },
  translate: {
    accent: "#9B6220",
    tint: getThemeTint("#9B6220"),
    icon: "FileUp",
  },
  medical: {
    accent: "#903030",
    tint: getThemeTint("#903030"),
    icon: "Stethoscope",
  },
  pcc: {
    accent: "#3A6E4A",
    tint: getThemeTint("#3A6E4A"),
    icon: "ShieldCheck",
  },
  "civil-guid": {
    accent: "#3A6E4A",
    tint: getThemeTint("#3A6E4A"),
    icon: "Globe",
  },
  "case-manager": {
    accent: "#1A5FA3",
    tint: getThemeTint("#1A5FA3"),
    icon: "UserCheck",
  },

  // Individual document guides (buyable à la carte on the pricing Guides tab).
  "guide-passport": {
    accent: "#3A6E4A",
    tint: getThemeTint("#3A6E4A"),
    icon: "Globe",
  },
  "guide-police": {
    accent: "#3A6E4A",
    tint: getThemeTint("#3A6E4A"),
    icon: "ShieldCheck",
  },
  "guide-cnic": {
    accent: "#3A6E4A",
    tint: getThemeTint("#3A6E4A"),
    icon: "FileText",
  },
  "guide-birth-cert": {
    accent: "#3A6E4A",
    tint: getThemeTint("#3A6E4A"),
    icon: "FileText",
  },
  "guide-frc": {
    accent: "#3A6E4A",
    tint: getThemeTint("#3A6E4A"),
    icon: "FileBadge",
  },
  "guide-nikah-nama": {
    accent: "#3A6E4A",
    tint: getThemeTint("#3A6E4A"),
    icon: "ScrollText",
  },
};

export function getSlugTheme(slug: string) {
  const theme = SLUG_THEME[slug];

  if (theme) return theme;

  const accent = "#0d7a5c";

  return {
    accent,
    tint: getThemeTint(accent),
    icon: "Sparkles",
  };
}
