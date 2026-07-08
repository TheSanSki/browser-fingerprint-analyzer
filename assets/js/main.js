(function() {
    'use strict';

    /**
     * Launch probe scanner, calculate score/entropy metrics, and trigger UI render.
     */
    function runScanner() {
        if (!window.FingerprintScanner || !window.EntropyEngine || !window.FingerprintUI) {
            console.error('Core modules not loaded.');
            return;
        }

        window.FingerprintUI.triggerScan(() => {
            const raw = window.FingerprintScanner.scanBrowser();
            const analysis = window.EntropyEngine.analyzeFingerprint(raw);
            
            // Set global tracking variable
            window.AppController.currentResult = analysis;

            // Display results
            window.FingerprintUI.displayResults(analysis);
        });
    }

    /**
     * Bind button clicks and events.
     */
    function bindEvents() {
        const copyBtn = document.getElementById('copyHashBtn');
        if (copyBtn && window.FingerprintExport) {
            copyBtn.addEventListener('click', window.FingerprintExport.copyHash);
        }

        const exportJsonBtn = document.getElementById('exportJsonBtn');
        if (exportJsonBtn && window.FingerprintExport) {
            exportJsonBtn.addEventListener('click', window.FingerprintExport.exportJSON);
        }

        const exportPngBtn = document.getElementById('exportPngBtn');
        if (exportPngBtn && window.FingerprintExport) {
            exportPngBtn.addEventListener('click', window.FingerprintExport.saveAsImage);
        }

        const reanalyzeBtn = document.getElementById('reanalyzeBtn');
        if (reanalyzeBtn) {
            reanalyzeBtn.addEventListener('click', runScanner);
        }
    }

    /**
     * Bootstrap the entire analyzer page setup.
     */
    function init() {
        bindEvents();
        if (window.FingerprintUI) {
            window.FingerprintUI.setupFilterListeners();
        }
        runScanner();
    }

    // Initialize application when browser window is fully ready
    window.addEventListener('DOMContentLoaded', init);

    // Global application namespace
    window.AppController = {
        currentResult: null,
        runScanner,
        init
    };
})();
