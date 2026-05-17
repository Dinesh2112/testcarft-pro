const fileHandler = require('../utils/fileHandler');
const projectParser = require('../services/parser/projectParser');
const logger = require('../utils/logger');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

class UploadController {
  /**
   * Upload single file
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async uploadFile(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({
          error: 'No file uploaded',
          message: 'Please provide a file to upload'
        });
      }

      logger.info(`File upload started: ${req.file.originalname}`);

      // Create a unique project directory for the single file to prevent path/directory type clashes
      const projectId = uuidv4();
      const projectDir = path.join(fileHandler.uploadDir, projectId);
      await fileHandler.ensureDir(projectDir);

      const filePath = path.join(projectDir, req.file.originalname);
      const fs = require('fs').promises;

      if (req.file.path) {
        await fs.copyFile(req.file.path, filePath);
        await fs.unlink(req.file.path).catch(() => {});
      } else if (req.file.buffer) {
        await fs.writeFile(filePath, req.file.buffer);
      }

      logger.info(`File saved inside container directory: ${filePath}`);

      // Parse if it's a code file
      const ext = path.extname(req.file.originalname);
      const isCodeFile = ['.js', '.jsx', '.ts', '.tsx', '.py'].includes(ext);

      let analysis = null;
      if (isCodeFile) {
        const content = await fileHandler.readFile(filePath);
        analysis = {
          language: this.detectLanguage(ext),
          lines: content.split('\n').length,
          size: req.file.size
        };
      }

      // Return response with project structure expected by frontend, providing projectDir as path
      res.json({
        success: true,
        projectId,
        project: {
          name: req.file.originalname,
          path: projectDir, // Pass the parent directory path!
          size: req.file.size,
          type: req.file.mimetype,
          fileCount: 1,
          analysis
        }
      });

    } catch (error) {
      logger.error('File upload failed', { error: error.message });
      res.status(500).json({
        error: 'Upload failed',
        message: error.message
      });
    }
  }

  /**
   * Upload project (zip file or multiple files from folder)
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async uploadProject(req, res) {
    try {
      // Handle both single file (zip) and multiple files (folder)
      const files = req.files || (req.file ? [req.file] : []);
      
      if (files.length === 0) {
        return res.status(400).json({
          error: 'No files uploaded',
          message: 'Please provide files or a zip file containing your project'
        });
      }

      logger.info(`Project upload started: ${files.length} file(s)`);

      const projectId = uuidv4();
      const projectDir = path.join(fileHandler.uploadDir, projectId);
      await fileHandler.ensureDir(projectDir);

      const fs = require('fs').promises;

      // Move/copy files from temp upload location to project directory
      for (const file of files) {
        // Use webkitRelativePath-style originalname to preserve folder structure
        const relativePath = file.originalname || file.filename;
        const destPath = path.join(projectDir, relativePath);
        const destDir = path.dirname(destPath);
        await fileHandler.ensureDir(destDir);

        // file.path = temp location on disk (from diskStorage)
        if (file.path) {
          await fs.copyFile(file.path, destPath);
          // Clean up temp file
          await fs.unlink(file.path).catch(() => {});
        } else if (file.buffer) {
          // Fallback for memoryStorage
          await fileHandler.writeFile(destPath, file.buffer);
        }
      }

      // Parse project
      const project = await projectParser.parseProject(projectDir);

      res.json({
        success: true,
        projectId,
        project: {
          name: project.name || 'Uploaded Project',
          path: projectDir,
          fileCount: files.length,
          stats: project.stats || {
            totalFiles: files.length,
            totalLines: 0,
            totalSize: files.reduce((sum, f) => sum + (f.size || 0), 0)
          }
        }
      });

    } catch (error) {
      logger.error('Project upload failed', { error: error.message, stack: error.stack });
      res.status(500).json({
        error: 'Project upload failed',
        message: error.message
      });
    }
  }

  /**
   * Upload from GitHub URL
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async uploadFromGitHub(req, res) {
    try {
      const { repoUrl, branch = 'main' } = req.body;

      if (!repoUrl) {
        return res.status(400).json({
          error: 'Repository URL is required'
        });
      }

      logger.info(`GitHub import started: ${repoUrl}`);

      const projectId = uuidv4();
      const git = require('simple-git');

      // Clone repository
      const clonePath = path.join(
        process.env.UPLOAD_DIR || './uploads',
        `github-${projectId}`
      );

      await fileHandler.ensureDir(clonePath);

      const gitClient = git();
      await gitClient.clone(repoUrl, clonePath, ['--depth', '1', '--branch', branch]);

      // Parse project
      const project = await projectParser.parseProject(clonePath);

      res.json({
        success: true,
        projectId,
        project: {
          name: project.name,
          path: clonePath,
          source: 'github',
          repoUrl,
          branch,
          stats: {
            totalFiles: project.stats.totalFiles,
            totalLines: project.stats.totalLines,
            languages: project.stats.languageList
          },
          projectInfo: project.projectInfo
        }
      });

    } catch (error) {
      logger.error('GitHub import failed', { error: error.message });
      res.status(500).json({
        error: 'GitHub import failed',
        message: error.message
      });
    }
  }

  /**
   * Find project root directory (skip wrapper folders)
   * @param {string} extractPath - Extracted path
   * @returns {Promise<string>} - Project root path
   */
  async findProjectRoot(extractPath) {
    const fs = require('fs').promises;

    // Check if current directory has package.json or other project indicators
    const indicators = ['package.json', 'requirements.txt', 'pom.xml', 'src', 'lib'];

    for (const indicator of indicators) {
      const indicatorPath = path.join(extractPath, indicator);
      try {
        await fs.access(indicatorPath);
        return extractPath; // Found indicator, this is the root
      } catch {
        // Indicator not found, continue
      }
    }

    // Check subdirectories
    const entries = await fs.readdir(extractPath, { withFileTypes: true });
    const dirs = entries.filter(e => e.isDirectory());

    if (dirs.length === 1) {
      // Only one subdirectory, likely the actual project
      return this.findProjectRoot(path.join(extractPath, dirs[0].name));
    }

    // Default to extract path
    return extractPath;
  }

  /**
   * Detect language from file extension
   * @param {string} ext - File extension
   * @returns {string} - Language name
   */
  detectLanguage(ext) {
    const languageMap = {
      '.js': 'javascript',
      '.jsx': 'javascript',
      '.ts': 'typescript',
      '.tsx': 'typescript',
      '.py': 'python',
      '.java': 'java',
      '.cs': 'csharp'
    };

    return languageMap[ext] || 'unknown';
  }

  /**
   * Get upload status
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async getUploadStatus(req, res) {
    try {
      const { projectId } = req.params;

      // In a real app, check database for project status
      // For now, just return a simple response

      res.json({
        projectId,
        status: 'uploaded',
        message: 'Project uploaded successfully'
      });

    } catch (error) {
      logger.error('Failed to get upload status', { error: error.message });
      res.status(500).json({
        error: 'Failed to get status',
        message: error.message
      });
    }
  }
}

module.exports = new UploadController();

// Made with Bob
