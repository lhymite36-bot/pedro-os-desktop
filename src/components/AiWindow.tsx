import React, { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import type { ChatMessage, Settings } from "../types";
import { AiOrbAvatar, CloseIcon, GearIcon, SendIcon } from "./Icons";
import {
  isTauri,
  openExternalUrl,
  openPedBot,
  pedbotChat,
  pedbotStatus,
  type PedBotStatus,
} from "../api";

interface Props {
  history: ChatMessage[];
  settings: Settings;
  onUpdateHistory: (history: ChatMessage[]) => void;
  onUpdateSettings: (patch: Partial<Settings>) => void;
  onClose: () => void;
}

function formatNow(): string {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const MarkdownContent: React.FC<{ text: string }> = ({ text }) => {
  const blocks = text.split(/(```[\s\S]*?```)/g);
  return (
    <div className="md-body selectable">
      {blocks.map((block, bIdx) => {
        if (block.startsWith("```") && block.endsWith("```")) {
          const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, "");
          return (
            <pre key={bIdx}>
              <code>{inner}</code>
            </pre>
          );
        }
        const lines = block.split("\n").filter((l, i, arr) => !(l === "" && i === arr.length - 1));
        const elements: React.ReactNode[] = [];
        let listItems: string[] = [];
        const flushList = (keyPrefix: string) => {
          if (listItems.length > 0) {
            elements.push(
              <ul key={`${keyPrefix}-ul-${elements.length}`}>
                {listItems.map((li, i) => (
                  <li key={i}>{renderInline(li)}</li>
                ))}
              </ul>
            );
            listItems = [];
          }
        };
        lines.forEach((line, lIdx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
            listItems.push(trimmed.slice(2));
          } else {
            flushList(`${bIdx}-${lIdx}`);
            if (trimmed) {
              elements.push(<p key={`${bIdx}-p-${lIdx}`}>{renderInline(trimmed)}</p>);
            }
          }
        });
        flushList(`${bIdx}-end`);
        return <React.Fragment key={bIdx}>{elements}</React.Fragment>;
      })}
    </div>
  );
};


type Notice = "offline" | "signin" | null;

export const AiWindow: React.FC<Props> = ({
  history,
  settings,
  onUpdateHistory,
  onUpdateSettings,
  onClose,
}) => {
  const useGemini = !!settings.geminiFallback;
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [workStatus, setWorkStatus] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [pedStatus, setPedStatus] = useState<PedBotStatus | null>(null);
  const [showKeySheet, setShowKeySheet] = useState(false);
  const [keyDraft, setKeyDraft] = useState(settings.geminiApiKey);
  const [modelDraft, setModelDraft] = useState(settings.geminiModel || "gemini-2.5-flash");
  const listRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef(history);
  historyRef.current = history;

  const refreshStatus = async (quiet = false) => {
    if (useGemini) return;
    const deadline = Date.now() + (quiet ? 15000 : 0);
    let s = await pedbotStatus();
    while (quiet && (!s.running || s.needsSignIn) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1000));
      s = await pedbotStatus();
    }
    setPedStatus(s);
    if (!s.running) setNotice("offline");
    else if (s.needsSignIn) setNotice("signin");
    else setNotice(null);
  };

  useEffect(() => {
    refreshStatus(true);
    const id = window.setInterval(() => refreshStatus(false), 4000);
    return () => window.clearInterval(id);
  }, [useGemini]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [history, streaming, workStatus, notice]);

  const patchBot = (botId: string, text: string, base?: ChatMessage[]) => {
    const source = base ?? historyRef.current;
    onUpdateHistory(source.map((m) => (m.id === botId ? { ...m, text } : m)));
  };

  const sendPedBot = async (prompt: string) => {
    const userMsg: ChatMessage = {
      id: "u-" + Date.now(),
      role: "user",
      text: prompt,
      timestamp: formatNow(),
    };
    const botId = "a-" + (Date.now() + 1);
    const botPlaceholder: ChatMessage = {
      id: botId,
      role: "assistant",
      text: "",
      timestamp: formatNow(),
    };
    const posted = [...historyRef.current, userMsg, botPlaceholder];
    onUpdateHistory(posted);
    setInput("");

    let status = await pedbotStatus();
    const sendDeadline = Date.now() + 8000;
    while ((!status.running || status.needsSignIn) && Date.now() < sendDeadline) {
      await new Promise((r) => setTimeout(r, 1000));
      status = await pedbotStatus();
    }
    setPedStatus(status);
    if (!status.running || status.needsSignIn) {
      const why = !status.running
        ? "Ped Bot isn't running. Open Ped Bot, then send again."
        : "Ped Bot is not signed in. Open Ped Bot and sign in, then send again.";
      setNotice(!status.running ? "offline" : "signin");
      onUpdateHistory(posted.map((m) => (m.id === botId ? { ...m, text: why } : m)));
      return;
    }
    setNotice(null);

    const nextHistory = posted;
    setStreaming(true);
    setWorkStatus("Ped Bot is working…");

    let unlisten: (() => void) | undefined;
    if (isTauri()) {
      unlisten = await listen<{ kind: string; text: string }>("pedbot-event", (ev) => {
        const { kind, text } = ev.payload;
        if (kind === "status") setWorkStatus(text);
        else if (kind === "token") patchBot(botId, text);
      });
    }

    try {
      const result = await pedbotChat(prompt);
      if (result.notRunning) {
        setNotice("offline");
        patchBot(botId, "Ped Bot isn't running. Open Ped Bot, then send again.", nextHistory);
      } else if (result.needsSignIn) {
        setNotice("signin");
        patchBot(botId, "Ped Bot is not signed in. Open Ped Bot and sign in, then send again.", nextHistory);
      } else if (!result.ok) {
        patchBot(botId, result.error || "Ped Bot could not answer.", nextHistory);
      } else {
        patchBot(botId, result.reply, nextHistory);
      }
    } catch (err) {
      patchBot(botId, `Couldn't reach Ped Bot: ${err instanceof Error ? err.message : String(err)}`, nextHistory);
    } finally {
      unlisten?.();
      setStreaming(false);
      setWorkStatus("");
    }
  };

  const sendGemini = async (prompt: string) => {
    const apiKey = settings.geminiApiKey.trim();
    if (!apiKey) {
      setKeyDraft("");
      setShowKeySheet(true);
      return;
    }
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: prompt,
      timestamp: formatNow(),
    };
    const botId = `a-${Date.now() + 1}`;
    const nextHistory = [
      ...historyRef.current,
      userMsg,
      { id: botId, role: "assistant" as const, text: "", timestamp: formatNow() },
    ];
    onUpdateHistory(nextHistory);
    setInput("");
    setStreaming(true);
    setWorkStatus("Gemini is answering…");
    try {
      const model = settings.geminiModel || "gemini-2.5-flash";
      const contents = [...historyRef.current.slice(-12), userMsg].map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.text }],
      }));
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: "You are Pedro's helpful AI assistant inside Pedro OS. Be concise, clear, and friendly." }],
            },
            contents,
          }),
        }
      );
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 180)}`);
      }
      const reader = res.body?.getReader();
      if (!reader) throw new Error("Streaming response unavailable.");
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const chunk = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (typeof chunk === "string") {
              accumulated += chunk;
              patchBot(botId, accumulated, nextHistory.map((m) => (m.id === botId ? { ...m, text: accumulated } : m)));
            }
          } catch {
            // ignore partial frames
          }
        }
      }
      if (!accumulated.trim()) patchBot(botId, "No response text returned from Gemini.", nextHistory);
    } catch (err) {
      patchBot(botId, `Couldn't reach Gemini: ${err instanceof Error ? err.message : String(err)}`, nextHistory);
    } finally {
      setStreaming(false);
      setWorkStatus("");
    }
  };

  const sendMessage = async () => {
    const prompt = input.trim();
    if (!prompt || streaming) return;
    if (useGemini) await sendGemini(prompt);
    else await sendPedBot(prompt);
  };

  const subtitle = useGemini
    ? settings.geminiApiKey
      ? `Gemini fallback (${settings.geminiModel})`
      : "Gemini fallback is on — add your free API key"
    : pedStatus?.running
      ? pedStatus.needsSignIn
        ? "Open Ped Bot and sign in"
        : pedStatus.message
      : "Ped Bot isn't running";

  return (
    <section className="glass-window" aria-label="Ped Bot">
      <div className="window-header">
        <div className="window-title-group">
          <AiOrbAvatar size={36} pulsing={streaming} />
          <div>
            <h1 className="window-title" style={{ fontSize: 20 }}>
              {useGemini ? "Gemini" : "Ped Bot"}
            </h1>
            <div className="window-subtitle">{subtitle}</div>
          </div>
        </div>
        <div className="window-actions">
          {useGemini && (
            <button
              className="glass-btn"
              onClick={() => {
                setKeyDraft(settings.geminiApiKey);
                setModelDraft(settings.geminiModel || "gemini-2.5-flash");
                setShowKeySheet(true);
              }}
            >
              <GearIcon size={14} /> API Key
            </button>
          )}
          <button
            className="glass-btn"
            onClick={() =>
              onUpdateHistory([
                {
                  id: `welcome-${Date.now()}`,
                  role: "assistant",
                  text: useGemini
                    ? "Fresh chat started, Pedro. What shall we dive into?"
                    : "Hi Pedro. I'm Ped Bot. Ask me anything, or tell me what to do on your PC.",
                  timestamp: formatNow(),
                },
              ])
            }
          >
            Clear
          </button>
          <button className="close-btn" onClick={onClose} aria-label="Close Ped Bot">
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="window-body" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div className="ai-layout">
          {notice && !useGemini && (
            <div className="pedbot-notice">
              <div>
                <strong>{notice === "signin" ? "Open Ped Bot and sign in" : "Ped Bot isn't running"}</strong>
                <p>
                  {notice === "signin"
                    ? "Ped Bot needs you to be signed in before Pedro OS can chat with it."
                    : "Open Ped Bot on this PC, then come back here to chat."}
                </p>
              </div>
              <button
                className="glass-btn glass-btn--primary"
                onClick={async () => {
                  try {
                    await openPedBot();
                  } catch (err) {
                    setWorkStatus(String(err));
                  }
                  window.setTimeout(refreshStatus, 2500);
                }}
              >
                {notice === "signin" ? "Open Ped Bot and sign in" : "Open Ped Bot"}
              </button>
            </div>
          )}

          <div className="chat-messages" ref={listRef}>
            {history.map((msg) => (
              <div key={msg.id} className={`chat-row ${msg.role === "user" ? "chat-row--user" : ""}`}>
                {msg.role === "assistant" && <AiOrbAvatar size={30} />}
                <div className={`chat-bubble ${msg.role === "user" ? "chat-bubble--user" : ""}`}>
                  {msg.text ? <MarkdownContent text={msg.text} /> : <span style={{ opacity: 0.65 }}>Thinking...</span>}
                  <div className="chat-time">{msg.timestamp}</div>
                </div>
              </div>
            ))}
            {streaming && (
              <div className="chat-row">
                <AiOrbAvatar size={30} pulsing />
                <div className="typing-indicator" aria-live="polite">
                  <span className="typing-dots"><i /><i /><i /></span>
                  <span>{workStatus || (useGemini ? "Gemini is answering…" : "Ped Bot is working…")}</span>
                </div>
              </div>
            )}
          </div>

          <form
            className="chat-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <input
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={useGemini ? "Ask anything, Pedro..." : "Message Ped Bot, Pedro..."}
              disabled={streaming}
            />
            <button className="chat-send-btn" type="submit" disabled={streaming || !input.trim()} aria-label="Send">
              <SendIcon size={17} />
            </button>
          </form>
        </div>
      </div>

      {showKeySheet && (
        <div className="sheet-backdrop" onClick={() => setShowKeySheet(false)}>
          <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-title">Gemini Free-Tier API Key</div>
            <p style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Stored locally on your PC only. Used only when Gemini fallback is switched on.
            </p>
            <button className="glass-btn" type="button" onClick={() => openExternalUrl("https://aistudio.google.com/apikey")} style={{ alignSelf: "flex-start" }}>
              Open Google AI Studio ↗
            </button>
            <label className="field-label">
              API Key
              <input className="glass-input" type="password" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} placeholder="AIza..." autoFocus />
            </label>
            <label className="field-label">
              Free Model
              <select className="glass-input" value={modelDraft} onChange={(e) => setModelDraft(e.target.value)} style={{ background: "rgba(16,24,38,0.95)" }}>
                <option value="gemini-2.5-flash">gemini-2.5-flash (recommended)</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash</option>
              </select>
            </label>
            <div className="sheet-actions">
              <button className="glass-btn" onClick={() => setShowKeySheet(false)}>Cancel</button>
              <button
                className="glass-btn glass-btn--primary"
                onClick={() => {
                  onUpdateSettings({ geminiApiKey: keyDraft.trim(), geminiModel: modelDraft });
                  setShowKeySheet(false);
                }}
              >
                Save Key
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
