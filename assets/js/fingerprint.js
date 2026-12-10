(function() {
    'use strict';

    /**
     * Renders text and visual artifacts to an offscreen canvas.
     * Extracts a base64 Data URL string.
     */
    function getCanvasSignature() {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = 240;
            canvas.height = 60;
            const ctx = canvas.getContext('2d');
            if (!ctx) return 'unsupported';

            // Base Background
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Translucent overlapping graphics for anti-aliasing variations
            ctx.fillStyle = 'rgba(99, 102, 241, 0.45)';
            ctx.beginPath();
            ctx.arc(40, 30, 24, 0, Math.PI * 2, true);
            ctx.fill();

            ctx.fillStyle = 'rgba(236, 72, 153, 0.35)';
            ctx.beginPath();
            ctx.arc(65, 32, 18, 0, Math.PI * 2, true);
            ctx.fill();

            ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)';
            ctx.lineWidth = 2;
            ctx.strokeRect(95, 10, 130, 40);

            // Complex system texts with fallback fonts
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#f8fafc';
            ctx.font = '13px "Courier New", Courier, monospace';
            ctx.fillText('PROBE_SIGN: ⬡ 128', 105, 26);

            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 11px "Inter", "Helvetica Neue", sans-serif';
            ctx.fillText('FingerprintLab 🔬', 105, 42);

            // Diagonal lines across canvas
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
            ctx.beginPath();
            ctx.moveTo(5, 52);
            ctx.lineTo(235, 8);
            ctx.stroke();

            // Hash the rendered pixels so the UI shows a short, comparable
            // signature instead of a multi-kilobyte data URL.
            const dataUrl = canvas.toDataURL();
            return window.EntropyEngine ? window.EntropyEngine.hashFingerprint(dataUrl) : dataUrl;
        } catch (e) {
            return 'restricted';
        }
    }

    /**
     * Gathers environment attributes using standard client APIs safely.
     */
    function scanBrowser() {
        const nav = navigator;
        
        const userAgent = nav.userAgent || 'Unknown';
        const language = nav.language || nav.userLanguage || 'Unknown';
        const hardwareConcurrency = nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : 'Unknown';
        const deviceMemory = nav.deviceMemory ? `${nav.deviceMemory} GB` : 'Unknown';
        
        let screenResolution = 'Unknown';
        if (window.screen) {
            screenResolution = `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`;
        }
        
        let timezone = 'Unknown';
        try {
            timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        } catch (e) {
            // Ignore error
        }

        const canvasSignature = getCanvasSignature();

        return {
            userAgent,
            language,
            hardwareConcurrency,
            deviceMemory,
            screenResolution,
            timezone,
            canvasSignature
        };
    }

    // Expose scanner to global scope
    window.FingerprintScanner = {
        scanBrowser,
        getCanvasSignature
    };
})();
