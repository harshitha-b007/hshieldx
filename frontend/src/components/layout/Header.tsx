import React, { useState } from 'react';
import { Bell, ShieldCheck, UserCheck, Menu } from 'lucide-react';
import { UserProfileModal } from '../UserProfileModal';

interface HeaderProps {
  onLogout?: () => void;
  onToggleNotifications?: () => void;
  unreadCount?: number;
  onOpenMobileSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onLogout,
  onToggleNotifications,
  unreadCount = 0,
  onOpenMobileSidebar
}) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  return (
    <>
      <header className="h-16 bg-[#0d1117]/80 backdrop-blur border-b border-[#1e293b] px-2 sm:px-6 flex items-center justify-between sticky top-0 z-20 font-sans">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Mobile Hamburger Toggle Button */}
          {onOpenMobileSidebar && (
            <button
              onClick={onOpenMobileSidebar}
              className="lg:hidden text-slate-300 hover:text-white p-2 rounded-lg bg-[#161b22] border border-[#1e293b] cursor-pointer touch-manipulation min-h-[40px] min-w-[40px] flex items-center justify-center"
              title="Open Navigation Menu"
            >
              <Menu className="w-5 h-5 text-cyan-400" />
            </button>
          )}

          <div className="flex items-center gap-2">
            <span className="text-xs text-cyan-400 font-mono font-bold tracking-wider hidden sm:inline uppercase">
              SOC COMMAND CONSOLE
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-800 text-[10px] font-mono text-cyan-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              LIVE TELEMETRY STREAM ACTIVE
            </span>
          </div>
        </div>

        {/* Right Action Icons & Profile Info */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden xl:flex items-center gap-2 px-3 py-1 rounded-lg bg-[#161b22] border border-[#1e293b] text-xs font-mono text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>ML ENGINES:</span>
            <span className="text-emerald-400 font-bold">ONLINE (:8001, :8002, :8003)</span>
          </div>

          {/* Notifications Button */}
          {onToggleNotifications && (
            <button
              onClick={onToggleNotifications}
              className="relative p-2 text-slate-400 hover:text-white rounded-lg hover:bg-[#161b22] transition-colors cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              )}
            </button>
          )}

          {/* User Profile Badge trigger */}
          <button
            onClick={() => setIsProfileOpen(true)}
            className="flex items-center gap-2 px-2 sm:px-3 py-1.5 rounded-lg bg-[#161b22] border border-[#1e293b] hover:border-cyan-500/40 text-xs font-mono text-slate-300 transition-all cursor-pointer"
            title="Inspect Credentials"
          >
            <div className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-[10px] font-bold">
              <UserCheck className="w-3 h-3" />
            </div>
            <span className="hidden sm:inline font-bold text-slate-200">DR. DOE</span>
          </button>
        </div>
      </header>

      {/* User Profile ReflectiveCard Badge Modal */}
      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        onLogout={onLogout}
      />
    </>
  );
};
