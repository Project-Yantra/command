import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Sparkles } from 'lucide-react';
import { createSpeechService, SpeechRecognitionHandle } from '../services/speechService';

interface RamblerBarProps {
  transcript: string;
  onChangeTranscript: (text: string) => void;
}

export const RamblerBar: React.FC<RamblerBarProps> = ({ transcript, onChangeTranscript }) => {
  const [isListening, setIsListening] = useState(false);
  const speechRef = useRef<SpeechRecognitionHandle | null>(null);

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
        (spoken) => onChangeTranscript(spoken),
        () => setIsListening(false)
      );
    }
  };

  return (
    <div className="sticky bottom-0 z-20 border-t border-rudraksha/25 bg-shweta/95 px-3 py-2.5 backdrop-blur sm:px-5">
      <div className="mx-auto flex max-w-[1440px] items-center gap-2.5">
        <button
          onClick={toggleMic}
          disabled={!speechRef.current?.isSupported}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition ${
            isListening
              ? 'animate-pulse border-agni bg-agni text-shweta'
              : 'border-rudraksha/35 bg-vibhuti text-masi hover:border-agni'
          } disabled:opacity-40`}
          title={
            speechRef.current?.isSupported
              ? 'Zero-cost browser Web Speech API Rambler capture'
              : 'Speech API unavailable in this browser — use text input'
          }
        >
          {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        <div className="flex-1">
          <div className="mb-0.5 flex items-center justify-between font-telemetry text-[10px] uppercase text-rudraksha">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-agni" />
              {isListening ? 'Listening ($0 Web Speech STT)...' : 'Rambler Voice / Text Capture'}
            </span>
            <span>Lock-screen safe after queue</span>
          </div>
          <input
            type="text"
            value={transcript}
            onChange={(e) => onChangeTranscript(e.target.value)}
            placeholder="Tap mic to ramble freely, or type your requirement directly..."
            className="w-full rounded border border-rudraksha/25 bg-vibhuti/60 px-3 py-2 text-sm text-masi placeholder:text-rudraksha/55 focus:border-agni focus:bg-shweta focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
