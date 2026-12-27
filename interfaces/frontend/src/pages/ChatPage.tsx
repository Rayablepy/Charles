"use client";

import { useEffect, useRef, useState } from "react";
import {
  TextMessagePartProvider,
  useAuiState,
} from "@assistant-ui/react";
import { Maximize2Icon } from "lucide-react";
import { ChatRuntimeProvider } from "@/components/chat-runtime";
import { ChatSidebar, type AppView } from "@/components/chat-sidebar";
import { AppWelcome } from "@/components/app-welcome";
import { FileBrowser } from "@/components/file-browser";
import { MemoryBrowser } from "@/components/memory-browser";
import { InterruptPrompt } from "@/components/assistant-ui/elements/interrupt.aui";
import { MarkdownText } from "@/components/assistant-ui/elements/markdown-text";
import {
  Thread,
  ThreadComposer,
} from "@/components/assistant-ui/elements/thread.aui";
import { isAttachmentTranscript } from "@/lib/langgraph-attachments";
import { verifyProviders } from "@/lib/providers";

function HudBubbles() {
  const messages = useAuiState((s) => s.thread.messages);
  const listRef = useRef<HTMLDivElement>(null);
  const followRef = useRef(true);
  const countRef = useRef(0);

  const bubbles = messages.flatMap((message) => {
    if (message.role !== "user" && message.role !== "assistant") return [];
    const text = message.content
      .flatMap((part) => {
        if (part.type !== "text") return [];
        if (
          message.role === "user" &&
          isAttachmentTranscript(part.text)
        ) {
          return [];
        }
        return [part.text];
      })
      .join("\n\n");
    if (!text.trim()) return [];
    return [
      {
        id: message.id,
        role: message.role,
        text,
        running: message.status?.type === "running",
      },
    ];
  });
  const last = messages[messages.length - 1];
  const waiting =
    last?.role === "assistant" &&
    last.status?.type === "running" &&
    !bubbles.some((bubble) => bubble.id === last.id);
  const lastText = bubbles[bubbles.length - 1]?.text ?? "";

  useEffect(() => {
    const list = listRef.current;
    if (bubbles.length === 0) {
      countRef.current = 0;
      return;
    }
    if (!list) return;
    if (bubbles.length > countRef.current) followRef.current = true;
    countRef.current = bubbles.length;
    if (followRef.current) list.scrollTop = list.scrollHeight;
  }, [bubbles.length, lastText, waiting]);

  if (bubbles.length === 0 && !waiting) return null;

  return (
    <div
      ref={listRef}
      className="app-hud-bubbles"
      aria-label="Conversation"
      onScroll={() => {
        const list = listRef.current;
        if (!list) return;
        followRef.current =
          list.scrollHeight - list.scrollTop - list.clientHeight < 16;
      }}
    >
      {bubbles.map((bubble) => (
        <div
          key={bubble.id}
          className={`app-hud-bubble app-hud-bubble-${bubble.role}`}
        >
          <TextMessagePartProvider text={bubble.text} isRunning={bubble.running}>
            <MarkdownText />
          </TextMessagePartProvider>
        </div>
      ))}
      {waiting && (
        <div
          className="app-hud-bubble app-hud-bubble-assistant app-hud-bubble-pending"
          role="status"
        >
          <span className="animate-pulse">Working…</span>
        </div>
      )}
    </div>
  );
}

function HudView({ onExpand }: { onExpand: () => void }) {
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    let lastHeight = 0;
    const resize = () => {
      const height = Math.ceil(shell.getBoundingClientRect().height);
      if (height === lastHeight) return;
      lastHeight = height;
      void window.charles?.setHudHeight?.(height);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(shell);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="app-hud-shell" ref={shellRef}>
      <div className="app-hud">
        <header className="app-hud-header">
          <img
            src="/assets/Charles_logo.png"
            alt="Charles"
            className="app-hud-logo"
            draggable={false}
          />
          <div className="app-hud-composer">
            <ThreadComposer compact />
          </div>
          <button
            type="button"
            className="app-hud-expand"
            onClick={onExpand}
            aria-label="Expand Charles"
            title="Expand Charles"
          >
            <Maximize2Icon className="size-4" />
          </button>
        </header>
        <HudBubbles />
      </div>
    </div>
  );
}

export default function ChatPage() {
  const [selectedThreadId, setSelectedThreadId] = useState<
    string | undefined
  >(undefined);
  const [view, setView] = useState<AppView>("chat");
  const [hudMode, setHudMode] = useState(false);

  useEffect(() => {
    verifyProviders().catch(() => {});
    window.charles?.getHudMode().then(setHudMode).catch(() => {});
  }, []);

  const handleSelectThread = (threadId: string | undefined) => {
    setView("chat");
    setSelectedThreadId(threadId);
  };

  const setHud = (enabled: boolean) => {
    setHudMode(enabled);
    window.charles?.setHudMode(enabled).then(setHudMode).catch(() => {});
  };

  return (
    <ChatRuntimeProvider
      threadId={selectedThreadId}
      onThreadIdChange={setSelectedThreadId}
    >
      {hudMode ? (
        <HudView onExpand={() => setHud(false)} />
      ) : (
        <div className="app">
          <ChatSidebar
            activeThreadId={selectedThreadId}
            onSelect={handleSelectThread}
            view={view}
            onSelectView={setView}
            onCollapseHud={() => setHud(true)}
          />
          <main className="app-main">
            {view === "project" && (
              <FileBrowser scope="project" title="Project Files" />
            )}
            {view === "skills" && (
              <FileBrowser
                scope="skills"
                title="Skills"
              />
            )}
            {view === "memory" && <MemoryBrowser />}
            {view === "chat" && (
              <div className="app-thread">
                <Thread
                  components={{
                    Welcome: AppWelcome,
                    Interrupt: InterruptPrompt,
                  }}
                />
              </div>
            )}
          </main>
        </div>
      )}
    </ChatRuntimeProvider>
  );
}
