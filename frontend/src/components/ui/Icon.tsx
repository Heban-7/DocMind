import {
  ArrowRight,
  ArrowUp,
  BadgeCheck,
  Bot,
  Bug,
  ChartColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CirclePlus,
  Code,
  Copy,
  Database,
  Sparkles,
  DraftingCompass,
  ExternalLink,
  Eye,
  EyeOff,
  FileSearch,
  FileText,
  FileUp,
  Gauge,
  Globe,
  House,
  Info,
  Layers,
  LayoutGrid,
  Link,
  ListChecks,
  LoaderCircle,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Network,
  Paperclip,
  Plus,
  ScrollText,
  Send,
  ShieldCheck,
  SquareTerminal,
  Sun,
  Table,
  TextAlignStart,
  Trash2,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Icons by name. The names are the old Material Symbols names, so data that
 * stores an icon name (nav items, feature lists) kept working when the icon
 * font was replaced by tree-shaken SVGs.
 */
const ICONS: Record<string, LucideIcon> = {
  account_tree: Network,
  add: Plus,
  add_circle: CirclePlus,
  architecture: DraftingCompass,
  arrow_forward: ArrowRight,
  arrow_upward: ArrowUp,
  attach_file: Paperclip,
  auto_awesome: FileSearch,
  sparkles: Sparkles,
  bolt: Zap,
  brand_awareness: Megaphone,
  bug_report: Bug,
  chat: MessageSquare,
  chat_bubble: MessageSquare,
  check: Check,
  check_circle: CircleCheck,
  chevron_left: ChevronLeft,
  chevron_right: ChevronRight,
  close: X,
  code: Code,
  content_copy: Copy,
  dark_mode: Moon,
  database: Database,
  delete: Trash2,
  description: FileText,
  done: Check,
  error: CircleAlert,
  expand_less: ChevronUp,
  expand_more: ChevronDown,
  fact_check: ListChecks,
  grid_view: LayoutGrid,
  help: CircleHelp,
  history_edu: ScrollText,
  home: House,
  info: Info,
  layers: Layers,
  light_mode: Sun,
  link: Link,
  logout: LogOut,
  mail: Mail,
  menu: Menu,
  monitoring: ChartColumn,
  open_in_new: ExternalLink,
  payments: Wallet,
  progress_activity: LoaderCircle,
  segment: TextAlignStart,
  send: Send,
  smart_toy: Bot,
  speed: Gauge,
  table_chart: Table,
  terminal: SquareTerminal,
  travel_explore: Globe,
  upload_file: FileUp,
  verified: BadgeCheck,
  visibility: Eye,
  visibility_off: EyeOff,
  verified_user: ShieldCheck,
};

interface IconProps {
  name: string;
  /** pixels; 20 by default */
  size?: number;
  className?: string;
  /** give a label only when the icon is the sole content that names something */
  label?: string;
}

export default function Icon({ name, size = 20, className = "", label }: IconProps) {
  const Glyph = ICONS[name] ?? CircleHelp;
  return (
    <Glyph
      size={size}
      strokeWidth={1.75}
      className={`shrink-0 ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      focusable="false"
    />
  );
}
