// Results page functionality

let sessionId = null;
let resultsData = null;
let currentTestFile = null;

// Initialize page
document.addEventListener('DOMContentLoaded', async () => {
    sessionId = sessionStorage.getItem(STORAGE_KEYS.SESSION_ID);
    
    if (!sessionId) {
        window.location.href = 'index.html';
        return;
    }
    
    document.getElementById('sessionIdDisplay').textContent = `ID: ${sessionId}`;
    
    // Load results
    await loadResults();
});

// Load results from API
async function loadResults() {
    try {
        resultsData = await api.getResults(sessionId);
        displayResults(resultsData);
    } catch (error) {
        console.error('Failed to load results:', error);
        alert('Failed to load results: ' + error.message);
    }
}

// Display results
function displayResults(data) {
    // Update title
    const testCount = data.testResults?.total || 0;
    const passed = data.testResults?.passed || 0;
    document.getElementById('resultsTitle').textContent = 
        `Test Suite Ready - ${passed} of ${testCount} Tests Passing`;
    
    // Update metrics
    document.getElementById('testsCount').textContent = `${testCount} Tests`;
    
    const coverage = data.testResults?.coverage?.lines?.percentage || 0;
    document.getElementById('coveragePercent').textContent = `${Math.round(coverage)}% Coverage`;
    
    const fixes = data.fixResults?.totalFixes || 0;
    document.getElementById('autoFixesCount').textContent = `${fixes} Auto-Fixes`;
    
    // Display test files
    displayTestFiles(data.generatedTests || []);
    
    // Display coverage details
    displayCoverageDetails(data.testResults?.coverage);
    
    // Display fix iterations
    displayFixIterations(data.fixResults?.iterations || []);
}

// Display test files list
function displayTestFiles(tests) {
    const list = document.getElementById('testFilesList');
    list.innerHTML = '';
    
    if (tests.length === 0) {
        list.innerHTML = '<p class="text-sm text-on-surface-variant p-md">No test files generated</p>';
        return;
    }
    
    tests.forEach((test, index) => {
        const button = document.createElement('button');
        button.className = 'w-full flex items-center gap-md p-sm rounded-lg hover:bg-white/5 text-on-surface-variant text-left transition-colors';
        if (index === 0) {
            button.classList.add('bg-primary/10', 'border', 'border-primary/20', 'text-on-surface');
        }
        
        const icon = getFileIcon(test.filePath);
        button.innerHTML = `
            <span class="material-symbols-outlined text-[18px]">${icon}</span>
            <span class="text-sm truncate">${test.fileName || test.filePath}</span>
        `;
        
        button.onclick = () => selectTestFile(test, button);
        list.appendChild(button);
    });
    
    // Select first file by default
    if (tests.length > 0) {
        selectTestFile(tests[0], list.firstChild);
    }
}

// Select test file
function selectTestFile(test, button) {
    // Update button styles
    document.querySelectorAll('#testFilesList button').forEach(btn => {
        btn.classList.remove('bg-primary/10', 'border', 'border-primary/20', 'text-on-surface');
        btn.classList.add('text-on-surface-variant');
    });
    button.classList.remove('text-on-surface-variant');
    button.classList.add('bg-primary/10', 'border', 'border-primary/20', 'text-on-surface');
    
    // Display file content
    currentTestFile = test;
    document.getElementById('currentFileName').textContent = test.fileName || test.filePath;
    
    const codeDisplay = document.getElementById('codeDisplay');
    codeDisplay.innerHTML = `<pre><code>${escapeHtml(test.content || test.code || '// No content available')}</code></pre>`;
}

// Get file icon based on extension
function getFileIcon(filePath) {
    if (!filePath) return 'description';
    if (filePath.endsWith('.js') || filePath.endsWith('.jsx')) return 'javascript';
    if (filePath.endsWith('.ts') || filePath.endsWith('.tsx')) return 'code';
    if (filePath.endsWith('.py')) return 'code';
    return 'description';
}

// Display coverage details
function displayCoverageDetails(coverage) {
    const container = document.getElementById('coverageDetails');
    
    if (!coverage) {
        container.innerHTML = '<p class="text-on-surface-variant">No coverage data available</p>';
        return;
    }
    
    const metrics = [
        { label: 'Lines', data: coverage.lines },
        { label: 'Statements', data: coverage.statements },
        { label: 'Functions', data: coverage.functions },
        { label: 'Branches', data: coverage.branches }
    ];
    
    container.innerHTML = metrics.map(metric => {
        if (!metric.data) return '';
        const percent = metric.data.percentage || 0;
        return `
            <div class="bg-surface/40 rounded-lg p-lg">
                <div class="flex justify-between items-center mb-md">
                    <span class="text-lg font-semibold">${metric.label}</span>
                    <span class="text-2xl font-bold text-primary">${Math.round(percent)}%</span>
                </div>
                <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-primary-container to-inverse-primary transition-all" style="width: ${percent}%"></div>
                </div>
                <div class="flex justify-between text-sm text-on-surface-variant mt-sm">
                    <span>Covered: ${metric.data.covered || 0}</span>
                    <span>Total: ${metric.data.total || 0}</span>
                </div>
            </div>
        `;
    }).join('');

    renderCoverageChart(coverage);
}

let coverageChartInstance = null;

function renderCoverageChart(coverage) {
    const ctx = document.getElementById('coverageChart');
    if (!ctx) return;
    
    if (coverageChartInstance) {
        coverageChartInstance.destroy();
    }
    
    const data = [
        coverage.lines?.percentage || 0,
        coverage.statements?.percentage || 0,
        coverage.functions?.percentage || 0,
        coverage.branches?.percentage || 0
    ];
    
    coverageChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Lines', 'Statements', 'Functions', 'Branches'],
            datasets: [{
                data: data,
                backgroundColor: [
                    'rgba(207, 188, 255, 0.8)', // Primary
                    'rgba(167, 243, 208, 0.8)', // Emerald
                    'rgba(231, 195, 101, 0.8)', // Tertiary
                    'rgba(255, 180, 171, 0.8)'  // Error/Reddish
                ],
                borderColor: 'rgba(20, 18, 24, 1)', // Surface color
                borderWidth: 2,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#e6e0e9', padding: 20, font: { family: 'Inter', size: 14 } }
                }
            },
            cutout: '70%',
            animation: {
                animateScale: true,
                animateRotate: true,
                duration: 2000,
                easing: 'easeOutQuart'
            }
        }
    });
}

// Display fix iterations
function displayFixIterations(iterations) {
    const container = document.getElementById('fixIterations');
    
    if (iterations.length === 0) {
        container.innerHTML = '<p class="text-on-surface-variant">No auto-fix iterations performed</p>';
        return;
    }
    
    container.innerHTML = iterations.map(iter => `
        <div class="bg-surface/40 rounded-lg p-lg border border-white/5">
            <div class="flex items-center justify-between mb-md">
                <h4 class="text-xl font-semibold flex items-center gap-sm">
                    <span class="material-symbols-outlined text-tertiary">auto_fix_high</span>
                    Iteration ${iter.iteration}
                </h4>
                <span class="text-sm text-on-surface-variant">${new Date(iter.timestamp).toLocaleTimeString()}</span>
            </div>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-md mb-md">
                <div>
                    <p class="text-xs text-on-surface-variant mb-xs">Failures Before</p>
                    <p class="text-2xl font-bold text-red-400">${iter.failuresBefore}</p>
                </div>
                <div>
                    <p class="text-xs text-on-surface-variant mb-xs">Failures After</p>
                    <p class="text-2xl font-bold ${iter.failuresAfter === 0 ? 'text-emerald-400' : 'text-yellow-400'}">${iter.failuresAfter}</p>
                </div>
                <div>
                    <p class="text-xs text-on-surface-variant mb-xs">Fixes Applied</p>
                    <p class="text-2xl font-bold text-tertiary">${iter.fixesApplied}</p>
                </div>
                <div>
                    <p class="text-xs text-on-surface-variant mb-xs">Coverage</p>
                    <p class="text-2xl font-bold text-primary">${Math.round(iter.coverageAfter || 0)}%</p>
                </div>
            </div>
            ${iter.fixes && iter.fixes.length > 0 ? `
                <details class="mt-md">
                    <summary class="cursor-pointer text-sm text-primary hover:text-primary-container">View ${iter.fixes.length} fixes</summary>
                    <div class="mt-md space-y-sm">
                        ${iter.fixes.map(fix => `
                            <div class="bg-surface/60 rounded p-sm text-xs">
                                <p class="font-mono text-on-surface-variant">${escapeHtml(fix.testName || 'Unknown test')}</p>
                                <p class="text-emerald-400 mt-xs">✓ Fixed</p>
                            </div>
                        `).join('')}
                    </div>
                </details>
            ` : ''}
        </div>
    `).join('');
}

// Switch tabs
function switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('text-primary', 'border-primary');
        btn.classList.add('text-on-surface-variant', 'border-transparent');
    });
    document.getElementById(`tab-${tabName}`).classList.remove('text-on-surface-variant', 'border-transparent');
    document.getElementById(`tab-${tabName}`).classList.add('text-primary', 'border-primary');
    
    // Show/hide content
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.add('hidden');
    });
    document.getElementById(`content-${tabName}`).classList.remove('hidden');
}

// Copy code
function copyCode() {
    if (!currentTestFile) return;
    
    const code = currentTestFile.content || currentTestFile.code || '';
    navigator.clipboard.writeText(code).then(() => {
        alert('Code copied to clipboard!');
    });
}

// Copy CI config
function copyCIConfig() {
    const config = document.getElementById('ciConfig').textContent;
    navigator.clipboard.writeText(config).then(() => {
        alert('CI configuration copied to clipboard!');
    });
}

// Export tests
async function exportTests() {
    try {
        await api.exportTests(sessionId, 'zip');
        alert('Tests exported successfully!');
    } catch (error) {
        alert('Export failed: ' + error.message);
    }
}

// Export artifacts (including Bob usage report)
async function exportArtifacts() {
    try {
        await api.exportReport(sessionId);
        alert('Report exported successfully!');
    } catch (error) {
        alert('Export failed: ' + error.message);
    }
}

// Escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Made with Bob
