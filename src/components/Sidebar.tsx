import {
  Bell,
  CalendarDays,
  FileText,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  SunMedium,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ColorMode, LifeMode, NavSection } from '../types/solo';
import { snappySpring } from '../utils/motion';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  lifeMode: LifeMode;
  onChangeLifeMode: (mode: LifeMode) => void;
  colorMode: ColorMode;
  onToggleColorMode: () => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenMobileCapture: () => void;
  counts: {
    todayOpen: number;
    overdue: number;
    calendarToday: number;
    inboxOpen: number;
    notes: number;
    sharedOpen: number;
    notifications: number;
  };
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof SunMedium }[] = [
  { id: 'today', label: 'Aujourd’hui', icon: SunMedium },
  { id: 'calendar', label: 'Agenda', icon: CalendarDays },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'shared', label: 'Partagé', icon: Users },
];

export function Sidebar({
  active,
  onSelect,
  lifeMode,
  onChangeLifeMode,
  colorMode,
  onToggleColorMode,
  onOpenSearch,
  onOpenNotifications,
  onOpenMobileCapture,
  counts,
}: SidebarProps) {
  const getBadge = (id: NavSection): { value: number; urgent: boolean } | null => {
    if (id === 'today') {
      const total = counts.todayOpen + counts.overdue;
      return total > 0 ? { value: total, urgent: counts.overdue > 0 } : null;
    }
    if (id === 'calendar') {
      return counts.calendarToday > 0 ? { value: counts.calendarToday, urgent: false } : null;
    }
    if (id === 'shared') {
      return counts.sharedOpen > 0 ? { value: counts.sharedOpen, urgent: false } : null;
    }
    return null;
  };

  const cycleLifeMode = () => {
    const order: LifeMode[] = ['all', 'personal', 'pro'];
    onChangeLifeMode(order[(order.indexOf(lifeMode) + 1) % order.length]);
  };

  const lifeModeShort = lifeMode === 'all' ? 'Tout' : lifeMode === 'personal' ? 'Perso' : 'Pro';

  return (
    <>
      {/* Adaptive Desktop Sidebar: 56px Icon Rail on md–lg, 196px Full Sidebar on xl+ */}
      <aside className="hidden md:flex md:w-[56px] xl:w-[196px] shrink-0 flex-col solo-glass border-y-0 border-l-0 select-none z-20 transition-[width] duration-200">
        {/* Brand + Quick Notification Bell */}
        <div className="flex items-center justify-center xl:justify-between px-2 xl:px-3.5 h-11 border-b border-[var(--solo-border)]">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => onSelect('today')}
            title="Sōlo — Aujourd’hui"
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0"
          >
            <span
              className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-display font-bold solo-glass-btn"
              aria-hidden="true"
            >
              S
            </span>
            <span className="hidden xl:inline font-display text-[15px] font-bold tracking-tight text-[var(--solo-text)]">
              Sōlo
            </span>
          </motion.button>

          <div className="hidden xl:flex items-center gap-0.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={onOpenNotifications}
              title="Notifications et rappels"
              aria-label="Notifications et rappels"
              className="relative w-7 h-7 rounded-lg flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)] hover:bg-[var(--solo-surface-subtle)] transition-colors"
            >
              <Bell className="w-3.5 h-3.5" />
              {counts.notifications > 0 && (
                <span
                  className={`absolute -top-0.5 -right-0.5 scale-[0.82] ${
                    counts.overdue > 0 ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                  }`}
                >
                  {counts.notifications > 9 ? '9+' : counts.notifications}
                </span>
              )}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={onToggleColorMode}
              title={colorMode === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
              aria-label={colorMode === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)] hover:bg-[var(--solo-surface-subtle)] transition-colors"
            >
              {colorMode === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </motion.button>
          </div>
        </div>

        {/* Search & Rail Bell */}
        <div className="px-2 xl:px-2.5 pt-2 pb-1 space-y-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onOpenSearch}
            title="Rechercher (⌘K)"
            aria-label="Rechercher"
            className="w-full h-8 xl:px-2.5 rounded-[10px] solo-btn-secondary text-xs text-[var(--solo-text-muted)] hover:text-[var(--solo-text)] flex items-center justify-center xl:justify-between"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline truncate">Rechercher…</span>
            </span>
            <kbd className="hidden xl:inline font-mono-num text-[10px] text-[var(--solo-text-faint)] shrink-0">
              ⌘K
            </kbd>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onOpenNotifications}
            title="Alertes et rappels"
            aria-label="Alertes et rappels"
            className="xl:hidden relative w-full h-8 rounded-lg flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)] hover:bg-[var(--solo-surface-subtle)] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {counts.notifications > 0 && (
              <span
                className={`absolute top-0.5 right-1 scale-[0.82] ${
                  counts.overdue > 0 ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                }`}
              >
                {counts.notifications > 9 ? '9+' : counts.notifications}
              </span>
            )}
          </motion.button>
        </div>

        {/* Primary Navigation with Crisp 3D Notification Pastilles */}
        <nav aria-label="Navigation principale" className="px-2 xl:px-2.5 py-1.5 space-y-1 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            const badge = getBadge(item.id);
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onSelect(item.id)}
                title={item.label}
                aria-label={item.label}
                className={`relative w-full h-9 xl:px-2.5 rounded-xl text-[13px] font-medium flex items-center justify-center xl:justify-between transition-colors whitespace-nowrap ${
                  isActive
                    ? 'solo-glass-lens text-[var(--solo-accent)]'
                    : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)] hover:bg-[var(--solo-surface-subtle)]/50'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="hidden xl:inline truncate">{item.label}</span>
                </span>
                {badge && (
                  <>
                    {/* Floating pastille on compact 56px rail */}
                    <span
                      className={`xl:hidden absolute top-0.5 right-0.5 scale-[0.82] ${
                        badge.urgent ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                      }`}
                    >
                      {badge.value > 9 ? '9+' : badge.value}
                    </span>
                    {/* Inline glossy pastille on full 196px sidebar */}
                    <span
                      className={`hidden xl:inline-flex ${
                        badge.urgent ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                      }`}
                    >
                      {badge.value > 99 ? '99+' : badge.value}
                    </span>
                  </>
                )}
              </motion.button>
            );
          })}
        </nav>

        {/* Context Filter (Compact button on rail, 3-way switch on xl) */}
        <div className="px-2 xl:px-2.5 py-1.5 border-t border-[var(--solo-border)]">
          <button
            type="button"
            onClick={cycleLifeMode}
            title={`Contexte : ${lifeModeShort} (cliquer pour changer)`}
            className="xl:hidden w-full h-7 rounded-[9px] solo-btn-secondary text-[10px] font-semibold text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]"
          >
            {lifeModeShort}
          </button>

          <div
            role="group"
            aria-label="Filtrer par contexte"
            className="hidden xl:grid grid-cols-3 gap-0.5 p-0.5 rounded-[10px] solo-segmented"
          >
            {(
              [
                { id: 'all', label: 'Tout' },
                { id: 'personal', label: 'Perso' },
                { id: 'pro', label: 'Pro' },
              ] as { id: LifeMode; label: string }[]
            ).map((opt) => {
              const selected = lifeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeLifeMode(opt.id)}
                  className={`relative py-1 text-[11px] font-medium rounded-[7px] transition-colors whitespace-nowrap ${
                    selected
                      ? 'text-[var(--solo-text)]'
                      : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)]'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="desktop-lifemode-pill"
                      transition={snappySpring}
                      className="absolute inset-0 rounded-[7px] solo-glass-lens"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer: Theme (rail only) + Settings */}
        <div className="px-2 xl:px-2.5 py-1.5 border-t border-[var(--solo-border)] space-y-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onToggleColorMode}
            title={colorMode === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            aria-label={colorMode === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            className="xl:hidden w-full h-8 rounded-xl flex items-center justify-center text-[var(--solo-text-muted)] hover:text-[var(--solo-text)] hover:bg-[var(--solo-surface-subtle)]"
          >
            {colorMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => onSelect('settings')}
            title="Bilan & Réglages"
            aria-label="Bilan et réglages"
            className={`w-full h-9 xl:px-2.5 rounded-xl text-[13px] font-medium flex items-center justify-center xl:justify-start gap-2 transition-colors whitespace-nowrap ${
              active === 'settings'
                ? 'solo-glass-lens text-[var(--solo-accent)]'
                : 'text-[var(--solo-text-muted)] hover:text-[var(--solo-text)] hover:bg-[var(--solo-surface-subtle)]/50'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="hidden xl:inline truncate">Bilan &amp; Réglages</span>
          </motion.button>
        </div>
      </aside>

      {/* Ultra-Compact Mobile Floating 3D Liquid-Glass Bottom Dock (46px) with Live Pastilles */}
      <div className="md:hidden fixed bottom-1.5 inset-x-3 z-30 pointer-events-none">
        <nav
          aria-label="Navigation mobile"
          className="pointer-events-auto solo-glass-dock rounded-[20px] h-[46px] px-1.5 grid grid-cols-5 items-center max-w-[340px] mx-auto"
        >
          {[NAV_ITEMS[0], NAV_ITEMS[1]].map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            const badge = getBadge(item.id);
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => onSelect(item.id)}
                aria-label={item.label}
                title={item.label}
                className={`relative mx-1 flex items-center justify-center h-8 rounded-[12px] transition-colors ${
                  isActive
                    ? 'solo-glass-lens text-[var(--solo-accent)]'
                    : 'text-[var(--solo-text-muted)]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                {badge && (
                  <span
                    className={`absolute -top-1 right-0.5 scale-[0.84] ${
                      badge.urgent ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                    }`}
                  >
                    {badge.value > 9 ? '9+' : badge.value}
                  </span>
                )}
              </motion.button>
            );
          })}

          {/* Center Compact 3D Liquid Crystal Capture Action */}
          <div className="flex items-center justify-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={onOpenMobileCapture}
              aria-label="Capture rapide"
              title="Capture rapide"
              className="w-8 h-8 rounded-[10px] flex items-center justify-center solo-glass-btn"
            >
              <Plus className="w-4 h-4 stroke-[2.6]" />
            </motion.button>
          </div>

          {[NAV_ITEMS[2], NAV_ITEMS[3]].map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            const badge = getBadge(item.id);
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => onSelect(item.id)}
                aria-label={item.label}
                title={item.label}
                className={`relative mx-1 flex items-center justify-center h-8 rounded-[12px] transition-colors ${
                  isActive
                    ? 'solo-glass-lens text-[var(--solo-accent)]'
                    : 'text-[var(--solo-text-muted)]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                {badge && (
                  <span
                    className={`absolute -top-1 right-0.5 scale-[0.84] ${
                      badge.urgent ? 'solo-notif-badge-urgent' : 'solo-notif-badge'
                    }`}
                  >
                    {badge.value > 9 ? '9+' : badge.value}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>
      </div>
    </>
  );
}
