import type {
  MedicalDevice, DeviceTelemetryHistoryPoint, DeviceTimelineEvent,
  AttackType, AttackIntensity, DecoyAsset, DeceptionTriggerResult,
  JudgeWowData
} from '../types';

const API_BASE = '/api/v1';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error(`API call failed: ${res.statusText}`);
  }
  return res.json();
}

export const api = {
  // Live Medical Devices API
  getDevices: (): Promise<MedicalDevice[]> => 
    fetchJson<MedicalDevice[]>(`${API_BASE}/devices`),

  getDevice: (id: string): Promise<MedicalDevice> => 
    fetchJson<MedicalDevice>(`${API_BASE}/devices/${id}`),

  getDeviceTelemetryHistory: (id: string): Promise<DeviceTelemetryHistoryPoint[]> => 
    fetchJson<DeviceTelemetryHistoryPoint[]>(`${API_BASE}/devices/${id}/telemetry-history`),

  getDeviceTimeline: (id: string): Promise<DeviceTimelineEvent[]> => 
    fetchJson<DeviceTimelineEvent[]>(`${API_BASE}/devices/${id}/timeline`),

  startDeviceAttack: (id: string, attackType: AttackType, intensity: AttackIntensity = 'Medium'): Promise<any> =>
    fetchJson<any>(`${API_BASE}/devices/${id}/attack/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attack_type: attackType, intensity })
    }),

  stopDeviceAttack: (id: string): Promise<any> =>
    fetchJson<any>(`${API_BASE}/devices/${id}/attack/stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }),

  quarantineDevice: (id: string, reason: string = 'SOC Operator initiated quarantine'): Promise<any> =>
    fetchJson<any>(`${API_BASE}/devices/${id}/quarantine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    }),

  unquarantineDevice: (id: string): Promise<any> =>
    fetchJson<any>(`${API_BASE}/devices/${id}/unquarantine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }),

  // Deception API
  getDecoys: (viewMode: string = 'defender'): Promise<DecoyAsset[]> =>
    fetchJson<DecoyAsset[]>(`${API_BASE}/deception/decoys?view_mode=${viewMode}`),

  triggerDecoy: (decoyId: string, sourceAsset: string = 'Staff-PC-07', incidentId: string = 'HSX-042'): Promise<DeceptionTriggerResult> =>
    fetchJson<DeceptionTriggerResult>(`${API_BASE}/deception/trigger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decoy_id: decoyId, source_asset: sourceAsset, incident_id: incidentId })
    }),

  // Judge-Wow Story Mode API
  getJudgeWowData: (incidentId: string = 'HSX-042'): Promise<JudgeWowData> =>
    fetchJson<JudgeWowData>(`${API_BASE}/judge-wow/${incidentId}`),

  submitInvestigatorHypothesis: (incidentId: string, hypothesisId: string, userNotes: string = ''): Promise<any> =>
    fetchJson<any>(`${API_BASE}/incidents/${incidentId}/investigator-analysis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hypothesis_id: hypothesisId, user_notes: userNotes })
    }),

  simulateContainment: (incidentId: string, actionType: string, targetAsset: string): Promise<any> =>
    fetchJson<any>(`${API_BASE}/incidents/${incidentId}/simulate-containment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action_type: actionType, target_asset: targetAsset })
    })
};
