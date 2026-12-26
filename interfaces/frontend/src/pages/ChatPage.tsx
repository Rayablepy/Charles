"use client";

import { useEffect, useState } from "react";
import { Maximize2Icon } from "lucide-react";
import { ChatRuntimeProvider } from "@/components/chat-runtime";
import { ChatSidebar, type AppView } from "@/components/chat-sidebar";
import { AppWelcome } from "@/components/app-welcome";
import { FileBrowser } from "@/components/file-browser";
import { MemoryBrowser } from "@/components/memory-browser";
import { InterruptPrompt } from "@/components/assistant-ui/elements/interrupt.aui";
import { Thread, ThreadComposer } from "@/components/assistant-ui/elements/thread.aui";
import { verifyProviders } from "@/lib/providers";

function HudView({ onExpand }: { onExpand: () => void }) {
  return (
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
