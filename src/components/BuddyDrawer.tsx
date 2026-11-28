import React, {useState} from 'react';
import {apiRequest} from '../lib/api';
import {ChatMessage} from '../types';

export const BuddyDrawer: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {id: `u-${Date.now()}`, role: 'user', text: trimmed};
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<{reply: string}>('/api/bud', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.map((m) => ({role: m.role, text: m.text})),
        }),
      });
      setMessages((prev) => [
        ...prev,
        {id: `a-${Date.now()}`, role: 'assistant', text: res.reply},
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Buddy right now.';
      setMessages((prev) => [
        ...prev,
        {id: `err-${Date.now()}`, role: 'assistant', text: msg, isError: true},
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label="Open Buddy Assistant"
        onClick={() => setOpen((p) => !p)}
        className="fixed bottom-6 right-6 z-40 h-13 px-4 rounded-full bg-gradient-to-tr from-primary to-secondary text-on-primary shadow-[0_10px_28px_rgba(0,40,142,0.28)] hover:scale-[1.03] active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
      >
        <span className="material-symbols-outlined text-headline-sm">smart_toy</span>
        <span className="text-label-lg font-semibold hidden sm:inline">Ask Buddy</span>
      </button>

      {open && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-96 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-xl shadow-2xl border border-white flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-primary-container text-on-primary flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-title-md">smart_toy</span>
              <span className="text-label-lg font-bold">Buddy Assistant</span>
            </div>
            <button
              type="button"
              aria-label="Close Buddy"
              onClick={() => setOpen(false)}
              className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
            >
              <span className="material-symbols-outlined text-body-lg">close</span>
            </button>
          </div>

          <div className="p-4 space-y-2.5 max-h-80 overflow-y-auto">
            {messages.length === 0 ? (
              <div className="p-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface-variant">
                Ask Buddy about your real courses, 75% attendance target, EveCall events, or Lost
                &amp; Found items.
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl text-body-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-primary-container text-on-primary ml-8'
                      : m.isError
                        ? 'bg-error-container text-on-error-container mr-8'
                        : 'bg-surface-container-low text-on-surface mr-8'
                  }`}
                >
                  {m.text}
                </div>
              ))
            )}
            {loading && (
              <div className="p-2.5 rounded-lg bg-surface-container-low text-label-md text-outline mr-8">
                Buddy is thinking...
              </div>
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-outline-variant/30 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Buddy..."
              className="flex-1 h-10 px-3 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="h-10 px-3.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-md font-semibold cursor-pointer disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </>
  );
};
