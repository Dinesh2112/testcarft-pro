const express = require('express');
const router = express.Router();

// Controllers
const uploadController = require('../controllers/uploadController');
const generateController = require('../controllers/generateController');

// Middleware
const { uploadSingle, uploadProject, handleUploadError } = require('../middleware/upload');

// ============================================
// UPLOAD ROUTES
// ============================================

/**
 * POST /api/upload/file
 * Upload single code file
 */
router.post('/upload/file', uploadSingle, handleUploadError, (req, res) => uploadController.uploadFile(req, res));

/**
 * POST /api/upload/project
 * Upload project as zip file
 */
router.post('/upload/project', uploadProject, handleUploadError, (req, res) => uploadController.uploadProject(req, res));

/**
 * POST /api/upload/github
 * Import project from GitHub
 * Body: { repoUrl, branch }
 */
router.post('/upload/github', (req, res) => uploadController.uploadFromGitHub(req, res));

/**
 * GET /api/upload/status/:projectId
 * Get upload status
 */
router.get('/upload/status/:projectId', (req, res) => uploadController.getUploadStatus(req, res));

// ============================================
// GENERATION ROUTES
// ============================================

/**
 * POST /api/generate/tests
 * Generate tests for a project
 * Body: { projectPath, options: { framework, coverageTarget, autoFix, maxIterations, maxFiles } }
 */
router.post('/generate/tests', (req, res) => generateController.generateTests(req, res));

/**
 * GET /api/generate/status/:sessionId
 * Get generation session status
 */
router.get('/generate/status/:sessionId', (req, res) => generateController.getStatus(req, res));

/**
 * GET /api/generate/results/:sessionId
 * Get generation session results
 */
router.get('/generate/results/:sessionId', (req, res) => generateController.getResults(req, res));

/**
 * POST /api/generate/cancel/:sessionId
 * Cancel generation session
 */
router.post('/generate/cancel/:sessionId', (req, res) => generateController.cancelSession(req, res));

// ============================================
// EXPORT ROUTES
// ============================================

/**
 * GET /api/export/tests/:sessionId
 * Download generated tests as zip
 */
router.get('/export/tests/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    // Implementation will be added
    res.json({ message: 'Export tests endpoint - coming soon', sessionId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/export/report/:sessionId
 * Download Bob usage report
 */
router.get('/export/report/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const bobClient = require('../services/bob/bobClient');
    const report = bobClient.exportUsageReport();
    
    res.json({
      sessionId,
      report
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// HEALTH CHECK
// ============================================

/**
 * GET /api/health
 * Health check endpoint
 */
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'TestCraft Pro API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /api/info
 * API information
 */
router.get('/info', (req, res) => {
  res.json({
    name: 'TestCraft Pro API',
    version: '1.0.0',
    description: 'AI-powered test generation with auto-fix loop',
    features: [
      'Project upload (file/zip/GitHub)',
      'AI code analysis with IBM Bob',
      'Intelligent test generation',
      'Automatic test execution',
      'Auto-fix loop for failing tests',
      'Coverage tracking',
      'Bob usage reporting'
    ],
    endpoints: {
      upload: [
        'POST /api/upload/file',
        'POST /api/upload/project',
        'POST /api/upload/github'
      ],
      generate: [
        'POST /api/generate/tests',
        'GET /api/generate/status/:sessionId',
        'GET /api/generate/results/:sessionId'
      ],
      export: [
        'GET /api/export/tests/:sessionId',
        'GET /api/export/report/:sessionId'
      ]
    }
  });
});

module.exports = router;

// Made with Bob
