const bobClient = require('./bobClient');
const logger = require('../../utils/logger');

class BobFixer {
  /**
   * Fix a failing test using Bob AI
   * @param {object} failure - Test failure information
   * @param {string} testCode - The failing test code
   * @param {string} sourceCode - The source code being tested
   * @returns {Promise<object>} - Fix result
   */
  async fixFailingTest(failure, testCode, sourceCode) {
    try {
      logger.info(`Fixing failing test: ${failure.testName}`);

      const prompt = this.buildFixPrompt(failure, testCode, sourceCode);
      const response = await bobClient.fixTest(prompt);
      
      const fix = this.parseFixResponse(response, failure);
      
      logger.info(`Fix generated for test: ${failure.testName}`);
      return fix;

    } catch (error) {
      logger.error(`Failed to fix test: ${failure.testName}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Build fix prompt for Bob AI
   * @param {object} failure - Failure details
   * @param {string} testCode - Test code
   * @param {string} sourceCode - Source code
   * @returns {string} - Formatted prompt
   */
  buildFixPrompt(failure, testCode, sourceCode) {
    return `A test is failing. Fix ONLY the test code — do NOT suggest changes to the source code.

Failing Test Information:
- Test File: ${failure.testFile}
- Test Name: ${failure.testName}
- Error Type: ${failure.errorType}
- Error Message: ${failure.errorMessage}
${failure.expected ? `- Expected: ${failure.expected}` : ''}
${failure.received ? `- Received: ${failure.received}` : ''}

Stack Trace:
${failure.stackTrace || 'Not available'}

The Failing Test Code:
\`\`\`javascript
${testCode}
\`\`\`

The Source Code Being Tested:
\`\`\`javascript
${sourceCode}
\`\`\`

Common Fix Patterns to Consider:
1. Wrong assertion type (toBe vs toEqual vs toStrictEqual)
   - toBe: for primitives and reference equality
   - toEqual: for object/array value equality
   - toStrictEqual: strict equality including undefined properties

2. Missing or incorrect mock setup
   - Mock return values don't match actual function behavior
   - Mock not called before the test runs
   - Mock not reset between tests

3. Incorrect expected value
   - Expected value doesn't match actual function output
   - Wrong data type in expectation

4. Async/await issues
   - Missing await keyword
   - Not returning promise
   - Timeout issues

5. Wrong assertion for error testing
   - Use expect(() => fn()).toThrow() for sync errors
   - Use await expect(fn()).rejects.toThrow() for async errors

6. Incorrect mock return type
   - Mock returns wrong data structure
   - Mock returns undefined when should return value

7. Missing test setup/teardown
   - State not reset between tests
   - Dependencies not properly initialized

8. Scope issues
   - Variables not accessible in test
   - Closure problems

Analyze the error and fix the test code. Return ONLY the corrected test function code.
Add a one-line comment explaining the root cause of the failure.

Example format:
\`\`\`javascript
// Fixed: Changed toBe to toEqual for object comparison
test('should return user object', () => {
  const result = getUser(1);
  expect(result).toEqual({ id: 1, name: 'John' }); // Was toBe, now toEqual
});
\`\`\`

Now fix the failing test:`;
  }

  /**
   * Parse fix response from Bob
   * @param {string} response - Raw response
   * @param {object} failure - Original failure
   * @returns {object} - Parsed fix
   */
  parseFixResponse(response, failure) {
    // Extract code block
    const codeBlockRegex = /```(?:javascript|typescript|js|ts)?\n([\s\S]*?)```/;
    const match = response.match(codeBlockRegex);
    
    let fixedCode = match ? match[1].trim() : response.trim();

    // Extract root cause comment
    const rootCauseMatch = response.match(/(?:Fixed|Root cause|Issue):\s*(.+?)(?:\n|$)/i);
    const rootCause = rootCauseMatch ? rootCauseMatch[1].trim() : 'Test assertion or setup corrected';

    // Extract the specific change made
    const changeDescription = this.extractChangeDescription(response);

    return {
      fixedCode,
      rootCause,
      changeDescription,
      originalTestName: failure.testName,
      originalError: failure.errorMessage,
      fixedAt: new Date().toISOString()
    };
  }

  /**
   * Extract change description from response
   * @param {string} response - Bob's response
   * @returns {string} - Change description
   */
  extractChangeDescription(response) {
    // Look for common patterns
    const patterns = [
      /Changed\s+(.+?)(?:\n|$)/i,
      /Fixed\s+by\s+(.+?)(?:\n|$)/i,
      /Updated\s+(.+?)(?:\n|$)/i,
      /Corrected\s+(.+?)(?:\n|$)/i
    ];

    for (const pattern of patterns) {
      const match = response.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    return 'Test code updated to fix assertion';
  }

  /**
   * Validate that a fix is reasonable
   * @param {string} originalCode - Original test code
   * @param {string} fixedCode - Fixed test code
   * @returns {boolean} - Whether fix is valid
   */
  validateFix(originalCode, fixedCode) {
    // Basic validation checks
    
    // 1. Fixed code should not be empty
    if (!fixedCode || fixedCode.trim().length === 0) {
      logger.warn('Fix validation failed: Empty fixed code');
      return false;
    }

    // 2. Fixed code should still contain test structure
    if (!fixedCode.includes('expect') && !fixedCode.includes('assert')) {
      logger.warn('Fix validation failed: No assertions found');
      return false;
    }

    // 3. Fixed code should not be identical to original
    if (originalCode.trim() === fixedCode.trim()) {
      logger.warn('Fix validation failed: No changes made');
      return false;
    }

    // 4. Fixed code should have valid syntax (basic check)
    const openBraces = (fixedCode.match(/\{/g) || []).length;
    const closeBraces = (fixedCode.match(/\}/g) || []).length;
    if (openBraces !== closeBraces) {
      logger.warn('Fix validation failed: Unbalanced braces');
      return false;
    }

    return true;
  }

  /**
   * Generate fix summary for reporting
   * @param {object} fix - Fix details
   * @param {object} failure - Original failure
   * @returns {object} - Fix summary
   */
  generateFixSummary(fix, failure) {
    return {
      testName: failure.testName,
      testFile: failure.testFile,
      originalError: {
        type: failure.errorType,
        message: failure.errorMessage,
        expected: failure.expected,
        received: failure.received
      },
      fix: {
        rootCause: fix.rootCause,
        changeDescription: fix.changeDescription,
        fixedAt: fix.fixedAt
      },
      codeChange: {
        before: failure.testCode?.substring(0, 200) + '...',
        after: fix.fixedCode.substring(0, 200) + '...'
      }
    };
  }
}

module.exports = new BobFixer();

// Made with Bob
