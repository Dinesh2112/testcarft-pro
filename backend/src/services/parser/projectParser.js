const fs = require('fs').promises;
const path = require('path');
const logger = require('../../utils/logger');

class ProjectParser {
  constructor() {
    this.supportedExtensions = {
      javascript: ['.js', '.jsx', '.mjs'],
      typescript: ['.ts', '.tsx'],
      python: ['.py'],
      java: ['.java'],
      csharp: ['.cs']
    };
    
    this.ignoredDirs = [
      'node_modules',
      '.git',
      'dist',
      'build',
      'coverage',
      '.next',
      '__pycache__',
      'venv',
      'env',
      '.venv'
    ];
  }

  /**
   * Parse a project directory
   * @param {string} projectPath - Path to project
   * @returns {Promise<object>} - Parsed project data
   */
  async parseProject(projectPath) {
    try {
      logger.info(`Parsing project: ${projectPath}`);

      const startTime = Date.now();
      
      // Build file tree
      const fileTree = await this.buildFileTree(projectPath);
      
      // Collect all code files
      const codeFiles = await this.collectCodeFiles(projectPath);
      
      // Calculate statistics
      const stats = await this.calculateStats(codeFiles);
      
      // Detect project type and framework
      const projectInfo = await this.detectProjectInfo(projectPath);
      
      const duration = Date.now() - startTime;
      
      logger.info(`Project parsed in ${duration}ms - ${codeFiles.length} files found`);

      return {
        name: path.basename(projectPath),
        path: projectPath,
        fileTree,
        files: codeFiles,
        stats,
        projectInfo,
        parsedAt: new Date().toISOString(),
        parseTime: duration
      };

    } catch (error) {
      logger.error(`Failed to parse project: ${projectPath}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Build file tree structure
   * @param {string} dirPath - Directory path
   * @param {string} basePath - Base path for relative paths
   * @returns {Promise<object>} - File tree
   */
  async buildFileTree(dirPath, basePath = null) {
    if (!basePath) basePath = dirPath;

    const name = path.basename(dirPath);
    const relativePath = path.relative(basePath, dirPath);

    try {
      const stats = await fs.stat(dirPath);

      if (stats.isFile()) {
        const ext = path.extname(dirPath);
        const language = this.detectLanguage(ext);
        
        return {
          name,
          type: 'file',
          path: relativePath || name,
          extension: ext,
          language,
          size: stats.size
        };
      }

      if (stats.isDirectory()) {
        // Skip ignored directories
        if (this.ignoredDirs.includes(name)) {
          return null;
        }

        const children = await fs.readdir(dirPath);
        const childNodes = await Promise.all(
          children.map(child => 
            this.buildFileTree(path.join(dirPath, child), basePath)
          )
        );

        return {
          name,
          type: 'directory',
          path: relativePath || name,
          children: childNodes.filter(node => node !== null)
        };
      }

    } catch (error) {
      logger.warn(`Error reading path: ${dirPath}`, { error: error.message });
      return null;
    }
  }

  /**
   * Collect all code files from project
   * @param {string} dirPath - Directory path
   * @returns {Promise<array>} - Array of code files
   */
  async collectCodeFiles(dirPath) {
    const files = [];

    async function walk(currentPath) {
      try {
        const entries = await fs.readdir(currentPath, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(currentPath, entry.name);

          if (entry.isDirectory()) {
            // Skip ignored directories
            if (this.ignoredDirs.includes(entry.name)) {
              continue;
            }
            await walk.call(this, fullPath);
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name);
            const language = this.detectLanguage(ext);
            
            if (language) {
              const stats = await fs.stat(fullPath);
              const relativePath = path.relative(dirPath, fullPath);
              
              files.push({
                name: entry.name,
                path: relativePath,
                fullPath,
                language,
                extension: ext,
                size: stats.size
              });
            }
          }
        }
      } catch (error) {
        logger.warn(`Error walking directory: ${currentPath}`, { error: error.message });
      }
    }

    await walk.call(this, dirPath);
    return files;
  }

  /**
   * Read file content
   * @param {string} filePath - File path
   * @returns {Promise<string>} - File content
   */
  async readFileContent(filePath) {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return content;
    } catch (error) {
      logger.error(`Failed to read file: ${filePath}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Calculate project statistics
   * @param {array} files - Array of files
   * @returns {Promise<object>} - Statistics
   */
  async calculateStats(files) {
    const stats = {
      totalFiles: files.length,
      totalSize: 0,
      totalLines: 0,
      languages: {},
      filesByLanguage: {}
    };

    for (const file of files) {
      stats.totalSize += file.size;

      // Count by language
      if (!stats.languages[file.language]) {
        stats.languages[file.language] = 0;
        stats.filesByLanguage[file.language] = [];
      }
      stats.languages[file.language]++;
      stats.filesByLanguage[file.language].push(file.path);

      // Count lines (for small files only to avoid memory issues)
      if (file.size < 1024 * 1024) { // Less than 1MB
        try {
          const content = await this.readFileContent(file.fullPath);
          const lines = content.split('\n').length;
          stats.totalLines += lines;
          file.lines = lines;
        } catch (error) {
          // Skip if can't read
        }
      }
    }

    // Convert languages object to array
    stats.languageList = Object.keys(stats.languages).map(lang => ({
      name: lang,
      count: stats.languages[lang],
      percentage: ((stats.languages[lang] / stats.totalFiles) * 100).toFixed(1)
    }));

    return stats;
  }

  /**
   * Detect project type and framework
   * @param {string} projectPath - Project path
   * @returns {Promise<object>} - Project info
   */
  async detectProjectInfo(projectPath) {
    const info = {
      type: 'unknown',
      framework: null,
      packageManager: null,
      testFramework: null
    };

    try {
      // Check for package.json (Node.js)
      const packageJsonPath = path.join(projectPath, 'package.json');
      try {
        const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
        info.type = 'nodejs';
        info.packageManager = 'npm';
        
        // Detect framework
        const deps = { ...packageJson.dependencies, ...packageJson.devDependencies };
        if (deps.react) info.framework = 'react';
        else if (deps.vue) info.framework = 'vue';
        else if (deps.angular) info.framework = 'angular';
        else if (deps.express) info.framework = 'express';
        else if (deps.next) info.framework = 'nextjs';
        
        // Detect test framework
        if (deps.jest) info.testFramework = 'jest';
        else if (deps.mocha) info.testFramework = 'mocha';
        else if (deps.vitest) info.testFramework = 'vitest';
        
      } catch (e) {
        // No package.json
      }

      // Check for requirements.txt (Python)
      const requirementsPath = path.join(projectPath, 'requirements.txt');
      try {
        await fs.access(requirementsPath);
        info.type = 'python';
        info.packageManager = 'pip';
        
        const requirements = await fs.readFile(requirementsPath, 'utf-8');
        if (requirements.includes('django')) info.framework = 'django';
        else if (requirements.includes('flask')) info.framework = 'flask';
        else if (requirements.includes('fastapi')) info.framework = 'fastapi';
        
        if (requirements.includes('pytest')) info.testFramework = 'pytest';
        
      } catch (e) {
        // No requirements.txt
      }

      // Check for pom.xml (Java/Maven)
      const pomPath = path.join(projectPath, 'pom.xml');
      try {
        await fs.access(pomPath);
        info.type = 'java';
        info.packageManager = 'maven';
        info.testFramework = 'junit';
      } catch (e) {
        // No pom.xml
      }

    } catch (error) {
      logger.warn('Error detecting project info', { error: error.message });
    }

    return info;
  }

  /**
   * Detect language from file extension
   * @param {string} ext - File extension
   * @returns {string|null} - Language name
   */
  detectLanguage(ext) {
    for (const [language, extensions] of Object.entries(this.supportedExtensions)) {
      if (extensions.includes(ext)) {
        return language;
      }
    }
    return null;
  }

  /**
   * Extract imports/requires from code
   * @param {string} code - Source code
   * @param {string} language - Programming language
   * @returns {array} - List of imports
   */
  extractImports(code, language) {
    const imports = [];

    if (language === 'javascript' || language === 'typescript') {
      // ES6 imports
      const es6Regex = /import\s+(?:[\w\s{},*]+\s+from\s+)?['"]([^'"]+)['"]/g;
      let match;
      while ((match = es6Regex.exec(code)) !== null) {
        imports.push(match[1]);
      }

      // CommonJS requires
      const cjsRegex = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
      while ((match = cjsRegex.exec(code)) !== null) {
        imports.push(match[1]);
      }
    } else if (language === 'python') {
      // Python imports
      const pyRegex = /(?:from\s+([\w.]+)\s+)?import\s+([\w\s,*]+)/g;
      let match;
      while ((match = pyRegex.exec(code)) !== null) {
        if (match[1]) imports.push(match[1]);
        const modules = match[2].split(',').map(m => m.trim());
        imports.push(...modules);
      }
    }

    return [...new Set(imports)]; // Remove duplicates
  }
}

module.exports = new ProjectParser();

// Made with Bob
