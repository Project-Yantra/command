import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Paperclip, Send, X } from 'lucide-react';
import { ChatAttachment } from '../types/command';
import { createSpeechService, SpeechRecognitionHandle } from '../services/speechService';

interface RamblerBarProps {
  onSendMessage: (text: string, attachments: ChatAttachment[]) => void;
}

export const RamblerBar: React.FC<RamblerBarProps> = ({ onSendMessage }) => {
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
  };

  return (
    <div className="sticky bottom-0 z-20 border-t border-rudraksha/25 bg-shweta/95 px-3 py-2.5 backdrop-blur sm:px-5">
      <div className="mx-auto max-w-5xl">
        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {attachments.map((att) => (
              <span
                key={att.id}
                className="inline-flex items-center gap-1.5 rounded border border-sage/40 bg-sage/10 px-2 py-0.5 font-telemetry text-[10px] text-masi"
              >
                {att.name} ({att.sizeLabel})
                <button
                  onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                  className="text-rudraksha hover:text-agni"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMic}
            disabled={!speechRef.current?.isSupported}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${
              isListening
                ? 'animate-pulse border-agni bg-agni text-shweta'
                : 'border-rudraksha/35 bg-vibhuti text-masi hover:border-sage'
            } disabled:opacity-40`}
            title="Speak requirement ($0 Web Speech STT)"
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.md,.txt,.docx,.xlsx,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rudraksha/35 bg-vibhuti text-rudraksha hover:border-sage hover:text-masi"
            title="Attach image, screenshot, or file"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              isListening
                ? 'Listening ($0 Web Speech)...'
                : 'Type or speak into this thread, attach screenshots/files, and press Send...'
            }
            className="flex-1 rounded border border-rudraksha/30 bg-vibhuti/60 px-3 py-2 text-sm text-masi placeholder:text-rudraksha/60 focus:border-sage focus:bg-shweta focus:outline-none"
          />

          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded bg-sage px-3.5 font-telemetry text-xs font-bold uppercase text-shweta transition hover:opacity-90"
          >
            <Send className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
