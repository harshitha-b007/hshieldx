import React, { useState, useEffect } from 'react';
import { RefreshCw, Search, ShieldAlert, Cpu, X, SlidersHorizontal } from 'lucide-react';

interface PatientFeature {
  feature_id: number;
  patient_id: string;
  calculated_at: string;
  feature_version: string;
  total_events: number;
  normal_login_count: number;
  failed_login_count: number;
  failed_login_rate: number;
  api_request_count: number;
  request_rate: number;
  record_access_count: number;
  total_records_accessed: number;
  unique_endpoints: number;
  endpoint_discovery_count: number;
  suspicious_download_count: number;
  data_export_count: number;
  privilege_escalation_count: number;
  device_change_count: number;
  unusual_access_time_count: number;
  error_count: number;
  error_rate: number;
  unique_sessions: number;
  unique_devices: number;
  average_response_time_ms: number;
  night_activity_count: number;
  anomalous_event_count: number;
}

interface ValidationResult {
  valid: boolean;
  patients: number;
  feature_records: number;
  invalid_references: number;
  missing_feature_values: number;
  status_text: string;
}

type ActivityFilter = 'ALL' | 'LOW' | 'MODERATE' | 'HIGH';

export const FeatureView: React.FC = () => {
  const [features, setFeatures] = useState<PatientFeature[]>([]);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('ALL');
  const [loading, setLoading] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<PatientFeature | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch features and validation results from the backend
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const featRes = await fetch('/api/v1/features/patients');
      if (!featRes.ok) throw new Error('Failed to fetch patient features');
      const featData = await featRes.json();
      
      // Sort patients naturally by numeric ID
      const sortedData = [...featData].sort((a, b) => {
        const numA = parseInt(a.patient_id.replace(/\D/g, '')) || 0;
        const numB = parseInt(b.patient_id.replace(/\D/g, '')) || 0;
        return numA - numB;
      });
      setFeatures(sortedData);

      // Fetch validation via recalculate endpoint on startup
      const valRes = await fetch('/api/v1/features/recalculate', { method: 'POST' });
      if (valRes.ok) {
        const valData = await valRes.json();
        setValidation(valData);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load behavioural features.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRecalculate = async () => {
    setRecalculating(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/features/recalculate', { method: 'POST' });
      if (!res.ok) throw new Error('Recalculation failed');
      const valData = await res.json();
      setValidation(valData);

      const featRes = await fetch('/api/v1/features/patients');
      if (featRes.ok) {
        const featData = await featRes.json();
        const sortedData = [...featData].sort((a, b) => {
          const numA = parseInt(a.patient_id.replace(/\D/g, '')) || 0;
          const numB = parseInt(b.patient_id.replace(/\D/g, '')) || 0;
          return numA - numB;
        });
        setFeatures(sortedData);
      }
    } catch (err: any) {
      setError('Unable to load behavioural features.');
    } finally {
      setRecalculating(false);
    }
  };

  // Helper to categorize activity level purely by volume of events
  // Low Activity: < 75 events, Moderate: 75-124 events, High: >= 125 events
  const getActivityLevel = (totalEvents: number): ActivityFilter => {
    if (totalEvents < 75) return 'LOW';
    if (totalEvents < 125) return 'MODERATE';
    return 'HIGH';
  };

  // Apply filters
  const filteredFeatures = features.filter((f) => {
    const matchesSearch = f.patient_id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesActivity = activityFilter === 'ALL' || getActivityLevel(f.total_events) === activityFilter;
    return matchesSearch && matchesActivity;
  });

  // Calculate dynamic totals for the summary cards
  const totalEventsSum = features.reduce((acc, curr) => acc + curr.total_events, 0);
  const anomalousEventsSum = features.reduce((acc, curr) => acc + curr.anomalous_event_count, 0);

  if (loading && features.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-400 font-mono text-sm space-y-3">
        <RefreshCw className="w-6 h-6 animate-spin text-cyan-500" />
        <span>Loading behavioural features...</span>
      </div>
    );
  }

  if (error && features.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-rose-400 font-mono text-sm space-y-2 p-4 text-center">
        <ShieldAlert className="w-8 h-8 text-rose-500 mb-2" />
        <span className="font-bold">Unable to load behavioural features.</span>
        <p className="text-xs text-slate-500 max-w-md">Please ensure the backend server is running and the database tables are seeded.</p>
        <button 
          onClick={fetchData} 
          className="mt-4 px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold border border-white/5 transition-all cursor-pointer"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-300 font-sans p-2 sm:p-4 max-w-7xl mx-auto">
      {/* 2. Page Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-white/5 pb-5">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-widest font-semibold mb-1.5">
            <Cpu className="w-3.5 h-3.5" />
            <span>FEATURE ENGINE</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-100 font-mono tracking-tight">
            Behavioural Feature Analysis
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Patient activity converted into measurable behavioural signals for anomaly detection.
          </p>
        </div>

        {/* Header Metadata block */}
        <div className="flex items-center gap-6 font-mono text-xs text-slate-400 bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 shrink-0">
          <div>
            <span className="text-[10px] text-slate-500 uppercase block tracking-wider">Feature Version</span>
            <span className="text-cyan-400 font-bold">v1</span>
          </div>
          <div className="h-6 w-px bg-white/10"></div>
          <div>
            <span className="text-[10px] text-slate-500 uppercase block tracking-wider">Active Cohort</span>
            <span className="text-slate-100 font-bold">30 Patients</span>
          </div>
          <div className="h-6 w-px bg-white/10"></div>
          <button
            onClick={handleRecalculate}
            disabled={recalculating}
            className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 select-none font-bold transition-all text-xs"
            title="Recalculate all patient feature vectors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin' : ''}`} />
            <span>{recalculating ? 'RECALCULATING' : 'RECALCULATE'}</span>
          </button>
        </div>
      </div>

      {/* 3. Summary Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#0e131f]/75 border border-white/5 rounded-xl p-4 flex flex-col justify-between">
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block mb-1">PATIENTS ANALYZED</span>
          <span className="text-2xl font-extrabold text-slate-100 font-mono">30</span>
        </div>
        <div className="bg-[#0e131f]/75 border border-white/5 rounded-xl p-4 flex flex-col justify-between">
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block mb-1">FEATURE VECTORS</span>
          <span className="text-2xl font-extrabold text-slate-100 font-mono">30</span>
        </div>
        <div className="bg-[#0e131f]/75 border border-white/5 rounded-xl p-4 flex flex-col justify-between">
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block mb-1">TOTAL EVENTS ANALYZED</span>
          <span className="text-2xl font-extrabold text-cyan-400 font-mono">{totalEventsSum.toLocaleString()}</span>
        </div>
        <div className="bg-[#0e131f]/75 border border-white/5 rounded-xl p-4 flex flex-col justify-between">
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block mb-1">ANOMALOUS EVENTS</span>
          <span className="text-2xl font-extrabold text-rose-400/90 font-mono">{anomalousEventsSum.toLocaleString()}</span>
        </div>
      </div>

      {/* Dataset validation state banner */}
      {validation && (
        <div className={`border rounded-xl p-3 flex items-center justify-between text-xs font-mono select-none ${
          validation.valid 
            ? 'bg-emerald-950/20 border-emerald-900/40 text-emerald-400' 
            : 'bg-rose-950/20 border-rose-900/40 text-rose-400'
        }`}>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
            <span>{validation.status_text}</span>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-slate-400 text-[10px]">
            <span>Patients: {validation.patients}</span>
            <span>Vectors: {validation.feature_records}</span>
            <span>Invalid References: {validation.invalid_references}</span>
            <span>Missing Values: {validation.missing_feature_values}</span>
          </div>
        </div>
      )}

      {/* 8 & 9. Search & Activity Filter controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#0a0d14]/40 border border-white/5 p-3 rounded-xl">
        {/* Compact Search */}
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search patient..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-[#0e131f] border border-white/5 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 transition-all font-mono"
          />
        </div>

        {/* Activity Volume Filter */}
        <div className="flex items-center gap-2 font-mono text-[10px]">
          <span className="text-slate-500 flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3" />
            <span>ACTIVITY LEVEL:</span>
          </span>
          <div className="flex rounded-lg bg-[#0e131f] p-0.5 border border-white/5">
            {(['ALL', 'LOW', 'MODERATE', 'HIGH'] as ActivityFilter[]).map((filter) => (
              <button
                key={filter}
                onClick={() => setActivityFilter(filter)}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer font-bold select-none ${
                  activityFilter === filter
                    ? 'bg-slate-800 text-slate-200 shadow-sm'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {filter === 'ALL' ? 'ALL' : filter}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Layout Content wrapper */}
      <div className="relative flex gap-6 items-start">
        {/* 4. Main Feature Table */}
        <div className="flex-1 bg-[#090d16] border border-white/5 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-xs select-none">
              <thead>
                <tr className="bg-[#0e131f]/75 border-b border-white/5 text-slate-500 font-bold uppercase text-[9px] tracking-wider">
                  <th className="p-3 pl-4">Patient</th>
                  <th className="p-3 text-center">Events</th>
                  <th className="p-3 text-center">Failed Logins</th>
                  <th className="p-3 text-center">Request Rate</th>
                  <th className="p-3 text-center">Records Accessed</th>
                  <th className="p-3 text-center">Endpoints</th>
                  <th className="p-3 text-center">Device Changes</th>
                  <th className="p-3 text-center">Night Activity</th>
                  <th className="p-3 text-center">Anomalous Events</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-400">
                {filteredFeatures.map((f) => {
                  const isSelected = selectedPatient?.patient_id === f.patient_id;
                  return (
                    <tr
                      key={f.patient_id}
                      onClick={() => setSelectedPatient(f)}
                      className={`transition-colors cursor-pointer group ${
                        isSelected 
                          ? 'bg-cyan-500/5 text-slate-200 border-l-2 border-cyan-500' 
                          : 'hover:bg-slate-800/15'
                      }`}
                    >
                      <td className="p-3 pl-4 font-bold text-slate-300 group-hover:text-slate-100">
                        {f.patient_id}
                      </td>
                      <td className="p-3 text-center text-slate-300">{f.total_events}</td>
                      <td className="p-3 text-center">{f.failed_login_count}</td>
                      <td className="p-3 text-center text-cyan-400/90">{f.request_rate.toFixed(3)}</td>
                      <td className="p-3 text-center">{f.total_records_accessed}</td>
                      <td className="p-3 text-center">{f.unique_endpoints}</td>
                      <td className="p-3 text-center">{f.device_change_count}</td>
                      <td className="p-3 text-center">{f.night_activity_count}</td>
                      <td className="p-3 text-center text-slate-300">{f.anomalous_event_count}</td>
                    </tr>
                  );
                })}
                {filteredFeatures.length === 0 && (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-500 font-mono">
                      No feature data available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 5. Right-side Patient Detail Drawer */}
        {selectedPatient && (
          <div className="w-80 shrink-0 bg-[#090d16] border border-white/5 rounded-xl shadow-2xl flex flex-col font-mono sticky top-4 max-h-[80vh] overflow-hidden">
            {/* Drawer Header */}
            <div className="p-4 border-b border-white/5 flex items-center justify-between bg-[#0e131f]/40">
              <div>
                <h3 className="font-extrabold text-slate-200 text-sm">{selectedPatient.patient_id}</h3>
                <span className="text-[9px] text-slate-500 uppercase tracking-wider block">Behavioural Feature Profile</span>
              </div>
              <button
                onClick={() => setSelectedPatient(null)}
                className="text-slate-500 hover:text-slate-300 p-1 rounded-lg bg-[#0e131f] border border-white/5 cursor-pointer transition-colors"
                title="Close drawer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Drawer Body - Grouped Details */}
            <div className="p-4 overflow-y-auto space-y-5 text-[11px] divide-y divide-white/5">
              {/* Overview */}
              <div className="space-y-1.5 pt-0">
                <div className="flex justify-between py-1 text-slate-500">
                  <span>Calculated At</span>
                  <span className="text-slate-400 text-[10px]">
                    {new Date(selectedPatient.calculated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="flex justify-between py-1 text-slate-500">
                  <span>Feature Version</span>
                  <span className="text-slate-400 font-bold">{selectedPatient.feature_version}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-500">
                  <span>Total Events</span>
                  <span className="text-slate-200 font-bold">{selectedPatient.total_events}</span>
                </div>
              </div>

              {/* Group 1: AUTHENTICATION */}
              <div className="space-y-1.5 pt-3">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block mb-2">AUTHENTICATION</span>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Failed Login Count</span>
                  <span className="text-slate-200">{selectedPatient.failed_login_count}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Failed Login Rate</span>
                  <span className="text-slate-200">{Math.round(selectedPatient.failed_login_rate * 100)}%</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Normal Login Count</span>
                  <span className="text-slate-200">{selectedPatient.normal_login_count}</span>
                </div>
              </div>

              {/* Group 2: ACCESS ACTIVITY */}
              <div className="space-y-1.5 pt-3">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block mb-2">ACCESS ACTIVITY</span>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Request Rate</span>
                  <span className="text-cyan-400">{selectedPatient.request_rate.toFixed(4)} req/hr</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>API Request Count</span>
                  <span className="text-slate-200">{selectedPatient.api_request_count}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Records Accessed</span>
                  <span className="text-slate-200">{selectedPatient.total_records_accessed}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Unique Endpoints</span>
                  <span className="text-slate-200">{selectedPatient.unique_endpoints}</span>
                </div>
              </div>

              {/* Group 3: SESSION & DEVICE */}
              <div className="space-y-1.5 pt-3">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block mb-2">SESSION & DEVICE</span>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Unique Sessions</span>
                  <span className="text-slate-200">{selectedPatient.unique_sessions}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Unique Devices</span>
                  <span className="text-slate-200">{selectedPatient.unique_devices}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Device Changes</span>
                  <span className="text-slate-200">{selectedPatient.device_change_count}</span>
                </div>
              </div>

              {/* Group 4: RESPONSE BEHAVIOUR */}
              <div className="space-y-1.5 pt-3">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block mb-2">RESPONSE BEHAVIOUR</span>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Average Response Time</span>
                  <span className="text-slate-200">{Math.round(selectedPatient.average_response_time_ms)} ms</span>
                </div>
              </div>

              {/* Group 5: ANOMALY SIGNALS */}
              <div className="space-y-1.5 pt-3 border-b border-transparent pb-2">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block mb-2">ANOMALY SIGNALS</span>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Endpoint Discovery</span>
                  <span className="text-slate-200">{selectedPatient.endpoint_discovery_count}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Suspicious Downloads</span>
                  <span className="text-slate-200">{selectedPatient.suspicious_download_count}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Data Exports</span>
                  <span className="text-slate-200">{selectedPatient.data_export_count}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Privilege Escalation Attempts</span>
                  <span className="text-slate-200">{selectedPatient.privilege_escalation_count}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Unusual Access Time</span>
                  <span className="text-slate-200">{selectedPatient.unusual_access_time_count}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400 font-bold">
                  <span>Anomalous Events</span>
                  <span className="text-slate-200">{selectedPatient.anomalous_event_count}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
