# TestCraft Pro Frontend

Beautiful, modern frontend for TestCraft Pro built with Tailwind CSS and Material Design 3.

## 🎨 Design

- **Design System**: Material Design 3 (Material You)
- **Framework**: Vanilla JavaScript + Tailwind CSS
- **Icons**: Material Symbols Outlined
- **Theme**: Dark mode with glassmorphism effects

## 📁 Files

### HTML Pages
- **index.html** - Upload page (file/folder/GitHub)
- **progress.html** - Real-time progress tracking
- **results.html** - Test results and auto-fix report (from Stitch design)

### JavaScript Files
- **config.js** - API configuration
- **api.js** - API client for backend communication
- **upload.js** - Upload page functionality
- **progress.js** - Progress tracking with polling
- **results.js** - Results display and export

## 🚀 Quick Start

### Option 1: Open Directly in Browser
```bash
# Navigate to frontend folder
cd testcraft-pro/frontend

# Open index.html in your browser
# On Windows:
start index.html

# On Mac:
open index.html

# On Linux:
xdg-open index.html
```

### Option 2: Use Live Server (Recommended)
```bash
# Install live-server globally
npm install -g live-server

# Start server
cd testcraft-pro/frontend
live-server
```

### Option 3: Python HTTP Server
```bash
cd testcraft-pro/frontend
python -m http.server 8080
# Open http://localhost:8080
```

## 🔧 Configuration

Edit `config.js` to change the backend URL:

```javascript
const API_CONFIG = {
    BASE_URL: 'http://localhost:5000',  // Change for production
    // ...
};
```

## 📱 Pages Overview

### 1. Upload Page (index.html)
- **Three upload methods**: File, Folder, GitHub
- **Drag & drop** support
- **Configuration options**: Framework, coverage target, auto-fix settings
- **Validation**: Checks file types and project structure

### 2. Progress Page (progress.html)
- **Real-time updates** via polling (every 2 seconds)
- **Live activity feed** showing current operations
- **Progress bar** with percentage
- **Stats cards**: Files analyzed, tests generated, auto-fixes, Bob API calls
- **Auto-redirect** to results when complete

### 3. Results Page (results.html)
- **Three tabs**: Test Files, Coverage Report, Fix Report
- **Code viewer** with syntax highlighting
- **Coverage breakdown** with visual progress bars
- **Auto-fix iterations** with detailed metrics
- **Export functionality**: Download tests and reports
- **CI/CD integration** with GitHub Actions YAML

## 🎯 User Flow

```
1. Upload Project (index.html)
   ↓
2. Configure Options
   ↓
3. Start Generation
   ↓
4. Monitor Progress (progress.html)
   ↓
5. View Results (results.html)
   ↓
6. Export Tests & Reports
```

## 🔌 API Integration

The frontend communicates with the backend through these endpoints:

- `POST /api/upload/file` - Upload single file
- `POST /api/upload/project` - Upload folder
- `POST /api/upload/github` - Import from GitHub
- `POST /api/generate/tests` - Start test generation
- `GET /api/generate/status/:sessionId` - Get progress
- `GET /api/generate/results/:sessionId` - Get final results
- `GET /api/export/tests/:sessionId` - Export tests
- `GET /api/export/report/:sessionId` - Export Bob usage report

## 🎨 Design Features

### Material Design 3 Components
- **Glass cards** with backdrop blur
- **Gradient buttons** with hover effects
- **Progress indicators** with animations
- **Icon buttons** with Material Symbols
- **Tab navigation** with smooth transitions

### Color Palette
- **Primary**: `#cfbcff` (Purple)
- **Secondary**: `#cdc0e9` (Light Purple)
- **Tertiary**: `#e7c365` (Gold)
- **Success**: Emerald
- **Error**: Red
- **Background**: `#141218` (Dark)

### Animations
- **Pulse glow** for loading states
- **Smooth transitions** on hover
- **Progress bar** animations
- **Tab switching** transitions

## 📊 Features

### Upload Page
✅ Multiple upload methods
✅ Drag & drop support
✅ File validation
✅ Configuration options
✅ Status messages

### Progress Page
✅ Real-time polling
✅ Live activity feed
✅ Progress tracking
✅ Stats dashboard
✅ Error handling
✅ Auto-redirect

### Results Page
✅ Test file viewer
✅ Code display
✅ Coverage report
✅ Fix iterations
✅ Export functionality
✅ CI/CD integration
✅ Copy to clipboard

## 🚀 Deployment

### Deploy to Netlify
```bash
# Install Netlify CLI
npm install -g netlify-cli

# Deploy
cd testcraft-pro/frontend
netlify deploy --prod
```

### Deploy to Vercel
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
cd testcraft-pro/frontend
vercel --prod
```

### Deploy to GitHub Pages
```bash
# Push to GitHub
git add frontend/
git commit -m "Add frontend"
git push

# Enable GitHub Pages in repository settings
# Set source to main branch, /frontend folder
```

## 🔒 CORS Configuration

The backend is already configured with CORS. If you encounter issues:

1. **Check backend CORS settings** in `backend/src/server.js`
2. **Update API_CONFIG.BASE_URL** in `config.js`
3. **Ensure backend is running** on the correct port

## 📝 Notes

- **Session Storage**: Used to persist session ID and project path
- **Polling Interval**: 2 seconds (configurable in progress.js)
- **File Size Limits**: Handled by backend (50MB default)
- **Browser Support**: Modern browsers (Chrome, Firefox, Safari, Edge)

## 🎯 Next Steps

1. ✅ Frontend complete
2. ⏳ Test end-to-end workflow
3. ⏳ Deploy to production
4. ⏳ Create demo video
5. ⏳ Submit to hackathon

## 🐛 Troubleshooting

### "Failed to fetch" error
- Check if backend is running on port 5000
- Verify CORS is enabled
- Check API_CONFIG.BASE_URL in config.js

### Upload not working
- Check file size (max 50MB)
- Verify file types are supported
- Check browser console for errors

### Progress not updating
- Ensure session ID is stored
- Check backend logs
- Verify polling is working (check Network tab)

## 📞 Support

For issues or questions, check:
- Backend logs in terminal
- Browser console (F12)
- Network tab for API calls
- Session storage for stored data

---

**Built with ❤️ for IBM Bob Hackathon**