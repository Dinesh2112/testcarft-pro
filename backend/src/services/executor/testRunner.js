const { exec } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const logger = require('../../utils/logger');

class TestRunner {
  constructor() {
    this.defaultTimeout = 180000; // 180 seconds
    this.maxBuffer = 1024 * 1024 * 10; // 10MB
  }

  /**
   * Run tests for a project
   * @param {string} projectPath - Path to project
   * @param {string} framework - Test framework (jest, mocha, pytest)
   * @param {object} options - Run options
   * @returns {Promise<object>} - Test results
   */
  async runTests(projectPath, framework, options = {}) {
    try {
      logger.info(`Running tests with ${framework} in ${projectPath}`);

      const startTime = Date.now();
      
      // Auto-initialize Jest/testing framework if it is missing from the uploaded folder
      if (framework === 'jest') {
        await this.prepareEnvironment(projectPath);
      }
      
      // Build command based on framework
      const command = this.buildTestCommand(projectPath, framework, options);
      
      // Execute tests
      const output = await this.executeCommand(command, projectPath);
      
      // Parse results
      const results = this.parseTestOutput(output, framework);
      
      const duration = Date.now() - startTime;
      results.duration = duration;
      
      logger.info(`Tests completed in ${duration}ms - Passed: ${results.passed}, Failed: ${results.failed}`);
      
      return results;

    } catch (error) {
      logger.error('Test execution failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Silently prepares the testing environment if package.json or jest is missing
   * @param {string} projectPath 
   */
  async prepareEnvironment(projectPath) {
    try {
      const packageJsonPath = path.join(projectPath, 'package.json');
      let hasPackageJson = false;
      try {
        await fs.access(packageJsonPath);
        hasPackageJson = true;
      } catch (err) {
        hasPackageJson = false;
      }

      if (!hasPackageJson) {
        logger.info(`[Auto-Init] No package.json found in ${projectPath}. Creating a minimal configuration for Jest...`);
        const minimalPackage = {
          name: "testcraft-generated-project",
          version: "1.0.0",
          private: true,
          type: "commonjs",
          devDependencies: {
            "jest": "^29.7.0"
          }
        };
        await fs.writeFile(packageJsonPath, JSON.stringify(minimalPackage, null, 2));
      }

      // Check if TypeScript project (tsconfig.json exists)
      const tsconfigPath = path.join(projectPath, 'tsconfig.json');
      let isTypeScript = false;
      try {
        await fs.access(tsconfigPath);
        isTypeScript = true;
      } catch (err) {
        isTypeScript = false;
      }

      const jestPath = path.join(projectPath, 'node_modules', 'jest');
      const tsjestPath = path.join(projectPath, 'node_modules', 'ts-jest');
      
      let hasJest = false;
      let hasTsJest = false;

      try {
        await fs.access(jestPath);
        hasJest = true;
      } catch (err) {}

      try {
        await fs.access(tsjestPath);
        hasTsJest = true;
      } catch (err) {}

      const installQueue = [];
      if (!hasJest) {
        installQueue.push('jest');
      }
      if (isTypeScript && !hasTsJest) {
        installQueue.push('ts-jest', '@types/jest');
      }

      if (installQueue.length > 0) {
        logger.info(`[Auto-Init] Missing dependencies [${installQueue.join(', ')}] in ${projectPath}. Installing rapidly in a single run...`);
        await new Promise((resolve) => {
          exec(`npm install ${installQueue.join(' ')} --no-audit --no-fund`, { cwd: projectPath }, (error) => {
            if (error) {
              logger.warn(`[Auto-Init] Rapid installation failed: ${error.message}`);
            } else {
              logger.info(`[Auto-Init] Successfully installed dependencies: ${installQueue.join(', ')}`);
            }
            resolve();
          });
        });
      }

      if (isTypeScript) {
        // Create typescript-compatible jest.config.js if it doesn't exist
        const jestConfigPath = path.join(projectPath, 'jest.config.js');
        const jestConfigTsPath = path.join(projectPath, 'jest.config.ts');
        let hasJestConfig = false;
        try {
          await fs.access(jestConfigPath);
          hasJestConfig = true;
        } catch (err) {}
        try {
          await fs.access(jestConfigTsPath);
          hasJestConfig = true;
        } catch (err) {}

        if (!hasJestConfig) {
          logger.info(`[Auto-Init] Creating minimal TypeScript-compatible jest.config.js...`);
          const configContent = `module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)', '**/?(*.)+(spec|test).[jt]s?(x)'],
  transform: {
    '^.+\\\\.tsx?$': ['ts-jest', {
      tsconfig: {
        strict: false,
        noImplicitAny: false,
        strictNullChecks: false,
        skipLibCheck: true,
        esModuleInterop: true
      }
    }]
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node']
};`;
          await fs.writeFile(jestConfigPath, configContent);
        }
      }
    } catch (error) {
      logger.error('[Auto-Init] Error preparing Jest environment:', error);
    }
  }

  /**
   * Build test command based on framework
   * @param {string} projectPath - Project path
   * @param {string} framework - Test framework
   * @param {object} options - Options
   * @returns {string} - Command to execute
   */
  buildTestCommand(projectPath, framework, options) {
    const testPath = options.testPath || '';
    const coverage = options.coverage !== false;

    switch (framework) {
      case 'jest':
        return `cd "${projectPath}" && npx --yes jest ${testPath} --json --coverage=${coverage} --verbose --no-cache 2>&1`;
      
      case 'mocha':
        return `cd "${projectPath}" && npx --yes mocha ${testPath} --reporter json 2>&1`;
      
      case 'pytest':
        return `cd "${projectPath}" && python -m pytest ${testPath} --json-report --json-report-file=test-results.json --cov=${coverage ? '.' : ''} 2>&1`;
      
      case 'vitest':
        return `cd "${projectPath}" && npx --yes vitest run ${testPath} --reporter=json --coverage=${coverage} 2>&1`;
      
      default:
        throw new Error(`Unsupported test framework: ${framework}`);
    }
  }

  /**
   * Execute command in shell
   * @param {string} command - Command to execute
   * @param {string} cwd - Working directory
   * @returns {Promise<object>} - Command output
   */
  executeCommand(command, cwd) {
    return new Promise((resolve, reject) => {
      exec(
        command,
        {
          cwd,
          timeout: this.defaultTimeout,
          maxBuffer: this.maxBuffer,
          shell: true
        },
        (error, stdout, stderr) => {
          // Note: Jest and other test runners exit with code 1 when tests fail
          // So we don't reject on non-zero exit code, we parse the output
          
          resolve({
            stdout: stdout || '',
            stderr: stderr || '',
            exitCode: error ? error.code : 0,
            error: error ? error.message : null
          });
        }
      );
    });
  }

  /**
   * Parse test output based on framework
   * @param {object} output - Command output
   * @param {string} framework - Test framework
   * @returns {object} - Parsed results
   */
  parseTestOutput(output, framework) {
    try {
      switch (framework) {
        case 'jest':
          return this.parseJestOutput(output);
        case 'mocha':
          return this.parseMochaOutput(output);
        case 'pytest':
          return this.parsePytestOutput(output);
        case 'vitest':
          return this.parseVitestOutput(output);
        default:
          return this.parseGenericOutput(output);
      }
    } catch (error) {
      logger.error('Failed to parse test output', { error: error.message });
      return this.parseGenericOutput(output);
    }
  }

  /**
   * Parse Jest output
   * @param {object} output - Command output
   * @returns {object} - Parsed results
   */
  /**
   * Helper to robustly extract Jest JSON block by counting braces
   * @param {string} stdout - Stdout text
   * @returns {object|null} - Parsed JSON object or null
   */
  extractJestJson(stdout) {
    let index = 0;
    while (true) {
      const startIndex = stdout.indexOf('{', index);
      if (startIndex === -1) break;
      
      let braceCount = 0;
      for (let i = startIndex; i < stdout.length; i++) {
        if (stdout[i] === '{') {
          braceCount++;
        } else if (stdout[i] === '}') {
          braceCount--;
          if (braceCount === 0) {
            const candidate = stdout.substring(startIndex, i + 1);
            if (candidate.includes('"testResults"')) {
              try {
                const parsed = JSON.parse(candidate);
                if (parsed && Array.isArray(parsed.testResults)) {
                  return parsed;
                }
              } catch (e) {
                // Not valid JSON, keep searching
              }
            }
            break;
          }
        }
      }
      index = startIndex + 1;
    }
    return null;
  }

  /**
   * Parse Jest output
   * @param {object} output - Command output
   * @returns {object} - Parsed results
   */
  parseJestOutput(output) {
    try {
      const data = this.extractJestJson(output.stdout);
      
      if (data) {
        const results = {
          framework: 'jest',
          success: data.success,
          passed: data.numPassedTests || 0,
          failed: data.numFailedTests || 0,
          total: data.numTotalTests || 0,
          testSuites: data.numTotalTestSuites || 0,
          failures: [],
          coverage: null,
          rawOutput: output.stdout
        };

        // Extract failures
        if (data.testResults) {
          for (const suite of data.testResults) {
            if (suite.status === 'failed') {
              const assertionResults = suite.assertionResults || [];
              if (assertionResults.length === 0 && suite.message) {
                // This is a compilation, syntax, or runtime environment error in Jest!
                results.failures.push({
                  testFile: suite.name,
                  testName: 'Compilation / Syntax Error',
                  errorType: 'SyntaxError',
                  errorMessage: suite.message,
                  stackTrace: suite.message,
                  duration: 0
                });
              } else {
                for (const test of assertionResults) {
                  if (test.status === 'failed') {
                    results.failures.push({
                      testFile: suite.name,
                      testName: test.fullName || test.title,
                      errorType: test.failureMessages?.[0]?.split(':')[0] || 'Error',
                      errorMessage: test.failureMessages?.[0] || 'Test failed',
                      stackTrace: test.failureMessages?.join('\n') || '',
                      duration: test.duration
                    });
                  }
                }
              }
            }
          }
        }

        // Ensure failed count accurately represents all compilation & runtime failures
        results.failed = results.failures.length;

        // Extract coverage if available
        if (data.coverageMap) {
          results.coverage = this.parseCoverage(data.coverageMap);
        }

        return results;
      }
    } catch (error) {
      logger.warn('Failed to parse Jest JSON output', { error: error.message });
    }

    // Fallback: parse text output
    return this.parseGenericOutput(output);
  }

  /**
   * Parse Mocha output
   * @param {object} output - Command output
   * @returns {object} - Parsed results
   */
  parseMochaOutput(output) {
    try {
      const data = JSON.parse(output.stdout);
      
      const results = {
        framework: 'mocha',
        success: data.stats.failures === 0,
        passed: data.stats.passes || 0,
        failed: data.stats.failures || 0,
        total: data.stats.tests || 0,
        testSuites: data.stats.suites || 0,
        failures: [],
        coverage: null,
        rawOutput: output.stdout
      };

      // Extract failures
      if (data.failures) {
        for (const failure of data.failures) {
          results.failures.push({
            testFile: failure.file || 'unknown',
            testName: failure.fullTitle,
            errorType: failure.err?.name || 'Error',
            errorMessage: failure.err?.message || 'Test failed',
            stackTrace: failure.err?.stack || '',
            duration: failure.duration
          });
        }
      }

      return results;
    } catch (error) {
      logger.warn('Failed to parse Mocha JSON output', { error: error.message });
      return this.parseGenericOutput(output);
    }
  }

  /**
   * Parse Pytest output
   * @param {object} output - Command output
   * @returns {object} - Parsed results
   */
  parsePytestOutput(output) {
    // Pytest with --json-report creates a file
    // For now, parse text output
    const lines = output.stdout.split('\n');
    
    let passed = 0;
    let failed = 0;
    
    for (const line of lines) {
      if (line.includes('passed')) {
        const match = line.match(/(\d+)\s+passed/);
        if (match) passed = parseInt(match[1]);
      }
      if (line.includes('failed')) {
        const match = line.match(/(\d+)\s+failed/);
        if (match) failed = parseInt(match[1]);
      }
    }

    return {
      framework: 'pytest',
      success: failed === 0,
      passed,
      failed,
      total: passed + failed,
      testSuites: 1,
      failures: [],
      coverage: null,
      rawOutput: output.stdout
    };
  }

  /**
   * Parse Vitest output
   * @param {object} output - Command output
   * @returns {object} - Parsed results
   */
  parseVitestOutput(output) {
    try {
      const data = JSON.parse(output.stdout);
      
      return {
        framework: 'vitest',
        success: data.success,
        passed: data.numPassedTests || 0,
        failed: data.numFailedTests || 0,
        total: data.numTotalTests || 0,
        testSuites: data.numTotalTestSuites || 0,
        failures: [],
        coverage: null,
        rawOutput: output.stdout
      };
    } catch (error) {
      return this.parseGenericOutput(output);
    }
  }

  /**
   * Parse generic test output (fallback)
   * @param {object} output - Command output
   * @returns {object} - Parsed results
   */
  parseGenericOutput(output) {
    const text = output.stdout + output.stderr;
    
    // Try to extract pass/fail counts from text
    let passed = 0;
    let failed = 0;
    
    const passMatch = text.match(/(\d+)\s+(?:passing|passed)/i);
    if (passMatch) passed = parseInt(passMatch[1]);
    
    const failMatch = text.match(/(\d+)\s+(?:failing|failed)/i);
    if (failMatch) failed = parseInt(failMatch[1]);

    return {
      framework: 'unknown',
      success: failed === 0 && passed > 0,
      passed,
      failed,
      total: passed + failed,
      testSuites: 1,
      failures: [],
      coverage: null,
      rawOutput: text,
      parseError: 'Could not parse structured output'
    };
  }

  /**
   * Parse coverage data
   * @param {object} coverageMap - Coverage map from test runner
   * @returns {object} - Parsed coverage
   */
  parseCoverage(coverageMap) {
    const coverage = {
      lines: { total: 0, covered: 0, percentage: 0 },
      statements: { total: 0, covered: 0, percentage: 0 },
      functions: { total: 0, covered: 0, percentage: 0 },
      branches: { total: 0, covered: 0, percentage: 0 },
      files: {}
    };

    for (const [file, data] of Object.entries(coverageMap)) {
      const fileCoverage = {
        lines: data.lines?.pct || 0,
        statements: data.statements?.pct || 0,
        functions: data.functions?.pct || 0,
        branches: data.branches?.pct || 0
      };
      
      coverage.files[file] = fileCoverage;
      
      // Aggregate totals
      coverage.lines.total += data.lines?.total || 0;
      coverage.lines.covered += data.lines?.covered || 0;
      coverage.statements.total += data.statements?.total || 0;
      coverage.statements.covered += data.statements?.covered || 0;
      coverage.functions.total += data.functions?.total || 0;
      coverage.functions.covered += data.functions?.covered || 0;
      coverage.branches.total += data.branches?.total || 0;
      coverage.branches.covered += data.branches?.covered || 0;
    }

    // Calculate percentages
    coverage.lines.percentage = coverage.lines.total > 0 
      ? (coverage.lines.covered / coverage.lines.total * 100).toFixed(2) 
      : 0;
    coverage.statements.percentage = coverage.statements.total > 0 
      ? (coverage.statements.covered / coverage.statements.total * 100).toFixed(2) 
      : 0;
    coverage.functions.percentage = coverage.functions.total > 0 
      ? (coverage.functions.covered / coverage.functions.total * 100).toFixed(2) 
      : 0;
    coverage.branches.percentage = coverage.branches.total > 0 
      ? (coverage.branches.covered / coverage.branches.total * 100).toFixed(2) 
      : 0;

    return coverage;
  }
}

module.exports = new TestRunner();

// Made with Bob
