const bobFixer = require('../bob/bobFixer');
const testRunner = require('../executor/testRunner');
const fs = require('fs').promises;
const path = require('path');
const logger = require('../../utils/logger');

class FixOrchestrator {
  constructor() {
    this.maxIterations = parseInt(process.env.MAX_FIX_ITERATIONS) || 5;
    this.coverageTarget = parseInt(process.env.COVERAGE_TARGET_DEFAULT) || 85;
  }

  /**
   * Main auto-fix loop - THE DIFFERENTIATOR!
   * @param {string} projectPath - Path to project
   * @param {string} testPath - Path to test files
   * @param {string} framework - Test framework
   * @param {object} options - Fix options
   * @returns {Promise<object>} - Fix results
   */
  async autoFixLoop(projectPath, testPath, framework, options = {}) {
    try {
      logger.info('Starting auto-fix loop');

      const maxIterations = options.maxIterations || this.maxIterations;
      const coverageTarget = options.coverageTarget || this.coverageTarget;
      
      const iterations = [];
      let currentIteration = 0;
      let allTestsPassing = false;
      let currentCoverage = 0;

      // Initial test run
      logger.info('Running initial tests...');
      let testResults = await testRunner.runTests(projectPath, framework, { 
        testPath,
        coverage: true 
      });

      currentCoverage = this.extractCoveragePercentage(testResults.coverage);
      
      logger.info(`Initial results - Passed: ${testResults.passed}, Failed: ${testResults.failed}, Coverage: ${currentCoverage}%`);

      // Check if we need to fix anything
      if (testResults.failed === 0 && currentCoverage >= coverageTarget) {
        logger.info('All tests passing and coverage target met - no fixes needed');
        return {
          status: 'success',
          message: 'All tests passing, coverage target met',
          iterations: [],
          finalResults: testResults,
          totalIterations: 0,
          totalFixes: 0,
          finalCoverage: currentCoverage
        };
      }

      // Auto-fix loop
      while (currentIteration < maxIterations && !allTestsPassing) {
        currentIteration++;
        logger.info(`Starting fix iteration ${currentIteration}/${maxIterations}`);

        const iterationData = {
          iteration: currentIteration,
          startTime: new Date().toISOString(),
          failuresBefore: testResults.failed,
          coverageBefore: currentCoverage,
          fixes: []
        };

        // If no failures but coverage not met, we're done (can't auto-fix coverage)
        if (testResults.failed === 0) {
          logger.info('All tests passing but coverage target not met - stopping');
          iterationData.status = 'coverage_not_met';
          iterationData.message = 'All tests pass but coverage below target';
          iterations.push(iterationData);
          break;
        }

        // Process each failure
        for (const failure of testResults.failures) {
          try {
            logger.info(`Fixing test: ${failure.testName}`);

            // Read test file (handle both absolute and relative paths)
            const testFilePath = path.isAbsolute(failure.testFile)
              ? failure.testFile
              : path.join(projectPath, failure.testFile);
            const testCode = await this.readFile(testFilePath);

            // Read source file (try to infer from test file name)
            const sourceFilePath = await this.inferSourceFilePathSmart(projectPath, testFilePath);
            let sourceCode = '';
            try {
              sourceCode = await this.readFile(sourceFilePath);
            } catch (error) {
              logger.warn(`Could not read source file: ${sourceFilePath}`);
              sourceCode = '// Source code not available';
            }

            // Extract the specific failing test code
            const failingTestCode = this.extractTestFunction(testCode, failure.testName);

            // Use Bob to fix the test
            const fix = await bobFixer.fixFailingTest(
              failure,
              failingTestCode || testCode,
              sourceCode
            );

            // Validate fix
            if (!bobFixer.validateFix(failingTestCode || testCode, fix.fixedCode)) {
              logger.warn(`Fix validation failed for ${failure.testName}`);
              continue;
            }

            // Apply fix to test file
            const updatedTestCode = this.applyFix(testCode, failingTestCode, fix.fixedCode, failure);
            await this.writeFile(testFilePath, updatedTestCode);

            // Record fix
            iterationData.fixes.push({
              testFile: failure.testFile,
              testName: failure.testName,
              errorType: failure.errorType,
              errorMessage: failure.errorMessage,
              rootCause: fix.rootCause,
              changeDescription: fix.changeDescription,
              before: failingTestCode?.substring(0, 200) + '...',
              after: fix.fixedCode.substring(0, 200) + '...',
              fixedAt: fix.fixedAt
            });

            logger.info(`Fix applied for ${failure.testName}`);

          } catch (error) {
            logger.error(`Failed to fix test: ${failure.testName}`, { error: error.message });
            iterationData.fixes.push({
              testFile: failure.testFile,
              testName: failure.testName,
              error: error.message,
              failed: true
            });
          }
        }

        // Re-run all tests after fixes
        logger.info('Re-running tests after fixes...');
        testResults = await testRunner.runTests(projectPath, framework, { 
          testPath,
          coverage: true 
        });

        currentCoverage = this.extractCoveragePercentage(testResults.coverage);

        iterationData.failuresAfter = testResults.failed;
        iterationData.coverageAfter = currentCoverage;
        iterationData.passed = testResults.passed;
        iterationData.endTime = new Date().toISOString();
        iterationData.fixesApplied = iterationData.fixes.filter(f => !f.failed).length;

        iterations.push(iterationData);

        logger.info(`Iteration ${currentIteration} complete - Passed: ${testResults.passed}, Failed: ${testResults.failed}, Coverage: ${currentCoverage}%`);

        // Check if all tests pass and coverage met
        if (testResults.failed === 0 && currentCoverage >= coverageTarget) {
          allTestsPassing = true;
          logger.info('All tests passing and coverage target met!');
          break;
        }

        // Check if no progress made
        if (iterationData.failuresBefore === iterationData.failuresAfter && 
            iterationData.fixesApplied > 0) {
          logger.warn('No progress made in this iteration - stopping');
          break;
        }
      }

      // Determine final status
      let status = 'max_iterations_reached';
      let message = `Reached maximum iterations (${maxIterations})`;

      if (allTestsPassing) {
        status = 'success';
        message = 'All tests passing and coverage target met';
      } else if (testResults.failed === 0) {
        status = 'tests_passing_coverage_low';
        message = `All tests pass but coverage (${currentCoverage}%) below target (${coverageTarget}%)`;
      }

      const totalFixes = iterations.reduce((sum, iter) => sum + iter.fixesApplied, 0);

      const result = {
        status,
        message,
        iterations,
        finalResults: testResults,
        totalIterations: currentIteration,
        totalFixes,
        finalCoverage: currentCoverage,
        coverageTarget,
        completedAt: new Date().toISOString()
      };

      logger.info(`Auto-fix loop completed - Status: ${status}, Iterations: ${currentIteration}, Fixes: ${totalFixes}`);

      return result;

    } catch (error) {
      logger.error('Auto-fix loop failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Extract coverage percentage from coverage data
   * @param {object} coverage - Coverage data
   * @returns {number} - Coverage percentage
   */
  extractCoveragePercentage(coverage) {
    if (!coverage) return 0;
    
    // Use line coverage as primary metric
    if (coverage.lines && coverage.lines.percentage) {
      return parseFloat(coverage.lines.percentage);
    }
    
    // Fallback to statements
    if (coverage.statements && coverage.statements.percentage) {
      return parseFloat(coverage.statements.percentage);
    }
    
    return 0;
  }

  /**
   * Read file content
   * @param {string} filePath - File path
   * @returns {Promise<string>} - File content
   */
  async readFile(filePath) {
    return await fs.readFile(filePath, 'utf-8');
  }

  /**
   * Write file content
   * @param {string} filePath - File path
   * @param {string} content - Content to write
   * @returns {Promise<void>}
   */
  async writeFile(filePath, content) {
    await fs.writeFile(filePath, content, 'utf-8');
  }

  /**
   * Infer source file path from test file path
   * @param {string} testFilePath - Test file path
   * @returns {string} - Source file path
   */
  inferSourceFilePath(testFilePath) {
    // Remove .test or .spec from filename
    let sourcePath = testFilePath
      .replace(/\.test\.(js|ts|jsx|tsx)$/, '.$1')
      .replace(/\.spec\.(js|ts|jsx|tsx)$/, '.$1')
      .replace(/test_(.+)\.py$/, '$1.py');

    // If in __tests__ or tests directory, go up one level
    sourcePath = sourcePath
      .replace(/__tests__[/\\]/, '')
      .replace(/tests[/\\]/, '')
      .replace(/test[/\\]/, '');

    return sourcePath;
  }

  /**
   * Recursively scans projectPath to find a matching source file base name
   * @param {string} projectPath
   * @param {string} testFilePath
   * @returns {Promise<string>}
   */
  async inferSourceFilePathSmart(projectPath, testFilePath) {
    try {
      const baseName = path.basename(testFilePath)
        .replace(/\.test\.(js|ts|jsx|tsx)$/, '')
        .replace(/\.spec\.(js|ts|jsx|tsx)$/, '')
        .replace(/^test_/, '')
        .replace(/\.py$/, '');

      const findFile = async (dir) => {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const resPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name !== 'node_modules' && entry.name !== '__tests__' && entry.name !== 'tests' && !entry.name.startsWith('.')) {
              const found = await findFile(resPath);
              if (found) return found;
            }
          } else {
            const entryBase = entry.name.replace(/\.(js|ts|py|jsx|tsx)$/, '');
            if (entryBase === baseName) {
              return resPath;
            }
          }
        }
        return null;
      };

      const foundPath = await findFile(projectPath);
      if (foundPath) return foundPath;
    } catch (e) {
      logger.warn('Error in smart source file inference:', e);
    }

    // Fallback to simple inference
    return this.inferSourceFilePath(testFilePath);
  }

  /**
   * Extract specific test function from test file
   * @param {string} testCode - Full test file code
   * @param {string} testName - Test name to extract
   * @returns {string|null} - Extracted test code
   */
  extractTestFunction(testCode, testName) {
    try {
      // Find all test/it blocks in the file
      const testBlockRegex = /(?:test|it)\s*\(\s*['"]([^'"]+)['"]\s*,\s*(?:async\s+)?\([^)]*\)\s*=>\s*\{([\s\S]*?)\n\s*\}\s*\)/g;
      let match;
      let bestMatch = null;
      let maxMatchLength = 0;

      // We want to find the test block whose name (description) is a suffix of testName
      while ((match = testBlockRegex.exec(testCode)) !== null) {
        const testDesc = match[1];
        if (testName.endsWith(testDesc)) {
          // If there are multiple matches, pick the one with the longest description (most specific)
          if (testDesc.length > maxMatchLength) {
            maxMatchLength = testDesc.length;
            bestMatch = match[0];
          }
        }
      }

      if (bestMatch) {
        return bestMatch;
      }

      // Fallback: try using the exact last words of the testName
      const words = testName.split(' ');
      for (let i = Math.max(1, words.length - 5); i < words.length; i++) {
        const partialName = words.slice(i).join(' ');
        const partialRegex = new RegExp(
          `(test|it)\\s*\\(['"]([^'"]*${partialName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^'"]*)['"]\\s*,\\s*(?:async\\s+)?\\([^)]*\\)\\s*=>\\s*\\{[\\s\\S]*?\\n\\s*\\}\\s*\\)`,
          'g'
        );
        const partialMatch = testCode.match(partialRegex);
        if (partialMatch && partialMatch[0]) {
          return partialMatch[0];
        }
      }

      return null;
    } catch (error) {
      logger.warn('Failed to extract test function', { error: error.message });
      return null;
    }
  }

  /**
   * Apply fix to test code
   * @param {string} originalCode - Original test file code
   * @param {string} oldTestCode - Old test function code
   * @param {string} newTestCode - New test function code
   * @returns {string} - Updated test file code
   */
  applyFix(originalCode, oldTestCode, newTestCode, failure = {}) {
    if (!oldTestCode) {
      // If this is a global syntax/compilation error or the fix is the entire file, overwrite the file!
      if (failure.testName === 'Compilation / Syntax Error' || 
          newTestCode.includes('require(') || 
          newTestCode.includes('describe(')) {
        return newTestCode;
      }
      // Otherwise, append the fix
      return originalCode + '\n\n' + newTestCode;
    }

    // Replace the old test with the new one
    return originalCode.replace(oldTestCode, newTestCode);
  }

  /**
   * Generate fix summary for reporting
   * @param {object} fixResults - Fix results
   * @returns {object} - Summary
   */
  generateSummary(fixResults) {
    return {
      status: fixResults.status,
      totalIterations: fixResults.totalIterations,
      totalFixes: fixResults.totalFixes,
      finalCoverage: fixResults.finalCoverage,
      coverageTarget: fixResults.coverageTarget,
      finalTestResults: {
        passed: fixResults.finalResults.passed,
        failed: fixResults.finalResults.failed,
        total: fixResults.finalResults.total
      },
      iterations: fixResults.iterations.map(iter => ({
        iteration: iter.iteration,
        fixesApplied: iter.fixesApplied,
        failuresBefore: iter.failuresBefore,
        failuresAfter: iter.failuresAfter,
        coverageBefore: iter.coverageBefore,
        coverageAfter: iter.coverageAfter
      }))
    };
  }
}

module.exports = new FixOrchestrator();

// Made with Bob
