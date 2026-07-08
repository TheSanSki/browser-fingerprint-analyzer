(function() {
    'use strict';

    let currentResult = null;
    let activeFilter = 'all';

    // Steps configuration representing loading phase transitions
    const STEPS = ['Hardware', 'Graphics', 'Fonts', 'Network', 'Audio'];

    /**
     * Show loader, transition steps, and run analysis callback.
     */
    function triggerScan(callback) {
        const loadingEl = document.getElementById('loading');
        const resultsEl = document.getElementById('results');
        const stepEls = document.querySelectorAll('#loadingSteps .step');

        resultsEl.style.display = 'none';
        loadingEl.style.display = 'flex';

        // Clear all step statuses
        stepEls.forEach(el => {
            el.className = 'step';
        });

        let currentStepIdx = 0;

        function runStep() {
            if (currentStepIdx < stepEls.length) {
                // Set current active step
                stepEls.forEach((el, index) => {
                    if (index === currentStepIdx) {
                        el.className = 'step active';
                    } else if (index < currentStepIdx) {
                        el.className = 'step completed';
                    } else {
                        el.className = 'step';
                    }
                });

                currentStepIdx++;
                setTimeout(runStep, 450); // duration per step
            } else {
                // Set final step completed status
                stepEls.forEach(el => el.className = 'step completed');

                // Complete scan process
                setTimeout(() => {
                    loadingEl.style.display = 'none';
                    resultsEl.style.display = 'block';
                    if (callback) callback();
                }, 300);
            }
        }

        runStep();
    }

    /**
     * Helper to detect client browser name for the UI header summary.
     */
    function getBrowserName(userAgent) {
        const ua = userAgent.toLowerCase();
        if (ua.includes('firefox')) return 'Mozilla Firefox';
        if (ua.includes('chrome') && !ua.includes('chromium')) return 'Google Chrome';
        if (ua.includes('safari') && !ua.includes('chrome')) return 'Apple Safari';
        if (ua.includes('edge')) return 'Microsoft Edge';
        if (ua.includes('opera')) return 'Opera';
        return 'Chromium-Based Browser';
    }

    /**
     * Render data items into grid rows based on active entropy filtering.
     */
    function renderDetailsGrid() {
        const grid = document.getElementById('detailsGrid');
        if (!grid || !currentResult) return;

        // Clear grid contents
        grid.innerHTML = '';

        // Draw header row
        const headerRow = document.createElement('div');
        headerRow.className = 'grid-row-header';
        headerRow.innerHTML = `
            <div class="grid-cell">Signal Component</div>
            <div class="grid-cell">Raw Scan Value</div>
            <div class="grid-cell">Entropy Value</div>
            <div class="grid-cell">Recommended Mitigation</div>
        `;
        grid.appendChild(headerRow);

        // Filter components
        const filtered = currentResult.components.filter(c => {
            if (activeFilter === 'all') return true;
            if (activeFilter === 'high') return c.entropy >= 6.0;
            if (activeFilter === 'medium') return c.entropy >= 3.0 && c.entropy < 6.0;
            if (activeFilter === 'low') return c.entropy < 3.0;
            return true;
        });

        if (filtered.length === 0) {
            const emptyRow = document.createElement('div');
            emptyRow.style.padding = '32px';
            emptyRow.style.textAlign = 'center';
            emptyRow.style.color = '#64748b';
            emptyRow.style.fontFamily = 'monospace';
            emptyRow.style.fontSize = '12px';
            emptyRow.innerText = 'No signals matching selected filter level.';
            grid.appendChild(emptyRow);
            return;
        }

        filtered.forEach(comp => {
            const row = document.createElement('div');
            row.className = 'grid-row';

            const isHigh = comp.entropy >= 6.0;
            const isMedium = comp.entropy >= 3.0 && comp.entropy < 6.0;
            const barClass = isHigh ? 'high' : (isMedium ? 'medium' : 'low');

            row.innerHTML = `
                <div class="grid-cell label-cell">${comp.label}</div>
                <div class="grid-cell value-cell">${comp.value}</div>
                <div class="grid-cell entropy-cell">
                    <span class="entropy-number">${comp.entropy} <span style="font-size: 10px; color:#64748b; font-weight:normal;">bits</span></span>
                    <div class="entropy-bar-wrap">
                        <div class="entropy-bar ${barClass}" style="width: ${(comp.entropy / 12) * 100}%"></div>
                    </div>
                    <span class="frequency-label">Freq: ${comp.globalFrequency}%</span>
                </div>
                <div class="grid-cell mitigation-cell">${comp.mitigation}</div>
            `;
            grid.appendChild(row);
        });
    }

    /**
     * Bind filters click states and reload rows dynamically.
     */
    function setupFilterListeners() {
        const filterBtns = document.querySelectorAll('.filter-btn');
        filterBtns.forEach(btn => {
            btn.addEventListener('click', function() {
                filterBtns.forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                activeFilter = this.getAttribute('data-filter') || 'all';
                renderDetailsGrid();
            });
        });
    }

    /**
     * Map main result data to element structures.
     */
    function displayResults(analysis) {
        currentResult = analysis;

        // Metrics Banner
        document.getElementById('uniquenessScore').innerText = analysis.totalEntropy;
        document.getElementById('uniquenessPercent').innerText = `${analysis.anonymityScore}%`;
        
        const riskEl = document.getElementById('trackingRisk');
        riskEl.innerText = analysis.riskLevel;
        riskEl.className = `stat-value risk-badge ${analysis.riskLevel.toLowerCase()}`;

        // Verdict & Explanation Texts
        const verdictEl = document.getElementById('scoreVerdict');
        const descEl = document.getElementById('scoreDescription');

        if (analysis.riskLevel === 'Critical') {
            verdictEl.innerHTML = `Highly Identifiable <span style="color:#ef4444;">(Critical Exposure)</span>`;
            descEl.innerText = 'Your browser configuration is extremely unique. Advertisers and tracking scripts can effortlessly follow you across domains without cookies.';
        } else if (analysis.riskLevel === 'High') {
            verdictEl.innerHTML = `Unique Configuration <span style="color:#f97316;">(High Exposure)</span>`;
            descEl.innerText = 'Your browser carries high entropy signature cues. You stand out from the vast majority of web traffic, posing high tracking vulnerability.';
        } else if (analysis.riskLevel === 'Medium') {
            verdictEl.innerHTML = `Standard Profile <span style="color:#f59e0b;">(Medium Exposure)</span>`;
            descEl.innerText = 'Your signature contains moderate identifying variables. Standard mitigations will help you blend in further.';
        } else {
            verdictEl.innerHTML = `Common Configuration <span style="color:#10b981;">(Low Exposure)</span>`;
            descEl.innerText = 'Your browser configuration blends in perfectly with the general public. Cross-site canvas fingerprint trackers will struggle to isolate you.';
        }

        // Summary details
        document.getElementById('totalComponents').innerText = analysis.components.length;
        
        const rawUA = analysis.components.find(c => c.key === 'userAgent')?.value || '';
        document.getElementById('browserName').innerText = getBrowserName(rawUA);

        // Identity Hash Code
        document.getElementById('fingerprintHash').innerText = analysis.fingerprintHash;

        // Render detailed signals grid
        renderDetailsGrid();

        // Render visual Chart.js grids
        if (window.FingerprintCharts) {
            window.FingerprintCharts.renderCharts(analysis.components);
        }
    }

    // Expose UI interfaces
    window.FingerprintUI = {
        triggerScan,
        displayResults,
        setupFilterListeners
    };
})();
