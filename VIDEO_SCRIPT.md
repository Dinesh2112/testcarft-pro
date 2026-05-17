# 🎬 TestCraft Pro V2 — Demo Video Script
## Duration: 3-4 minutes

---

## 🎤 SLIDE 1: Title Card (0:00 - 0:10)
**Show:** TestCraft Pro logo / landing page
**Say:**
> "Hi! I'm Dinesh and this is TestCraft Pro — an AI-powered automated test generation platform built with IBM Watsonx Granite-3-8b-instruct model."

---

## 🎤 SLIDE 2: The Problem (0:10 - 0:30)
**Show:** Code editor with no test files
**Say:**
> "Writing unit tests is one of the most time-consuming parts of software development. Developers spend 30-40% of their time writing and maintaining tests. Most open-source projects have zero or very low test coverage. TestCraft Pro solves this by using AI to automatically generate, execute, and fix test suites for any JavaScript or TypeScript codebase."

---

## 🎤 SLIDE 3: Upload Project (0:30 - 1:00)
**Show:** Open http://localhost:8080 → click "New Project" → Upload the `demo-samples/calculator` folder
**Say:**
> "Let me show you how it works. I'll upload a simple JavaScript project with three modules — a calculator, string utilities, and array helpers. These modules have zero test files."

**Action:** 
1. Open TestCraft Pro dashboard at `localhost:8080`
2. Click **"New Project"**
3. Click **"Upload Project Folder"** → select the `demo-samples/calculator` folder
4. Show the file tree loading

---

## 🎤 SLIDE 4: AI Analysis + Generation (1:00 - 1:45)
**Show:** Click "Generate Tests" → watch the 4-phase progress bar
**Say:**
> "Now I click 'Generate Tests'. TestCraft Pro goes through 4 intelligent phases:
> Phase 1 — **Parsing**: It scans all source files and detects the project structure.
> Phase 2 — **Blueprinting**: The IBM Granite AI analyzes each module, identifies exports, dependencies, and edge cases.
> Phase 3 — **Drafting**: It generates comprehensive test suites with proper mocking, error handling, and boundary tests.
> Phase 4 — **Executing**: Jest runs all generated tests in real-time."

**Action:** Show the progress bar moving through each phase

---

## 🎤 SLIDE 5: Results Dashboard (1:45 - 2:30)
**Show:** Results page showing all tests passing
**Say:**
> "And here are the results! TestCraft Pro generated 70 test cases across 3 test suites — all passing with 100% code coverage. Let me show you what it generated..."

**Action:**
1. Show the green checkmarks — "70 Tests Passed"
2. Show coverage report — "100% Statement Coverage"
3. Click on "Test Files" tab → show `calculator.test.js`
4. Scroll through the test code — point out:
   - "It created tests for happy paths, edge cases, and error handling"
   - "It properly tests TypeError throws for invalid inputs"
   - "It uses toBeCloseTo for floating point comparisons"
   - "Each function has 4-6 focused test cases"

---

## 🎤 SLIDE 6: Auto-Fix Feature (2:30 - 3:00)
**Show:** Point to the "Auto-Fixes" section on dashboard
**Say:**
> "The killer feature is the auto-fix loop. If any generated test fails — due to incorrect mocks, wrong assertions, or missing imports — TestCraft Pro's AI automatically identifies the root cause and fixes it. It runs up to 5 iterations until everything passes. No human intervention needed."

---

## 🎤 SLIDE 7: Tech Stack (3:00 - 3:20)
**Show:** Architecture diagram or slide
**Say:**
> "Under the hood, TestCraft Pro uses:
> - **IBM Watsonx AI** with Granite-3-8b-instruct for intelligent code analysis and test generation
> - **Node.js + Express** backend with real-time session management
> - **Jest** as the test execution engine with full coverage reporting
> - **Auto-fix loop** — an AI-powered debugging cycle that ensures 100% test compilation"

---

## 🎤 SLIDE 8: Closing (3:20 - 3:40)
**Show:** TestCraft Pro dashboard with all green results
**Say:**
> "TestCraft Pro turns hours of manual test writing into seconds of AI-powered generation. It supports JavaScript, TypeScript, monorepos, and Git repositories. Thank you!"

---

## 📋 KEY TALKING POINTS TO REMEMBER:
- **70 tests generated** across 3 modules
- **100% code coverage** achieved automatically
- **Zero manual test code written** — all AI-generated
- **Auto-fix loop** — self-healing test suites
- **IBM Watsonx Granite-3-8b-instruct** — the AI backbone
- Supports **file upload, folder upload, and GitHub repos**
