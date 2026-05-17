// API Configuration
const API_CONFIG = {
    // Change this to your deployed backend URL when deploying
    BASE_URL: 'http://localhost:5000',
    ENDPOINTS: {
        UPLOAD_FILE: '/api/upload/file',
        UPLOAD_PROJECT: '/api/upload/project',
        UPLOAD_GITHUB: '/api/upload/github',
        GENERATE_TESTS: '/api/generate/tests',
        GET_STATUS: '/api/generate/status',
        GET_RESULTS: '/api/generate/results',
        EXPORT_TESTS: '/api/export/tests',
        EXPORT_REPORT: '/api/export/report'
    }
};

// Session storage keys
const STORAGE_KEYS = {
    SESSION_ID: 'testcraft_session_id',
    PROJECT_PATH: 'testcraft_project_path',
    UPLOAD_METHOD: 'testcraft_upload_method'
};

// Made with Bob
