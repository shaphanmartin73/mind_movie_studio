import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";

// --- Configuration & Data ---
const STEPS = [
  { id: 'date', title: 'The Movie Date', q: "What date is this day set in? Choose a reachable next step (hope without strain).", type: 'date' },
  { id: 'why', title: 'The Direction', q: "Why this day? What direction does it represent in your life?", type: 'text' },
  { id: 'morning', title: 'Morning Scene', q: "This morning I wake and feel... (Describe light, air, and the physical weight of your body).", type: 'text' },
  { id: 'body', title: 'Nervous System', q: "Where do you feel ease? How does your posture communicate 'I am not bracing'?", type: 'text' },
  { id: 'inner', title: 'Inner Narration', q: "What is the tone of your inner voice today? What thought patterns no longer hook you?", type: 'text' },
  { id: 'purpose', title: 'Work & Purpose', q: "What kind of work or contribution is in this day? What does competence feel like without pressure?", type: 'text' },
  { id: 'connection', title: 'Relationships', q: "What does relaxed connection look like? How do you speak from clarity rather than defense?", type: 'text' },
  { id: 'space', title: 'Environment', q: "Describe the space you move through. What simple routine supports your peace?", type: 'text' },
  { id: 'gate', title: 'The Choice Point', q: "Name a moment where an old reaction would have appeared. What choice do you make instead?", type: 'text' },
  { id: 'child', title: 'The Child Included', q: "If the younger part of you is watching, what do they finally see that feels steady and safe?", type: 'text' },
  { id: 'evening', title: 'Evening Rest', q: "How does the day end? What is the final tone in your body as you lie down?", type: 'text' }
];

const BACKING_TRACKS = [
  { id: 'calm', name: 'Ambient Calm', url: 'https://assets.mixkit.co/music/preview/mixkit-ethereal-meditation-146.mp3' },
  { id: 'piano', name: 'Piano Minimal', url: 'https://assets.mixkit.co/music/preview/mixkit-dreaming-big-31.mp3' },
  { id: 'warmth', name: 'Acoustic Warmth', url: 'https://assets.mixkit.co/music/preview/mixkit-gentle-acoustics-58.mp3' },
  { id: 'nature', name: 'Nature Bed', url: 'https://assets.mixkit.co/music/preview/mixkit-forest-bird-sounds-atmosphere-2415.mp3' }
];

// --- DB Logic ---
const DB_NAME = 'MindMovieStudio_v3';
const initDB = (): Promise<IDBDatabase> => new Promise((res, rej) => {
  const req = indexedDB.open(DB_NAME, 1);
  req.onupgradeneeded = (e: any) => e.target.result.createObjectStore('movies', { keyPath: 'id' });
  req.onsuccess = () => res(req.result);
  req.onerror = () => rej(req.error);
});

// --- Main App Component ---
const App = () => {
  const [view, setView] = useState<'welcome' | 'wizard' | 'script' | 'centering' | 'record' | 'library'>('welcome');
  const [movies, setMovies] = useState<any[]>([]);
  const [activeMovie, setActiveMovie] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    initDB().then(db => {
      const tx = db.transaction('movies', 'readonly');
      tx.objectStore('movies').getAll().onsuccess = (e: any) => setMovies(e.target.result);
    });
  }, []);

  const saveMovie = async (movie: any) => {
    const db = await initDB();
    const tx = db.transaction('movies', 'readwrite');
    tx.objectStore('movies').put(movie);
    setMovies(prev => [movie, ...prev.filter(m => m.id !== movie.id)]);
  };

  const handleGenerateScript = async () => {
    setIsGenerating(true);
    setView('script');
    
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });
    const prompt = `Compose a 1000-word grounded 1st-person Mind Movie script. 
    User answers: ${JSON.stringify(answers)}.
    
    INSTRUCTIONS:
    - Tone: Memory tone (as if it already happened).
    - Sensory-rich, ordinary, believable.
    - Focus on nervous system safety and the "choice point".
    - No manifestation hype or buzzwords.
    - Start with "Today is..."`;

    try {
      const result = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { temperature: 0.4 }
      });

      const newMovie = {
        id: crypto.randomUUID(),
        title: `Movie for ${answers.date || 'a New Day'}`,
        script: result.text,
        answers: { ...answers },
        createdAt: Date.now()
      };
      setActiveMovie(newMovie);
    } catch (err) {
      alert("Composition failed. Check your connection or API key.");
      setView('wizard');
    } finally {
      setIsGenerating(false);
    }
  };

  // Views
  if (view === 'welcome') return (
    <div className="max-w-xl mx-auto py-32 px-6 text-center space-y-12 animate-fade">
      <div className="space-y-4">
        <h1 className="text-6xl font-light serif leading-tight">Mind Movie Studio</h1>
        <p className="text-stone-500 italic text-lg max-w-sm mx-auto leading-relaxed">
          Rehearsing the coherent future through a single, ordinary day.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8">
        <button onClick={() => { setAnswers({}); setStepIndex(0); setView('wizard'); }} className="btn-primary">Build My Movie</button>
        <button onClick={() => setView('library')} className="btn-secondary">Library</button>
      </div>
    </div>
  );

  if (view === 'wizard') {
    const s = STEPS[stepIndex];
    return (
      <div className="max-w-xl mx-auto py-20 px-6 space-y-8 animate-fade">
        <div className="flex justify-between items-center text-[10px] uppercase tracking-widest font-bold text-stone-300">
          <span>Step {stepIndex + 1} of {STEPS.length}</span>
          <button onClick={() => setView('welcome')} className="hover:text-stone-600">Exit</button>
        </div>
        <div className="space-y-3">
          <h2 className="text-3xl serif">{s.title}</h2>
          <p className="text-stone-500 text-sm font-light leading-relaxed">{s.q}</p>
        </div>
        {s.type === 'date' ? (
          <input 
            type="date" 
            value={answers[s.id] || ''} 
            onChange={e => setAnswers({...answers, [s.id]: e.target.value})} 
            className="w-full p-6 studio-card outline-none focus:border-stone-400 transition-all text-lg" 
          />
        ) : (
          <textarea 
            value={answers[s.id] || ''} 
            onChange={e => setAnswers({...answers, [s.id]: e.target.value})} 
            className="w-full h-56 p-8 studio-card outline-none font-light text-lg resize-none custom-scrollbar focus:border-stone-400 transition-all" 
            placeholder="Write naturally, as if you are already there..." 
          />
        )}
        <div className="flex justify-between items-center pt-6">
          <button disabled={stepIndex === 0} onClick={() => setStepIndex(stepIndex - 1)} className="text-stone-400 disabled:opacity-0 transition-all font-medium">Back</button>
          <button onClick={() => stepIndex < STEPS.length - 1 ? setStepIndex(stepIndex + 1) : handleGenerateScript()} className="btn-primary">
            {stepIndex === STEPS.length - 1 ? "Compose Script" : "Next Step"}
          </button>
        </div>
      </div>
    );
  }

  if (view === 'script') return (
    <div className="max-w-3xl mx-auto py-12 px-6 space-y-8 animate-fade">
      <div className="flex justify-between items-end border-b pb-8">
        <div>
          <h2 className="text-4xl serif">The Script</h2>
          <p className="text-stone-400 text-xs uppercase tracking-widest font-bold mt-2">Adjust to feel believable</p>
        </div>
        <button onClick={() => setView('centering')} className="btn-primary">Begin Centering</button>
      </div>
      <div className="relative studio-card p-12 min-h-[500px]">
        {isGenerating && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 rounded-[2rem] z-20 space-y-4">
            <div className="w-8 h-8 border-2 border-stone-200 border-t-stone-800 rounded-full animate-spin" />
            <p className="text-stone-400 italic text-sm">Composing your story...</p>
          </div>
        )}
        <textarea 
          className="w-full h-full min-h-[500px] outline-none font-serif text-xl leading-[2.2] text-stone-700 custom-scrollbar resize-none"
          value={activeMovie?.script}
          onChange={(e) => setActiveMovie({...activeMovie, script: e.target.value})}
        />
      </div>
    </div>
  );

  if (view === 'centering') return (
    <div className="max-w-xl mx-auto py-32 px-6 text-center space-y-12 animate-fade">
      <h2 className="text-4xl serif">Centering</h2>
      <p className="text-stone-500 text-lg font-light italic max-w-sm mx-auto leading-relaxed">
        "Sit up straight. Let your shoulders soften. You are not performing; you are remembering."
      </p>
      <div className="flex flex-col gap-4 items-center">
        <button onClick={() => setView('record')} className="btn-primary px-16">I am Settled</button>
        <button onClick={() => setView('record')} className="text-stone-300 text-sm">Skip exercise</button>
      </div>
    </div>
  );

  if (view === 'record') return (
    <RecorderView 
      movie={activeMovie} 
      onSave={async (blob: Blob) => {
        const updated = { ...activeMovie, voiceBlob: blob, voiceBlobUrl: URL.createObjectURL(blob) };
        await saveMovie(updated);
        setView('library');
      }}
      onBack={() => setView('script')}
    />
  );

  if (view === 'library') return (
    <div className="max-w-4xl mx-auto py-16 px-6 space-y-12 animate-fade">
      <div className="flex justify-between items-center">
        <h2 className="text-4xl serif">Your Movies</h2>
        <button onClick={() => setView('welcome')} className="btn-secondary py-2 px-6">Home</button>
      </div>
      <div className="grid md:grid-cols-2 gap-8">
        {movies.map(m => (
          <div key={m.id} className="studio-card p-10 space-y-6">
            <h3 className="text-2xl serif truncate leading-tight">{m.title}</h3>
            {m.voiceBlob && <audio controls src={URL.createObjectURL(m.voiceBlob)} className="w-full opacity-50 h-8" />}
            <div className="flex gap-4 pt-4 border-t border-stone-50">
              <button onClick={() => { setActiveMovie(m); setView('script'); }} className="text-[10px] font-bold uppercase tracking-widest text-stone-400 hover:text-stone-900 transition-all">Edit Script</button>
              <button onClick={() => { setActiveMovie(m); setView('record'); }} className="text-[10px] font-bold uppercase tracking-widest text-stone-400 hover:text-stone-900 transition-all">Voice</button>
              <button onClick={async () => {
                if(confirm("Delete this movie?")) {
                  const db = await initDB();
                  db.transaction('movies', 'readwrite').objectStore('movies').delete(m.id).onsuccess = () => {
                    setMovies(prev => prev.filter(x => x.id !== m.id));
                  };
                }
              }} className="ml-auto text-[10px] font-bold uppercase tracking-widest text-red-200 hover:text-red-500">Delete</button>
            </div>
          </div>
        ))}
        {movies.length === 0 && <p className="col-span-2 py-32 text-center text-stone-300 italic">No movies saved yet.</p>}
      </div>
    </div>
  );

  return null;
};

// --- Recorder View Component ---
const RecorderView = ({ movie, onSave, onBack }: any) => {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(movie.voiceBlobUrl || null);
  const [selectedTrack, setSelectedTrack] = useState<string | null>(null);
  const [musicVol, setMusicVol] = useState(0.2);
  
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const musicRef = useRef<HTMLAudioElement | null>(null);

  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder.current = new MediaRecorder(stream);
      chunks.current = [];
      mediaRecorder.current.ondataavailable = (e) => chunks.current.push(e.data);
      mediaRecorder.current.onstop = () => {
        const blob = new Blob(chunks.current, { type: 'audio/wav' });
        setAudioUrl(URL.createObjectURL(blob));
      };
      mediaRecorder.current.start();
      setRecording(true);
      if (musicRef.current && selectedTrack) {
        musicRef.current.currentTime = 0;
        musicRef.current.play();
      }
    } catch (err) { alert("Microphone access denied."); }
  };

  const stopRec = () => {
    mediaRecorder.current?.stop();
    setRecording(false);
    if (musicRef.current) musicRef.current.pause();
  };

  return (
    <div className="max-w-4xl mx-auto py-12 px-6 space-y-10 animate-fade">
      <div className="studio-card p-8 flex items-center justify-between sticky top-6 bg-white/95 backdrop-blur-sm z-30 shadow-xl border-stone-100">
        <div className="flex items-center gap-6">
          <button 
            onClick={recording ? stopRec : startRec} 
            className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${recording ? 'bg-red-500 animate-pulse' : 'bg-stone-900 shadow-xl'} text-white`}
          >
            {recording ? <div className="w-6 h-6 bg-white rounded-sm" /> : <div className="w-4 h-4 bg-white rounded-full ml-1" />}
          </button>
          <div>
            <p className="text-sm font-medium">{recording ? 'Recording Voice...' : 'Studio Ready'}</p>
            {audioUrl && !recording && <audio src={audioUrl} controls className="h-6 mt-2 opacity-50 scale-90 origin-left" />}
          </div>
        </div>
        <div className="flex gap-4">
          <button onClick={onBack} className="btn-secondary py-2 px-6 text-sm">Back</button>
          {audioUrl && <button onClick={async () => onSave(await (await fetch(audioUrl)).blob())} className="btn-primary py-2 px-6 text-sm">Save Movie</button>}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-12 items-start">
        <div className="lg:col-span-2 studio-card p-16 bg-stone-50/20 max-h-[70vh] overflow-y-auto custom-scrollbar border-stone-100">
          <p className="font-serif text-3xl leading-[2.6] text-stone-700 italic text-center whitespace-pre-wrap">{movie.script}</p>
          <div className="h-48" />
        </div>
        
        <div className="studio-card p-8 space-y-6 h-fit border-stone-100">
          <h3 className="text-[10px] uppercase tracking-widest font-bold text-stone-400">Atmosphere</h3>
          <div className="space-y-2">
            {BACKING_TRACKS.map(t => (
              <button 
                key={t.id}
                onClick={() => setSelectedTrack(selectedTrack === t.url ? null : t.url)}
                className={`w-full p-4 rounded-xl text-left border text-sm transition-all ${selectedTrack === t.url ? 'border-stone-800 bg-stone-50' : 'border-stone-100 hover:border-stone-200'}`}
              >
                {t.name}
              </button>
            ))}
          </div>
          {selectedTrack && (
            <div className="space-y-4 pt-4 border-t border-stone-50">
              <div className="flex justify-between text-[10px] text-stone-400 uppercase font-bold tracking-widest">
                <span>Vol</span>
                <span>{Math.round(musicVol * 100)}%</span>
              </div>
              <input type="range" min="0" max="0.5" step="0.01" value={musicVol} onChange={e => setMusicVol(parseFloat(e.target.value))} className="w-full accent-stone-800" />
              <audio ref={musicRef} src={selectedTrack} loop style={{ display: 'none' }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Render
const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);