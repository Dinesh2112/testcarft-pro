const fs = require('fs').promises;
const path = require('path');
const AdmZip = require('adm-zip');
const logger = require('./logger');

class FileHandler {
  constructor() {
    this.uploadDir = process.env.UPLOAD_DIR || './uploads';
    this.generatedDir = process.env.GENERATED_DIR || './generated';
  }

  /**
   * Ensure directory exists
   * @param {string} dirPath - Directory path
   */
  async ensureDir(dirPath) {
    try {
      await fs.access(dirPath);
    } catch {
      await fs.mkdir(dirPath, { recursive: true });
    }
  }

  /**
   * Save uploaded file
   * @param {object} file - Multer file object
   * @returns {Promise<string>} - Saved file path
   */
  async saveUploadedFile(file) {
    try {
      await this.ensureDir(this.uploadDir);
      
      const timestamp = Date.now();
      const filename = `${timestamp}-${file.originalname}`;
      const filepath = path.join(this.uploadDir, filename);
      
      if (file.path) {
        // diskStorage: file is already on disk, just move/copy it
        await fs.copyFile(file.path, filepath);
        await fs.unlink(file.path).catch(() => {});
      } else if (file.buffer) {
        // memoryStorage: write buffer to file
        await fs.writeFile(filepath, file.buffer);
      }
      
      logger.info(`File saved: ${filepath}`);
      return filepath;
    } catch (error) {
      logger.error('Failed to save uploaded file', { error: error.message });
      throw error;
    }
  }

  /**
   * Extract zip file
   * @param {string} zipPath - Path to zip file
   * @param {string} extractTo - Extraction directory
   * @returns {Promise<string>} - Extracted directory path
   */
  async extractZip(zipPath, extractTo = null) {
    try {
      if (!extractTo) {
        const timestamp = Date.now();
        extractTo = path.join(this.uploadDir, `extracted-${timestamp}`);
      }

      await this.ensureDir(extractTo);

      const zip = new AdmZip(zipPath);
      zip.extractAllTo(extractTo, true);

      logger.info(`Zip extracted to: ${extractTo}`);
      return extractTo;
    } catch (error) {
      logger.error('Failed to extract zip', { error: error.message });
      throw error;
    }
  }

  /**
   * Create zip from directory
   * @param {string} sourceDir - Source directory
   * @param {string} outputPath - Output zip path
   * @returns {Promise<string>} - Created zip path
   */
  async createZip(sourceDir, outputPath) {
    try {
      const zip = new AdmZip();
      
      // Add directory contents to zip
      await this.addDirectoryToZip(zip, sourceDir, '');
      
      // Write zip file
      zip.writeZip(outputPath);
      
      logger.info(`Zip created: ${outputPath}`);
      return outputPath;
    } catch (error) {
      logger.error('Failed to create zip', { error: error.message });
      throw error;
    }
  }

  /**
   * Recursively add directory to zip
   * @param {AdmZip} zip - Zip instance
   * @param {string} dirPath - Directory path
   * @param {string} zipPath - Path in zip
   */
  async addDirectoryToZip(zip, dirPath, zipPath) {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      const zipEntryPath = path.join(zipPath, entry.name);

      if (entry.isDirectory()) {
        await this.addDirectoryToZip(zip, fullPath, zipEntryPath);
      } else {
        const content = await fs.readFile(fullPath);
        zip.addFile(zipEntryPath, content);
      }
    }
  }

  /**
   * Write file
   * @param {string} filePath - File path
   * @param {Buffer|string} content - File content
   */
  async writeFile(filePath, content) {
    try {
      await fs.writeFile(filePath, content);
      logger.info(`File written: ${filePath}`);
    } catch (error) {
      logger.error('Failed to write file', { error: error.message });
      throw error;
    }
  }

  /**
   * Copy directory
   * @param {string} source - Source directory
   * @param {string} destination - Destination directory
   */
  async copyDirectory(source, destination) {
    try {
      await this.ensureDir(destination);

      const entries = await fs.readdir(source, { withFileTypes: true });

      for (const entry of entries) {
        const srcPath = path.join(source, entry.name);
        const destPath = path.join(destination, entry.name);

        if (entry.isDirectory()) {
          await this.copyDirectory(srcPath, destPath);
        } else {
          await fs.copyFile(srcPath, destPath);
        }
      }

      logger.info(`Directory copied: ${source} -> ${destination}`);
    } catch (error) {
      logger.error('Failed to copy directory', { error: error.message });
      throw error;
    }
  }

  /**
   * Delete directory recursively
   * @param {string} dirPath - Directory path
   */
  async deleteDirectory(dirPath) {
    try {
      await fs.rm(dirPath, { recursive: true, force: true });
      logger.info(`Directory deleted: ${dirPath}`);
    } catch (error) {
      logger.error('Failed to delete directory', { error: error.message });
      throw error;
    }
  }

  /**
   * Read file content
   * @param {string} filePath - File path
   * @returns {Promise<string>} - File content
   */
  async readFile(filePath) {
    try {
      return await fs.readFile(filePath, 'utf-8');
    } catch (error) {
      logger.error(`Failed to read file: ${filePath}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Write file content
   * @param {string} filePath - File path
   * @param {string} content - Content to write
   */
  async writeFile(filePath, content) {
    try {
      await this.ensureDir(path.dirname(filePath));
      await fs.writeFile(filePath, content, 'utf-8');
      logger.info(`File written: ${filePath}`);
    } catch (error) {
      logger.error(`Failed to write file: ${filePath}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get file stats
   * @param {string} filePath - File path
   * @returns {Promise<object>} - File stats
   */
  async getFileStats(filePath) {
    try {
      return await fs.stat(filePath);
    } catch (error) {
      logger.error(`Failed to get file stats: ${filePath}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Check if file exists
   * @param {string} filePath - File path
   * @returns {Promise<boolean>} - True if exists
   */
  async fileExists(filePath) {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Clean up old uploads
   * @param {number} maxAge - Max age in milliseconds
   */
  async cleanupOldUploads(maxAge = 24 * 60 * 60 * 1000) {
    try {
      const entries = await fs.readdir(this.uploadDir, { withFileTypes: true });
      const now = Date.now();

      for (const entry of entries) {
        const fullPath = path.join(this.uploadDir, entry.name);
        const stats = await fs.stat(fullPath);
        const age = now - stats.mtimeMs;

        if (age > maxAge) {
          if (entry.isDirectory()) {
            await this.deleteDirectory(fullPath);
          } else {
            await fs.unlink(fullPath);
          }
          logger.info(`Cleaned up old upload: ${entry.name}`);
        }
      }
    } catch (error) {
      logger.error('Failed to cleanup old uploads', { error: error.message });
    }
  }
}

module.exports = new FileHandler();

// Made with Bob
