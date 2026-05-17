const bobClient = require('./bobClient');
const logger = require('../../utils/logger');

class BobGenerator {
  /**
   * Generate tests for a module using Bob AI
   * @param {object} module - Module information
   * @param {object} analysis - Analysis results
   * @param {object} options - Generation options
   * @returns {Promise<object>} - Generated tests
   */
  async generateTestsForModule(module, analysis, options = {}) {
    try {
      logger.info(`Generating tests for module: ${module.path}`);

      const framework = options.framework || 'jest';
      const coverageTarget = options.coverageTarget || 85;

      const prompt = this.buildGenerationPrompt(module, analysis, framework, coverageTarget, options);
      const response = await bobClient.generateTests(prompt);
      
      const tests = this.parseTestResponse(response, module, framework);
      
      logger.info(`Tests generated for module: ${module.path} - ${tests.testCount} tests`);
      return tests;

    } catch (error) {
      logger.error(`Failed to generate tests for module: ${module.path}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Generate integration tests for multiple modules
   * @param {array} modules - Array of modules
   * @param {object} options - Generation options
   * @returns {Promise<object>} - Generated integration tests
   */
  async generateIntegrationTests(modules, options = {}) {
    try {
      logger.info(`Generating integration tests for ${modules.length} modules`);

      const framework = options.framework || 'jest';
      const prompt = this.buildIntegrationTestPrompt(modules, framework);
      const response = await bobClient.generateTests(prompt);
      
      const tests = this.parseTestResponse(response, { path: 'integration.test.js' }, framework);
      
      logger.info(`Integration tests generated - ${tests.testCount} tests`);
      return tests;

    } catch (error) {
      logger.error('Failed to generate integration tests', { error: error.message });
      throw error;
    }
  }

  /**
   * Build test generation prompt
   * @param {object} module - Module data
   * @param {object} analysis - Analysis results
   * @param {string} framework - Test framework
   * @param {number} coverageTarget - Target coverage percentage
   * @param {object} options - Additional options
   * @returns {string} - Formatted prompt
   */
  buildGenerationPrompt(module, analysis, framework, coverageTarget, options) {
    const dependencies = analysis.dependencies || [];
    const suggestedTests = analysis.suggestedTests || [];
    const edgeCases = analysis.edgeCases || [];

    const path = require('path');
    let requirePath = '';
    const moduleDir = path.dirname(module.path).replace(/\\/g, '/');
    const testToModuleFolder = (moduleDir === '.' || moduleDir === '') ? '..' : '../' + moduleDir;

    if (framework === 'pytest') {
      requirePath = module.path.replace(/\.py$/, '').replace(/[/\\]/g, '.');
    } else {
      const relative = path.join('..', module.path).replace(/\\/g, '/');
      requirePath = relative.replace(/\.(js|ts|jsx|tsx)$/, '');
      if (!requirePath.startsWith('.') && !requirePath.startsWith('..')) {
        requirePath = './' + requirePath;
      }
    }

    return `Generate comprehensive ${framework} test cases for the following module.
 
 Module Path: ${module.path}
 Language: ${module.language || 'JavaScript'}
 
 Source Code:
 \`\`\`${module.language || 'javascript'}
 ${module.code}
 \`\`\`
 
 Analysis Summary:
 ${analysis.summary || 'No summary available'}
 
 Exports to Test:
 ${analysis.exports?.map(e => `- ${e.name} (${e.type}): ${e.signature || ''}`).join('\n') || 'None identified'}
 
 Dependencies to Mock:
 ${dependencies.map(d => `- ${d}`).join('\n') || 'None'}
 
 Edge Cases to Cover:
 ${edgeCases.map(e => `- ${e}`).join('\n') || 'Standard edge cases'}
 
 Suggested Test Scenarios:
 ${suggestedTests.map(t => `- ${t}`).join('\n') || 'Standard scenarios'}
 
 Requirements:
 1. Test every exported function and class method
 2. Include happy path, edge cases, and error handling tests
 3. Mock all external dependencies using ${framework} mocking (jest.mock() or similar)
 4. Use descriptive test names following "should [expected behavior] when [condition]" pattern
 5. Include setup/teardown as needed (beforeEach, afterEach)
 6. Target ${coverageTarget}% code coverage
 7. Add comments explaining complex test scenarios
 8. Use proper assertions (expect, toBe, toEqual, toThrow, etc.)
 9. Test async functions properly with async/await
 10. Include boundary value tests for numeric inputs
 11. IMPORTANT: You MUST require the module under test using EXACTLY: const { ... } = require('${requirePath}');
 12. IMPORTANT: If you mock local relative modules (e.g. starting with './' or '../'), they must be relative to the "__tests__" directory.
     The folder containing the module is "${moduleDir}". Any relative mock must be adjusted to point to the correct file relative to "__tests__".
     For example:
     - If the module imports "./gemini.service", mock it using: jest.mock('${testToModuleFolder}/gemini.service')
     - If the module imports "../utils/logger", mock it using: jest.mock('${testToModuleFolder}/../utils/logger')
 
 Generate ONLY the test code, no explanations. Start with imports and end with the last test case.
 Use this structure:
 
 \`\`\`javascript
 // Import statements
 const { functionName } = require('${requirePath}');
// Mock dependencies if needed
jest.mock('${testToModuleFolder}/dependency');

describe('ModuleName', () => {
  // Setup
  beforeEach(() => {
    // Reset mocks
  });

  // Test cases
  describe('functionName', () => {
    test('should handle valid input correctly', () => {
      // Test implementation
    });

    test('should throw error for invalid input', () => {
      // Test implementation
    });

    // More tests...
  });
});
\`\`\`

Generate the complete test file now:`;
  }

  /**
   * Build integration test prompt
   * @param {array} modules - Modules to test together
   * @param {string} framework - Test framework
   * @returns {string} - Formatted prompt
   */
  buildIntegrationTestPrompt(modules, framework) {
    const moduleList = modules.map(m => `- ${m.path}: ${m.summary || 'Module'}`).join('\n');

    return `Generate ${framework} integration tests for these interconnected modules:

Modules:
${moduleList}

Requirements:
1. Test how these modules work together
2. Test data flow between modules
3. Test error propagation
4. Mock external dependencies only (not internal modules)
5. Use descriptive test names
6. Include setup/teardown for integration environment

Generate the complete integration test file:`;
  }

  /**
   * Parse test generation response
   * @param {string} response - Raw response from Bob
   * @param {object} module - Module data
   * @param {string} framework - Test framework
   * @returns {object} - Parsed test data
   */
  parseTestResponse(response, module, framework) {
    // Extract code block from response
    const codeBlockRegex = /```(?:javascript|typescript|js|ts)?\n([\s\S]*?)```/;
    const match = response.match(codeBlockRegex);
    
    let testCode = match ? match[1].trim() : response.trim();

    // If no code block found, try to extract everything that looks like code
    if (!testCode.includes('describe') && !testCode.includes('test')) {
      testCode = response;
    }

    // Count test cases
    const testCount = (testCode.match(/test\(|it\(/g) || []).length;

    // Extract describe blocks
    const describeBlocks = (testCode.match(/describe\(['"](.*?)['"]/g) || [])
      .map(d => d.match(/describe\(['"](.*?)['"]/)[1]);

    // Generate test file name
    const testFileName = this.generateTestFileName(module.path, framework);

    return {
      testCode,
      testCount,
      describeBlocks,
      testFileName,
      framework,
      modulePath: module.path,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * Generate test file name from module path
   * @param {string} modulePath - Original module path
   * @param {string} framework - Test framework
   * @returns {string} - Test file name
   */
  generateTestFileName(modulePath, framework) {
    const pathParts = modulePath.split(/[/\\]/);
    const fileName = pathParts[pathParts.length - 1];
    const nameWithoutExt = fileName.replace(/\.(js|ts|jsx|tsx|py)$/, '');
    
    if (framework === 'pytest') {
      return `test_${nameWithoutExt}.py`;
    }
    
    const isTs = modulePath.endsWith('.ts');
    const isTsx = modulePath.endsWith('.tsx');
    const ext = isTsx ? 'tsx' : (isTs ? 'ts' : 'js');
    return `${nameWithoutExt}.test.${ext}`;
  }

  /**
   * Generate mock code for dependencies
   * @param {array} dependencies - List of dependencies
   * @param {string} framework - Test framework
   * @returns {string} - Mock code
   */
  generateMockCode(dependencies, framework) {
    if (!dependencies || dependencies.length === 0) {
      return '';
    }

    if (framework === 'jest') {
      return dependencies.map(dep => `jest.mock('${dep}');`).join('\n');
    }

    if (framework === 'mocha') {
      return `const sinon = require('sinon');\n` +
             dependencies.map(dep => `// Mock ${dep} with sinon`).join('\n');
    }

    if (framework === 'pytest') {
      return dependencies.map(dep => `@patch('${dep}')`).join('\n');
    }

    return '';
  }
}

module.exports = new BobGenerator();

// Made with Bob
