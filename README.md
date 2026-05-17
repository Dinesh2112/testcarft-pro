# 🧪 TestCraft Pro V2 — AI-Powered Test Generation Platform

> **Powered by IBM Watsonx AI (Granite-3-8b-instruct)**

## 🚀 What is TestCraft Pro?

TestCraft Pro is an intelligent test generation platform that automatically writes, runs, and fixes unit test suites for JavaScript and TypeScript projects using IBM Watsonx's Granite-3-8b-instruct model.

**Upload your code → AI generates tests → Tests auto-execute → Failures auto-fix → 100% coverage**

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| 🤖 **AI Test Generation** | Uses IBM Granite-3-8b-instruct to analyze code and generate comprehensive test suites |
| ⚡ **One-Click Workflow** | Upload → Generate → Execute → Fix — all automated |
| 🔄 **Auto-Fix Loop** | AI identifies failing tests, diagnoses root causes, and fixes them automatically (up to 5 iterations) |
| 📊 **Coverage Reports** | Real-time Jest coverage analysis with line, branch, function metrics |
| 📁 **Multiple Inputs** | Supports single file upload, project folder upload, and GitHub repository import |
| 🔷 **TypeScript Support** | Auto-detects TypeScript projects, installs ts-jest, configures compilation |
| 🏗️ **Monorepo Support** | Detects subproject directories (backend/server/api) and redirects intelligently |

## 🛠️ Tech Stack

- **AI Engine:** IBM Watsonx AI — Granite-3-8b-instruct
- **Backend:** Node.js, Express.js
- **Frontend:** HTML5, CSS3, JavaScript (Vanilla)
- **Test Runner:** Jest with full coverage support
- **TypeScript:** ts-jest with automatic configuration
- **Version Control:** Git/GitHub integration

## 📦 Project Structure

```
testcraft-pro/
├── backend/                    # Express.js API server
│   └── src/
│       ├── controllers/        # API route handlers
│       ├── services/
│       │   ├── bob/            # AI integration (analyzer, generator, fixer)
│       │   ├── executor/       # Jest test runner
│       │   ├── fixer/          # Auto-fix orchestrator
│       │   └── parser/         # Project file scanner
│       ├── routes/             # API routes
│       └── utils/              # Logging, file handling
├── frontend/                   # Web dashboard
│   ├── index.html              # Upload page
│   ├── results.html            # Results dashboard
│   ├── css/                    # Stylesheets
│   └── js/                     # Client-side logic
└── demo-samples/               # Sample projects for demo
    └── calculator/             # Demo: 3 modules, 70 tests, 100% coverage
```

## 🏃 How to Run

### Prerequisites
- Node.js 18+ 
- npm

### Start Backend
```bash
cd backend
npm install
npm run dev
```

### Start Frontend
```bash
cd frontend
python -m http.server 8080
# OR use any static file server
```

### Open Dashboard
Navigate to `http://localhost:8080`

## 📈 Demo Results

Using the included `demo-samples/calculator` project:

| Metric | Value |
|--------|-------|
| Modules Analyzed | 3 |
| Tests Generated | 70 |
| Tests Passing | 70 (100%) |
| Statement Coverage | 100% |
| Branch Coverage | 98.61% |
| Function Coverage | 100% |
| Line Coverage | 100% |

## 🔑 IBM Watsonx Integration

TestCraft Pro leverages IBM Watsonx's `granite-3-8b-instruct` model for:

1. **Code Analysis** — Understanding module exports, dependencies, and complexity
2. **Test Generation** — Writing syntactically correct, comprehensive test suites
3. **Failure Diagnosis** — Analyzing test errors and generating precise fixes
4. **Edge Case Discovery** — Identifying boundary conditions and error scenarios

## 👨‍💻 Team

- **Dinesh** — Full Stack Developer

## 📄 License

Built for IBM Watsonx Hackathon 2026