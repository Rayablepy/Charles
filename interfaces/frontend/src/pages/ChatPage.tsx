"use client";

import { useEffect, useState } from "react";
import { ChatRuntimeProvider } from "@/components/chat-runtime";
import { ChatSidebar, type AppView } from "@/components/chat-sidebar";
import { AppWelcome } from "@/components/app-welcome";
import { FileBrowser } from "@/components/file-browser";
import { MemoryBrowser } from "@/components/memory-browser";
import { InterruptPrompt } from "@/components/assistant-ui/elements/interrupt.aui";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { verifyProviders } from "@/lib/providers";

export default function ChatPage() {
  const [selectedThreadId, setSelectedThreadId] = useState<
    string | undefined
  >(undefined);
  const [view, setView] = useState<AppView>("chat");

  useEffect(() => {
    verifyProviders().catch(() => {});
  }, []);

  const handleSelectThread = (threadId: string | undefined) => {
    setView("chat");
    setSelectedThreadId(threadId);
  };

  return (
    <div className="app">
      <ChatRuntimeProvider
        threadId={selectedThreadId}
        onThreadIdChange={setSelectedThreadId}
      >
        <ChatSidebar
          activeThreadId={selectedThreadId}
          onSelect={handleSelectThread}
          view={view}
          onSelectView={setView}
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
      </ChatRuntimeProvider>
    </div>
  );
}
