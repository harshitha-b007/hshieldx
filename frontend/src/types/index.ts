export type DeviceStatus = 'SECURE' | 'MONITORING' | 'SUSPICIOUS' | 'HIGH RISK' | 'CRITICAL' | 'ISOLATED';
export type AttackType = 'BRUTE_FORCE' | 'RECONNAISSANCE' | 'PRIVILEGE_ABUSE' | 'SUSPICIOUS_DATA_ACCESS' | 'DATA_EXFILTRATION';
export type AttackIntensity = 'Low' | 'Medium' | 'High';

export interface DeviceTelemetry15D {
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

export interface RawDeviceTelemetry {
  device_id: string;
  timestamp: string;
  source_ip: string;
  destination_ip: string;
  request_count: number;
  failed_login_count: number;
  records_accessed: number;
  unique_endpoints: number;
  endpoint_discovery_count: number;
  suspicious_download_count: number;
  data_export_count: number;
  privilege_escalation_count: number;
  device_change_count: number;
  night_activity_count: number;
  error_count: number;
  anomalous_event_count: number;
  unique_sessions: number;
  unique_devices: number;
  average_response_time_ms: number;
  is_attack_event?: boolean;
  attack_type?: string | null;
}

export interface MedicalDevice {
  device_id: string;
  device_name: string;
  device_type: string;
  ip_address: string;
  vlan: string;
  location?: string;
  status: DeviceStatus;
  risk_score: number;
  threat_class: string;
  fec_score: number;
  ocsvm_score: number;
  iforest_score: number;
  xgboost_score: number;
  class_probabilities?: Record<string, number>;
  model_agreement: string;
  evidence_strength: 'LOW' | 'MODERATE' | 'STRONG';
  detection_reasons: string[];
  is_under_attack?: boolean;
  active_attack_type?: AttackType | null;
  attack_intensity?: AttackIntensity | null;
  is_quarantined?: boolean;
  quarantine_time?: string | null;
  quarantine_reason?: string | null;
  previous_risk?: number | null;
  features_15d?: DeviceTelemetry15D;
  raw_telemetry?: RawDeviceTelemetry;
  last_seen?: string;
}

export interface DeviceTelemetryHistoryPoint {
  timestamp: string;
  request_count: number;
  failed_login_count: number;
  records_accessed: number;
  data_export_count: number;
  suspicious_download_count: number;
  endpoint_discovery_count: number;
  privilege_escalation_count: number;
  error_count: number;
  average_response_time_ms: number;
  risk_score: number;
}

export interface DeviceTimelineEvent {
  id: number;
  device_id: string;
  timestamp: string;
  event_type: string;
  severity: 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  ml_attribution?: string;
}

export interface AttackSimulationPayload {
  attack_type: AttackType;
  intensity: AttackIntensity;
}

export interface QuarantinePayload {
  reason?: string;
}

export interface SOCNotification {
  id: string;
  type: 'CRITICAL' | 'AUTOMATED_RESPONSE' | 'FORENSIC_EVENT' | 'ATTACK_SIMULATION';
  timestamp: string;
  title: string;
  description: string;
}

export interface ActivityLog {
  id: number;
  timestamp: string;
  user: string;
  action: string;
  details: string;
}

export interface DecoyAsset {
  id: string;
  name: string;
  asset_type: string;
  department: string;
  is_decoy: boolean;
  clinical_criticality: string;
  risk_score: number;
  status: string;
  ip_address: string;
  interaction_count: number;
  last_interaction?: string | null;
}

export interface DeceptionTriggerResult {
  status?: string;
  event_id: string;
  incident_id?: string;
  timestamp: string;
  event_type?: string;
  source_asset?: string;
  target_decoy_id?: string;
  target_decoy_name?: string;
  severity?: string;
  malicious_confidence?: number;
  attack_stage?: string;
  evidence_signatures: string[];
  threat_diverted?: boolean;
  real_critical_assets_status?: string;
  decoy_asset_status?: string;
  alert_banner: {
    title: string;
    subtitle: string;
    confidence_badge: string;
    status?: string;
  };
}

export interface ThreatDnaMatch {
  target_incident: string;
  similarity_percent: number;
  pattern_summary: string;
}

export interface ThreatDnaBreakdown {
  credential_access: number;
  privilege_escalation: number;
  lateral_movement: number;
  database_access: number;
}

export interface ThreatDna {
  incident_id: string;
  signature_flow: string;
  dna_hash: string;
  similarity_match: ThreatDnaMatch;
  breakdown: ThreatDnaBreakdown;
}

export interface AttackReplayStep {
  timestamp: string;
  title: string;
  status: string;
  risk_score: number;
  source: string;
  icon: string;
  details: string;
}

export interface TimeMachineState {
  timestamp: string;
  known_evidence: string[];
  risk_score: number;
  risk_change: string;
  most_influential_evidence: string;
  confidence: number;
}

export interface InvisibleAttackDetection {
  alert_title: string;
  expected_sequence: string[];
  observed_sequence: string[];
  missing_event: string;
  risk_contribution: number;
  explanation: string;
}

export interface AttackPathTarget {
  target: string;
  probability: number;
  risk_level: string;
}

export interface AttackPathPrediction {
  current_source: string;
  label: string;
  targets: AttackPathTarget[];
}

export interface ClinicalServiceItem {
  service: string;
  impact_level: string;
  badge_color?: string;
}

export interface ClinicalServiceImpact {
  title: string;
  disclaimer: string;
  chain: string[];
  services: ClinicalServiceItem[];
}

export interface SecurityXray {
  asset_id: string;
  scan_title: string;
  dimensions: Record<string, number>;
  hidden_anomaly: {
    title: string;
    chain: string;
  };
}

export interface SecurityMemory {
  title: string;
  current_incident: string;
  similar_incidents: string[];
  behavioral_similarity: number;
  common_pattern: string;
  alert: string;
  summary: string;
}

export interface CourtroomParty {
  name: string;
  arguments: string[];
  threat_confidence?: number;
  legitimate_confidence?: number;
}

export interface SecurityCourtroom {
  title: string;
  prosecutor_ai: CourtroomParty;
  defender_ai: CourtroomParty;
  verdict: {
    assessment: string;
    recommendation: string;
    disclaimer: string;
  };
}

export interface InvestigatorOption {
  id: string;
  text: string;
  compatibility: number;
  is_correct: boolean;
}

export interface InvestigatorMode {
  title: string;
  incident_id: string;
  available_evidence: string[];
  question: string;
  options: InvestigatorOption[];
  investigation_result?: {
    supporting_evidence_count: number;
    contradicting_evidence_count: number;
    unknown_count: number;
  };
}

export interface CounterfactualOption {
  id: string;
  title: string;
  potential_reachable_assets: number;
  exposure_reduced: number;
  blast_radius: string;
  recommended?: boolean;
}

export interface Counterfactual {
  title: string;
  current_path: string[];
  options: CounterfactualOption[];
  containment_blast_radius?: {
    systems_affected: number;
    clinical_service_risk: string;
    action_button: string;
  };
}

export interface JudgeWowData {
  incident_id: string;
  threat_dna: ThreatDna;
  attack_replay_steps: AttackReplayStep[];
  time_machine_states: TimeMachineState[];
  invisible_attack_detection: InvisibleAttackDetection;
  attack_path_prediction: AttackPathPrediction;
  clinical_service_impact: ClinicalServiceImpact;
  security_xray: SecurityXray;
  security_memory: SecurityMemory;
  security_courtroom: SecurityCourtroom;
  investigator_mode: InvestigatorMode;
  counterfactual: Counterfactual;
}

export interface ClinicalActivity {
  activity: string;
  clinician: string;
  status: string;
  timestamp: string;
}

export interface RecordAccessLog {
  timestamp: string;
  user: string;
  action: string;
  status: string;
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: string;
  blood_group: string;
  dob: string;
  status: string;
  diagnosis: string;
  room: string;
  allergies: string[];
  medications: string[];
  doctor: string;
  department: string;
  admission_date: string;
  recent_clinical_activity: ClinicalActivity[];
  access_history?: RecordAccessLog[];
}

export interface AttackNodeData {
  id?: string;
  label: string;
  node_type: string;
  ip: string;
  risk_state: 'normal' | 'suspicious' | 'compromised' | 'verified';
  evidence_count: number;
  missing_evidence?: string;
  evidence_list?: string[];
  recommended_action?: string;
}

export interface FECDomainStatus {
  weight: number;
  available: boolean;
  required?: boolean;
}

export interface FECResult {
  fec_score?: number;
  overall_fec?: number;
  classification?: string;
  total_domains?: number;
  available_domains?: number;
  evidence_completeness_percentage?: number;
  deterministic_guarantee?: string;
  domain_status: Record<string, FECDomainStatus>;
  missing_evidence_domains?: string[];
  recommendation?: string;
}
