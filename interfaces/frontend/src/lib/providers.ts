import { useSyncExternalStore } from "react";
import { INGEST_API_URL } from "@/lib/rag-upload";

export type Provider = {
  id: string;
  label: string;
  className: string;
  defaultModel: string;
  keyOptional?: boolean;
};

export type ConfiguredProvider = {
  provider: string;
  model: string;
  active: boolean;
};

export type ProviderType = "chat" | "embedding";

// Featured LangChain chat integrations; Vertex AI, Cohere, Hugging Face excluded
export const FEATURED_PROVIDERS: Provider[] = [
  {
    id: "azure-openai",
    label: "Azure OpenAI",
    className: "AzureChatOpenAI",
    defaultModel: "gpt-4o",
  },
  {
    id: "openai",
    label: "OpenAI",
    className: "ChatOpenAI",
    defaultModel: "gpt-4.1",
  },
  {
    id: "anthropic",
    label: "Anthropic",
    className: "ChatAnthropic",
    defaultModel: "claude-sonnet-4-5",
  },
  {
    id: "google",
    label: "Google",
    className: "ChatGoogleGenerativeAI",
    defaultModel: "gemini-2.5-pro",
  },
  {
    id: "ollama",
    label: "Ollama",
    className: "ChatOllama",
    defaultModel: "llama3.2",
    keyOptional: true,
  },
  {
    id: "groq",
    label: "Groq",
    className: "ChatGroq",
    defaultModel: "llama-3.3-70b-versatile",
  },
  {
    id: "litellm",
    label: "LiteLLM",
    className: "ChatLiteLLM",
    defaultModel: "openai/gpt-4.1",
  },
  {
    id: "mistral",
    label: "Mistral AI",
    className: "ChatMistralAI",
    defaultModel: "mistral-large-latest",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    className: "ChatOpenRouter",
    defaultModel: "openrouter/auto",
  },
  {
    id: "xai",
    label: "xAI",
    className: "ChatXAI",
    defaultModel: "grok-4",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    className: "ChatDeepSeek",
    defaultModel: "deepseek-chat",
  },
  {
    id: "databricks",
    label: "Databricks",
    className: "ChatDatabricks",
    defaultModel: "databricks-meta-llama-3-3-70b-instruct",
  },
  {
    id: "nvidia",
    label: "NVIDIA",
    className: "ChatNVIDIA",
    defaultModel: "meta/llama-3.3-70b-instruct",
  },
  {
    id: "together",
    label: "Together AI",
    className: "ChatTogether",
    defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
  },
  {
    id: "amazon-nova",
    label: "Amazon Nova",
    className: "ChatAmazonNova",
    defaultModel: "amazon.nova-pro-v1:0",
  },
];

export const EMBEDDING_PROVIDERS: Provider[] = [
  {
    id: "openai",
    label: "OpenAI",
    className: "OpenAIEmbeddings",
    defaultModel: "text-embedding-3-small",
  },
  {
    id: "azure-openai",
    label: "Azure OpenAI",
    className: "AzureOpenAIEmbeddings",
    defaultModel: "text-embedding-3-small",
  },
  {
    id: "google",
    label: "Google",
    className: "GoogleGenerativeAIEmbeddings",
    defaultModel: "text-embedding-004",
  },
  {
    id: "cohere",
    label: "Cohere",
    className: "CohereEmbeddings",
    defaultModel: "embed-english-v3.0",
  },
  {
    id: "mistral",
    label: "Mistral AI",
    className: "MistralAIEmbeddings",
    defaultModel: "mistral-embed",
  },
  {
    id: "ollama",
    label: "Ollama",
    className: "OllamaEmbeddings",
    defaultModel: "nomic-embed-text",
    keyOptional: true,
  },
  {
    id: "huggingface",
    label: "Hugging Face",
    className: "HuggingFaceEmbeddings",
    defaultModel: "sentence-transformers/all-MiniLM-L6-v2",
    keyOptional: true,
  },
  {
    id: "voyage",
    label: "Voyage AI",
    className: "VoyageAIEmbeddings",
    defaultModel: "voyage-3",
  },
  {
    id: "jina",
    label: "Jina AI",
    className: "JinaEmbeddings",
    defaultModel: "jina-embeddings-v3",
  },
  {
    id: "together",
    label: "Together AI",
    className: "TogetherEmbeddings",
    defaultModel: "togethercomputer/m2-bert-80M-8k-retrieval",
  },
  {
    id: "litellm",
    label: "LiteLLM",
    className: "LiteLLMEmbeddings",
    defaultModel: "openai/text-embedding-3-small",
  },
  {
    id: "databricks",
    label: "Databricks",
    className: "DatabricksEmbeddings",
    defaultModel: "databricks-bge-large-en",
  },
  {
    id: "nvidia",
    label: "NVIDIA",
    className: "NVIDIAEmbeddings",
    defaultModel: "nvidia/llama-3.2-nv-embedqa-1b-v2",
  },
];

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    if (typeof body.detail === "string" && body.detail) return body.detail;
  } catch {
    /* response was not JSON */
  }
  return `request failed (${response.status})`;
}

/*ingest API, not LangGraph*/
export async function saveProviderConfig(
  provider: string,
  model: string,
  apiKey: string,
  type: ProviderType = "chat",
): Promise<void> {
  const response = await fetch(`${INGEST_API_URL}/providers/${type}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider, model, api_key: apiKey }),
  });
  if (!response.ok) throw new Error(await readError(response));
}

export async function listProviders(
  type: ProviderType = "chat",
): Promise<ConfiguredProvider[]> {
  const response = await fetch(`${INGEST_API_URL}/providers/${type}`);
  if (!response.ok) throw new Error(await readError(response));
  const body = (await response.json()) as { providers?: ConfiguredProvider[] };
  return body.providers ?? [];
}

export async function activateProvider(
  provider: string,
  type: ProviderType = "chat",
): Promise<void> {
  const response = await fetch(`${INGEST_API_URL}/providers/${type}/use`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider }),
  });
  if (!response.ok) throw new Error(await readError(response));
}

export async function removeProviderConfig(
  provider: string,
  type: ProviderType = "chat",
): Promise<void> {
  const response = await fetch(
    `${INGEST_API_URL}/providers/${type}/${encodeURIComponent(provider)}`,
    { method: "DELETE" },
  );
  if (!response.ok) throw new Error(await readError(response));
}

const EMPTY_PROVIDER_VERIFICATION: Record<ProviderType, boolean | null> = {
  chat: null,
  embedding: null,
};

let providerVerified: Record<ProviderType, boolean | null> = {
  ...EMPTY_PROVIDER_VERIFICATION,
};
const providerListeners = new Set<() => void>();

function subscribeProvider(listener: () => void) {
  providerListeners.add(listener);
  return () => providerListeners.delete(listener);
}

function setProviderVerified(type: ProviderType, value: boolean) {
  if (providerVerified[type] === value) return;
  providerVerified = { ...providerVerified, [type]: value };
  for (const listener of providerListeners) listener();
}

export function useProviderVerified(): boolean {
  const state = useSyncExternalStore(
    subscribeProvider,
    () => providerVerified,
    () => EMPTY_PROVIDER_VERIFICATION,
  );
  return state.chat === true && state.embedding === true;
}

export async function verifyProvider(type: ProviderType): Promise<boolean> {
  try {
    const response = await fetch(`${INGEST_API_URL}/providers/${type}/verify`, {
      method: "POST",
    });
    if (!response.ok) throw new Error(await readError(response));
    const body = (await response.json()) as { verified?: boolean };
    const verified = body.verified === true;
    setProviderVerified(type, verified);
    return verified;
  } catch (error) {
    setProviderVerified(type, false);
    throw error;
  }
}

export async function verifyProviders(): Promise<Record<ProviderType, boolean>> {
  await Promise.allSettled([verifyProvider("chat"), verifyProvider("embedding")]);
  return {
    chat: providerVerified.chat === true,
    embedding: providerVerified.embedding === true,
  };
}
