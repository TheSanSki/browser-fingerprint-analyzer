(function() {
    'use strict';

    /**
     * Calculates logarithmic pseudo-entropy bits based on string variations and lengths.
     */
    function calculatePseudoEntropy(value, maxBits) {
        if (!value || value === 'Unknown' || value === 'restricted' || value === 'unsupported') {
            return 0;
        }

        const uniqueChars = new Set(value).size;
        const length = value.length;

        // Compression calculation
        const rawEntropy = Math.log2(uniqueChars + 1) * Math.log2(length + 1);
        const scaleFactor = 12.0;
        const scaled = (rawEntropy / scaleFactor) * maxBits;

        const finalEntropy = Math.min(maxBits, Math.max(0.1, scaled));
        return Math.round(finalEntropy * 100) / 100;
    }

    /**
     * 128-bit FNV-like cyrb128 string hasher returning a 32-character hexadecimal token.
     */
    function hashFingerprint(str) {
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

        const toHex = (num) => ('00000000' + (num >>> 0).toString(16)).slice(-8);
        return toHex(h1) + toHex(h2) + toHex(h3) + toHex(h4);
    }

    const COMPONENT_SPECS = {
        userAgent: {
            label: 'User Agent String',
            maxBits: 10.0,
            mitigation: 'Use standard, common user-agent profiles or modern browsers that reduce UA details.'
        },
        language: {
            label: 'Preferred System Language',
            maxBits: 3.5,
            mitigation: 'Set your browser preferred language to English (US) to blend in with the majority of web users.'
        },
        hardwareConcurrency: {
            label: 'CPU Cores (Hardware Concurrency)',
            maxBits: 2.5,
            mitigation: 'Use browsers like Brave or Tor that spoof this value (usually reporting 4 or 8).'
        },
        deviceMemory: {
            label: 'Device RAM Size',
            maxBits: 2.0,
            mitigation: 'Enable privacy modes; many modern browsers naturally clamp this value to standard sizes like 8 GB.'
        },
        screenResolution: {
            label: 'Screen Resolution & Color Depth',
            maxBits: 6.0,
            mitigation: 'Avoid running your browser in full-screen or maximize layout, or use standard desktop displays.'
        },
        timezone: {
            label: 'System Timezone',
            maxBits: 4.8,
            mitigation: 'Set your device timezone to UTC or route your traffic through a VPN / proxy that overrides the zone.'
        },
        canvasSignature: {
            label: 'Canvas Graphic Signature',
            maxBits: 12.0,
            mitigation: 'Utilize privacy browsers that add subtle pixel noise to block Canvas tracking, or use canvas blocker extensions.'
        }
    };

    function analyzeFingerprint(raw) {
        const components = [];
        let totalEntropy = 0;

        Object.keys(COMPONENT_SPECS).forEach((key) => {
            const spec = COMPONENT_SPECS[key];
            const value = raw[key] || 'Unknown';
            const entropy = calculatePseudoEntropy(value, spec.maxBits);
            totalEntropy += entropy;

            let globalFrequency = 100 * Math.pow(2, -entropy);
            if (value === 'Unknown' || value === 'restricted' || value === 'unsupported') {
                globalFrequency = 95.0;
            } else {
                globalFrequency = Math.min(85.0, Math.max(0.01, globalFrequency));
            }
            globalFrequency = Math.round(globalFrequency * 100) / 100;

            components.push({
                key,
                label: spec.label,
                value,
                entropy,
                globalFrequency,
                mitigation: spec.mitigation
            });
        });

        const combinedValues = components.map((c) => `${c.key}:${c.value}`).join('|');
        const fingerprintHash = hashFingerprint(combinedValues);

        const maxTotalEntropy = 40.8;
        const anonymityFactor = Math.max(0, 1 - (totalEntropy / maxTotalEntropy));
        const anonymityScore = Math.round(anonymityFactor * 1000) / 10;

        let riskLevel = 'Low';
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
            components
        };
    }

    // Expose engine to global scope
    window.EntropyEngine = {
        calculatePseudoEntropy,
        hashFingerprint,
        analyzeFingerprint,
        COMPONENT_SPECS
    };
})();
