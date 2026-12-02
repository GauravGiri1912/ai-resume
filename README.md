# AI Career Copilot — Resume Analyzer

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla%20ES%2B-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Google Gemini](https://img.shields.io/badge/Primary%20AI-Google%20Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
![Groq](https://img.shields.io/badge/Fallback%20AI-Groq%20API-F55036?style=flat-square)
![Vercel](https://img.shields.io/badge/Deploy-Vercel%20Serverless-000000?style=flat-square&logo=vercel&logoColor=white)
![ApnoAI Internship](https://img.shields.io/badge/Internship-ApnoAI-EA580C?style=flat-square)

An AI-powered **ATS Resume Analyzer** that compares a candidate's resume against a target job description and generates a structured compatibility score, recruiter-style summary, key strengths, missing technical keywords, and actionable improvement recommendations.

Built with a zero-dependency Node.js backend, a responsive vanilla HTML/CSS/JavaScript frontend, and dual-provider LLM resilience (Google Gemini with automatic Groq fallback), ready to run locally or deploy on Vercel.

---

## 📑 Table of Contents

- [Project Overview](#-project-overview)
- [Problem Statement](#-problem-statement)
- [Key Features](#-key-features)
- [Technology Stack](#-technology-stack)
- [System Architecture & Workflow](#-system-architecture--workflow)
- [Project Folder Structure](#-project-folder-structure)
- [Installation & Setup Instructions](#-installation--setup-instructions)
- [Environment Variables](#-environment-variables)
- [How to Run the Project](#-how-to-run-the-project)
- [Screenshots & Demo](#-screenshots--demo)
- [Future Enhancements](#-future-enhancements)
- [Learning Outcomes](#-learning-outcomes)
- [Acknowledgements](#-acknowledgements)
- [Internship Acknowledgement](#internship-acknowledgement)

---

## 📌 Project Overview

**AI Career Copilot** helps job seekers evaluate how closely their resume aligns with a specific job description before submitting an application. Users paste their full resume text and the target job description into a clean side-by-side interface and receive structured, JSON-validated AI feedback within seconds.

The application runs **without any third-party npm dependencies**—relying purely on standard Node.js built-in modules (`node:http`, `node:fs`, `node:path`) and the native `fetch` API for local execution, alongside a dedicated Vercel Serverless Function (`api/analyze.mjs`) for cloud deployment.

---

## 🎯 Problem Statement

Many qualified candidates get filtered out early by Applicant Tracking Systems (ATS) or rushed initial screenings because their resumes:
- Miss critical technical keywords explicitly requested in the job description.
- Fail to highlight measurable engineering impact, system design, or relevant project outcomes.
- Lack structured, objective feedback tailored to a specific role before applying.

**AI Career Copilot** addresses this gap by acting as an automated technical hiring reviewer—evaluating resume depth against the exact job requirements and returning clear, prioritized steps to improve match quality.

---

## ✨ Key Features

- **📊 ATS Match Score (0–100):** Displays an animated circular conic-gradient score gauge with color-coded match tiers (`80+` Excellent, `60–79` Good, `40–59` Fair, `<40` Low).
- **📝 Recruiter-Perspective AI Summary:** Evaluates technical skills, frameworks, cloud tools, architecture decisions, and quantified impact in a concise 2–3 sentence assessment.
- **✅ Highlighted Strengths:** Lists specific areas where the candidate's resume already aligns well with the role.
- **🔍 Missing Keyword Detection:** Surfaces technical terms present in the job description that are absent from the resume.
- **💡 Actionable Improvement Recommendations:** Suggests concrete edits candidates can make to strengthen their application.
- **🔄 Dual-Provider AI Failover:** Uses **Google Gemini** (`gemini-3.8-flash`) as the primary model and automatically falls back to **Groq** (`openai/gpt-oss-20b` with strict JSON Schema output) if the primary provider fails or is unconfigured.
- **🔐 Server-Side Key Protection:** API keys are loaded from `.env` on the server/serverless layer and are never exposed to the browser.
- **🕘 Persistent Local History:** Automatically saves up to the **5 most recent analyses** in browser `localStorage` (`ai-career-copilot-history-v1`) so users can revisit past results or clear history at any time.
- **🛡️ Input & Payload Validation:** Enforces minimum content length (`>= 50` characters for both resume and job description) on both client and server, plus a `100 KB` request body limit on the local server.
- **📱 Responsive UI:** Adapts cleanly between desktop (two-column input layout) and mobile (`<= 768px` single-column layout) viewports.

---

## 🛠️ Technology Stack

| Layer | Technology / Tool | Purpose |
| :--- | :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript | Responsive UI, client-side validation, conic-gradient score visualization, `localStorage` history |
| **Local Backend** | Node.js (`node:http`, `node:fs`, `node:path`) | Zero-dependency HTTP server (`server.js`), static serving, `.env` parsing, `/api/analyze` endpoint |
| **Serverless API** | Vercel Functions (`api/analyze.mjs`) | Web-standard `fetch(request)` handler with `maxDuration: 60` configured via `vercel.json` |
| **Primary AI Provider** | Google Gemini REST API (`gemini-3.8-flash`) | Primary structured JSON resume analysis (`responseMimeType: "application/json"`) |
| **Fallback AI Provider** | Groq Chat Completions API (`openai/gpt-oss-20b`) | Automatic failover using `json_schema` strict structured outputs |
| **Deployment Config** | Vercel (`vercel.json`) | Zero-framework static + serverless function deployment |
| **Windows Launcher** | Batch Script (`start-server.bat`) | One-click local startup on Windows |

---

## 🏗️ System Architecture & Workflow

```text
+-------------------------------------------------------------------+
|                     Browser Client (index.html)                   |
|  - Resume & Job Description Inputs (min 50 chars each)            |
|  - Client Validation & Loading State                              |
|  - Score Gauge, Strengths, Missing Keywords & Improvements UI     |
|  - Recent Analyses History (localStorage, max 5 entries)          |
+---------------------------------+---------------------------------+
                                  |
                         POST /api/analyze
                      { resume, jobDesc } (JSON)
                                  |
          +-----------------------+-----------------------+
          |                                               |
          v                                               v
+------------------------+                     +------------------------+
| Local Server           |                     | Vercel Serverless      |
| (server.js)            |                     | (api/analyze.mjs)      |
| - Loads .env           |                     | - Web Fetch API        |
| - 100 KB body limit    |                     | - maxDuration: 60s     |
+-----------+------------+                     +-----------+------------+
            |                                              |
            +----------------------+-----------------------+
                                   |
                                   v
                   1. Build Recruiter System Prompt
                   2. Call Primary Provider:
                      Google Gemini (gemini-3.8-flash)
                                   |
                        +----------+----------+
                        |                     |
                     Success             Error / Missing Key
                        |                     |
                        |                     v
                        |        3. Automatic Fallback:
                        |           Groq (openai/gpt-oss-20b)
                        |                     |
                        +----------+----------+
                                   |
                                   v
                    JSON Response: { text, provider }
                    (or HTTP 400 / 502 error payload)
```

### Request Lifecycle

1. The user pastes their resume and job description into `index.html` and clicks **Analyze Resume**.
2. Client-side validation verifies both inputs are present and at least 50 characters long.
3. The frontend sends a `POST /api/analyze` request containing `{ resume, jobDesc }`.
4. The backend (`server.js` locally or `api/analyze.mjs` on Vercel) re-validates the payload and combines the inputs with a technical hiring manager system prompt.
5. The backend requests structured JSON output from **Google Gemini** (`gemini-3.8-flash`). If Gemini fails or `GEMINI_API_KEY` is missing, it seamlessly falls back to **Groq** (`openai/gpt-oss-20b`).
6. The frontend parses the returned JSON (`ats_score`, `summary`, `strengths`, `missing_keywords`, `improvements`), saves the entry to `localStorage`, and renders the visual breakdown.

---

## 📂 Project Folder Structure

```text
ai-career-copilot/
├── api/
│   └── analyze.mjs      # Vercel serverless function (POST /api/analyze)
├── .env.example         # Template for required AI provider API keys
├── .gitignore           # Excludes .env and .vercel/ from version control
├── index.html           # Complete frontend UI, styling, and client-side logic
├── server.js            # Zero-dependency local Node.js HTTP server & API proxy
├── start-server.bat     # Windows helper script to launch the local server
├── vercel.json          # Vercel configuration (framework: null, 60s timeout)
└── README.md            # Project documentation
```

---

## ⚙️ Installation & Setup Instructions

### Prerequisites

- **Node.js v18 or higher** (required for built-in global `fetch()` support; verified on Node.js `v24.7.0`).
- At least one API key from the supported AI providers:
  - **Google Gemini API Key** — [Google AI Studio](https://aistudio.google.com/)
  - **Groq API Key** *(recommended for automatic fallback)* — [Groq Console](https://console.groq.com/)

### Setup Steps

1. **Clone the repository:**
   ```bash
   git clone https://github.com/GauravGiri1912/ai-resume.git
   cd ai-resume
   ```

2. **Create your local environment file:**
   - **Linux / macOS / Git Bash:**
     ```bash
     cp .env.example .env
     ```
   - **Windows PowerShell:**
     ```powershell
     Copy-Item .env.example .env
     ```

3. **Add your API keys** to `.env` (see [Environment Variables](#-environment-variables) below).

> **Note:** No `npm install` step is needed—this project uses zero external npm packages.

---

## 🔐 Environment Variables

Copy `.env.example` to `.env` and populate your keys. Never commit `.env` to Git (it is already listed in `.gitignore`).

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Primary *(recommended)* | — | Google Gemini API key used for primary resume evaluation (`gemini-3.8-flash`). |
| `GROQ_API_KEY` | Fallback *(recommended)* | — | Groq API key used automatically if Gemini fails or is not set (`openai/gpt-oss-20b`). |
| `PORT` | Optional *(local only)* | `3000` | Port on which `server.js` listens locally. |

Example `.env` file:

```env
GEMINI_API_KEY=your_gemini_key_here
GROQ_API_KEY=your_groq_key_here
```

> At least one valid key (`GEMINI_API_KEY` or `GROQ_API_KEY`) must be configured for `/api/analyze` to return an analysis.

---

## ▶️ How to Run the Project

### Option 1: Run Locally with Node.js (All Platforms)

```bash
node server.js
```

You should see:

```text
Career Copilot running at http://localhost:3000
```

Open **`http://localhost:3000`** in your browser.

### Option 2: Quick Launch on Windows

Double-click `start-server.bat` or run it from Command Prompt:

```cmd
start-server.bat
```

Then visit **`http://localhost:3000`**.

### Option 3: Deploy to Vercel

The project includes `vercel.json` and `api/analyze.mjs` out of the box:

1. Push the repository to GitHub or run `vercel` CLI from the project root.
2. Set `GEMINI_API_KEY` and `GROQ_API_KEY` in your Vercel Project Settings under **Environment Variables**.
3. Deploy—Vercel serves `index.html` statically and routes `POST /api/analyze` to `api/analyze.mjs` with a 60-second max duration.

---

## 🖥️ Screenshots & Demo

> *No screenshot assets are currently stored in this repository.*

Once the server is running at `http://localhost:3000`, the live interface provides:

1. **Input Workspace:** Side-by-side text areas for **Your Resume** and **Job Description** with an **Analyze Resume** trigger button.
2. **Analysis Dashboard:**
   - **ATS Match Score Card** with circular progress ring and qualitative match rating.
   - **AI Summary** paragraph tailored to engineering and technical roles.
   - **What Your Resume Does Well** checklist.
   - **Missing Keywords** pill tags extracted from the job description.
   - **Recommended Improvements** action list.
3. **Recent Analyses Panel:** Clickable history items stored locally in your browser with a **Clear history** action.

---

## 🚀 Future Enhancements

- Support direct PDF/DOCX resume file upload and text extraction in the browser.
- Add side-by-side keyword highlighting or before/after bullet-point rewrite suggestions.
- Export analysis reports as downloadable Markdown or PDF summaries.
- Provide role-specific evaluation presets (e.g., Frontend, Backend, AI/ML, Data Engineering, Entry-Level).
- Add automated unit and integration tests for `/api/analyze` request/response handling.

---

## 📚 Learning Outcomes

Developing **AI Career Copilot** provided practical experience in:
- Designing and building a **full-stack web application** using core Node.js APIs without external framework bloat.
- Engineering **structured-output LLM prompts** that enforce reliable JSON schemas for deterministic UI rendering.
- Implementing **multi-provider AI failover** (Google Gemini -> Groq) to improve reliability and handle rate limits or outages gracefully.
- Securing third-party API credentials via **server-side proxies and environment configuration** (`.env` locally, environment variables on Vercel).
- Deploying hybrid **static + serverless architectures** using `vercel.json` and Web Fetch-based serverless functions (`api/analyze.mjs`).
- Creating accessible, responsive frontend experiences with client-side validation, loading/error states, and `localStorage` persistence.

---

## 🙏 Acknowledgements

- **Google AI (Gemini API)** for powering the primary resume evaluation model (`gemini-3.8-flash`).
- **Groq** for fast structured-JSON fallback inference (`openai/gpt-oss-20b`).
- **Vercel** for streamlined serverless function hosting.

---

## Internship Acknowledgement

This project was developed as part of the **ApnoAI Internship Program**.

I would like to thank **ApnoAI** for providing this learning opportunity and allowing me to gain practical experience through hands-on project development.

This project represents my learning, technical implementation and practical application of the concepts explored during the internship.

Official Website: https://apnoai.com/
