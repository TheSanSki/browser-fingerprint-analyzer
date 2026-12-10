(function() {
    'use strict';

    const UNAVAILABLE = new Set(['Unknown', 'restricted', 'unsupported']);

    /**
     * Identifying information (bits) a component contributes.
     *
     * We can't measure how rare *your* value is without a population
     * database, so each component is scored with a reference value: the
     * average Shannon entropy of that attribute across a population of
     * browsers. Where a peer-reviewed measurement exists it is cited in
     * COMPONENT_SPECS[key].source; otherwise the value is the author's
     * estimate and marked as such. A component the browser hides or blocks
     * contributes 0 bits.
     */
    function estimateEntropy(key, value) {
        const spec = COMPONENT_SPECS[key];
        if (!spec || !value || UNAVAILABLE.has(value)) {
            return 0;
        }
        return spec.referenceBits;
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

    // Sources: values marked with `source` come from the cited study.
    // `source: null` means no published per-attribute figure was used and the
    // number is the author's estimate. See docs/how-it-works.md.
    const EKS = 'Eckersley, "How Unique Is Your Web Browser?", PETS 2010 (470,161 browsers)';

    const COMPONENT_SPECS = {
        userAgent: {
            label: 'User Agent String',
            referenceBits: 10.0,
            source: EKS,
            mitigation: 'Use a mainstream, up-to-date browser so your UA matches many others, or one that reduces UA detail.'
        },
        language: {
            label: 'Preferred System Language',
            referenceBits: 3.5,
            source: null,
            mitigation: 'Using the most common language setting for your region helps you blend in.'
        },
        hardwareConcurrency: {
            label: 'CPU Cores (Hardware Concurrency)',
            referenceBits: 2.5,
            source: null,
            mitigation: 'Use browsers like Brave or Tor that report a standard value.'
        },
        deviceMemory: {
            label: 'Device RAM Size',
            referenceBits: 2.0,
            source: null,
            mitigation: 'Chromium already rounds this to a few buckets; Firefox and Safari do not expose it at all.'
        },
        screenResolution: {
            label: 'Screen Resolution & Color Depth',
            referenceBits: 4.83,
            source: EKS,
            mitigation: 'Common display sizes blend in; Tor Browser letterboxes the window to standard sizes.'
        },
        timezone: {
            label: 'System Timezone',
            referenceBits: 3.04,
            source: EKS,
            mitigation: 'Tor Browser reports UTC; otherwise your timezone is shared with everyone in your region.'
        },
        canvasSignature: {
            label: 'Canvas Rendering Hash',
            referenceBits: 8.0,
            source: null,
            mitigation: 'Browsers like Brave add per-site noise to canvas output; Tor Browser blocks canvas reads by default.'
        }
    };

    function analyzeFingerprint(raw) {
        const components = [];
        let totalEntropy = 0;

        Object.keys(COMPONENT_SPECS).forEach((key) => {
            const spec = COMPONENT_SPECS[key];
            const value = raw[key] || 'Unknown';
            const entropy = estimateEntropy(key, value);
            totalEntropy += entropy;

            // A typical value of an attribute with H bits is shared by about
            // 1 in 2^H browsers. Hidden attributes are shared by everyone.
            const sharedByOneIn = Math.max(1, Math.round(Math.pow(2, entropy)));

            components.push({
                key,
                label: spec.label,
                value,
                entropy,
                sharedByOneIn,
                source: spec.source,
                mitigation: spec.mitigation
            });
        });

        const combinedValues = components.map((c) => `${c.key}:${c.value}`).join('|');
        const fingerprintHash = hashFingerprint(combinedValues);

        // Summing assumes the attributes are independent. They aren't (UA
        // and screen size correlate, for example), so the total is an upper
        // bound on the real identifying information.
        const maxTotalEntropy = Object.values(COMPONENT_SPECS).reduce((sum, s) => sum + s.referenceBits, 0);
        const anonymityFactor = Math.max(0, 1 - (totalEntropy / maxTotalEntropy));
        const anonymityScore = Math.round(anonymityFactor * 1000) / 10;

        // Risk bands are the author's choice, anchored on two reference points:
        // ~33 bits is enough to single out one person on Earth (2^33 ≈ 8.6e9),
        // and Eckersley (2010) found fingerprints carrying at least 18.1 bits
        // made 83.6% of browsers in his sample unique.
        let riskLevel = 'Low';
        if (totalEntropy >= 25) {
            riskLevel = 'Critical';
        } else if (totalEntropy >= 15) {
            riskLevel = 'High';
        } else if (totalEntropy >= 8) {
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
        estimateEntropy,
        hashFingerprint,
        analyzeFingerprint,
        COMPONENT_SPECS
    };
})();
