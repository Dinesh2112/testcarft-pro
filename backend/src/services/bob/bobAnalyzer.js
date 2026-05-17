const bobClient = require('./bobClient');
const logger = require('../../utils/logger');

class BobAnalyzer {
  /**
   * Analyze a code module with Bob AI
   * @param {object} module - Module information
   * @param {string} projectContext - Context about the project
   * @returns {Promise<object>} - Analysis results
   */
  async analyzeModule(module, projectContext = '') {
    try {
      logger.info(`Analyzing module: ${module.path}`);

      const prompt = this.buildAnalysisPrompt(module, projectContext);
      const response = await bobClient.analyzeCode(prompt);
      
      // Parse Bob's response
      const analysis = this.parseAnalysisResponse(response, module);
      
      logger.info(`Module analysis completed: ${module.path}`);
      return analysis;

    } catch (error) {
      logger.error(`Failed to analyze module: ${module.path}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Analyze entire project with Bob AI
   * @param {object} project - Project information
   * @returns {Promise<object>} - Project analysis
   */
  async analyzeProject(project) {
    try {
      logger.info(`Analyzing project: ${project.name}`);

      const prompt = this.buildProjectAnalysisPrompt(project);
      const response = await bobClient.analyzeCode(prompt);
      
      const analysis = this.parseProjectAnalysisResponse(response, project);
      
      logger.info(`Project analysis completed: ${project.name}`);
      return analysis;

    } catch (error) {
      logger.error(`Failed to analyze project: ${project.name}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Build analysis prompt for a module
   * @param {object} module - Module data
   * @param {string} projectContext - Project context
   * @returns {string} - Formatted prompt
   */
  buildAnalysisPrompt(module, projectContext) {
    return `Analyze this code module and provide detailed insights:

Module Path: ${module.path}
Language: ${module.language || 'JavaScript'}

Code:
\`\`\`${module.language || 'javascript'}
${module.code}
\`\`\`

${projectContext ? `Project Context:\n${projectContext}\n` : ''}

Please provide:
1. A brief summary of what this module does (2-3 sentences)
2. List all exported functions/classes with their signatures
3. List all dependencies (imports/requires)
4. Identify potential edge cases and error-prone areas
5. Rate testability from 1-10 with explanation
6. Suggest test scenarios that should be covered

Format your response as JSON with these keys:
{
  "summary": "...",
  "exports": [{"name": "...", "type": "function|class", "signature": "..."}],
  "dependencies": ["..."],
  "edgeCases": ["..."],
  "testability": {"score": 8, "explanation": "..."},
  "suggestedTests": ["..."]
}`;
  }

  /**
   * Build analysis prompt for entire project
   * @param {object} project - Project data
   * @returns {string} - Formatted prompt
   */
  buildProjectAnalysisPrompt(project) {
    const fileList = project.files.map(f => `- ${f.path} (${f.language})`).join('\n');
    
    return `Analyze this software project and provide high-level insights:

Project: ${project.name}
Total Files: ${project.stats.totalFiles}
Languages: ${Array.isArray(project.stats.languages) ? project.stats.languages.join(', ') : Object.keys(project.stats.languages || {}).join(', ')}

File Structure:
${fileList}

Please provide:
1. Overall project architecture and purpose
2. Main modules and their relationships
3. Testing priorities (which modules need tests most)
4. Potential integration points
5. Overall code quality assessment
6. Recommendations for test strategy

Format your response as JSON with these keys:
{
  "architecture": "...",
  "mainModules": [{"name": "...", "purpose": "...", "priority": "high|medium|low"}],
  "testingPriorities": ["..."],
  "integrationPoints": ["..."],
  "qualityAssessment": "...",
  "testStrategy": "..."
}`;
  }

  /**
   * Parse Bob's analysis response
   * @param {string} response - Raw response from Bob
   * @param {object} module - Module data
   * @returns {object} - Parsed analysis
   */
  parseAnalysisResponse(response, module) {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          ...parsed,
          modulePath: module.path,
          analyzedAt: new Date().toISOString()
        };
      }
    } catch (error) {
      logger.warn('Failed to parse JSON from Bob response, using fallback');
    }

    // Fallback: return structured data from text response
    return {
      summary: this.extractSection(response, 'summary') || 'Analysis completed',
      exports: [],
      dependencies: [],
      edgeCases: this.extractList(response, 'edge case'),
      testability: { score: 7, explanation: 'Moderate testability' },
      suggestedTests: this.extractList(response, 'test'),
      modulePath: module.path,
      analyzedAt: new Date().toISOString(),
      rawResponse: response
    };
  }

  /**
   * Parse project analysis response
   * @param {string} response - Raw response from Bob
   * @param {object} project - Project data
   * @returns {object} - Parsed analysis
   */
  parseProjectAnalysisResponse(response, project) {
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          ...parsed,
          projectName: project.name,
          analyzedAt: new Date().toISOString()
        };
      }
    } catch (error) {
      logger.warn('Failed to parse JSON from Bob response, using fallback');
    }

    return {
      architecture: this.extractSection(response, 'architecture') || 'Project structure analyzed',
      mainModules: [],
      testingPriorities: this.extractList(response, 'priority'),
      integrationPoints: [],
      qualityAssessment: 'Good',
      testStrategy: this.extractSection(response, 'strategy') || 'Comprehensive testing recommended',
      projectName: project.name,
      analyzedAt: new Date().toISOString(),
      rawResponse: response
    };
  }

  /**
   * Extract a section from text response
   * @param {string} text - Response text
   * @param {string} keyword - Section keyword
   * @returns {string} - Extracted section
   */
  extractSection(text, keyword) {
    const regex = new RegExp(`${keyword}[:\\s]+([^\\n]+)`, 'i');
    const match = text.match(regex);
    return match ? match[1].trim() : '';
  }

  /**
   * Extract list items from text response
   * @param {string} text - Response text
   * @param {string} keyword - List keyword
   * @returns {array} - Extracted items
   */
  extractList(text, keyword) {
    const items = [];
    const lines = text.split('\n');
    let inSection = false;

    for (const line of lines) {
      if (line.toLowerCase().includes(keyword)) {
        inSection = true;
        continue;
      }
      if (inSection && (line.startsWith('-') || line.startsWith('•') || /^\d+\./.test(line))) {
        items.push(line.replace(/^[-•\d.]\s*/, '').trim());
      } else if (inSection && line.trim() === '') {
        break;
      }
    }

    return items;
  }
}

module.exports = new BobAnalyzer();

// Made with Bob
