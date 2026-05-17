// Progress page functionality

let sessionId = null;
let pollInterval = null;
let startTime = null;
let activityLog = [];

// Initialize page
document.addEventListener('DOMContentLoaded', () => {
    sessionId = sessionStorage.getItem(STORAGE_KEYS.SESSION_ID);
    
    if (!sessionId) {
        window.location.href = 'index.html';
        return;
    }
    
    document.getElementById('sessionId').textContent = `Session: ${sessionId}`;
    startTime = Date.now();
    
    // Start polling for updates
    startPolling();
    
    // Update elapsed time every second
    setInterval(updateElapsedTime, 1000);
});

// Start polling for status updates
function startPolling() {
    pollInterval = setInterval(async () => {
        try {
            const status = await api.getStatus(sessionId);
            updateUI(status);
            
            // Stop polling if completed or failed
            if (status.status === 'completed') {
                clearInterval(pollInterval);
                setTimeout(() => {
                    window.location.href = 'results.html';
                }, 2000);
            } else if (status.status === 'failed') {
                clearInterval(pollInterval);
                showError(status.error || 'Generation failed');
            }
        } catch (error) {
            console.error('Polling error:', error);
            addActivity('error', `Error: ${error.message}`);
        }
    }, 2000); // Poll every 2 seconds
}

// Update UI with status
function updateUI(status) {
    // Update progress
    const progress = status.progress || 0;
    document.getElementById('progressBar').style.width = `${progress}%`;
    document.getElementById('progressPercent').textContent = `${Math.round(progress)}%`;
    
    // Update phase
    const phaseInfo = getPhaseInfo(status.status);
    document.getElementById('currentPhase').textContent = phaseInfo.title;
    document.getElementById('phaseDescription').textContent = phaseInfo.description;
    
    // Update stats
    if (status.project) {
        document.getElementById('filesAnalyzed').textContent = status.project.fileCount || 0;
    }
    
    if (status.testResults) {
        document.getElementById('testsGenerated').textContent = status.testResults.total || 0;
    }
    
    if (status.fixResults) {
        document.getElementById('autoFixes').textContent = status.fixResults.totalFixes || 0;
    }
    
    if (status.bobUsage) {
        document.getElementById('bobCalls').textContent = status.bobUsage.totalCalls || 0;
    }
    
    // Add activity
    if (status.currentPhase && !activityLog.includes(status.currentPhase)) {
        addActivity('info', status.currentPhase);
        activityLog.push(status.currentPhase);
    }
    
    // Add fix iteration activities
    if (status.fixResults && status.fixResults.iterations) {
        status.fixResults.iterations.forEach((iter, index) => {
            const key = `iteration-${iter.iteration}`;
            if (!activityLog.includes(key)) {
                addActivity('fix', `Auto-fix iteration ${iter.iteration}: Fixed ${iter.fixesApplied} tests, ${iter.failuresAfter} failures remaining`);
                activityLog.push(key);
            }
        });
    }
}

// Get phase information
function getPhaseInfo(status) {
    const phases = {
        'initializing': {
            title: 'Initializing',
            description: 'Setting up test generation environment'
        },
        'parsing': {
            title: 'Parsing Project',
            description: 'Analyzing project structure and dependencies'
        },
        'analyzing': {
            title: 'Analyzing Code',
            description: 'IBM Bob AI is analyzing your codebase'
        },
        'generating': {
            title: 'Generating Tests',
            description: 'Creating comprehensive test suites with IBM Bob'
        },
        'executing': {
            title: 'Running Tests',
            description: 'Executing generated tests in sandbox'
        },
        'fixing': {
            title: 'Auto-Fixing Tests',
            description: 'IBM Bob AI is fixing failing tests automatically'
        },
        'completed': {
            title: 'Generation Complete!',
            description: 'All tests generated and passing'
        },
        'failed': {
            title: 'Generation Failed',
            description: 'An error occurred during generation'
        }
    };
    
    return phases[status] || phases['initializing'];
}

// Add activity to feed
function addActivity(type, message) {
    const feed = document.getElementById('activityFeed');
    const time = new Date().toLocaleTimeString();
    
    const icons = {
        'info': { icon: 'info', color: 'text-blue-400' },
        'success': { icon: 'check_circle', color: 'text-emerald-400' },
        'fix': { icon: 'auto_fix_high', color: 'text-tertiary' },
        'error': { icon: 'error', color: 'text-red-400' }
    };
    
    const config = icons[type] || icons['info'];
    
    const item = document.createElement('div');
    item.className = 'flex items-start gap-md p-md bg-surface/40 rounded-lg border border-white/5';
    item.innerHTML = `
        <span class="material-symbols-outlined ${config.color} text-[20px]">${config.icon}</span>
        <div class="flex-1">
            <p class="text-sm">${message}</p>
            <span class="text-xs text-on-surface-variant">${time}</span>
        </div>
    `;
    
    feed.insertBefore(item, feed.firstChild);
    
    // Keep only last 20 items
    while (feed.children.length > 20) {
        feed.removeChild(feed.lastChild);
    }
}

// Update elapsed time
function updateElapsedTime() {
    if (!startTime) return;
    
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    
    document.getElementById('elapsedTime').textContent = 
        `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// Show error
function showError(message) {
    document.getElementById('errorDisplay').classList.remove('hidden');
    document.getElementById('errorMessage').textContent = message;
    addActivity('error', message);
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (pollInterval) {
        clearInterval(pollInterval);
    }
});

// Made with Bob
