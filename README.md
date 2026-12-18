# Charles

A personal AI assistant built on LangChain Deep Agents and LangGraph, with a React/Electron desktop UI, configurable model providers, persistent memory, and local document retrieval.

## Overview

Charles combines four subsystems:

- **Desktop app** — React + Electron chat UI with streaming responses, thread history, attachments, and provider settings.
- **Agent core** — a Deep Agent with planning, context management, long-term memory, skills, and scoped filesystem access.
- **Retrieval (RAG)** — local document ingestion and Chroma-backed retrieval, exposed to the agent as a tool.
- **Local tools and subagents** — todo persistence, browser automation, and an optional sandboxed execution environment.

## Capabilities

### Current

- [x] React + Electron desktop UI
- [x] Streaming chat with persistent threads and checkpoint history
- [x] Configurable chat and embedding providers from the Settings UI
- [x] Local SQLite storage for provider configs, subagents, todos, checkpoints, and memory
- [x] Local document ingestion and Chroma vector search
- [x] Deep Agent planning, context editing, skills, and scoped filesystem access
- [x] Long-term memory under `~/.Charles`
- [x] Todo list tool with SQLite persistence
- [x] Browser subagent via `agent-browser`
- [x] Optional OpenSandbox execution subagent
- [x] Optional Langfuse tracing

### Planned

- [ ] HITL-enabled, global filesystem access
- [ ] Broader human-in-the-loop approvals for sensitive actions
- [ ] Voice input/output
- [ ] Packaged desktop releases

## Architecture

```text
Desktop UI (React/Electron)
        │
        ├──▶ LangGraph API :2024 ──▶ Agent core (deepagents)
        │                               ├── tools ──▶ Chroma / SQLite / ~/.Charles
        │                               ├── web_agent ──▶ agent-browser
        │                               └── sandbox_agent ──▶ OpenSandbox
        │
        └──▶ Ingest API :2030 ──▶ document parsing + Chroma indexing
```

`execution.py web` supervises the LangGraph API, ingest API, Vite dev server, and Electron wrapper. Each port is reused if already listening.

| Process | Default port |
|---|---:|
| LangGraph API | 2024 |
| Ingest API | 2030 |
| Vite dev server | 5173 |

## Project Structure

```text
Charles/
├── agent/
│   ├── agent.py              # Deep Agent construction and model wiring
│   └── system_prompt.py      # system prompt template
├── config/
│   └── settings.py           # paths, ports, provider catalogs, runtime flags
├── database/
│   ├── db.py                 # SQLite schema and connection
│   └── database.db           # generated app database
├── memory/
│   └── vectorstore.py        # Chroma store, document parsing, ingestion
├── subagents/
│   ├── sandbox.py            # optional OpenSandbox execution agent
│   └── web_v3.py             # browser read/act agent
├── tools/
│   ├── conn_check.py         # tool/subagent availability checks
│   ├── rag.py                # document retrieval tool
│   ├── todo.py               # todo CRUD tools
│   └── tools.py              # exported tool list
├── utils/
│   └── agent_docs.py         # agent documentation helpers
├── interfaces/
│   ├── cli.py                # terminal chat client
│   ├── ingest.py             # FastAPI upload, transcribe, provider, subagent APIs
│   └── frontend/
│       ├── electron/         # Electron main process
│       ├── src/
│       │   ├── components/   # chat, settings, file and memory browsers
│       │   ├── lib/          # LangGraph, provider, upload, theme helpers
│       │   └── pages/        # application pages
│       ├── package.json
│       └── vite.config.ts
├── execution.py              # `web` and `cli` entry points
├── langgraph.json            # LangGraph graph configuration
├── pyproject.toml
└── uv.lock
```

Generated data lives in `database/database.db`, `charles_chroma_db/`, and `~/.Charles/`.

## Tech Stack

| Layer | Choice |
|---|---|
| Desktop UI | React 19, Vite, Electron, assistant-ui |
| Agent framework | LangChain Deep Agents + LangGraph |
| APIs | LangGraph server + FastAPI ingest API |
| Model providers | Any LangChain chat/embedding provider configured in the UI |
| Vector store | Chroma |
| Persistence | SQLite |
| Browser automation | `agent-browser` |
| Sandbox execution | OpenSandbox |
| Tracing | Langfuse (optional) |

## Getting Started

Requirements:

- Python 3.13+
- Node.js and npm
- Optional: `agent-browser` for the web subagent
- Optional: OpenSandbox for the sandbox subagent

Install dependencies:

```bash
git clone https://github.com/Rayablepy/localAgent.git
cd localAgent
uv sync
npm --prefix interfaces/frontend install
cp .env.example .env
```

Start the desktop app:

```bash
uv run python execution.py web
```

Or run the terminal client:

```bash
uv run python execution.py cli
```

### Configure Providers

Open **Settings → Providers** and configure at least one chat provider and one embedding provider. The chat composer stays locked until both verify successfully. Hugging Face embeddings can use either a Hugging Face repo ID or a local model directory.

Optional runtime flags are set in `.env`:

```dotenv
WEB_ENABLED=1
SANDBOX_ENABLED=1
# LANGFUSE_PUBLIC_KEY=...
# LANGFUSE_SECRET_KEY=...
```

## License

TBD
