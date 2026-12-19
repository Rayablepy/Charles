import { INGEST_API_URL } from "@/lib/rag-upload";

type TtsResponse = {
  tts_success?: boolean;
  detail?: string;
};

export async function sendTtsContent(content: string): Promise<void> {
  const response = await fetch(`${INGEST_API_URL}/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });

  let body: TtsResponse;
  try {
    body = (await response.json()) as TtsResponse;
  } catch {
    throw new Error(`TTS failed (${response.status})`);
  }

  if (!response.ok || body.tts_success !== true) {
    throw new Error(body.detail || "TTS failed");
  }
}
