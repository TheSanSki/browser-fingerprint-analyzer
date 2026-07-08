import { FingerprintComponent, AnalysisResult } from '../../types';
import { RawFingerprintData } from './scanner';

/**
 * Calculates a pseudo-entropy score for a string value based on distinct characters and length.
 * Bounded by a designated maxBits to match actual population distributions.
 */
export function calculatePseudoEntropy(value: string, maxBits: number): number {
  if (!value || value === 'Unknown' || value === 'restricted' || value === 'Server-side rendering') {
    return 0;
  }

  // Count unique characters
  const uniqueChars = new Set(value).size;
  const length = value.length;

  // logarithmic compression of length and character variations
  const rawEntropy = Math.log2(uniqueChars + 1) * Math.log2(length + 1);

  // Scale raw entropy to fit realistic boundaries
  const scaleFactor = 12.0; // average threshold
  const scaled = (rawEntropy / scaleFactor) * maxBits;

  // Clamp between 0.1 and maxBits, round to 2 decimal places
  const finalEntropy = Math.min(maxBits, Math.max(0.1, scaled));
  return Math.round(finalEntropy * 100) / 100;
}

/**
 * A fast, dependency-free 128-bit hashing algorithm (cyrb128 implementation)
 * yielding a 32-character hexadecimal token.
 */
export function hashFingerprint(str: string): string {
  let h1 = 1779033703;
  let h2 = 3024733165;
  let h3 = 336245433;
  let h4 = 50249325;

  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }

  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);

  const toHex = (num: number) => {
    return ('00000000' + (num >>> 0).toString(16)).slice(-8);
  };

  return toHex(h1) + toHex(h2) + toHex(h3) + toHex(h4);
}

// Meta specs defining max limits and mitigations for each signal component
const COMPONENT_SPECS: Record<
  keyof RawFingerprintData,
  { label: string; maxBits: number; mitigation: string }
> = {
  userAgent: {
    label: 'User Agent String',
    maxBits: 10.0,
    mitigation: 'Use standard, common user-agent profiles or modern browsers that reduce UA details.',
  },
  language: {
    label: 'Preferred System Language',
    maxBits: 3.5,
    mitigation: 'Set your browser preferred language to English (US) to blend in with the majority of web users.',
  },
  hardwareConcurrency: {
    label: 'CPU Cores (Hardware Concurrency)',
    maxBits: 2.5,
    mitigation: 'Use browsers like Brave or Tor that spoof this value (usually reporting 4 or 8).',
  },
  deviceMemory: {
    label: 'Device RAM Size',
    maxBits: 2.0,
    mitigation: 'Enable privacy modes; many modern browsers naturally clamp this value to standard sizes like 8 GB.',
  },
  screenResolution: {
    label: 'Screen Resolution & Color Depth',
    maxBits: 6.0,
    mitigation: 'Avoid running your browser in full-screen or maximize layout, or use standard desktop displays.',
  },
  timezone: {
    label: 'System Timezone',
    maxBits: 4.8,
    mitigation: 'Set your device timezone to UTC or route your traffic through a VPN / proxy that overrides the zone.',
  },
  canvasSignature: {
    label: 'Canvas Graphic Signature',
    maxBits: 12.0,
    mitigation: 'Utilize privacy browsers that add subtle pixel noise to block Canvas tracking, or use canvas blocker extensions.',
  },
};

/**
 * Process raw fingerprint scanner results into structured analysis metrics.
 */
export function analyzeFingerprint(raw: RawFingerprintData): AnalysisResult {
  const components: FingerprintComponent[] = [];
  let totalEntropy = 0;

  // Convert raw object fields into detailed FingerprintComponents
  (Object.keys(COMPONENT_SPECS) as Array<keyof RawFingerprintData>).forEach((key) => {
    const spec = COMPONENT_SPECS[key];
    const value = raw[key];
    const entropy = calculatePseudoEntropy(value, spec.maxBits);
    totalEntropy += entropy;

    // Calculate mock global frequency representing how unique this value is in the population.
    // Higher entropy values are much more unique, thus their frequency is lower.
    // Low entropy values are very common.
    let globalFrequency = 100 * Math.pow(2, -entropy);
    if (value === 'Unknown' || value === 'restricted' || value === 'Server-side rendering') {
      globalFrequency = 95.0; // highly generic placeholder
    } else {
      // Keep within realistic bounds [0.01%, 85.0%]
      globalFrequency = Math.min(85.0, Math.max(0.01, globalFrequency));
    }
    
    // Round frequency to two decimal places
    globalFrequency = Math.round(globalFrequency * 100) / 100;

    components.push({
      key,
      label: spec.label,
      value,
      entropy,
      globalFrequency,
      mitigation: spec.mitigation,
    });
  });

  // Combine raw values to generate a unique fingerprint identifier
  const combinedValues = components.map((c) => `${c.key}:${c.value}`).join('|');
  const fingerprintHash = hashFingerprint(combinedValues);

  // Total Max Entropy sum is: 10 + 3.5 + 2.5 + 2.0 + 6.0 + 4.8 + 12 = 40.8 bits.
  // Anonymity index calculation based on total entropy.
  // More entropy means higher uniqueness, which means *lower* anonymity (anonymity score goes down as uniqueness goes up).
  // Formula: Score = 100 * (1 - (totalEntropy / 40.8)). Clamped.
  const maxTotalEntropy = 40.8;
  const anonymityFactor = Math.max(0, 1 - (totalEntropy / maxTotalEntropy));
  const anonymityScore = Math.round(anonymityFactor * 1000) / 10;

  // Determine risk level based on anonymity score:
  // Low Anonymity Score (i.e. High Entropy/Uniqueness) = Critical/High Tracking Risk.
  // High Anonymity Score (i.e. Low Entropy/Uniqueness) = Low Tracking Risk.
  let riskLevel: AnalysisResult['riskLevel'] = 'Low';
  if (anonymityScore < 20) {
    riskLevel = 'Critical';
  } else if (anonymityScore < 50) {
    riskLevel = 'High';
  } else if (anonymityScore < 80) {
    riskLevel = 'Medium';
  }

  return {
    fingerprintHash,
    totalEntropy: Math.round(totalEntropy * 100) / 100,
    anonymityScore,
    riskLevel,
    components,
  };
}
