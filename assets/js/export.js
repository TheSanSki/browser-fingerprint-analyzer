(function() {
    'use strict';

    /**
     * Copy 128-bit hash string to clipboard.
     */
    function copyHash() {
        const hashEl = document.getElementById('fingerprintHash');
        if (!hashEl) return;

        const hash = hashEl.innerText;
        navigator.clipboard.writeText(hash).then(() => {
            const btn = document.getElementById('copyHashBtn');
            if (!btn) return;

            btn.classList.add('copied');
            const svgContent = btn.innerHTML;
            btn.innerHTML = '✓'; // check mark
            
            setTimeout(() => {
                btn.classList.remove('copied');
                btn.innerHTML = svgContent;
            }, 1800);
        });
    }

    /**
     * Export raw results to JSON file.
     */
    function exportJSON() {
        if (!window.AppController || !window.AppController.currentResult) return;
        
        const result = window.AppController.currentResult;
        const jsonString = JSON.stringify(result, null, 2);
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(jsonString);
        
        const anchor = document.createElement('a');
        anchor.setAttribute("href", dataStr);
        anchor.setAttribute("download", `browser_fingerprint_${result.fingerprintHash.slice(0, 8)}.json`);
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
    }

    /**
     * Draw styled certificate card on dynamic canvas and trigger download as PNG.
     */
    function saveAsImage() {
        if (!window.AppController || !window.AppController.currentResult) return;
        const result = window.AppController.currentResult;

        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 360;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Draw slate dark backgrounds
        const gradient = ctx.createLinearGradient(0, 0, 600, 360);
        gradient.addColorStop(0, '#0f172a');
        gradient.addColorStop(1, '#020617');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 600, 360);

        // Indigo frame border
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.4)';
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, 580, 340);

        // Header Title
        ctx.fillStyle = '#818cf8';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText('⬡ FINGERPRINTLAB IDENTITY CERTIFICATE', 40, 52);

        ctx.fillStyle = '#64748b';
        ctx.font = '10px monospace';
        ctx.fillText('CONFIDENTIAL LOCAL SCAN PRIVACY SIGNATURE', 40, 74);

        // Horizontal line rule
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(40, 94);
        ctx.lineTo(560, 94);
        ctx.stroke();

        // Fingerprint values
        ctx.fillStyle = '#f1f5f9';
        ctx.font = '13px monospace';
        ctx.fillText('UNIQUE IDENTITY HASH:', 40, 130);
        
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 15px monospace';
        ctx.fillText(result.fingerprintHash, 40, 155);

        // Metrics Labels
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px sans-serif';
        ctx.fillText('TOTAL ENTROPY', 40, 205);
        ctx.fillText('ANONYMITY INDEX', 220, 205);
        ctx.fillText('TRACKING RISK', 400, 205);

        // Metrics values
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(`${result.totalEntropy} bits`, 40, 238);
        ctx.fillText(`${result.anonymityScore}%`, 220, 238);

        // Color badge for risk level
        const riskColors = {
            Low: '#10b981',
            Medium: '#f59e0b',
            High: '#f97316',
            Critical: '#ef4444'
        };
        ctx.fillStyle = riskColors[result.riskLevel] || '#ffffff';
        ctx.fillText(result.riskLevel, 400, 238);

        // Footer details
        ctx.fillStyle = '#475569';
        ctx.font = '9px monospace';
        ctx.fillText(`Date generated: ${new Date().toLocaleDateString()} | Sandbox client-side analyzer`, 40, 296);
        ctx.fillText('Verification provided by FingerprintLab Local Scanner Engine.', 40, 312);

        // Download PNG Image
        const dataURL = canvas.toDataURL('image/png');
        const anchor = document.createElement('a');
        anchor.setAttribute("href", dataURL);
        anchor.setAttribute("download", `fingerprint_card_${result.fingerprintHash.slice(0, 8)}.png`);
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
    }

    // Expose export features
    window.FingerprintExport = {
        copyHash,
        exportJSON,
        saveAsImage
    };
})();
