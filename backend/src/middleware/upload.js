const multer = require('multer');
const path = require('path');
const fs = require('fs');
const logger = require('../utils/logger');

// Configure multer for DISK storage (not memory — prevents RAM overflow on large folders)
const uploadDir = process.env.UPLOAD_DIR || './uploads';

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Create uploads dir if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Preserve original filename with a unique prefix
    const uniquePrefix = Date.now() + '-' + Math.round(Math.random() * 1E4);
    cb(null, uniquePrefix + '-' + file.originalname.replace(/[/\\]/g, '_'));
  }
});

// File filter - Allow all common project files
const fileFilter = (req, file, cb) => {
  // Blocked extensions (binary files, images, etc.)
  const blockedExtensions = [
    '.exe', '.dll', '.so', '.dylib',
    '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.ico',
    '.mp3', '.mp4', '.avi', '.mov',
    '.pdf', '.doc', '.docx', '.xls', '.xlsx'
  ];

  const ext = path.extname(file.originalname).toLowerCase();
  
  // Block specific file types, allow everything else
  if (blockedExtensions.includes(ext)) {
    cb(null, false);  // Silently skip instead of erroring
  } else {
    cb(null, true);  // Allow all other files
  }
};

// Configure multer
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 52428800, // 50MB default per file
    files: 1000  // Allow up to 1000 files for large project uploads
  }
});

// Middleware for single file upload
const uploadSingle = upload.single('file');

// Middleware for multiple files upload (for folder upload)
const uploadMultiple = upload.array('project', 500);  // Allow up to 500 files

// Middleware for project upload (handles both single file and multiple files)
const uploadProject = upload.any();  // Accept any field name and multiple files

// Error handling middleware
const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    logger.error('Multer error', { error: err.message, code: err.code });
    
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'File too large',
        message: `Maximum file size is ${process.env.MAX_FILE_SIZE || '50MB'}`
      });
    }
    
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        error: 'Too many files',
        message: 'Maximum 1000 files allowed. Try uploading as a zip file instead.'
      });
    }
    
    return res.status(400).json({
      error: 'Upload error',
      message: err.message
    });
  }
  
  if (err) {
    logger.error('Upload error', { error: err.message });
    return res.status(400).json({
      error: 'Upload failed',
      message: err.message
    });
  }
  
  next();
};

module.exports = {
  uploadSingle,
  uploadMultiple,
  uploadProject,
  handleUploadError
};

// Made with Bob
