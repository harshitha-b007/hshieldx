import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SecureGateway } from './pages/SecureGateway';
import { LogoutDashboard } from './pages/LogoutDashboard';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { DashboardAccordionBar } from './components/DashboardAccordionBar';

import { CommandCenter } from './pages/CommandCenter';
import { LiveDevicesDashboard } from './pages/LiveDevicesDashboard';
import { PatientDashboard } from './pages/PatientDashboard';
import { HoneypotSimulator } from './pages/HoneypotSimulator';
import { FeatureView } from './pages/FeatureView';
import { FecView } from './pages/FecView';

import GridDistortion from './components/GridDistortion';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import type { SOCNotification } from './types';

const TAB_ORDER = [
  'command', 'devices', 'patients', 'honeypot', 'features', 'fec'
];

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 50 : -50,
    opacity: 0,
    scale: 0.99
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
    transition: {
      duration: 0.3,
      ease: [0.25, 1, 0.5, 1] as const
    }
  },
  exit: (direction: number) => ({
    x: direction < 0 ? 50 : -50,
    opacity: 0,
    scale: 0.99,
    transition: {
      duration: 0.25,
      ease: [0.25, 1, 0.5, 1] as const
    }
  })
};

export function App() {
  const [viewState, setViewState] = useState<'GATEWAY' | 'CONSOLE' | 'LOGOUT'>('GATEWAY');
  const [activeTab, setActiveTabState] = useState<string>('command');
  const [prevTab, setPrevTab] = useState<string>('command');
  const [isConsoleEntering, setIsConsoleEntering] = useState(false);
  const [isConsoleExiting, setIsConsoleExiting] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Notification Modal state
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<SOCNotification[]>([
    { id: 'n1', type: 'CRITICAL', timestamp: '10:42:31', title: 'LIVE TELEMETRY STREAM ACTIVE', description: '8 Medical devices continuously streaming 15-D telemetry to triple ML suite.' },
    { id: 'n2', type: 'AUTOMATED_RESPONSE', timestamp: '10:42:40', title: 'ML ENGINES CONNECTED', description: 'OCSVM (:8001), iForest (:8002), and XGBoost (:8003) active with consensus fusion.' }
  ]);

  const handleTabChange = (newTab: string) => {
    if (newTab === activeTab) return;
    setPrevTab(activeTab);
    setActiveTabState(newTab);
  };

  const handleAccessGranted = (targetTab?: string) => {
    if (targetTab) setActiveTabState(targetTab);
    setIsConsoleEntering(true);
    setViewState('CONSOLE');
    setTimeout(() => {
      setIsConsoleEntering(false);
    }, 700);
  };

  const handleLogout = () => {
    setIsConsoleExiting(true);
    setTimeout(() => {
      setIsConsoleExiting(false);
      setViewState('LOGOUT');
    }, 600);
  };

  // Direction calculation for tab transition animation
  const prevIndex = TAB_ORDER.indexOf(prevTab);
  const currIndex = TAB_ORDER.indexOf(activeTab);
  const direction = currIndex >= prevIndex ? 1 : -1;

  if (viewState === 'GATEWAY') {
    return <SecureGateway onAccessGranted={handleAccessGranted} />;
  }

  if (viewState === 'LOGOUT') {
    return <LogoutDashboard onRelogin={() => setViewState('GATEWAY')} />;
  }

  return (
    <div
      className={`min-h-screen bg-[#07090e] text-slate-100 flex relative overflow-hidden font-sans selection:bg-cyan-500/30 selection:text-cyan-200 ${
        isConsoleEntering ? 'animate-in fade-in zoom-in-95 duration-700' : ''
      } ${isConsoleExiting ? 'animate-out fade-out zoom-out-95 duration-500' : ''}`}
    >
      {/* Dynamic Background Noise / Grid Distortion Canvas */}
      <div className="absolute inset-0 pointer-events-none opacity-20 z-0 overflow-hidden">
        <GridDistortion
          grid={15}
          mouse={0.1}
          strength={0.15}
          relaxation={0.9}
        />
      </div>

      {/* Main Application Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        onLogout={handleLogout}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Center Main Stage Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Header Bar */}
        <Header
          onLogout={handleLogout}
          onToggleNotifications={() => setIsNotificationsOpen(!isNotificationsOpen)}
          unreadCount={notifications.length}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        />

        {/* Accordion Gallery Dashboard Navigator */}
        <DashboardAccordionBar
          activeTab={activeTab}
          onSelectTab={handleTabChange}
        />

        {/* Animated Main Dashboard Viewport Container */}
        <main className="flex-1 overflow-y-auto pb-12 relative w-full overflow-x-hidden px-2 sm:px-4">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={activeTab}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="w-full min-h-full"
            >
              {activeTab === 'command' && (
                <CommandCenter />
              )}

              {activeTab === 'devices' && (
                <LiveDevicesDashboard />
              )}

              {activeTab === 'patients' && (
                <PatientDashboard />
              )}

              {activeTab === 'honeypot' && (
                <HoneypotSimulator />
              )}

              {activeTab === 'features' && (
                <FeatureView />
              )}

              {activeTab === 'fec' && (
                <FecView />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* SOC Live Notifications Drawer */}
      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onClearNotifications={() => setNotifications([])}
      />
    </div>
  );
}
