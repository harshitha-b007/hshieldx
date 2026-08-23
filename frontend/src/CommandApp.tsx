import { useState, useEffect } from 'react';
import { CommandCenter } from './pages/CommandCenter';
import { 
  ShieldAlert, Activity, ExternalLink,
  Cpu, Bell
} from 'lucide-react';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import type { SOCNotification } from './types';

export function CommandApp() {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const [notifications, setNotifications] = useState<SOCNotification[]>([
    { id: 'c1', type: 'CRITICAL', timestamp: new Date().toLocaleTimeString(), title: 'SOC COMMAND HOST ACTIVE', description: 'Dedicated Command Centre interface active on localhost:5174.' },
    { id: 'c2', type: 'FORENSIC_EVENT', timestamp: new Date().toLocaleTimeString(), title: 'LIVE TELEMETRY STREAMING', description: '8 Medical devices continuously generating telemetry to triple ML suite.' }
  ]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('en-US', { hour12: false }));
    }, 1000);
    setCurrentTime(new Date().toLocaleTimeString('en-US', { hour12: false }));
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-mono selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Top SOC Command Header Bar */}
      <header className="border-b border-cyan-900/40 bg-slate-900/90 backdrop-blur-md px-6 py-3 sticky top-0 z-40 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500"></span>
            </div>
            <div className="bg-gradient-to-r from-red-600 to-amber-500 p-1.5 rounded text-white shadow-lg shadow-red-500/20">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black tracking-wider text-white">HEALTHSHIELD-X</h1>
              <span className="px-2 py-0.5 text-[10px] uppercase font-bold tracking-widest bg-red-500/20 text-red-400 border border-red-500/40 rounded">
                COMMAND CENTRE
              </span>
              <span className="px-2 py-0.5 text-[10px] font-mono bg-cyan-950 text-cyan-400 border border-cyan-800 rounded">
                PORT 5174
              </span>
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-2">
              <span>Healthcare SOC Operations Console</span>
              <span>•</span>
              <span className="text-cyan-400 font-mono">{currentTime} UTC</span>
            </p>
          </div>
        </div>

        {/* Microservices Status Pill */}
        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs">
            <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-slate-400">ML Hosts:</span>
            <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> OCSVM:8001
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> IF:8002
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> XGB:8003
            </span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400">Backend:</span>
            <span className="text-emerald-400 font-bold">8000 ONLINE</span>
          </div>

          <button
            onClick={() => setIsNotificationsOpen(true)}
            className="relative p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer"
            title="SOC Notifications"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                {notifications.length}
              </span>
            )}
          </button>

          <a
            href="http://localhost:5173"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900/80 text-cyan-300 border border-cyan-700/50 text-xs font-semibold transition-colors"
          >
            <span>Main Console (:5173)</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* Main Command Center Component */}
      <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
        <CommandCenter />
      </main>

      {/* Notifications Drawer */}
      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onClearNotifications={() => setNotifications([])}
      />
    </div>
  );
}
