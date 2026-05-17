// API Client for TestCraft Pro Backend

class TestCraftAPI {
    constructor() {
        this.baseURL = API_CONFIG.BASE_URL;
    }

    // Upload file
    async uploadFile(file) {
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.UPLOAD_FILE}`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Upload failed');
        }

        return await response.json();
    }

    // Upload project (folder as zip)
    async uploadProject(files) {
        const formData = new FormData();
        
        // Folders/paths to skip (not needed for test generation)
        const skipPatterns = [
            'node_modules/', 'node_modules\\',
            '.git/', '.git\\',
            'dist/', 'dist\\',
            'build/', 'build\\',
            '.next/', '.next\\',
            '__pycache__/', '__pycache__\\',
            '.venv/', '.venv\\',
            'venv/', 'venv\\',
            '.env/', '.env\\',
            'coverage/', 'coverage\\',
            '.cache/', '.cache\\',
            '.idea/', '.idea\\',
            '.vscode/', '.vscode\\',
        ];

        // Filter files - skip node_modules, .git, etc.
        let addedCount = 0;
        const maxFiles = 500;
        const sleep = () => new Promise(resolve => setTimeout(resolve, 0));

        for (let i = 0; i < files.length; i++) {
            // Yield execution to the browser every 30 files so the UI loader spinner runs smoothly
            if (i % 30 === 0) {
                await sleep();
            }

            const filePath = files[i].webkitRelativePath || files[i].name;
            
            // Skip files in excluded directories
            const shouldSkip = skipPatterns.some(pattern => filePath.includes(pattern));
            if (shouldSkip) continue;

            // Skip hidden files (starting with .)
            const fileName = filePath.split('/').pop().split('\\').pop();
            if (fileName.startsWith('.') && fileName !== '.env.example') continue;

            // Skip very large files (> 1MB)
            if (files[i].size > 1024 * 1024) continue;

            formData.append('project', files[i]);
            addedCount++;

            if (addedCount >= maxFiles) {
                console.warn(`Capped at ${maxFiles} files`);
                break;
            }
        }

        if (addedCount === 0) {
            throw new Error('No valid source files found in the selected folder');
        }

        console.log(`Uploading ${addedCount} files (filtered from ${files.length} total)`);

        const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.UPLOAD_PROJECT}`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Upload failed');
        }

        return await response.json();
    }

    // Upload from GitHub
    async uploadGithub(repoUrl) {
        const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.UPLOAD_GITHUB}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ repoUrl })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'GitHub import failed');
        }

        return await response.json();
    }

    // Generate tests
    async generateTests(projectPath, options = {}) {
        const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.GENERATE_TESTS}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                projectPath,
                options: {
                    framework: options.framework || 'jest',
                    coverageTarget: options.coverageTarget || 85,
                    autoFix: options.autoFix !== false,
                    maxIterations: options.maxIterations || 5,
                    maxFiles: options.maxFiles || 10
                }
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Test generation failed');
        }

        return await response.json();
    }

    // Get generation status
    async getStatus(sessionId) {
        const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.GET_STATUS}/${sessionId}`);

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to get status');
        }

        return await response.json();
    }

    // Get results
    async getResults(sessionId) {
        const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.GET_RESULTS}/${sessionId}`);

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to get results');
        }

        return await response.json();
    }

    // Export tests
    async exportTests(sessionId, format = 'zip') {
        const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EXPORT_TESTS}/${sessionId}?format=${format}`);

        if (!response.ok) {
            throw new Error('Export failed');
        }

        // Download the file
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `testcraft-tests-${sessionId}.${format}`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    }

    // Export report
    async exportReport(sessionId) {
        const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EXPORT_REPORT}/${sessionId}`);

        if (!response.ok) {
            throw new Error('Report export failed');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `testcraft-report-${sessionId}.json`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    }
}

// Create global API instance
const api = new TestCraftAPI();

// Made with Bob
