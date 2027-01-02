import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Paperclip, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { ChatAttachment, ChatModelOption } from '../types/command';
import { createSpeechService, SpeechRecognitionHandle } from '../services/speechService';

interface RamblerBarProps {
  onSendMessage: (text: string, attachments: ChatAttachment[]) => void;
  availableModels?: ChatModelOption[];
  selectedModelId?: string;
  onSelectModel?: (modelId: string) => void;
  zdrRequired?: boolean;
}

const TEXT_EXTENSIONS = /\.(md|txt|json|csv|ts|tsx|js|jsx|py|html|css|yml|yaml|xml)$/i;

export const RamblerBar: React.FC<RamblerBarProps> = ({
  onSendMessage,
  availableModels = [],
  selectedModelId = 'gemini-3.8-flash',
  onSelectModel,
  zdrRequired = false,
}) => {
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [isListening, setIsListening] = useState(false);
  const speechRef = useRef<SpeechRecognitionHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    speechRef.current = createSpeechService();
    return () => speechRef.current?.stop();
  }, []);

  const toggleMic = () => {
    if (!speechRef.current?.isSupported) return;
    if (isListening) {
      speechRef.current.stop();
      setIsListening(false);
    } else {
      setIsListening(true);
      speechRef.current.start(
        (spoken) => setDraft(spoken),
        () => setIsListening(false)
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      const base: ChatAttachment = {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        type: file.type || 'file',
        sizeLabel: `${sizeKb} KB`,
      };
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          setAttachments((prev) => [...prev, { ...base, dataUrl: String(reader.result) }]);
        };
        reader.readAsDataURL(file);
      } else if (file.type.startsWith('text/') || TEXT_EXTENSIONS.test(file.name)) {
        const reader = new FileReader();
        reader.onload = () => {
          const textContent = String(reader.result || '').slice(0, 100000);
          setAttachments((prev) => [...prev, { ...base, textContent }]);
        };
        reader.readAsText(file);
      } else {
        setAttachments((prev) => [...prev, base]);
      }
    });
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() && attachments.length === 0) return;
    onSendMessage(draft.trim(), attachments);
    setDraft('');
    setAttachments([]);
    if (isListening) {
      speechRef.current?.stop();
      setIsListening(false);
    }
  };

  const googleModels = availableModels.filter((m) => m.provider === 'google');
  const openRouterModels = availableModels.filter((m) => m.provider === 'openrouter');

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-rudraksha/20 bg-vibhuti/60 p-3"
    >
      {availableModels.length > 0 && onSelectModel && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-terracotta" />
            <select
              value={selectedModelId}
              onChange={(e) => onSelectModel(e.target.value)}
              aria-label="Select chat model"
              className="rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-[11px] text-masi focus:border-terracotta focus:outline-none"
            >
              {googleModels.length > 0 && (
                <optgroup label="Google Direct">
                  {googleModels.map((m) => (
                    <option key={m.id} value={m.id} disabled={!m.configured}>
                      {m.label}
                      {!m.configured ? ' (Set GEMINI_API_KEY)' : ''}
                    </option>
                  ))}
                </optgroup>
              )}
              {openRouterModels.length > 0 && (
                <optgroup label="OpenRouter (Frontier & Open-Weight)">
                  {openRouterModels.map((m) => (
                    <option key={m.id} value={m.id} disabled={!m.configured}>
                      {m.label}
                      {!m.configured ? ' (Set OPENROUTER_API_KEY)' : ''}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
          {zdrRequired && (
            <span className="inline-flex items-center gap-1 rounded border border-sage/40 bg-sage/10 px-2 py-0.5 font-telemetry text-[10px] font-bold text-sage">
              <ShieldCheck className="h-3 w-3" />
              B2B ZDR ENFORCED
            </span>
          )}
        </div>
      )}

      {attachments.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {attachments.map((att) => (
            <span
              key={att.id}
              className="inline-flex items-center gap-1 rounded border border-sage/35 bg-shweta px-2 py-0.5 font-telemetry text-[11px] text-masi"
            >
              {att.name} ({att.sizeLabel})
              <button
                type="button"
                onClick={() =>
                  setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                }
                className="text-rudraksha hover:text-terracotta"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={toggleMic}
          title={
            speechRef.current?.isSupported
              ? 'Ramble by voice (Web Speech API)'
              : 'Voice input unavailable in this browser'
          }
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded border transition ${
            isListening
              ? 'border-terracotta bg-terracotta text-shweta'
              : 'border-rudraksha/25 bg-shweta text-masi hover:border-terracotta'
          }`}
        >
          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Attach image, markdown, JSON, or text note"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-rudraksha/25 bg-shweta text-masi hover:border-sage"
        >
          <Paperclip className="h-4 w-4" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.md,.txt,.json,.csv,.py,.ts,.tsx,.html,.css,.pdf"
          className="hidden"
          onChange={handleFileChange}
        />

        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          placeholder="Ramble an idea, lock a canon, ask to build a ZIP/HTML bundle, or attach files..."
          className="w-full resize-none rounded border border-rudraksha/25 bg-shweta px-3 py-2 text-sm text-masi placeholder:text-rudraksha/60 focus:border-terracotta focus:outline-none"
        />

        <button
          type="submit"
          className="flex h-10 shrink-0 items-center gap-1.5 rounded bg-masi px-3.5 font-telemetry text-xs font-bold uppercase tracking-wider text-shweta hover:bg-terracotta"
        >
          <Send className="h-3.5 w-3.5" />
          Send
        </button>
      </div>
    </form>
  );
};
