// Upload page functionality

let currentUploadMethod = 'file';
let uploadedProjectPath = null;

// Initialize page
document.addEventListener('DOMContentLoaded', () => {
    setupDragAndDrop();
    setupFileInputs();
});

// Select upload method
function selectUploadMethod(method) {
    currentUploadMethod = method;
    
    // Update button styles
    document.querySelectorAll('.upload-method-btn').forEach(btn => {
        btn.classList.remove('border-primary');
        btn.classList.add('border-white/10');
    });
    document.getElementById(`btn-${method}`).classList.remove('border-white/10');
    document.getElementById(`btn-${method}`).classList.add('border-primary');
    
    // Show/hide upload areas
    document.querySelectorAll('.upload-area').forEach(area => {
        area.classList.add('hidden');
    });
    document.getElementById(`upload-area-${method}`).classList.remove('hidden');
}

// Setup drag and drop
function setupDragAndDrop() {
    const dropZone = document.getElementById('dropZone');
    
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });
    
    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }
    
    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.add('drag-over');
        }, false);
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.remove('drag-over');
        }, false);
    });
    
    dropZone.addEventListener('drop', handleDrop, false);
}

function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    
    if (files.length > 0) {
        handleFiles(files);
    }
}

// Setup file inputs
function setupFileInputs() {
    document.getElementById('fileInput').addEventListener('change', (e) => {
        handleFiles(e.target.files);
    });
    
    document.getElementById('folderInput').addEventListener('change', (e) => {
        handleFiles(e.target.files);
    });
}

// Handle file upload
async function handleFiles(files) {
    if (files.length === 0) return;
    
    if (currentUploadMethod === 'folder') {
        const confirmUpload = confirm("Do you want to upload all valid source files from this directory? (Build outputs, node_modules, and binary assets will be filtered automatically)");
        if (!confirmUpload) {
            document.getElementById('folderInput').value = '';
            return;
        }
    }
    
    showStatus('Uploading...', 'info');
    const overlay = document.getElementById('loadingOverlay');
    const loadingMessage = document.getElementById('loadingMessage');
    loadingMessage.textContent = "Filtering and compiling project files. Please wait...";
    overlay.classList.remove('hidden');
    
    // Run in setTimeout to yield the execution thread, letting the loading spinner paint and animate smoothly!
    setTimeout(async () => {
        try {
            let result;
            
            if (currentUploadMethod === 'file') {
                result = await api.uploadFile(files[0]);
            } else if (currentUploadMethod === 'folder') {
                result = await api.uploadProject(files);
            }
            
            uploadedProjectPath = result.project.path;
            sessionStorage.setItem(STORAGE_KEYS.PROJECT_PATH, uploadedProjectPath);
            sessionStorage.setItem(STORAGE_KEYS.UPLOAD_METHOD, currentUploadMethod);
            
            showStatus(`✓ Upload successful! Found ${result.project.fileCount} files`, 'success');
            
            // Show configuration section
            document.getElementById('config-section').classList.remove('hidden');
            
        } catch (error) {
            showStatus(`✗ Upload failed: ${error.message}`, 'error');
        } finally {
            overlay.classList.add('hidden');
            // Clear input values so the same folder/file can be uploaded again if needed
            document.getElementById('fileInput').value = '';
            document.getElementById('folderInput').value = '';
        }
    }, 150);
}

// Upload from GitHub
async function uploadGithub() {
    const githubUrl = document.getElementById('githubUrl').value.trim();
    
    if (!githubUrl) {
        showStatus('Please enter a GitHub URL', 'error');
        return;
    }
    
    showStatus('Importing from GitHub...', 'info');
    const overlay = document.getElementById('loadingOverlay');
    const loadingMessage = document.getElementById('loadingMessage');
    loadingMessage.textContent = "Cloning and parsing your GitHub repository. Please wait...";
    overlay.classList.remove('hidden');
    
    setTimeout(async () => {
        try {
            const result = await api.uploadGithub(githubUrl);
            
            uploadedProjectPath = result.project.path;
            sessionStorage.setItem(STORAGE_KEYS.PROJECT_PATH, uploadedProjectPath);
            sessionStorage.setItem(STORAGE_KEYS.UPLOAD_METHOD, 'github');
            
            showStatus(`✓ Import successful! Found ${result.project.fileCount} files`, 'success');
            
            // Show configuration section
            document.getElementById('config-section').classList.remove('hidden');
            
        } catch (error) {
            showStatus(`✗ Import failed: ${error.message}`, 'error');
        } finally {
            overlay.classList.add('hidden');
        }
    }, 150);
}

// Start test generation
async function startGeneration() {
    if (!uploadedProjectPath) {
        showStatus('Please upload a project first', 'error');
        return;
    }
    
    const options = {
        framework: document.getElementById('framework').value,
        coverageTarget: parseInt(document.getElementById('coverage').value),
        autoFix: document.getElementById('autoFix').checked,
        maxIterations: parseInt(document.getElementById('maxIterations').value),
        maxFiles: parseInt(document.getElementById('maxFiles').value)
    };
    
    showStatus('Starting test generation with IBM Bob AI...', 'info');
    
    try {
        const result = await api.generateTests(uploadedProjectPath, options);
        
        // Store session ID
        sessionStorage.setItem(STORAGE_KEYS.SESSION_ID, result.sessionId);
        
        showStatus('✓ Generation started! Redirecting to progress page...', 'success');
        
        // Redirect to progress page after 1 second
        setTimeout(() => {
            window.location.href = 'progress.html';
        }, 1000);
        
    } catch (error) {
        showStatus(`✗ Generation failed: ${error.message}`, 'error');
    }
}

// Show status message
function showStatus(message, type) {
    const statusDiv = document.getElementById('status-message');
    statusDiv.classList.remove('hidden', 'bg-blue-500/10', 'bg-green-500/10', 'bg-red-500/10');
    statusDiv.classList.remove('text-blue-400', 'text-green-400', 'text-red-400');
    statusDiv.classList.remove('border-blue-500/20', 'border-green-500/20', 'border-red-500/20');
    
    if (type === 'info') {
        statusDiv.classList.add('bg-blue-500/10', 'text-blue-400', 'border', 'border-blue-500/20');
    } else if (type === 'success') {
        statusDiv.classList.add('bg-green-500/10', 'text-green-400', 'border', 'border-green-500/20');
    } else if (type === 'error') {
        statusDiv.classList.add('bg-red-500/10', 'text-red-400', 'border', 'border-red-500/20');
    }
    
    statusDiv.textContent = message;
}

// Made with Bob
