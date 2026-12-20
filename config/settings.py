import hashlib
import json
import os
import sys

from dotenv import load_dotenv
from importlib import import_module
from pathlib import Path

from sqlite3 import OperationalError
from langchain.chat_models import init_chat_model
from langchain.embeddings import init_embeddings
from langfuse import get_client
from langfuse.langchain import CallbackHandler
load_dotenv()

#Model constants
CHAT_MODEL_NAME=os.getenv("CHAT_MODEL_NAME")
LOCAL_MODEL_NAME=os.getenv("LOCAL_MODEL_NAME")
EMBEDDING_MODEL_NAME=os.getenv("EMBEDDING_MODEL_NAME")
MODEL_PROVIDER = "openai"
LOCAL_MODEL_BASE_URL = "http://localhost:1234/v1"

PROJECT_ROOT = Path.home() / ".Charles"

# Runtime process constants
REPO_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_DIR = REPO_ROOT / "interfaces" / "frontend"
PYTHON_BIN = sys.executable
VENV_BIN = Path(PYTHON_BIN).parent
LANGGRAPH_BIN = VENV_BIN / ("langgraph.exe" if os.name == "nt" else "langgraph")
ELECTRON_BIN = FRONTEND_DIR / "node_modules" / ".bin" / (
    "electron.cmd" if os.name == "nt" else "electron"
)
DEFAULT_BACKEND_PORT = 2024
DEFAULT_INGEST_PORT = 2030
DEFAULT_VITE_PORT = 5173

# Shared timeouts and polling
PROBE_TIMEOUT = 1.0
STARTUP_WAIT = 60.0
SHUTDOWN_WAIT = 5.0
POLL_INTERVAL = 0.5

#Langfuse tracing, configure on/off by setting default to bool value
def check_langfuse(langfuse_enabled=True):
    langfuse=get_client()
    try:
        auth= langfuse.auth_check()
    except Exception as e:
        failure= f"Langfuse tracing failed with error: {e}"
        print(failure)
        return None
    if auth and langfuse_enabled:
        print("Langfuse auth passed, tracing enabled")
        handler=CallbackHandler()
        return handler
    else:
        print("Langfuse auth failed,tracing disabled")
        return None

# Provider config handling
# provider id to model harness
CHAT_PROVIDER_HARNESSES = {
    "azure-openai": "azure_openai",
    "openai": "openai",
    "anthropic": "anthropic",
    "google": "google_genai",
    "ollama": "ollama",
    "groq": "groq",
    "litellm": "litellm",
    "mistral": "mistralai",
    "openrouter": "openrouter",
    "xai": "xai",
    "deepseek": "deepseek",
    "nvidia": "nvidia",
    "together": "together",
}

# init_chat_model has no harness for these
CHAT_PROVIDER_CLASSES = {
    "databricks": ("databricks_langchain", "ChatDatabricks"),
    "amazon-nova": ("langchain_amazon_nova", "ChatAmazonNova"),
}

EMBEDDING_PROVIDER_HARNESSES = {
    "openai": "openai",
    "azure-openai": "azure_openai",
    "google": "google_genai",
    "cohere": "cohere",
    "mistral": "mistralai",
    "ollama": "ollama",
    "huggingface": "huggingface",
}

# init_embeddings has no harness for these
EMBEDDING_PROVIDER_CLASSES = {
    "voyage": ("langchain_voyageai", "VoyageAIEmbeddings"),
    "jina": ("langchain_community.embeddings", "JinaEmbeddings"),
    "together": ("langchain_together", "TogetherEmbeddings"),
    "litellm": ("langchain_litellm", "LiteLLMEmbeddings"),
    "databricks": ("databricks_langchain", "DatabricksEmbeddings"),
    "nvidia": ("langchain_nvidia_ai_endpoints", "NVIDIAEmbeddings"),
}

#Optional params for model building
MODEL_PARAM_NAMES = ("temperature", "max_tokens", "timeout", "max_retries", "base_url")

#hash saved provider details for unique config lock in main agent core
def provider_config_signature():
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT * FROM Providers ORDER BY 1")
        columns = [column[0] for column in cursor.description]
        rows = [dict(zip(columns, row)) for row in cursor.fetchall()]
        payload = json.dumps(rows, sort_keys=True, default=str)
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()
    except (OSError, OperationalError):
        return None
#read provider details from sqlite
def read_provider_configs(model_type="chat"):
    cursor = conn.cursor()
    try:
        if model_type is None:
            cursor.execute(
                "SELECT name AS provider, model, api_key, active, type "
                "FROM Providers ORDER BY id"
            )
        else:
            cursor.execute(
                "SELECT name AS provider, model, api_key, active "
                "FROM Providers WHERE type = ? ORDER BY id",
                (model_type,),
            )
        columns = [column[0] for column in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]
    except (OSError, OperationalError):
        return []
#write provider details to sqlite
def write_provider_configs(configs, model_type="chat"):
    rows = []
    for config in configs:
        if not isinstance(config, dict):
            continue
        name = str(config.get("provider") or config.get("name") or "").strip()
        model = str(config.get("model") or "").strip()
        api_key = str(config.get("api_key") or "").strip()
        active = 1 if config.get("active") in (True, 1) else 0
        if name and model:
            rows.append((name, model, api_key, model_type, active))
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM Providers WHERE type = ?", (model_type,))
        cursor.executemany(
            "INSERT INTO Providers (name, model, api_key, type, active) "
            "VALUES (?, ?, ?, ?, ?)",
            rows,
        )
        conn.commit()
    except OperationalError:
        conn.rollback()
#locate a single provider config
def find_provider_config(configs, provider_name=None):
    if provider_name is None:
        return next((item for item in configs if item.get("active") == 1), None)
    return next(
        (item for item in configs if str(item.get("provider") or "").strip() == provider_name),
        None,
    )
#read subagent details from sqlite
def read_subagent_configs():
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT name, enabled FROM Subagents ORDER BY id")
        return [
            {"subagent": name, "enabled": bool(enabled)}
            for name, enabled in cursor.fetchall()
        ]
    except (OSError, OperationalError):
        return []

#write subagent details to sqlite
def write_subagent_configs(configs):
    rows = []
    for config in configs:
        if not isinstance(config, dict):
            continue
        name = str(config.get("subagent") or config.get("name") or "").strip()
        enabled = 1 if config.get("enabled") is True else 0
        if name:
            rows.append((name, enabled))
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM Subagents")
        cursor.executemany(
            "INSERT INTO Subagents (name, enabled) VALUES (?, ?)",
            rows,
        )
        conn.commit()
    except OperationalError:
        conn.rollback()

#locate a single subagent config
def find_subagent_config(configs, name):
    return next(
        (config for config in configs if str(config.get("subagent") or "").strip() == name),
        None,
    )

#hash saved subagent details
def subagent_config_signature():
    try:
        payload = json.dumps(read_subagent_configs(), sort_keys=True)
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()
    except (OSError, OperationalError):
        return None

#resolve configured subagent state
def subagent_enabled(name, default=True):
    config = find_subagent_config(read_subagent_configs(), name)
    if config is None:
        return default
    return config.get("enabled", default) is True

#hash all agent-building config
def agent_config_signature():
    return provider_config_signature(), subagent_config_signature()

#construct provider model
def build_provider_model():
    config = find_provider_config(read_provider_configs())
    if config is None:
        return None

    provider = str(config.get("provider") or "").strip()
    model = str(config.get("model") or "").strip()
    api_key = str(config.get("api_key") or "").strip()
    if not provider or not model:
        return None
    if not api_key and provider != "ollama":
        return None

    params = {}
    if api_key:
        params["api_key"] = api_key
    for name in MODEL_PARAM_NAMES:
        if config.get(name) is not None:
            params[name] = config[name]
    harness = CHAT_PROVIDER_HARNESSES.get(provider)
    if harness:
        return init_chat_model(model=model, model_provider=harness, **params)
    target = CHAT_PROVIDER_CLASSES.get(provider)
    if not target:
        return None
    module = import_module(target[0])
    return getattr(module, target[1])(model=model, **params)
#construct embedding provider model
def build_embedding_model():
    config = find_provider_config(read_provider_configs(model_type="embedding"))
    if config is None:
        return None

    provider = str(config.get("provider") or "").strip()
    model = str(config.get("model") or "").strip()
    api_key = str(config.get("api_key") or "").strip()
    if not provider or not model:
        return None
    if not api_key and provider not in ("ollama", "huggingface"):
        return None

    params = {}
    if api_key:
        params["api_key"] = api_key
    #TODO potentially add additional params for embedding model configuration
    harness = EMBEDDING_PROVIDER_HARNESSES.get(provider)
    if harness:
        return init_embeddings(model=model, provider=harness, **params)
    target = EMBEDDING_PROVIDER_CLASSES.get(provider)
    if not target:
        return None
    module = import_module(target[0])
    return getattr(module, target[1])(model=model, **params)
# Persistence

DB_PATH = Path(__file__).resolve().parent.parent / "database" / "database.db"
CHROMA_PERSIST_DIR = Path(__file__).resolve().parent.parent / "charles_chroma_db"

# Import after DB_PATH to avoid circular import
from database.db import conn

# Retrieval

EMBEDDING_MODEL_CONTEXT=int(os.getenv("EMBEDDING_MODEL_CONTEXT", 512))
EMBEDDING_MODEL_CHUNK=int(os.getenv("EMBEDDING_MODEL_CHUNK", 64))
RAG_TOP_K = 4

# Ingest API
INGEST_HOST = "127.0.0.1"

# Browser CLI limits and safety
BROWSER_MAX_OUTPUT = int(os.getenv("BROWSER_MAX_OUTPUT", "20000"))
BROWSER_COMMAND_TIMEOUT = int(os.getenv("BROWSER_TIMEOUT", "90"))

BROWSER_IDLE_TIMEOUT = os.getenv("BROWSER_IDLE_TIMEOUT", "3600")
BROWSER_READ_COMMANDS = {
    "read",
    "open",
    "snapshot",
    "get",
    "is",
    "wait",
    "back",
    "forward",
    "reload",
    "close",
    "tab-list",
}
BROWSER_ACT_COMMANDS = {
    "click",
    "dblclick",
    "fill",
    "type",
    "press",
    "select",
    "check",
    "uncheck",
    "hover",
    "focus",
    "scroll",
    "drag",
    "tab-new",
    "tab-select",
    "tab-close",
}

BROWSER_FORBIDDEN_FLAGS = {
    "-p",
    "-s",
    "--action-policy",
    "--allow-file-access",
    "--allowed-domains",
    "--args",
    "--auto-connect",
    "--ca-cert",
    "--cdp",
    "--cdp-headers",
    "--cdp-url",
    "--config",
    "--confirm-actions",
    "--confirm-interactive",
    "--device",
    "--download-path",
    "--engine",
    "--enable",
    "--executable-path",
    "--extension",
    "--idle-timeout",
    "--ignore-https-errors",
    "--init-script",
    "--max-output",
    "--model",
    "--no-ca-cert",
    "--profile",
    "--provider",
    "--proxy",
    "--proxy-bypass",
    "--restore",
    "--screenshot-dir",
    "--session",
    "--session-name",
    "--state",
    "--use-system-ca",
    "--user-agent",
    "--user-data-dir",
}

#sandbox env vars
#sandbox base port
SANDBOX_PORT_NUMBER=7000
#sandbox api key
SANDBOX_API_KEY="Charles"
#sandbox path
CONFIG_PATH=str(Path.home() / ".sandbox.toml")

#other env vars
WEB_ENABLED={"0":False,"1":True}[str(os.getenv("WEB_ENABLED",0)).strip().lower()]
SANDBOX_ENABLED=os.getenv("SANDBOX_ENABLED", "").strip().lower() in {"1", "true", "yes", "on"}
