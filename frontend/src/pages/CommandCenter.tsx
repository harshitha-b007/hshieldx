import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, ArrowRight, RefreshCw, X, ChevronDown, ChevronUp, HelpCircle
} from 'lucide-react';
import { Badge } from '../components/common/Badge';

interface PatientDetection {
  patient_id: string;
  fec_score: number;
  ocsvm_anomaly_score: number;
  isolation_forest_anomaly_score: number;
  xgboost_predicted_class: string;
  xgboost_class_probabilities: Record<string, number>;
  xgboost_suspiciousness_score: number;
  detection_score: number;
  detection_status: 'NORMAL' | 'LOW CONCERN' | 'HIGH CONCERN' | 'CRITICAL';
  model_agreement: {
    anomaly_detectors: 'AGREE' | 'DISAGREE';
    count: number;
  };
  evidence_strength: 'LOW' | 'MODERATE' | 'STRONG';
  detection_reasons: string[];
  calculated_at: string;
}

interface PatientFeatureData {
  patient_id: string;
  failed_login_rate: number;
  request_rate: number;
  total_records_accessed: number;
  unique_endpoints: number;
  endpoint_discovery_count: number;
  suspicious_download_count: number;
  data_export_count: number;
  privilege_escalation_count: number;
  device_change_count: number;
  night_activity_count: number;
  error_rate: number;
  anomalous_event_count: number;
  unique_sessions: number;
  unique_devices: number;
  average_response_time_ms: number;
}

interface PatientFecDetail {
  patient_id: string;
  display_name: string;
  fec_score: number;
  authentication_component: number;
  request_access_component: number;
  record_exposure_component: number;
  endpoint_anomaly_component: number;
  data_movement_component: number;
  device_anomaly_component: number;
  time_anomaly_component: number;
  general_anomaly_component: number;
}

interface CommandCenterProps {
  incidents?: any[];
  onSelectIncident?: (id: string) => void;
  activityLogs?: any[];
}

export const CommandCenter: React.FC<CommandCenterProps> = () => {
  const [detections, setDetections] = useState<PatientDetection[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  // Tab / Filter options: 'active' (High & Critical) or 'all' (All 30 patients)
  const [filterMode, setFilterMode] = useState<'active' | 'all'>('active');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const rowsPerPage = 10;
  
  // Drawer state
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [selectedDetection, setSelectedDetection] = useState<PatientDetection | null>(null);
  const [patientFeatures, setPatientFeatures] = useState<PatientFeatureData | null>(null);
  const [patientFec, setPatientFec] = useState<PatientFecDetail | null>(null);
  
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [fecExpanded, setFecExpanded] = useState<boolean>(false);
  const [featuresExpanded, setFeaturesExpanded] = useState<boolean>(false);
  const [infoExpanded, setInfoExpanded] = useState<boolean>(false);

  const fetchDetections = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/detection/patients');
      if (!res.ok) {
        throw new Error('Failed to retrieve security intelligence');
      }
      const data = await res.json();
      setDetections(data);
    } catch (err: any) {
      setError(err.message || 'Detection intelligence temporarily unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetections();
  }, []);

  const handlePatientSelect = async (patientId: string) => {
    setSelectedPatientId(patientId);
    setFecExpanded(false);
    setFeaturesExpanded(false);
    
    const detectionObj = detections.find(d => d.patient_id === patientId) || null;
    setSelectedDetection(detectionObj);
    
    if (!detectionObj) return;

    setLoadingDetail(true);
    try {
      const [featRes, fecRes] = await Promise.all([
        fetch(`/api/v1/features/patients/${patientId}`),
        fetch(`/api/v1/fec/patients/${patientId}`)
      ]);
      
      if (featRes.ok) {
        const featData = await featRes.json();
        setPatientFeatures(featData);
      } else {
        setPatientFeatures(null);
      }
      
      if (fecRes.ok) {
        const fecData = await fecRes.json();
        setPatientFec(fecData);
      } else {
        setPatientFec(null);
      }
    } catch (err) {
      console.error('Failed to load patient context details', err);
      setPatientFeatures(null);
      setPatientFec(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeDrawer = () => {
    setSelectedPatientId(null);
    setSelectedDetection(null);
    setPatientFeatures(null);
    setPatientFec(null);
  };

  // Compute counts
  const monitoredCount = detections.length;
  const normalStatusCount = detections.filter(d => d.detection_status === 'NORMAL').length;
  const lowConcernCount = detections.filter(d => d.detection_status === 'LOW CONCERN').length;
  const highConcernCount = detections.filter(d => d.detection_status === 'HIGH CONCERN').length;
  const criticalCount = detections.filter(d => d.detection_status === 'CRITICAL').length;
  
  // Filtered rows for table
  const filteredDetections = detections.filter(d => {
    if (filterMode === 'active') {
      return d.detection_status === 'HIGH CONCERN' || d.detection_status === 'CRITICAL';
    }
    return true; // show all 30
  });

  // Pagination calculations
  const totalRows = filteredDetections.length;
  const totalPages = Math.ceil(totalRows / rowsPerPage) || 1;
  
  // Adjust current page if it overflows after filter toggle
  const activePage = Math.min(currentPage, totalPages);
  const startIndex = (activePage - 1) * rowsPerPage;
  const paginatedDetections = filteredDetections.slice(startIndex, startIndex + rowsPerPage);

  const getStatusBadgeVariant = (status: string): 'high' | 'medium' | 'low' => {
    switch (status) {
      case 'CRITICAL': return 'high';
      case 'HIGH CONCERN': return 'medium';
      case 'LOW CONCERN': return 'low';
      default: return 'low';
    }
  };

  const getStatusColorClass = (status: string) => {
    switch (status) {
      case 'CRITICAL': return 'text-rose-500 font-bold';
      case 'HIGH CONCERN': return 'text-amber-500 font-bold';
      case 'LOW CONCERN': return 'text-sky-500 font-semibold';
      default: return 'text-slate-400';
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-3 font-sans text-slate-200">
        <RefreshCw className="w-6 h-6 text-indigo-500 animate-spin" />
        <p className="text-xs text-slate-400 font-medium">Loading detection intelligence...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-6 space-y-4 font-sans max-w-md mx-auto text-center text-slate-200">
        <AlertTriangle className="w-10 h-10 text-rose-500" />
        <h2 className="text-sm font-bold text-slate-200">Detection intelligence temporarily unavailable.</h2>
        <p className="text-xs text-slate-400">{error}</p>
        <button
          onClick={fetchDetections}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>RETRY</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full p-4 sm:p-8 space-y-6 max-w-7xl mx-auto font-sans text-slate-200">
      
      {/* 3. Compact Header */}
      <div className="h-auto md:h-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <h1 className="text-lg font-black tracking-tight text-white font-mono uppercase">
            COMMAND CENTRE
          </h1>
          <p className="text-[11px] text-slate-400 font-sans mt-0.5">
            Healthcare security monitoring and behavioural threat detection.
          </p>
        </div>

        <div className="flex items-center gap-4 text-[10px] font-mono text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span className="font-bold text-emerald-400">● DETECTION ENGINE OPERATIONAL</span>
          </div>
          <div className="h-3 w-px bg-white/10"></div>
          <span className="font-bold text-indigo-400">30 PATIENTS MONITORED</span>
        </div>
      </div>

      {/* 4. Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827]/50 border border-white/5 rounded-lg p-3 flex flex-col justify-between shadow">
          <span className="text-[9px] font-mono text-slate-400 uppercase tracking-wider">Patients Monitored</span>
          <span className="text-xl font-black font-mono text-white mt-1">{monitoredCount}</span>
        </div>
        <div className="bg-[#111827]/50 border border-white/5 rounded-lg p-3 flex flex-col justify-between shadow">
          <span className="text-[9px] font-mono text-slate-400 uppercase tracking-wider">Normal</span>
          <span className="text-xl font-black font-mono text-emerald-400 mt-1">{normalStatusCount + lowConcernCount}</span>
        </div>
        <div className="bg-[#111827]/50 border border-white/5 rounded-lg p-3 flex flex-col justify-between shadow">
          <span className="text-[9px] font-mono text-slate-400 uppercase tracking-wider">High Concern</span>
          <span className="text-xl font-black font-mono text-amber-500 mt-1">{highConcernCount}</span>
        </div>
        <div className="bg-[#111827]/50 border border-white/5 rounded-lg p-3 flex flex-col justify-between shadow">
          <span className="text-[9px] font-mono text-slate-400 uppercase tracking-wider">Critical</span>
          <span className="text-xl font-black font-mono text-rose-500 mt-1">{criticalCount}</span>
        </div>
      </div>

      {/* 5. Active Detections Full-Width Table */}
      <div className="bg-[#111827]/50 border border-white/5 rounded-xl p-5 space-y-4 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-black text-slate-200 text-xs font-mono uppercase tracking-wider">
              {filterMode === 'active' ? 'ACTIVE DETECTIONS' : 'ALL COHORT MONITORS'}
            </h2>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {filterMode === 'active' ? 'Patients requiring security investigation' : 'Complete patient database threat monitoring'}
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            {/* View Toggle */}
            <div className="bg-[#161b22] border border-white/5 rounded-lg p-0.5 flex text-[9px] font-mono font-bold">
              <button
                onClick={() => { setFilterMode('active'); setCurrentPage(1); }}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  filterMode === 'active' 
                    ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ACTIVE THREATS
              </button>
              <button
                onClick={() => { setFilterMode('all'); setCurrentPage(1); }}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  filterMode === 'all' 
                    ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ALL {monitoredCount} PATIENTS
              </button>
            </div>

            <button 
              onClick={fetchDetections}
              className="p-1.5 hover:bg-slate-800 border border-white/10 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              title="Refresh Telemetry Data"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Table Body */}
        {totalRows === 0 ? (
          <div className="text-slate-400 text-xs py-8 italic font-sans border border-white/5 rounded-xl text-center bg-[#161b22]/30">
            No active high-risk detections.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="border border-white/5 rounded-lg overflow-x-auto text-[11px]">
              <table className="w-full text-left border-collapse min-w-[700px] font-mono">
                <thead className="bg-[#161b22]/70 text-slate-400 text-[9px] border-b border-white/10 uppercase tracking-wider">
                  <tr>
                    <th className="p-3">PATIENT</th>
                    <th className="p-3">SCORE</th>
                    <th className="p-3">STATUS</th>
                    <th className="p-3">BEHAVIOUR</th>
                    <th className="p-3">EVIDENCE</th>
                    <th className="p-3">MODELS</th>
                    <th className="p-3 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {paginatedDetections.map((row) => (
                    <tr 
                      key={row.patient_id}
                      onClick={() => handlePatientSelect(row.patient_id)}
                      className={`hover:bg-[#1a2130]/40 cursor-pointer transition-colors ${
                        row.patient_id === selectedPatientId ? 'bg-[#1a2130]/60 border-l-2 border-indigo-500' : ''
                      }`}
                    >
                      <td className="p-2.5 font-black text-slate-200">{row.patient_id}</td>
                      <td className="p-2.5 font-bold text-slate-300">{row.detection_score}</td>
                      <td className="p-2.5">
                        <span className={getStatusColorClass(row.detection_status)}>
                          {row.detection_status}
                        </span>
                      </td>
                      <td className="p-2.5 text-indigo-300 font-semibold">{row.xgboost_predicted_class}</td>
                      <td className="p-2.5 text-slate-300">{row.evidence_strength}</td>
                      <td className="p-2.5 text-slate-400">
                        {row.model_agreement.count}/2
                      </td>
                      <td className="p-2.5 text-right">
                        <button className="text-indigo-400 hover:text-indigo-300 text-[10px] font-sans font-bold flex items-center justify-end gap-0.5 cursor-pointer ml-auto">
                          Details <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between text-[10px] font-mono border-t border-white/5 pt-3">
                <span className="text-slate-400">
                  Showing {startIndex + 1}–{Math.min(startIndex + rowsPerPage, totalRows)} of {totalRows} records
                </span>
                <div className="flex items-center gap-1">
                  <button
                    disabled={activePage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    className="px-2.5 py-1 rounded bg-[#161b22] border border-white/5 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    PREV
                  </button>
                  <span className="px-2 text-slate-400">
                    Page {activePage} of {totalPages}
                  </span>
                  <button
                    disabled={activePage === totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    className="px-2.5 py-1 rounded bg-[#161b22] border border-white/5 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    NEXT
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 14. ML Explanation collapsible section at the bottom */}
      <div className="border border-white/5 rounded-xl overflow-hidden bg-[#111827]/20">
        <button
          onClick={() => setInfoExpanded(!infoExpanded)}
          className="w-full p-4 flex items-center justify-between text-xs font-mono font-bold text-slate-400 hover:bg-white/5 cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-1.5 uppercase"><HelpCircle className="w-3.5 h-3.5 text-indigo-400" /> How Detection Works</span>
          {infoExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
        </button>
        {infoExpanded && (
          <div className="p-4 border-t border-white/5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-[11px] leading-relaxed">
            <div className="space-y-1">
              <div className="font-bold text-indigo-300 font-mono">One-Class SVM</div>
              <p className="text-slate-400">Detects deviations from learned normal behaviour.</p>
            </div>
            <div className="space-y-1">
              <div className="font-bold text-indigo-300 font-mono">Isolation Forest</div>
              <p className="text-slate-400">Identifies unusual behavioural patterns.</p>
            </div>
            <div className="space-y-1">
              <div className="font-bold text-indigo-300 font-mono">XGBoost</div>
              <p className="text-slate-400">Classifies observed behaviour.</p>
            </div>
            <div className="space-y-1">
              <div className="font-bold text-indigo-300 font-mono">FEC</div>
              <p className="text-slate-400">Provides the project's exposure score.</p>
            </div>
          </div>
        )}
      </div>

      {/* Small system information footer */}
      <div className="text-center font-mono text-[9px] text-slate-500 pt-4">
        HEALTH SHIELD X SECURE OPERATIONS CONSOLE v2.0.0 // DETERMINISTIC SECURITY PIPELINE
      </div>

      {/* 7. Patient Detail Drawer (360-420px overlay from right) */}
      <div className={`fixed inset-y-0 right-0 z-50 w-full sm:w-[400px] bg-[#0c101d] border-l border-white/10 shadow-2xl flex flex-col transition-transform duration-300 ${
        selectedPatientId ? 'translate-x-0' : 'translate-x-full'
      }`}>
        {selectedDetection && (
          <>
            {/* Header */}
            <div className="p-4 border-b border-white/10 bg-[#111625] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-black text-white font-mono">{selectedDetection.patient_id}</h2>
                  <Badge 
                    text={selectedDetection.detection_status} 
                    variant={getStatusBadgeVariant(selectedDetection.detection_status) as any} 
                  />
                </div>
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-mono mt-0.5">
                  {selectedDetection.detection_score} / 100
                </div>
              </div>
              <button 
                onClick={closeDrawer}
                className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              
              {/* Behaviour Classification */}
              <div className="space-y-1">
                <span className="text-[9px] font-mono text-slate-500 uppercase tracking-widest block">Behaviour Classification</span>
                <span className="text-sm font-bold font-mono text-indigo-300 uppercase block">{selectedDetection.xgboost_predicted_class}</span>
              </div>

              {/* 8. Model Evidence (Horizontal rows) */}
              <div className="space-y-2">
                <h3 className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">Detection Evidence</h3>
                <div className="space-y-1.5 text-[11px] font-mono">
                  
                  {/* FEC */}
                  <div className="bg-[#141521]/60 border border-white/5 px-3 py-2 rounded-lg flex items-center justify-between">
                    <span className="text-slate-400">FEC</span>
                    <span className="font-bold text-slate-200">{selectedDetection.fec_score}</span>
                  </div>

                  {/* One-Class SVM */}
                  <div className="bg-[#141521]/60 border border-white/5 px-3 py-2 rounded-lg flex items-center justify-between">
                    <span className="text-slate-400">ONE-CLASS SVM</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-200">{selectedDetection.ocsvm_anomaly_score}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                        selectedDetection.ocsvm_anomaly_score >= 50.0 
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}>
                        {selectedDetection.ocsvm_anomaly_score >= 50.0 ? 'ANOMALOUS' : 'NORMAL'}
                      </span>
                    </div>
                  </div>

                  {/* Isolation Forest */}
                  <div className="bg-[#141521]/60 border border-white/5 px-3 py-2 rounded-lg flex items-center justify-between">
                    <span className="text-slate-400">ISOLATION FOREST</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-200">{selectedDetection.isolation_forest_anomaly_score}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                        selectedDetection.isolation_forest_anomaly_score >= 50.0 
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}>
                        {selectedDetection.isolation_forest_anomaly_score >= 50.0 ? 'ANOMALOUS' : 'NORMAL'}
                      </span>
                    </div>
                  </div>

                  {/* XGBoost */}
                  <div className="bg-[#141521]/60 border border-white/5 px-3 py-2 rounded-lg flex items-center justify-between">
                    <span className="text-slate-400">XGBOOST</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-indigo-300 truncate max-w-[120px]">{selectedDetection.xgboost_predicted_class}</span>
                      <span className="text-slate-400 font-bold border-l border-white/10 pl-1.5">
                        {selectedDetection.xgboost_class_probabilities[selectedDetection.xgboost_predicted_class] || 0}%
                      </span>
                    </div>
                  </div>

                </div>
              </div>

              {/* 9. Model Agreement & 10. Evidence Strength Badges */}
              <div className="grid grid-cols-2 gap-3 text-center font-mono">
                <div className="bg-[#141521]/60 border border-white/5 p-2 rounded-lg">
                  <div className="text-[8px] text-slate-500 uppercase">ANOMALY DETECTOR AGREEMENT</div>
                  <div className="text-sm font-black text-slate-200 mt-0.5">
                    {selectedDetection.model_agreement.count} / 2
                  </div>
                  <div className="text-[9px] text-indigo-400 font-bold mt-0.5">
                    {selectedDetection.model_agreement.anomaly_detectors}
                  </div>
                </div>

                <div className="bg-[#141521]/60 border border-white/5 p-2 rounded-lg flex flex-col justify-center items-center">
                  <div className="text-[8px] text-slate-500 uppercase mb-0.5">EVIDENCE STRENGTH</div>
                  <Badge 
                    text={selectedDetection.evidence_strength} 
                    variant={selectedDetection.evidence_strength === 'STRONG' ? 'high' : selectedDetection.evidence_strength === 'MODERATE' ? 'medium' : 'low'} 
                  />
                </div>
              </div>

              {/* 11. Why Was This Flagged? */}
              <div className="space-y-2">
                <h3 className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">WHY WAS THIS FLAGGED?</h3>
                <div className="bg-[#141521]/40 border border-white/5 p-3 rounded-lg space-y-1.5">
                  {selectedDetection.detection_reasons.length === 0 ? (
                    <div className="text-slate-500 text-xs italic font-sans">No security deviation detected.</div>
                  ) : (
                    selectedDetection.detection_reasons.map((reason, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 text-xs font-sans">
                        <span className="text-emerald-500 font-bold font-mono">✓</span>
                        <span className="text-slate-300 leading-normal">{reason}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* 12. Behavioural Features Collapsible */}
              <div className="border border-white/10 rounded-lg overflow-hidden bg-[#141521]/30">
                <button
                  onClick={() => setFeaturesExpanded(!featuresExpanded)}
                  className="w-full p-3 flex items-center justify-between text-[10px] font-mono font-bold text-slate-300 hover:bg-white/5 cursor-pointer transition-colors uppercase"
                >
                  <span>BEHAVIOURAL CONTEXT</span>
                  {featuresExpanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
                </button>
                {featuresExpanded && (
                  <div className="p-3 border-t border-white/5 space-y-1.5 text-[10px] font-mono divide-y divide-white/5">
                    {loadingDetail ? (
                      <div className="text-slate-500 italic py-1">Loading context features...</div>
                    ) : patientFeatures ? (
                      <>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Failed Login Rate</span>
                          <span className="text-slate-200">{patientFeatures.failed_login_rate}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Request Rate</span>
                          <span className="text-slate-200">{patientFeatures.request_rate}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Records Accessed</span>
                          <span className="text-slate-200">{patientFeatures.total_records_accessed}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Unique Endpoints</span>
                          <span className="text-slate-200">{patientFeatures.unique_endpoints}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Night Activity</span>
                          <span className="text-slate-200">{patientFeatures.night_activity_count}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Data Export Count</span>
                          <span className="text-slate-200">{patientFeatures.data_export_count}</span>
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500 italic py-1">Features context temporarily unavailable.</div>
                    )}
                  </div>
                )}
              </div>

              {/* 13. FEC Breakdown Collapsible */}
              <div className="border border-white/10 rounded-lg overflow-hidden bg-[#141521]/30">
                <button
                  onClick={() => setFecExpanded(!fecExpanded)}
                  className="w-full p-3 flex items-center justify-between text-[10px] font-mono font-bold text-slate-300 hover:bg-white/5 cursor-pointer transition-colors uppercase"
                >
                  <span>FEC BREAKDOWN</span>
                  {fecExpanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
                </button>
                {fecExpanded && (
                  <div className="p-3 border-t border-white/5 space-y-1.5 text-[10px] font-mono divide-y divide-white/5">
                    {loadingDetail ? (
                      <div className="text-slate-500 italic py-1">Loading FEC component breakdown...</div>
                    ) : patientFec ? (
                      <>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Authentication</span>
                          <span className="text-slate-200">{patientFec.authentication_component}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Request / Access</span>
                          <span className="text-slate-200">{patientFec.request_access_component}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Record Exposure</span>
                          <span className="text-slate-200">{patientFec.record_exposure_component}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Endpoint Anomaly</span>
                          <span className="text-slate-200">{patientFec.endpoint_anomaly_component}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Data Movement</span>
                          <span className="text-slate-200">{patientFec.data_movement_component}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Device Anomaly</span>
                          <span className="text-slate-200">{patientFec.device_anomaly_component}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">Time Anomaly</span>
                          <span className="text-slate-200">{patientFec.time_anomaly_component}</span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="text-slate-500">General Anomaly</span>
                          <span className="text-slate-200">{patientFec.general_anomaly_component}</span>
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500 italic py-1">FEC details unavailable.</div>
                    )}
                  </div>
                )}
              </div>

            </div>
          </>
        )}
      </div>

      {/* Backdrop overlay for mobile screens */}
      {selectedPatientId && (
        <div 
          onClick={closeDrawer}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm sm:hidden"
        />
      )}

    </div>
  );
};
