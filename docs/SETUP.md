# TestCraft Pro - Setup Guide

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ installed
- npm or yarn package manager
- IBM watsonx API key (for Bob AI)
- Git (optional, for GitHub integration)

### Installation

1. **Clone or navigate to project**
```bash
cd testcraft-pro/backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment variables**
```bash
# Copy .env.example to .env
cp .env.example .env

# Edit .env and add your IBM Bob API credentials
```

4. **Start the server**
```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

Server will start on `http://localhost:5000`

---

## 🔑 IBM Bob API Setup

### Getting Your API Key

1. Go to [IBM Cloud](https://cloud.ibm.com/)
2. Create an account or sign in
3. Navigate to **watsonx.ai**
4. Create a new project
5. Get your API key from **Manage → Access (IAM) → API keys**
6. Get your project ID from your watsonx project settings

### Configure .env

```env
BOB_API_URL=https://us-south.ml.cloud.ibm.com/ml/v1/text/generation
BOB_API_KEY=your-actual-api-key-here
BOB_PROJECT_ID=your-project-id-here
BOB_MODEL_ID=ibm/granite-13b-chat-v2
```

---

## 📡 API Endpoints

### Upload Endpoints

**Upload Single File**
```bash
POST /api/upload/file
Content-Type: multipart/form-data

# Example with curl
curl -X POST http://localhost:5000/api/upload/file \
  -F "file=@/path/to/your/file.js"
```

**Upload Project (Zip)**
```bash
POST /api/upload/project
Content-Type: multipart/form-data

# Example
curl -X POST http://localhost:5000/api/upload/project \
  -F "project=@/path/to/your/project.zip"
```

**Import from GitHub**
```bash
POST /api/upload/github
Content-Type: application/json

{
  "repoUrl": "https://github.com/username/repo",
  "branch": "main"
}
```

### Generation Endpoints

**Generate Tests**
```bash
POST /api/generate/tests
Content-Type: application/json

{
  "projectPath": "/path/to/uploaded/project",
  "options": {
    "framework": "jest",
    "coverageTarget": 85,
    "autoFix": true,
    "maxIterations": 5,
    "maxFiles": 10
  }
}

# Response
{
  "sessionId": "uuid-here",
  "status": "started",
  "message": "Test generation started"
}
```

**Check Status**
```bash
GET /api/generate/status/:sessionId

# Response
{
  "sessionId": "uuid",
  "status": "completed",
  "currentPhase": "completed",
  "progress": 100,
  "project": {...},
  "testResults": {...},
  "fixResults": {...}
}
```

**Get Results**
```bash
GET /api/generate/results/:sessionId

# Response includes:
# - Generated tests
# - Test results
# - Fix iterations
# - Bob usage statistics
```

### Export Endpoints

**Export Bob Usage Report**
```bash
GET /api/export/report/:sessionId

# Returns JSON with:
# - Total API calls
# - Tokens used
# - Task breakdown
# - Detailed log
```

---

## 🧪 Testing the API

### 1. Health Check
```bash
curl http://localhost:5000/api/health
```

### 2. API Info
```bash
curl http://localhost:5000/api/info
```

### 3. Complete Workflow Test

**Step 1: Upload a project**
```bash
curl -X POST http://localhost:5000/api/upload/project \
  -F "project=@./test-project.zip" \
  > upload-response.json

# Extract projectPath from response
```

**Step 2: Generate tests**
```bash
curl -X POST http://localhost:5000/api/generate/tests \
  -H "Content-Type: application/json" \
  -d '{
    "projectPath": "/path/from/upload/response",
    "options": {
      "framework": "jest",
      "autoFix": true,
      "coverageTarget": 85
    }
  }' \
  > generate-response.json

# Extract sessionId from response
```

**Step 3: Monitor progress**
```bash
# Poll this endpoint every few seconds
curl http://localhost:5000/api/generate/status/SESSION_ID
```

**Step 4: Get results**
```bash
curl http://localhost:5000/api/generate/results/SESSION_ID
```

**Step 5: Export Bob report**
```bash
curl http://localhost:5000/api/export/report/SESSION_ID \
  > bob-usage-report.json
```

---

## 🐛 Troubleshooting

### Server won't start

**Issue:** Port already in use
```bash
# Solution: Change PORT in .env or kill process using port 5000
# Windows:
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Linux/Mac:
lsof -ti:5000 | xargs kill -9
```

**Issue:** Missing dependencies
```bash
# Solution: Reinstall
rm -rf node_modules package-lock.json
npm install
```

### Bob API errors

**Issue:** 401 Unauthorized
- Check your `BOB_API_KEY` in .env
- Verify key is active in IBM Cloud

**Issue:** 404 Not Found
- Check `BOB_API_URL` is correct
- Verify `BOB_PROJECT_ID` exists

**Issue:** Rate limiting
- IBM watsonx has rate limits
- Wait and retry
- Consider upgrading plan

### Upload errors

**Issue:** File too large
- Check `MAX_FILE_SIZE` in .env
- Default is 50MB
- Increase if needed

**Issue:** Invalid file type
- Only code files and zip files allowed
- Check `fileFilter` in `middleware/upload.js`

### Test execution errors

**Issue:** Jest/Mocha not found
```bash
# Solution: Install in project directory
cd /path/to/uploaded/project
npm install --save-dev jest
# or
npm install --save-dev mocha
```

**Issue:** Tests timeout
- Increase `SANDBOX_TIMEOUT` in .env
- Default is 60 seconds

---

## 📊 Monitoring

### Logs

Logs are written to:
- `backend/logs/combined.log` - All logs
- `backend/logs/error.log` - Errors only
- Console output - Real-time

### Bob Usage Tracking

Every Bob API call is tracked:
- Input tokens
- Output tokens
- Duration
- Task type
- Success/failure

Access via: `GET /api/export/report/:sessionId`

---

## 🔒 Security Notes

### Production Deployment

1. **Environment Variables**
   - Never commit `.env` to git
   - Use environment-specific configs
   - Rotate API keys regularly

2. **File Uploads**
   - Validate file types strictly
   - Scan for malicious content
   - Limit file sizes
   - Clean up old uploads

3. **API Security**
   - Add authentication (JWT)
   - Implement rate limiting
   - Use HTTPS only
   - Validate all inputs

4. **Sandbox Isolation**
   - Run tests in isolated environment
   - Limit resource usage
   - Timeout long-running tests
   - Clean up after execution

---

## 🚀 Deployment

### Deploy to Render

1. Create account on [Render](https://render.com)
2. Connect GitHub repository
3. Create new Web Service
4. Configure:
   - Build Command: `cd backend && npm install`
   - Start Command: `cd backend && npm start`
   - Add environment variables from .env

### Deploy to Railway

1. Create account on [Railway](https://railway.app)
2. New Project → Deploy from GitHub
3. Add environment variables
4. Deploy

### Deploy to Heroku

```bash
# Install Heroku CLI
heroku login
heroku create testcraft-pro-api

# Set environment variables
heroku config:set BOB_API_KEY=your-key
heroku config:set BOB_PROJECT_ID=your-project-id

# Deploy
git push heroku main
```

---

## 📞 Support

For issues or questions:
- Check logs in `backend/logs/`
- Review error messages
- Verify environment variables
- Test Bob API connection separately

---

## 🎯 Next Steps

1. ✅ Backend API is ready
2. ⏳ Build frontend UI
3. ⏳ Connect frontend to API
4. ⏳ Test end-to-end workflow
5. ⏳ Deploy to production
6. ⏳ Create demo video
7. ⏳ Submit to hackathon

---

**Built for IBM Bob Hackathon 2026**