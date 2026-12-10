(function() {
    'use strict';

    let barChartInstance = null;
    let radarChartInstance = null;

    /**
     * Clear and delete any existing active Chart.js structures to prevent memory leaks and re-draw errors.
     */
    function destroyCharts() {
        if (barChartInstance) {
            barChartInstance.destroy();
            barChartInstance = null;
        }
        if (radarChartInstance) {
            radarChartInstance.destroy();
            radarChartInstance = null;
        }
    }

    /**
     * Initialize Bar and Radar graphs representing component bits strength.
     */
    function renderCharts(components) {
        // Chart.js loads from a CDN; if it is blocked, keep the rest of the page working.
        if (typeof window.Chart === 'undefined') {
            console.warn('Chart.js not available, skipping charts.');
            return;
        }
        destroyCharts();

        const labels = components.map(c => c.label);
        const dataValues = components.map(c => c.entropy);

        // Render Bar Graph
        const barCtx = document.getElementById('barChart');
        if (barCtx) {
            barChartInstance = new Chart(barCtx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Identifying bits',
                        data: dataValues,
                        backgroundColor: 'rgba(99, 102, 241, 0.55)', // Indigo-500 trans
                        borderColor: '#6366f1',                      // Indigo-500
                        borderWidth: 1.5,
                        borderRadius: 6,
                        barPercentage: 0.6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: '#0f172a',
                            titleColor: '#f8fafc',
                            bodyColor: '#e2e8f0',
                            borderColor: '#334155',
                            borderWidth: 1
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(255, 255, 255, 0.05)' },
                            ticks: { color: '#64748b', font: { family: 'monospace' } }
                        },
                        x: {
                            grid: { display: false },
                            ticks: { color: '#94a3b8', font: { size: 10 } }
                        }
                    }
                }
            });
        }

        // Render Radar Graph
        const radarCtx = document.getElementById('radarChart');
        if (radarCtx) {
            radarChartInstance = new Chart(radarCtx, {
                type: 'radar',
                data: {
                    labels: labels,
                    datasets: [{
                        data: dataValues,
                        backgroundColor: 'rgba(56, 189, 248, 0.15)', // Sky-400 trans
                        borderColor: '#38bdf8',                      // Sky-400
                        borderWidth: 1.5,
                        pointBackgroundColor: '#38bdf8',
                        pointBorderColor: '#020617',
                        pointHoverRadius: 5
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: '#0f172a',
                            titleColor: '#f8fafc',
                            bodyColor: '#e2e8f0'
                        }
                    },
                    scales: {
                        r: {
                            angleLines: { color: 'rgba(255, 255, 255, 0.06)' },
                            grid: { color: 'rgba(255, 255, 255, 0.06)' },
                            pointLabels: { color: '#94a3b8', font: { size: 9 } },
                            ticks: { display: false },
                            suggestedMin: 0,
                            suggestedMax: 10
                        }
                    }
                }
            });
        }
    }

    // Expose charting module
    window.FingerprintCharts = {
        renderCharts,
        destroyCharts
    };
})();
