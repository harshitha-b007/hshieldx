import React, { useState, useEffect } from 'react';
import { RefreshCw, Search, ShieldAlert, Shield, X, SlidersHorizontal } from 'lucide-react';

interface PatientFEC {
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
  fec_version: string;
  calculated_at: string;
}

interface PatientFECDetail extends PatientFEC {
  primary_diagnosis: string;
  components: Record<string, number>;
  top_contributors: string[];
  explanations: string[];
}

interface FECValidationResult {
  valid: boolean;
  patients: number;
  invalid_scores: number;
  missing_components: number;
  weight_total: number;
  status_text: string;
}

type ExposureFilter = 'ALL' | 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export const FecView: React.FC = () => {
  const [fecRecords, setFecRecords] = useState<PatientFEC[]>([]);
  const [validation, setValidation] = useState<FECValidationResult | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [exposureFilter, setExposureFilter] = useState<ExposureFilter>('ALL');
  const [loading, setLoading] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [selectedPatientDetail, setSelectedPatientDetail] = useState<PatientFECDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch all FEC records and trigger validation/recalculation check on startup
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const fecRes = await fetch('/api/v1/fec/patients');
      if (!fecRes.ok) throw new Error('Failed to fetch patient FEC records');
      const fecData = await fecRes.json();

      // Sort patients naturally by numeric ID
      const sortedData = [...fecData].sort((a, b) => {
        const numA = parseInt(a.patient_id.replace(/\D/g, '')) || 0;
        const numB = parseInt(b.patient_id.replace(/\D/g, '')) || 0;
        return numA - numB;
      });
      setFecRecords(sortedData);

      // Fetch validation results
      const valRes = await fetch('/api/v1/fec/recalculate', { method: 'POST' });
      if (valRes.ok) {
        const valData = await valRes.json();
        setValidation(valData);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load FEC exposure records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Fetch detail for selected patient
  useEffect(() => {
    if (!selectedPatientId) {
      setSelectedPatientDetail(null);
      return;
    }

    const fetchDetail = async () => {
      setLoadingDetail(true);
      try {
        const res = await fetch(`/api/v1/fec/patients/${selectedPatientId}`);
        if (res.ok) {
          const data = await res.json();
          setSelectedPatientDetail(data);
        }
      } catch (err) {
        console.error('Error loading patient FEC details:', err);
      } finally {
        setLoadingDetail(false);
      }
    };

    fetchDetail();
  }, [selectedPatientId]);

  const handleRecalculate = async () => {
    setRecalculating(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/fec/recalculate', { method: 'POST' });
      if (!res.ok) throw new Error('Recalculation failed');
      const valData = await res.json();
      setValidation(valData);

      const fecRes = await fetch('/api/v1/fec/patients');
      if (fecRes.ok) {
        const fecData = await fecRes.json();
        const sortedData = [...fecData].sort((a, b) => {
          const numA = parseInt(a.patient_id.replace(/\D/g, '')) || 0;
          const numB = parseInt(b.patient_id.replace(/\D/g, '')) || 0;
          return numA - numB;
        });
        setFecRecords(sortedData);
      }

      // If a patient is selected, refresh detail too
      if (selectedPatientId) {
        const detailRes = await fetch(`/api/v1/fec/patients/${selectedPatientId}`);
        if (detailRes.ok) {
          const detailData = await detailRes.json();
          setSelectedPatientDetail(detailData);
        }
      }
    } catch (err: any) {
      setError('Unable to recalculate FEC exposure records.');
    } finally {
      setRecalculating(false);
    }
  };

  // Helper to categorize exposure level based on project-defined display bands
  const getExposureBand = (score: number): ExposureFilter => {
    if (score < 25.0) return 'LOW';
    if (score < 50.0) return 'MODERATE';
    if (score < 75.0) return 'HIGH';
    return 'CRITICAL';
  };

  // Helper for exposure badge styling
  const getExposureBadge = (score: number) => {
    if (score < 25.0) {
      return {
        label: 'LOW EXPOSURE',
        className: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/35'
      };
    } else if (score < 50.0) {
      return {
        label: 'MODERATE EXPOSURE',
        className: 'bg-amber-500/10 text-amber-400 border-amber-500/35'
      };
    } else if (score < 75.0) {
      return {
        label: 'HIGH EXPOSURE',
        className: 'bg-orange-500/10 text-orange-400 border-orange-500/35'
      };
    } else {
      return {
        label: 'CRITICAL EXPOSURE',
        className: 'bg-rose-500/10 text-rose-400 border-rose-500/35'
      };
    }
  };

  // Helper to determine the top contributor dynamically for table view
  const getTopContributorName = (rec: PatientFEC) => {
    const comps = [
      { name: 'Record Exposure', score: rec.record_exposure_component },
      { name: 'Endpoint Anomaly', score: rec.endpoint_anomaly_component },
      { name: 'Data Movement', score: rec.data_movement_component },
      { name: 'Authentication', score: rec.authentication_component },
      { name: 'Request/Access', score: rec.request_access_component },
      { name: 'Device Anomaly', score: rec.device_anomaly_component },
      { name: 'Time Anomaly', score: rec.time_anomaly_component },
      { name: 'General Anomaly', score: rec.general_anomaly_component }
    ];
    comps.sort((a, b) => b.score - a.score);
    return comps[0].name;
  };

  // Apply search & band filters
  const filteredRecords = fecRecords.filter((f) => {
    const matchesSearch =
      f.patient_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.display_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesBand = exposureFilter === 'ALL' || getExposureBand(f.fec_score) === exposureFilter;
    return matchesSearch && matchesBand;
  });

  // Calculate dynamic stats
  const scoredCount = fecRecords.length;
  const avgFec = scoredCount > 0 ? (fecRecords.reduce((acc, curr) => acc + curr.fec_score, 0) / scoredCount) : 0;
  const highestFec = scoredCount > 0 ? Math.max(...fecRecords.map(f => f.fec_score)) : 0;
  const lowestFec = scoredCount > 0 ? Math.min(...fecRecords.map(f => f.fec_score)) : 0;

  if (loading && fecRecords.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-400 font-mono text-sm space-y-3">
        <RefreshCw className="w-6 h-6 animate-spin text-cyan-500" />
        <span>Loading Feature Exposure Composite (FEC) records...</span>
      </div>
    );
  }

  if (error && fecRecords.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-rose-400 font-mono text-sm space-y-2 p-4 text-center">
        <ShieldAlert className="w-8 h-8 text-rose-500 mb-2" />
        <span className="font-bold">Unable to load FEC Engine data.</span>
        <p className="text-xs text-slate-500 max-w-md">Please ensure the backend server is running and the database models are up to date.</p>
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
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-white/5 pb-5">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-widest font-semibold mb-1.5">
            <Shield className="w-3.5 h-3.5 text-cyan-500" />
            <span>FEC ENGINE</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-100 font-mono tracking-tight">
            Feature Exposure Composite
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Transparent exposure scoring derived from behavioural activity.
          </p>
        </div>

        {/* Header Configuration Block */}
        <div className="flex items-center gap-6 font-mono text-xs text-slate-400 bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 shrink-0">
          <div>
            <span className="text-[10px] text-slate-500 uppercase block tracking-wider">FEC Version</span>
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
            title="Recalculate FEC scores for all patients"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin' : ''}`} />
            <span>{recalculating ? 'RECALCULATING' : 'RECALCULATE'}</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#0e131f]/75 border border-white/5 rounded-xl p-4 flex flex-col justify-between shadow-sm">
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block mb-1">Patients Scored</span>
          <span className="text-2xl font-extrabold text-slate-100 font-mono">{scoredCount}</span>
        </div>
        <div className="bg-[#0e131f]/75 border border-white/5 rounded-xl p-4 flex flex-col justify-between shadow-sm">
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block mb-1">Average FEC</span>
          <span className="text-2xl font-extrabold text-cyan-400 font-mono">{avgFec.toFixed(1)}</span>
        </div>
        <div className="bg-[#0e131f]/75 border border-white/5 rounded-xl p-4 flex flex-col justify-between shadow-sm">
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block mb-1">Highest FEC</span>
          <span className="text-2xl font-extrabold text-rose-400/90 font-mono">{highestFec.toFixed(1)}</span>
        </div>
        <div className="bg-[#0e131f]/75 border border-white/5 rounded-xl p-4 flex flex-col justify-between shadow-sm">
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block mb-1">Lowest FEC</span>
          <span className="text-2xl font-extrabold text-emerald-400 font-mono">{lowestFec.toFixed(1)}</span>
        </div>
      </div>

      {/* Validation status banner */}
      {validation && (
        <div className={`border rounded-xl p-3.5 flex items-center justify-between text-xs font-mono select-none shadow-sm ${
          validation.valid 
            ? 'bg-emerald-950/15 border-emerald-900/40 text-emerald-400' 
            : 'bg-rose-950/15 border-rose-900/40 text-rose-400'
        }`}>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
            <span className="font-bold">{validation.status_text}</span>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-slate-400 text-[10px]">
            <span>Patients Scored: {validation.patients}</span>
            <span>Invalid Scores: {validation.invalid_scores}</span>
            <span>Missing Components: {validation.missing_components}</span>
            <span>Weight Total: {Math.round(validation.weight_total * 100)}%</span>
          </div>
        </div>
      )}

      {/* Search & Band Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#0a0d14]/40 border border-white/5 p-3 rounded-xl shadow-sm">
        {/* Search */}
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search patient by ID or name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-[#0e131f] border border-white/5 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 transition-all font-mono"
          />
        </div>

        {/* Exposure Filter */}
        <div className="flex items-center gap-2 font-mono text-[10px]">
          <span className="text-slate-500 flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3" />
            <span>EXPOSURE BAND:</span>
          </span>
          <div className="flex rounded-lg bg-[#0e131f] p-0.5 border border-white/5">
            {(['ALL', 'LOW', 'MODERATE', 'HIGH', 'CRITICAL'] as ExposureFilter[]).map((filter) => (
              <button
                key={filter}
                onClick={() => setExposureFilter(filter)}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer font-bold select-none ${
                  exposureFilter === filter
                    ? 'bg-slate-800 text-slate-200 shadow-sm'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Layout Content wrapper */}
      <div className="relative flex flex-col lg:flex-row gap-6 items-start">
        {/* Main FEC Table */}
        <div className="flex-1 w-full bg-[#090d16] border border-white/5 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-xs select-none">
              <thead>
                <tr className="bg-[#0e131f]/75 border-b border-white/5 text-slate-500 font-bold uppercase text-[9px] tracking-wider">
                  <th className="p-3 pl-4">Patient</th>
                  <th className="p-3 text-center">FEC Score</th>
                  <th className="p-3 text-center">Authentication</th>
                  <th className="p-3 text-center">Access</th>
                  <th className="p-3 text-center">Records</th>
                  <th className="p-3 text-center">Endpoints</th>
                  <th className="p-3 text-center">Data Movement</th>
                  <th className="p-3 text-left pl-6">Top Contributor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-400">
                {filteredRecords.map((f) => {
                  const isSelected = selectedPatientId === f.patient_id;
                  const badge = getExposureBadge(f.fec_score);
                  const topContributor = getTopContributorName(f);
                  return (
                    <tr
                      key={f.patient_id}
                      onClick={() => setSelectedPatientId(isSelected ? null : f.patient_id)}
                      className={`transition-colors cursor-pointer group ${
                        isSelected 
                          ? 'bg-cyan-500/5 text-slate-200 border-l-2 border-cyan-500' 
                          : 'hover:bg-slate-800/15'
                      }`}
                    >
                      <td className="p-3 pl-4">
                        <div className="font-bold text-slate-300 group-hover:text-slate-100">{f.patient_id}</div>
                        <div className="text-[10px] text-slate-500 font-sans">{f.display_name}</div>
                      </td>
                      <td className="p-3 text-center">
                        <div className="font-extrabold text-slate-100 text-sm mb-1">{f.fec_score.toFixed(1)}</div>
                        <span className={`px-2 py-0.5 rounded text-[8px] font-bold border ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="p-3 text-center font-semibold text-slate-300">{f.authentication_component.toFixed(1)}</td>
                      <td className="p-3 text-center font-semibold text-slate-300">{f.request_access_component.toFixed(1)}</td>
                      <td className="p-3 text-center font-semibold text-slate-300">{f.record_exposure_component.toFixed(1)}</td>
                      <td className="p-3 text-center font-semibold text-slate-300">{f.endpoint_anomaly_component.toFixed(1)}</td>
                      <td className="p-3 text-center font-semibold text-slate-300">{f.data_movement_component.toFixed(1)}</td>
                      <td className="p-3 text-left pl-6">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700/60 text-slate-300 font-semibold text-[10px]">
                          {topContributor}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-500 font-mono">
                      No exposure data matches active filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* FEC Detail Drawer */}
        {selectedPatientId && (
          <div className="w-full lg:w-96 shrink-0 bg-[#090d16] border border-white/5 rounded-xl shadow-2xl flex flex-col font-mono sticky top-4 max-h-[85vh] overflow-hidden">
            {/* Drawer Header */}
            <div className="p-4 border-b border-white/5 flex items-center justify-between bg-[#0e131f]/40">
              <div>
                <h3 className="font-extrabold text-slate-200 text-sm">{selectedPatientId}</h3>
                <span className="text-[9px] text-slate-500 uppercase tracking-wider block">FEC Exposure Breakdown</span>
              </div>
              <button
                onClick={() => setSelectedPatientId(null)}
                className="text-slate-500 hover:text-slate-300 p-1.5 rounded-lg bg-[#0e131f] border border-white/5 cursor-pointer transition-colors"
                title="Close drawer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="p-8 flex flex-col items-center justify-center text-slate-500 text-xs space-y-2">
                <RefreshCw className="w-4 h-4 animate-spin text-cyan-500" />
                <span>Fetching explanations...</span>
              </div>
            ) : selectedPatientDetail ? (
              <div className="p-4 overflow-y-auto space-y-5 text-[11px] divide-y divide-white/5 max-h-[75vh]">
                {/* Profile Meta */}
                <div className="space-y-1.5 pt-0">
                  <div className="flex justify-between py-0.5 text-slate-500">
                    <span>Patient Name</span>
                    <span className="text-slate-300 font-bold font-sans">{selectedPatientDetail.display_name}</span>
                  </div>
                  <div className="flex justify-between py-0.5 text-slate-500">
                    <span>Diagnosis</span>
                    <span className="text-slate-300 font-bold font-sans text-right max-w-[200px] truncate" title={selectedPatientDetail.primary_diagnosis}>
                      {selectedPatientDetail.primary_diagnosis}
                    </span>
                  </div>
                  <div className="flex justify-between py-0.5 text-slate-500">
                    <span>FEC Score</span>
                    <span className="text-cyan-400 font-extrabold text-sm">{selectedPatientDetail.fec_score.toFixed(1)} / 100</span>
                  </div>
                  <div className="flex justify-between py-0.5 text-slate-500">
                    <span>Version</span>
                    <span className="text-slate-400">{selectedPatientDetail.fec_version}</span>
                  </div>
                </div>

                {/* Component Breakdown */}
                <div className="space-y-2.5 pt-3">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">COMPONENT BREAKDOWN</span>
                  <div className="space-y-1.5">
                    {Object.entries(selectedPatientDetail.components).map(([name, score]) => (
                      <div key={name} className="flex justify-between py-1 text-slate-400 border-b border-white/5 pb-1">
                        <span>{name}</span>
                        <span className="text-slate-200 font-bold">{score.toFixed(1)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top Contributors */}
                <div className="space-y-2 pt-3">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">TOP CONTRIBUTORS</span>
                  <ol className="space-y-1.5 text-slate-300 list-decimal pl-4 font-bold">
                    {selectedPatientDetail.top_contributors.map((c) => (
                      <li key={c} className="text-slate-200 py-0.5">
                        <div className="flex justify-between">
                          <span>{c}</span>
                          <span className="text-cyan-400">{selectedPatientDetail.components[c].toFixed(1)}</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Explanation WHY */}
                <div className="space-y-2.5 pt-3">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">WHY?</span>
                  {selectedPatientDetail.explanations.length > 0 ? (
                    <ul className="space-y-2 text-slate-300 list-disc pl-4 font-mono font-semibold text-[10px]">
                      {selectedPatientDetail.explanations.map((exp, idx) => (
                        <li key={idx} className="text-slate-200">{exp}</li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-slate-500 italic block">No anomalous features detected in top components.</span>
                  )}
                </div>

                {/* Disclosure Disclaimer */}
                <div className="pt-4 text-[9px] text-slate-500 italic leading-relaxed space-y-1.5 border-t border-white/5 pb-2">
                  <p>
                    * Prototype exposure bands. These are project-defined display bands and should not be interpreted as medical classifications or attack probabilities.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 text-center text-slate-500 text-xs italic">
                Failed to load profile explanation.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
