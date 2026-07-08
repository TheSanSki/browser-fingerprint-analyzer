export interface FingerprintComponent {
  key: string;
  label: string;
  value: string;
  entropy: number;
  globalFrequency: number; // Percentage, e.g. 0.01%
  mitigation: string;
}

export interface AnalysisResult {
  fingerprintHash: string;
  totalEntropy: number;
  anonymityScore: number; // Percentage, e.g. 99.4%
  riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
  components: FingerprintComponent[];
}
