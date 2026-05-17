const projectParser = require('../services/parser/projectParser');
const bobAnalyzer = require('../services/bob/bobAnalyzer');
const bobGenerator = require('../services/bob/bobGenerator');
const testRunner = require('../services/executor/testRunner');
const fixOrchestrator = require('../services/fixer/fixOrchestrator');
const fileHandler = require('../utils/fileHandler');
const logger = require('../utils/logger');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// In-memory session storage (use database in production)
const sessions = new Map();

class GenerateController {
  /**
   * Main workflow: Generate tests with auto-fix
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async generateTests(req, res) {
    const sessionId = uuidv4();
    
    try {
      const { projectPath, options = {} } = req.body;

      if (!projectPath) {
        return res.status(400).json({ error: 'Project path is required' });
      }

      logger.info(`Starting test generation session: ${sessionId}`);

      // Initialize session
      const session = {
        id: sessionId,
        status: 'initializing',
        projectPath,
        options,
        startTime: new Date().toISOString(),
        progress: 0,
        currentPhase: 'parsing',
        results: null,
        error: null
      };

      sessions.set(sessionId, session);

      // Send immediate response with session ID
      res.json({
        sessionId,
        status: 'started',
        message: 'Test generation started. Use session ID to track progress.'
      });

      // Continue processing asynchronously
      this.processGeneration(sessionId, projectPath, options).catch(error => {
        logger.error(`Session ${sessionId} failed`, { error: error.message });
        session.status = 'failed';
        session.error = error.message;
      });

    } catch (error) {
      logger.error('Failed to start test generation', { error: error.message });
      res.status(500).json({
        error: 'Failed to start test generation',
        message: error.message
      });
    }
  }

  /**
   * Process test generation workflow
   * @param {string} sessionId - Session ID
   * @param {string} projectPath - Project path
   * @param {object} options - Generation options
   */
  async processGeneration(sessionId, projectPath, options) {
    const session = sessions.get(sessionId);

    try {
      // Dynamic subdirectory redirection
      let activeProjectPath = projectPath;
      const subdirs = ['backend', 'server', 'api'];
      const fs = require('fs').promises;
      for (const dir of subdirs) {
        try {
          const subPkg = path.join(projectPath, dir, 'package.json');
          await fs.access(subPkg);
          activeProjectPath = path.join(projectPath, dir);
          logger.info(`[${sessionId}] Detected subproject "${dir}" with package.json. Setting active project path to: ${activeProjectPath}`);
          break;
        } catch (err) {}
      }

      // Phase 1: Parse Project
      session.currentPhase = 'parsing';
      session.progress = 10;
      logger.info(`[${sessionId}] Phase 1: Parsing project at ${activeProjectPath}`);

      const project = await projectParser.parseProject(activeProjectPath);
      session.project = {
        name: project.name,
        totalFiles: project.stats.totalFiles,
        languages: project.stats.languageList
      };
      session.progress = 20;

      // Phase 2: Analyze with Bob
      session.currentPhase = 'analyzing';
      session.progress = 30;
      logger.info(`[${sessionId}] Phase 2: Analyzing with Bob AI`);

      const analysis = await bobAnalyzer.analyzeProject(project);
      session.analysis = {
        architecture: analysis.architecture,
        mainModules: analysis.mainModules?.length || 0,
        testingPriorities: analysis.testingPriorities
      };
      session.progress = 40;

      // Phase 3: Generate Tests
      session.currentPhase = 'generating';
      session.progress = 50;
      logger.info(`[${sessionId}] Phase 3: Generating tests with Bob AI`);

      const framework = options.framework || project.projectInfo?.testFramework || 'jest';
      const testsDir = path.join(activeProjectPath, '__tests__');
      await fileHandler.ensureDir(testsDir);

      const generatedTests = [];
      const filesToTest = project.files.slice(0, options.maxFiles || 10); // Limit for demo

      for (let i = 0; i < filesToTest.length; i++) {
        const file = filesToTest[i];
        
        // Read file content
        const code = await fileHandler.readFile(file.fullPath);
        const module = {
          path: file.path,
          code,
          language: file.language
        };

        // Analyze module
        const moduleAnalysis = await bobAnalyzer.analyzeModule(module, '');

        // Generate tests
        const tests = await bobGenerator.generateTestsForModule(
          module,
          moduleAnalysis,
          { framework, coverageTarget: options.coverageTarget || 85 }
        );

        // Save test file
        const testFilePath = path.join(testsDir, tests.testFileName);
        await fileHandler.writeFile(testFilePath, tests.testCode);

        generatedTests.push({
          filePath: file.path,
          fileName: tests.testFileName,
          content: tests.testCode,
          testCount: tests.testCount
        });

        session.progress = 50 + ((i + 1) / filesToTest.length) * 20;
      }

      session.generatedTests = generatedTests;
      session.progress = 70;

      // Phase 4: Run Tests
      session.currentPhase = 'executing';
      session.progress = 75;
      logger.info(`[${sessionId}] Phase 4: Running tests`);

      const testResults = await testRunner.runTests(activeProjectPath, framework, {
        testPath: '__tests__',
        coverage: true
      });

      session.testResults = {
        passed: testResults.passed,
        failed: testResults.failed,
        total: testResults.total,
        coverage: testResults.coverage
      };
      session.progress = 80;

      // Phase 5: Auto-Fix (if enabled and needed)
      if (options.autoFix !== false && testResults.failed > 0) {
        session.currentPhase = 'fixing';
        session.progress = 85;
        logger.info(`[${sessionId}] Phase 5: Auto-fixing failures`);

        const fixResults = await fixOrchestrator.autoFixLoop(
          activeProjectPath,
          '__tests__',
          framework,
          {
            maxIterations: options.maxIterations || 5,
            coverageTarget: options.coverageTarget || 85
          }
        );

        session.fixResults = {
          status: fixResults.status,
          totalIterations: fixResults.totalIterations,
          totalFixes: fixResults.totalFixes,
          finalCoverage: fixResults.finalCoverage,
          iterations: fixResults.iterations
        };

        session.testResults = {
          passed: fixResults.finalResults.passed,
          failed: fixResults.finalResults.failed,
          total: fixResults.finalResults.total,
          coverage: fixResults.finalResults.coverage
        };

        session.progress = 95;
      }

      // Complete
      session.status = 'completed';
      session.currentPhase = 'completed';
      session.progress = 100;
      session.endTime = new Date().toISOString();

      logger.info(`[${sessionId}] Test generation completed successfully`);

    } catch (error) {
      logger.error(`[${sessionId}] Test generation failed`, { error: error.message });
      session.status = 'failed';
      session.error = error.message;
      session.progress = 0;
    }
  }

  /**
   * Get session status
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async getStatus(req, res) {
    try {
      const { sessionId } = req.params;

      const session = sessions.get(sessionId);

      if (!session) {
        return res.status(404).json({
          error: 'Session not found',
          message: `No session found with ID: ${sessionId}`
        });
      }

      res.json({
        sessionId: session.id,
        status: session.status,
        currentPhase: session.currentPhase,
        progress: session.progress,
        project: session.project,
        analysis: session.analysis,
        generatedTests: session.generatedTests,
        testResults: session.testResults,
        fixResults: session.fixResults,
        error: session.error,
        startTime: session.startTime,
        endTime: session.endTime
      });

    } catch (error) {
      logger.error('Failed to get session status', { error: error.message });
      res.status(500).json({
        error: 'Failed to get status',
        message: error.message
      });
    }
  }

  /**
   * Get session results
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async getResults(req, res) {
    try {
      const { sessionId } = req.params;

      const session = sessions.get(sessionId);

      if (!session) {
        return res.status(404).json({
          error: 'Session not found'
        });
      }

      if (session.status !== 'completed') {
        return res.status(400).json({
          error: 'Session not completed',
          status: session.status,
          progress: session.progress
        });
      }

      res.json({
        sessionId: session.id,
        project: session.project,
        generatedTests: session.generatedTests,
        testResults: session.testResults,
        fixResults: session.fixResults,
        duration: new Date(session.endTime) - new Date(session.startTime),
        bobUsage: this.getBobUsageForSession(sessionId)
      });

    } catch (error) {
      logger.error('Failed to get session results', { error: error.message });
      res.status(500).json({
        error: 'Failed to get results',
        message: error.message
      });
    }
  }

  /**
   * Get Bob usage statistics for session
   * @param {string} sessionId - Session ID
   * @returns {object} - Bob usage stats
   */
  getBobUsageForSession(sessionId) {
    const bobClient = require('../services/bob/bobClient');
    return bobClient.getUsageStats();
  }

  /**
   * Cancel session
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async cancelSession(req, res) {
    try {
      const { sessionId } = req.params;

      const session = sessions.get(sessionId);

      if (!session) {
        return res.status(404).json({
          error: 'Session not found'
        });
      }

      session.status = 'cancelled';
      session.endTime = new Date().toISOString();

      logger.info(`Session cancelled: ${sessionId}`);

      res.json({
        message: 'Session cancelled',
        sessionId
      });

    } catch (error) {
      logger.error('Failed to cancel session', { error: error.message });
      res.status(500).json({
        error: 'Failed to cancel session',
        message: error.message
      });
    }
  }
}

module.exports = new GenerateController();

// Made with Bob
