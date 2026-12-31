export interface SpeechRecognitionHandle {
  isSupported: boolean;
  start: (onTranscript: (text: string) => void, onEnd: () => void) => void;
  stop: () => void;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function createSpeechService(): SpeechRecognitionHandle {
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!SpeechRec) {
    return {
      isSupported: false,
      start: (_onTranscript, onEnd) => onEnd(),
      stop: () => {},
    };
  }

  let recognition: BrowserSpeechRecognition | null = null;

  return {
    isSupported: true,
    start: (onTranscript, onEnd) => {
      recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-IN';
      recognition.onresult = (event) => {
        let full = '';
        for (let i = 0; i < event.results.length; i++) {
          full += event.results[i][0].transcript;
        }
        onTranscript(full.trim());
      };
      recognition.onend = () => onEnd();
      recognition.onerror = () => onEnd();
      recognition.start();
    },
    stop: () => {
      recognition?.stop();
      recognition = null;
    },
  };
}
