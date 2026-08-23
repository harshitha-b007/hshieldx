import { useState, useEffect, useRef } from 'react';
import { 
  Activity, Cpu, Radio, AlertTriangle, 
  Search, Zap, Play, Square, Ban, CheckCircle2, 
  X, Lock
} from 'lucide-react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, 
  Tooltip, CartesianGrid, Line 
} from 'recharts';
import type { 
  MedicalDevice, DeviceTelemetryHistoryPoint, DeviceTimelineEvent,
  AttackType, AttackIntensity 
} from '../types';
import { api } from '../api/client';

export function LiveDevicesDashboard() {
  const [devices, setDevices] = useState<MedicalDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedDevice, setSelectedDevice] = useState<MedicalDevice | null>(null);
  const [activeTab, setActiveTab] = useState<'TELEMETRY' | 'ATTACK' | 'TIMELINE' | 'QUARANTINE'>('TELEMETRY');
  
  // Real-time telemetry history for selected device
  const [telemetryHistory, setTelemetryHistory] = useState<DeviceTelemetryHistoryPoint[]>([]);
  const [deviceTimeline, setDeviceTimeline] = useState<DeviceTimelineEvent[]>([]);
  
  // Attack simulator state
  const [attackType, setAttackType] = useState<AttackType>('DATA_EXFILTRATION');
  const [attackIntensity, setAttackIntensity] = useState<AttackIntensity>('Medium');
  const [isSimulatingAction, setIsSimulatingAction] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // SSE Stream reference
  const eventSourceRef = useRef<EventSource | null>(null);

  // 1. Initial Load & SSE / Polling Stream Setup
  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const data = await api.getDevices();
        setDevices(data);
        if (data.length > 0 && !selectedDevice) {
          setSelectedDevice(data[0]);
        }
      } catch (err) {
        console.error('Failed to load devices:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchInitial();

    // Setup Server-Sent Events (SSE) stream for live push updates
    try {
      const es = new EventSource('/api/v1/devices/stream');
      eventSourceRef.current = es;

      es.onmessage = (event) => {
        try {
          const updatedDevices: MedicalDevice[] = JSON.parse(event.data);
          setDevices(updatedDevices);
          
          // If a device is currently selected, update its live reference
          setSelectedDevice((current) => {
            if (!current) return updatedDevices[0] || null;
            const match = updatedDevices.find(d => d.device_id === current.device_id);
            return match || current;
          });
        } catch (e) {
          console.error('Error parsing SSE telemetry frame:', e);
        }
      };

      es.onerror = () => {
        // Fallback polling if SSE fails
        es.close();
      };
    } catch (e) {
      console.warn('SSE not available, relying on interval polling.');
    }

    // Fallback periodic poll every 2s
    const interval = setInterval(async () => {
      try {
        const data = await api.getDevices();
        setDevices(data);
      } catch {}
    }, 2000);

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      clearInterval(interval);
    };
  }, []);

  // 2. Fetch Telemetry History & Timeline when selected device changes
  useEffect(() => {
    if (!selectedDevice) return;

    const fetchDetailData = async () => {
      try {
        const [hist, timeEvents] = await Promise.all([
          api.getDeviceTelemetryHistory(selectedDevice.device_id),
          api.getDeviceTimeline(selectedDevice.device_id)
        ]);
        setTelemetryHistory(hist);
        setDeviceTimeline(timeEvents);
      } catch (err) {
        console.error('Failed to fetch device details:', err);
      }
    };

    fetchDetailData();
    const detailInterval = setInterval(fetchDetailData, 1800);
    return () => clearInterval(detailInterval);
  }, [selectedDevice?.device_id]);

  // Handle Attack Simulation Start
  const handleStartAttack = async () => {
    if (!selectedDevice) return;
    setIsSimulatingAction(true);
    setActionMessage(null);
    try {
      await api.startDeviceAttack(selectedDevice.device_id, attackType, attackIntensity);
      setActionMessage(`Controlled ${attackType} simulation launched on ${selectedDevice.device_name}. Telemetry shifting in real time.`);
      const updated = await api.getDevice(selectedDevice.device_id);
      setSelectedDevice(updated);
    } catch (err: any) {
      setActionMessage(`Attack launch error: ${err.message}`);
    } finally {
      setIsSimulatingAction(false);
    }
  };

  // Handle Attack Simulation Stop
  const handleStopAttack = async () => {
    if (!selectedDevice) return;
    setIsSimulatingAction(true);
    setActionMessage(null);
    try {
      await api.stopDeviceAttack(selectedDevice.device_id);
      setActionMessage(`Attack simulation stopped. ${selectedDevice.device_name} telemetry restoring toward baseline.`);
      const updated = await api.getDevice(selectedDevice.device_id);
      setSelectedDevice(updated);
    } catch (err: any) {
      setActionMessage(`Stop error: ${err.message}`);
    } finally {
      setIsSimulatingAction(false);
    }
  };

  // Handle Quarantine Toggle
  const handleToggleQuarantine = async () => {
    if (!selectedDevice) return;
    setIsSimulatingAction(true);
    setActionMessage(null);
    try {
      if (selectedDevice.is_quarantined) {
        await api.unquarantineDevice(selectedDevice.device_id);
        setActionMessage(`Quarantine lifted. ${selectedDevice.device_name} restored to ${selectedDevice.vlan}.`);
      } else {
        await api.quarantineDevice(selectedDevice.device_id, 'SOC operator emergency isolation');
        setActionMessage(`Device ${selectedDevice.device_name} placed in simulated quarantine. Network port isolated.`);
      }
      const updated = await api.getDevice(selectedDevice.device_id);
      setSelectedDevice(updated);
    } catch (err: any) {
      setActionMessage(`Quarantine error: ${err.message}`);
    } finally {
      setIsSimulatingAction(false);
    }
  };

  // Filtered devices
  const filteredDevices = devices.filter(d => {
    const matchesSearch = 
      d.device_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.device_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.ip_address.includes(searchQuery) ||
      d.vlan.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.threat_class.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'ATTACK') return d.is_under_attack;
    if (statusFilter === 'ISOLATED') return d.is_quarantined;
    if (statusFilter === 'CRITICAL') return d.status === 'CRITICAL' || d.status === 'HIGH RISK';
    if (statusFilter === 'SECURE') return d.status === 'SECURE';
    return true;
  });

  // Summary Metrics
  const totalCount = devices.length;
  const criticalCount = devices.filter(d => d.status === 'CRITICAL' || d.status === 'HIGH RISK').length;
  const attackingCount = devices.filter(d => d.is_under_attack).length;
  const quarantinedCount = devices.filter(d => d.is_quarantined).length;

  const getStatusBadge = (status: string, isQuarantined?: boolean, isUnderAttack?: boolean) => {
    if (isQuarantined) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-950/80 border border-purple-700/60 text-purple-300 font-mono text-[10px] font-bold tracking-wider">
          <Ban className="w-3 h-3 text-purple-400" /> ISOLATED
        </span>
      );
    }
    if (isUnderAttack) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-950/90 border border-red-500/80 text-red-300 font-mono text-[10px] font-bold tracking-wider animate-pulse">
          <Zap className="w-3 h-3 text-red-400" /> UNDER ATTACK
        </span>
      );
    }
    switch (status) {
      case 'CRITICAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-950/80 border border-red-600/60 text-red-300 font-mono text-[10px] font-bold tracking-wider">
            <AlertTriangle className="w-3 h-3 text-red-400" /> CRITICAL
          </span>
        );
      case 'HIGH RISK':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-orange-950/80 border border-orange-600/60 text-orange-300 font-mono text-[10px] font-bold tracking-wider">
            <AlertTriangle className="w-3 h-3 text-orange-400" /> HIGH RISK
          </span>
        );
      case 'SUSPICIOUS':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-950/80 border border-amber-600/60 text-amber-300 font-mono text-[10px] font-bold tracking-wider">
            <Activity className="w-3 h-3 text-amber-400" /> SUSPICIOUS
          </span>
        );
      case 'MONITORING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cyan-950/80 border border-cyan-700/60 text-cyan-300 font-mono text-[10px] font-bold tracking-wider">
            <Radio className="w-3 h-3 text-cyan-400" /> MONITORING
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/80 border border-emerald-600/60 text-emerald-300 font-mono text-[10px] font-bold tracking-wider">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" /> SECURE
          </span>
        );
    }
  };

  const getThreatColor = (threat: string) => {
    if (threat === 'NORMAL') return 'text-emerald-400';
    if (threat === 'DATA_EXFILTRATION') return 'text-red-400';
    if (threat === 'BRUTE_FORCE') return 'text-orange-400';
    if (threat === 'RECONNAISSANCE') return 'text-cyan-400';
    if (threat === 'PRIVILEGE_ABUSE') return 'text-amber-400';
    return 'text-rose-400';
  };

  return (
    <div className="space-y-6 select-none font-sans">
      {/* Top Banner & Live Pipeline Stats */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-[#0c121e] border border-cyan-900/40 p-5 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 shadow-lg shadow-cyan-500/10">
                <Cpu className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-extrabold text-white tracking-wide font-mono">
                    LIVE MEDICAL DEVICE SECURITY
                  </h1>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {loading ? 'CONNECTING...' : 'LIVE TELEMETRY STREAM'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  15-D Behavioral Ingestion → FEC Engine → OCSVM (:8001) + iForest (:8002) + XGBoost (:8003) → Consensus Fusion
                </p>
              </div>
            </div>
          </div>

          {/* Quick Summary Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Total Devices</div>
              <div className="text-lg font-black text-white">{totalCount} <span className="text-[10px] text-slate-400 font-normal">Active</span></div>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Threat Alerts</div>
              <div className={`text-lg font-black ${criticalCount > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                {criticalCount} <span className="text-[10px] text-slate-400 font-normal">Critical</span>
              </div>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Active Attacks</div>
              <div className={`text-lg font-black ${attackingCount > 0 ? 'text-orange-400 animate-pulse' : 'text-slate-400'}`}>
                {attackingCount} <span className="text-[10px] text-slate-400 font-normal">Simulated</span>
              </div>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Quarantined</div>
              <div className={`text-lg font-black ${quarantinedCount > 0 ? 'text-purple-400' : 'text-slate-400'}`}>
                {quarantinedCount} <span className="text-[10px] text-slate-400 font-normal">Isolated</span>
              </div>
            </div>
          </div>
        </div>

        {/* Filter / Search Bar */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by device ID, type, IP, or VLAN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-mono">
            {['ALL', 'CRITICAL', 'ATTACK', 'ISOLATED', 'SECURE'].map(tab => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 font-bold'
                    : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Layout: 2 Columns (Device Grid & Live Detail Panel) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        
        {/* Left Column: Device Cards Grid (7 cols) */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">
              Biomedical & Clinical Endpoints ({filteredDevices.length})
            </span>
            <span className="text-[11px] font-mono text-cyan-400">
              Auto-updating via live telemetry
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredDevices.map(device => {
              const isSelected = selectedDevice?.device_id === device.device_id;
              const risk = device.risk_score;

              return (
                <div
                  key={device.device_id}
                  onClick={() => setSelectedDevice(device)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${
                    isSelected
                      ? 'bg-slate-900/95 border-cyan-500 ring-1 ring-cyan-500/50 shadow-xl shadow-cyan-500/10'
                      : 'bg-slate-900/60 hover:bg-slate-900/90 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  {/* Top Row: Device ID, Type, and Status */}
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-cyan-400">
                          <Cpu className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-white">{device.device_id}</span>
                            <span className="text-slate-500">•</span>
                            <span className="text-[11px] font-medium text-slate-300 truncate max-w-[130px]">
                              {device.device_type}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            {device.ip_address} ({device.vlan})
                          </div>
                        </div>
                      </div>
                      <div>
                        {getStatusBadge(device.status, device.is_quarantined, device.is_under_attack)}
                      </div>
                    </div>

                    {/* Threat Classification & Consensus */}
                    <div className="mt-3.5 pt-3 border-t border-slate-800/70 flex items-center justify-between text-xs">
                      <div>
                        <div className="text-[9px] font-mono uppercase text-slate-500">Threat Class</div>
                        <div className={`font-mono font-bold text-xs ${getThreatColor(device.threat_class)}`}>
                          {device.threat_class}
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-[9px] uppercase text-slate-500">Model Agreement</div>
                        <div className="text-[11px] font-bold text-cyan-300">{device.model_agreement}</div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Row: Risk Gauge & Model Metrics */}
                  <div className="mt-3.5 pt-3 border-t border-slate-800/70">
                    <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                      <span className="text-slate-400 text-[10px]">Composite Risk</span>
                      <span className={`font-black text-sm ${risk >= 50 ? 'text-red-400' : risk >= 25 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {risk.toFixed(1)}%
                      </span>
                    </div>

                    {/* Risk progress bar */}
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          risk >= 75
                            ? 'bg-gradient-to-r from-orange-500 to-red-500'
                            : risk >= 50
                            ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                            : risk >= 25
                            ? 'bg-gradient-to-r from-cyan-500 to-amber-500'
                            : 'bg-gradient-to-r from-emerald-500 to-cyan-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(5, risk))}%` }}
                      />
                    </div>

                    {/* Mini ML Breakdown Chips */}
                    <div className="grid grid-cols-4 gap-1 mt-2.5 text-[9px] font-mono text-center">
                      <div className="p-1 rounded bg-slate-950 border border-slate-800/80">
                        <div className="text-slate-500">FEC</div>
                        <div className="font-bold text-slate-300">{device.fec_score?.toFixed(0)}%</div>
                      </div>
                      <div className="p-1 rounded bg-slate-950 border border-slate-800/80">
                        <div className="text-slate-500">OCSVM</div>
                        <div className="font-bold text-cyan-400">{device.ocsvm_score?.toFixed(0)}%</div>
                      </div>
                      <div className="p-1 rounded bg-slate-950 border border-slate-800/80">
                        <div className="text-slate-500">iForest</div>
                        <div className="font-bold text-cyan-400">{device.iforest_score?.toFixed(0)}%</div>
                      </div>
                      <div className="p-1 rounded bg-slate-950 border border-slate-800/80">
                        <div className="text-slate-500">XGB</div>
                        <div className="font-bold text-orange-400">{device.xgboost_score?.toFixed(0)}%</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Live Device Detail & Live Telemetry Inspector (5 cols) */}
        <div className="xl:col-span-5 space-y-4">
          {selectedDevice ? (
            <div className="rounded-2xl bg-slate-900/90 border border-cyan-900/50 p-5 shadow-2xl space-y-5 sticky top-4">
              
              {/* Selected Device Header */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono text-xs font-bold">
                      {selectedDevice.device_id}
                    </span>
                    <h2 className="text-base font-extrabold text-white">{selectedDevice.device_name}</h2>
                  </div>
                  <p className="text-xs text-slate-400 font-mono mt-1">
                    {selectedDevice.ip_address} • {selectedDevice.vlan} • {selectedDevice.location}
                  </p>
                </div>
                <div>
                  {getStatusBadge(selectedDevice.status, selectedDevice.is_quarantined, selectedDevice.is_under_attack)}
                </div>
              </div>

              {/* Action Tabs */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono">
                <button
                  onClick={() => setActiveTab('TELEMETRY')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTab === 'TELEMETRY'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  📊 15-D Live Charts
                </button>
                <button
                  onClick={() => setActiveTab('ATTACK')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTab === 'ATTACK'
                      ? 'bg-red-500/20 text-red-300 border border-red-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ⚡ Attack Simulator
                </button>
                <button
                  onClick={() => setActiveTab('TIMELINE')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTab === 'TIMELINE'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  🕒 Event Timeline
                </button>
                <button
                  onClick={() => setActiveTab('QUARANTINE')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    activeTab === 'QUARANTINE'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  🔒 Quarantine
                </button>
              </div>

              {/* Notification / Action Feedback Banner */}
              {actionMessage && (
                <div className="p-3 rounded-xl bg-cyan-950/80 border border-cyan-700/60 text-xs font-mono text-cyan-200 flex items-center justify-between gap-2">
                  <span>{actionMessage}</span>
                  <button onClick={() => setActionMessage(null)} className="text-slate-400 hover:text-white cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* TAB 1: 15-D Live Telemetry & Real-Time Charts */}
              {activeTab === 'TELEMETRY' && (
                <div className="space-y-4">
                  {/* Real-time Telemetry Line Chart (Requests & Records Accessed) */}
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-slate-300">Live Traffic & Data Movement</span>
                      <div className="flex items-center gap-3 text-[10px]">
                        <span className="flex items-center gap-1 text-cyan-400">
                          <span className="w-2 h-2 rounded-full bg-cyan-400" /> Requests
                        </span>
                        <span className="flex items-center gap-1 text-orange-400">
                          <span className="w-2 h-2 rounded-full bg-orange-400" /> Records Access
                        </span>
                        <span className="flex items-center gap-1 text-red-400">
                          <span className="w-2 h-2 rounded-full bg-red-400" /> Data Exports
                        </span>
                      </div>
                    </div>

                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={telemetryHistory}>
                          <defs>
                            <linearGradient id="reqGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4}/>
                              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                            </linearGradient>
                            <linearGradient id="recGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#f97316" stopOpacity={0.4}/>
                              <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="timestamp" tick={{ fill: '#64748b', fontSize: 9 }} />
                          <YAxis tick={{ fill: '#64748b', fontSize: 9 }} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 8, fontSize: 11 }}
                            labelStyle={{ color: '#94a3b8' }}
                          />
                          <Area type="monotone" dataKey="request_count" stroke="#06b6d4" fillOpacity={1} fill="url(#reqGrad)" />
                          <Area type="monotone" dataKey="records_accessed" stroke="#f97316" fillOpacity={1} fill="url(#recGrad)" />
                          <Line type="monotone" dataKey="data_export_count" stroke="#ef4444" strokeWidth={2} dot={false} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* 15-Dimensional Feature Matrix Grid */}
                  <div className="space-y-2">
                    <div className="text-xs font-mono font-bold text-slate-300">
                      15-Dimensional Security Feature Matrix
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-500">Failed Logins</div>
                        <div className={`font-bold text-xs ${selectedDevice.raw_telemetry?.failed_login_count ? 'text-red-400' : 'text-slate-200'}`}>
                          {selectedDevice.raw_telemetry?.failed_login_count || 0}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-500">Request Rate</div>
                        <div className="font-bold text-xs text-slate-200">
                          {selectedDevice.features_15d?.request_rate?.toFixed(3) || '0.045'}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-500">Records Accessed</div>
                        <div className={`font-bold text-xs ${selectedDevice.raw_telemetry?.records_accessed && selectedDevice.raw_telemetry.records_accessed > 50 ? 'text-orange-400' : 'text-slate-200'}`}>
                          {selectedDevice.raw_telemetry?.records_accessed || 3}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-500">Unique Endpoints</div>
                        <div className="font-bold text-xs text-slate-200">
                          {selectedDevice.raw_telemetry?.unique_endpoints || 2}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-500">Endpoint Scans</div>
                        <div className={`font-bold text-xs ${selectedDevice.raw_telemetry?.endpoint_discovery_count ? 'text-red-400' : 'text-slate-200'}`}>
                          {selectedDevice.raw_telemetry?.endpoint_discovery_count || 0}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-500">Suspicious DL</div>
                        <div className={`font-bold text-xs ${selectedDevice.raw_telemetry?.suspicious_download_count ? 'text-red-400' : 'text-slate-200'}`}>
                          {selectedDevice.raw_telemetry?.suspicious_download_count || 0}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-500">Data Exports</div>
                        <div className={`font-bold text-xs ${selectedDevice.raw_telemetry?.data_export_count ? 'text-red-400' : 'text-slate-200'}`}>
                          {selectedDevice.raw_telemetry?.data_export_count || 0}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-500">Privilege Esc</div>
                        <div className={`font-bold text-xs ${selectedDevice.raw_telemetry?.privilege_escalation_count ? 'text-red-400' : 'text-slate-200'}`}>
                          {selectedDevice.raw_telemetry?.privilege_escalation_count || 0}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-500">Response Latency</div>
                        <div className="font-bold text-xs text-slate-200">
                          {selectedDevice.raw_telemetry?.average_response_time_ms || 45.0} ms
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic Detection Reasons */}
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                    <div className="text-[10px] font-mono uppercase text-slate-400 font-bold">Detection Justification</div>
                    <div className="space-y-1">
                      {selectedDevice.detection_reasons && selectedDevice.detection_reasons.length > 0 ? (
                        selectedDevice.detection_reasons.map((reason, idx) => (
                          <div key={idx} className="flex items-center gap-1.5 text-xs text-slate-300 font-mono">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                            <span>{reason}</span>
                          </div>
                        ))
                      ) : (
                        <div className="text-xs text-slate-500 font-mono">No anomalies detected. Telemetry within baseline.</div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Controlled Live Attack Simulator */}
              {activeTab === 'ATTACK' && (
                <div className="space-y-4 font-mono text-xs">
                  <div className="p-3.5 rounded-xl bg-red-950/20 border border-red-900/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-red-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Zap className="w-4 h-4 text-red-400" /> Controlled Attack Simulator
                      </span>
                      {selectedDevice.is_under_attack && (
                        <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-bold animate-pulse">
                          ● SIMULATION ACTIVE
                        </span>
                      )}
                    </div>
                    <p className="text-slate-400 text-[11px]">
                      Injects raw telemetry shifts directly into the device's event stream. The 15-D feature engine and triple ML models detect the behavioral change in real time.
                    </p>
                  </div>

                  {/* Attack Type Selector */}
                  <div className="space-y-1.5">
                    <label className="text-slate-400 text-[11px] uppercase font-bold">Attack Technique</label>
                    <div className="grid grid-cols-1 gap-1.5">
                      {[
                        { id: 'DATA_EXFILTRATION', label: 'Data Exfiltration', desc: 'Spikes bulk exports, downloads & record access' },
                        { id: 'BRUTE_FORCE', label: 'Brute Force Authentication', desc: 'Spikes failed logins, error rate & session churn' },
                        { id: 'RECONNAISSANCE', label: 'Reconnaissance / Port Scanning', desc: 'Spikes endpoint discovery & discovery probes' },
                        { id: 'PRIVILEGE_ABUSE', label: 'Privilege Abuse & Lateral Hop', desc: 'Spikes privilege escalations & device changes' },
                        { id: 'SUSPICIOUS_DATA_ACCESS', label: 'Suspicious Bulk EHR Access', desc: 'Spikes clinical record queries & downloads' },
                      ].map(type => (
                        <div
                          key={type.id}
                          onClick={() => setAttackType(type.id as AttackType)}
                          className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                            attackType === type.id
                              ? 'bg-red-950/40 border-red-500/70 text-white'
                              : 'bg-slate-950/70 hover:bg-slate-950 border-slate-800 text-slate-400'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold text-xs">
                            <span>{type.label}</span>
                            {attackType === type.id && <span className="w-2 h-2 rounded-full bg-red-400" />}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{type.desc}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Intensity Selector */}
                  <div className="space-y-1.5">
                    <label className="text-slate-400 text-[11px] uppercase font-bold">Attack Intensity</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Low', 'Medium', 'High'] as AttackIntensity[]).map(lvl => (
                        <button
                          key={lvl}
                          onClick={() => setAttackIntensity(lvl)}
                          className={`py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                            attackIntensity === lvl
                              ? 'bg-orange-500/20 text-orange-300 border-orange-500/60'
                              : 'bg-slate-950 border-slate-800 text-slate-400'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Start / Stop Trigger Buttons */}
                  <div className="pt-2">
                    {selectedDevice.is_under_attack ? (
                      <button
                        onClick={handleStopAttack}
                        disabled={isSimulatingAction}
                        className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Square className="w-4 h-4 text-red-400" />
                        <span>STOP ATTACK SIMULATION</span>
                      </button>
                    ) : (
                      <button
                        onClick={handleStartAttack}
                        disabled={isSimulatingAction || selectedDevice.is_quarantined}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/30 transition-all cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-4 h-4 fill-white" />
                        <span>START CONTROLLED ATTACK</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: Live Attack Timeline */}
              {activeTab === 'TIMELINE' && (
                <div className="space-y-3 font-mono">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-bold">Chronological Event Log</span>
                    <span className="text-[10px]">Real-time detection events</span>
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                    {deviceTimeline.length > 0 ? (
                      deviceTimeline.map((evt, idx) => (
                        <div
                          key={evt.id || idx}
                          className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-cyan-400">{evt.timestamp}</span>
                            <span className={`font-bold px-1.5 py-0.5 rounded text-[9px] ${
                              evt.severity === 'CRITICAL' ? 'bg-red-950 text-red-400 border border-red-800' :
                              evt.severity === 'HIGH' ? 'bg-orange-950 text-orange-400 border border-orange-800' :
                              'bg-slate-900 text-slate-400 border border-slate-800'
                            }`}>
                              {evt.severity}
                            </span>
                          </div>
                          <div className="text-slate-200 font-medium text-[11px]">{evt.description}</div>
                          {evt.ml_attribution && (
                            <div className="text-[10px] text-slate-500 font-mono">
                              Attribution: {evt.ml_attribution}
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center text-xs text-slate-500">
                        No attack timeline events recorded yet.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: Simulated Quarantine & Isolation */}
              {activeTab === 'QUARANTINE' && (
                <div className="space-y-4 font-mono text-xs">
                  <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-900/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Lock className="w-4 h-4 text-purple-400" /> Simulated Network Quarantine
                      </span>
                      {selectedDevice.is_quarantined && (
                        <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                          ISOLATED
                        </span>
                      )}
                    </div>
                    <p className="text-slate-400 text-[11px]">
                      Engages simulated VLAN port quarantine. Stops ongoing lateral communications and halts active attack telemetry. (Simulated prototype feature).
                    </p>
                  </div>

                  {selectedDevice.is_quarantined ? (
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-purple-800/60 space-y-2.5">
                      <div className="text-slate-400 text-[11px]">Isolation Audit Details:</div>
                      <div className="space-y-1 text-xs">
                        <div><span className="text-slate-500">Quarantine Time:</span> <span className="text-purple-300 font-bold">{selectedDevice.quarantine_time}</span></div>
                        <div><span className="text-slate-500">Reason:</span> <span className="text-slate-300">{selectedDevice.quarantine_reason}</span></div>
                        <div><span className="text-slate-500">Previous Threat Score:</span> <span className="text-red-400 font-bold">{selectedDevice.previous_risk?.toFixed(1)}%</span></div>
                      </div>

                      <button
                        onClick={handleToggleQuarantine}
                        disabled={isSimulatingAction}
                        className="w-full mt-3 py-2.5 rounded-xl bg-purple-950 hover:bg-purple-900 border border-purple-600 text-purple-200 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 text-purple-400" />
                        <span>RESTORE NETWORK CONNECTIVITY</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 text-xs">
                        Device is currently connected to <span className="text-cyan-400 font-bold">{selectedDevice.vlan}</span> at <span className="text-cyan-400 font-bold">{selectedDevice.ip_address}</span>.
                      </div>
                      
                      <button
                        onClick={handleToggleQuarantine}
                        disabled={isSimulatingAction}
                        className="w-full py-2.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/60 text-purple-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Ban className="w-4 h-4 text-purple-400" />
                        <span>QUARANTINE DEVICE (SIMULATED)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-slate-500 font-mono text-xs">
              Select a medical device from the grid to inspect live telemetry and launch attack simulations.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
