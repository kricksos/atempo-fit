"use client";

import { Bot, Send, Sparkles, X } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";

import { requestAssistantResponse, type AssistantMessage } from "@/lib/assistant-client";

const suggestions = [
  "¿Qué entreno hoy?",
  "Explícame mi plan",
  "¿Cómo va mi progreso?",
  "¿Qué me recomiendas para comer hoy?",
  "¿Qué puedo cambiar en mi dieta?",
];

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

type AssistantChatProps = {
  initialOpen?: boolean;
  requestResponse?: typeof requestAssistantResponse;
};

export function AssistantChat({ initialOpen = false, requestResponse = requestAssistantResponse }: AssistantChatProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    requestAnimationFrame(() => {
      container.scrollTo({ top: container.scrollHeight, behavior: "auto" });
    });
  }, [messages, input, isLoading, error, isOpen]);

  async function sendMessage(event?: FormEvent, suggestedMessage?: string) {
    event?.preventDefault();
    const content = (suggestedMessage ?? input).trim();
    if (!content || isLoading) return;
    setInput("");
    setError(null);
    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    setIsLoading(true);

    try {
      const answer = await requestResponse(content, messages);
      setMessages([...nextMessages, { role: "assistant", content: answer }]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No he podido responder ahora.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <>
      {isOpen ? (
        <section role="dialog" aria-labelledby="assistant-chat-title" className="fixed bottom-4 right-4 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[410px] flex-col overflow-hidden rounded-[1.6rem] border border-[#dce7e6] bg-white shadow-[0_24px_70px_rgba(19,43,57,0.22)]">
          <header className="flex items-center justify-between gap-3 bg-[#173b44] px-5 py-4 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10 text-[#a6eee0]">
                <Bot size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 id="assistant-chat-title" className="text-sm font-semibold">Asistente Atempo Fit</h2>
                <p className="mt-1 text-xs text-[#c5dedb]">Entrenamiento, nutrición y progreso</p>
              </div>
            </div>
            <button type="button" aria-label="Cerrar asistente" onClick={() => setIsOpen(false)} className={`grid size-10 shrink-0 place-items-center rounded-full text-white hover:bg-white/10 ${focus}`}><X size={19} aria-hidden="true" /></button>
          </header>

          <div ref={scrollContainerRef} aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#f5f8f8] p-4">
            {messages.length === 0 ? (
              <div className="rounded-2xl border border-[#e1e9eb] bg-white p-4">
                <p className="text-sm font-semibold">¿En qué puedo ayudarte?</p>
                <p className="mt-2 text-sm leading-6 text-[#647b82]">Escribe una pregunta o elige una sugerencia para empezar.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {suggestions.map((suggestion) => (
                    <button key={suggestion} type="button" onClick={() => sendMessage(undefined, suggestion)} className={`rounded-full border border-[#dce9e7] bg-[#f1f8f6] px-3 py-2 text-xs font-semibold text-[#08786f] hover:bg-[#e1f3ef] ${focus}`}>
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {messages.map((message, index) => (
              <div key={`${message.role}-${index}`} className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "ml-auto bg-[#173b44] text-white" : "border border-[#e1e9eb] bg-white text-[#526e75]"}`}>
                {message.content}
              </div>
            ))}

            {isLoading ? (
              <div className="w-fit rounded-2xl border border-[#e1e9eb] bg-white px-4 py-3 text-sm text-[#647b82]">
                Preparando respuesta...
              </div>
            ) : null}

            {error ? <p className="rounded-2xl bg-[#fff3e3] px-4 py-3 text-sm text-[#7a5326]">{error}</p> : null}
          </div>

          <form onSubmit={sendMessage} className="border-t border-[#e1e9eb] bg-white p-4">
            <label htmlFor="assistant-chat-input" className="sr-only">Tu pregunta</label>
            <div className="flex gap-2">
              <input id="assistant-chat-input" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Escribe tu pregunta..." className={`min-h-11 min-w-0 flex-1 rounded-xl border border-[#dce6e8] bg-[#f8faf9] px-4 text-sm outline-none focus:border-[#08786f] ${focus}`} />
              <button type="submit" disabled={!input.trim() || isLoading} aria-label="Enviar mensaje" className={`grid size-11 shrink-0 place-items-center rounded-xl bg-[#173b44] text-white hover:bg-[#24535a] disabled:opacity-40 ${focus}`}>
                <Send size={17} aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className={`fixed bottom-5 right-5 z-50 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white shadow-lg ${focus}`}
          aria-label="Abrir asistente Atempo Fit"
        >
          <Bot size={18} aria-hidden="true" />
          <span className="flex items-center gap-1.5"><Sparkles size={14} aria-hidden="true" /> Asistente</span>
        </button>
      )}
    </>
  );
}
