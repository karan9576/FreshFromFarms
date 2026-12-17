'use client';

// "Call us" voice agent. Customers talk to the FreshFromFarms AI assistant in
// Hindi or English right in the browser (no phone number). Speech-to-text and
// text-to-speech use the browser's own Web Speech API, so there is no extra
// service to pay for; answers come from the same assistant as the text chat
// (/api/auth/chat with mode "voice").

import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';

import { getAuthUrl } from '../utils/api';

const GREETING = {
  hi: 'नमस्ते! मैं फ्रेश फ्रॉम फार्म्स की AI सहायक हूँ, कोई इंसान नहीं। आप मखाना, दाम, ऑर्डर या डिलीवरी के बारे में पूछ सकते हैं। बोलिए, मैं सुन रही हूँ।',
  en: "Hello! I'm the FreshFromFarms AI assistant, not a person. You can ask me about our makhana, prices, orders or delivery. Go ahead, I'm listening."
};

const GOODBYE = {
  hi: 'धन्यवाद! फ्रेश फ्रॉम फार्म्स से बात करने के लिए शुक्रिया।',
  en: 'Thank you for calling FreshFromFarms. Goodbye!'
};

const STILL_THERE = {
  hi: 'क्या आप अभी भी वहाँ हैं? कुछ पूछना हो तो बोलिए।',
  en: 'Are you still there? Ask me anything when you are ready.'
};

const ERROR_LINE = {
  hi: 'माफ़ कीजिए, अभी जवाब नहीं मिल पाया। कृपया दोबारा बोलिए।',
  en: "Sorry, I couldn't get an answer just now. Please say that again."
};

// Added to the caller's latest words so the reply is short enough to say
// quickly, even before the server's own voice rules are live.
const VOICE_HINT = {
  hi: '(यह फ़ोन कॉल है: 1-2 छोटे वाक्यों में, बोलचाल की हिंदी में जवाब दें, कोई सूची या चिह्न नहीं।)',
  en: '(This is a phone call: answer in 1-2 short spoken sentences, no lists or symbols.)'
};

const LABELS = {
  hi: { listening: 'सुन रही हूँ…', thinking: 'सोच रही हूँ…', speaking: 'बोल रही हूँ…' },
  en: { listening: 'Listening…', thinking: 'Thinking…', speaking: 'Speaking…' }
};

// Long digit runs (card, bank or Aadhaar numbers) never leave the browser
const redactNumbers = (text) =>
  String(text || '').replace(/(?:\d[\s-]?){12,}/g, '[number removed]');

// Replies are read aloud, so drop markdown and say rupees instead of ₹
const toSpeech = (text) =>
  String(text || '')
    .replace(/\*\*|__|\*|`|#+\s/g, '')
    .replace(/^[\s•-]+/gm, '')
    .replace(/₹\s?(\d[\d,]*)/g, '$1 rupees')
    .replace(/\s+/g, ' ')
    .trim();

const splitSentences = (text) =>
  (text.match(/[^.!?।]+[.!?।]*/g) || [text]).map(s => s.trim()).filter(Boolean);

const getRecognitionClass = () => {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
};

export default function VoiceCall() {
  const [isOpen, setIsOpen] = useState(false);
  const [lang, setLang] = useState('hi');
  const [phase, setPhase] = useState('idle'); // idle | speaking | listening | thinking | ended
  const [inCall, setInCall] = useState(false);
  const [transcript, setTranscript] = useState([]);
  const [interim, setInterim] = useState('');
  const [supported, setSupported] = useState(true);
  const [notice, setNotice] = useState('');
  // Test-only typed questions (open the site with ?voicetest=1), so the voice
  // flow can be checked without a microphone. Customers never see this.
  const [testText, setTestText] = useState('');
  const testMode = typeof window !== 'undefined' && /[?&]voicetest=1/.test(window.location.search);
  const [showCallback, setShowCallback] = useState(false);
  const [cbName, setCbName] = useState('');
  const [cbPhone, setCbPhone] = useState('');
  const [cbState, setCbState] = useState({ status: 'idle', text: '' });

  const recognitionRef = useRef(null);
  const historyRef = useRef([]);
  const inCallRef = useRef(false);
  const langRef = useRef('hi');
    const voicesRef = useRef([]);
  const scrollRef = useRef(null);

  // How the call listens: one speech-recognition session runs for the whole
  // call and restarts itself whenever the browser ends it (silence, network,
  // time limit), so the mic never goes quiet. It keeps listening while the
  // agent talks: if the caller starts speaking, the agent stops (barge-in).
  // Words that match what the agent is saying are treated as the agent's own
  // voice coming back through the speaker (echo) and ignored.
  const wantListenRef = useRef(false);   // recognition should be running
  const recActiveRef = useRef(false);
  const restartFailsRef = useRef(0);
  const micBlockedRef = useRef(false);
  const turnFinalRef = useRef('');       // finished phrases of the caller's current turn
  const turnInterimRef = useRef('');     // words still being recognised
  const pauseTimerRef = useRef(null);
  const speakingRef = useRef(false);
  const speakTokenRef = useRef(0);       // bumps on every new speech or barge-in
  const agentTextRef = useRef('');       // what the agent is saying now (for echo)
  const echoUntilRef = useRef(0);
  const turnIdRef = useRef(0);           // newest caller turn wins
  const lastActivityRef = useRef(0);
  const stillThereRef = useRef(false);
  const idleTimerRef = useRef(null);

  useEffect(() => {
    const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;
    setSupported(Boolean(getRecognitionClass()) && hasSpeech);
    if (hasSpeech) {
      const load = () => { voicesRef.current = window.speechSynthesis.getVoices(); };
      load();
      window.speechSynthesis.addEventListener?.('voiceschanged', load);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', load);
    }
  }, []);

  // The server sleeps when idle (free plan) and takes a while to wake, so
  // wake it as soon as the caller opens the panel, before they speak.
  useEffect(() => {
    if (!isOpen) return;
    axios.get(`${getAuthUrl()}/current_user`, { withCredentials: true, timeout: 60000 }).catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [transcript, interim, phase]);

  // Pick the most natural voice the device has. Neural "Natural"/"Online"
  // voices (Edge, Windows 11) and Google's voices (Chrome, Android) sound far
  // less robotic than the old system voices, so they are ranked first.
  const rankVoice = (v) => {
    const name = `${v.name || ''} ${v.voiceURI || ''}`.toLowerCase();
    let score = 0;
    if (/natural|neural|online|wavenet|premium|enhanced/.test(name)) score += 4;
    if (/google/.test(name)) score += 2;
    if (v.localService === false) score += 1;
    if (/female|swara|neerja|kalpana|heera|veena/.test(name)) score += 0.5;
    return score;
  };
  const bestVoice = (voices, test) => voices.filter(test).sort((a, b) => rankVoice(b) - rankVoice(a))[0];

  const pickVoice = (text) => {
    const isHindi = /[\u0900-\u097F]/.test(text);
    const voices = voicesRef.current || [];
    const code = (v) => (v.lang || '').toLowerCase().replace('_', '-');
    if (isHindi) {
      return { lang: 'hi-IN', voice: bestVoice(voices, v => code(v).startsWith('hi')) };
    }
    const voice = bestVoice(voices, v => code(v) === 'en-in') || bestVoice(voices, v => code(v).startsWith('en'));
    return { lang: 'en-IN', voice };
  };

  // Natural cloud voice (Google Chirp 3 HD) when the server has a key; the
  // browser's own voice otherwise, or if the cloud voice fails mid-call.
  const cloudVoiceRef = useRef(true);
  const audioRef = useRef(null);
  const speakCloud = async (text, token) => {
    if (!cloudVoiceRef.current || typeof window === 'undefined') return false;
    const clean = toSpeech(text);
    if (!clean.trim()) return true;
    try {
      const res = await axios.post(`${getAuthUrl()}/tts`, { text: clean.slice(0, 1000), lang: langRef.current }, { timeout: 20000 });
      if (!res.data || !res.data.audio) return false;
      if (!inCallRef.current || token !== speakTokenRef.current) return true; // interrupted while loading
      const audio = audioRef.current || new Audio();
      audioRef.current = audio;
      audio.src = `data:audio/mp3;base64,${res.data.audio}`;
      await new Promise((done) => {
        // pause counts as finished too, so an interruption never leaves the call stuck
        audio.onended = done;
        audio.onerror = done;
        audio.onpause = done;
        audio.play().catch(done);
      });
      return true;
    } catch (e) {
      // 503 means no key on the server: stop asking for the rest of the visit.
      if (e.response && e.response.status === 503) cloudVoiceRef.current = false;
      return false;
    }
  };
  const stopAudio = () => { try { audioRef.current && audioRef.current.pause(); } catch (e) { /* ignore */ } };

  const speakBrowser = useCallback((text, token) => new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return resolve();
    const synth = window.speechSynthesis;
    synth.cancel();
    const parts = splitSentences(toSpeech(text));
    if (parts.length === 0) return resolve();
    let i = 0;
    const next = () => {
      if (token !== speakTokenRef.current) return resolve();
      if (!inCallRef.current && i > 0) return resolve();
      if (i >= parts.length) return resolve();
      const u = new SpeechSynthesisUtterance(parts[i]);
      const { lang: l, voice } = pickVoice(parts[i]);
      u.lang = l;
      if (voice) u.voice = voice;
      u.rate = 1.08;
      u.onend = () => { i += 1; next(); };
      u.onerror = () => { i += 1; next(); };
      synth.speak(u);
    };
    next();
  }), []);

  const speak = useCallback(async (text) => {
    const token = ++speakTokenRef.current;
    speakingRef.current = true;
    agentTextRef.current = toSpeech(text);
    setPhase('speaking');
    try {
      if (!(await speakCloud(text, token)) && token === speakTokenRef.current) await speakBrowser(text, token);
    } finally {
      if (token === speakTokenRef.current) {
        speakingRef.current = false;
        echoUntilRef.current = Date.now() + 1200; // the speaker's last words can still reach the mic
        lastActivityRef.current = Date.now();
        if (inCallRef.current) setPhase('listening');
      }
    }
  }, [speakBrowser]);

  // Caller started talking: stop the agent at once
  const stopSpeaking = () => {
    speakTokenRef.current += 1;
    if (speakingRef.current) echoUntilRef.current = Date.now() + 800;
    speakingRef.current = false;
    stopAudio();
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
  };

  const addLine = (who, text) => setTranscript(prev => [...prev, { who, text }]);

  // ---- Echo filter: is this text just the agent's own voice? ----
  const normWords = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  const echoActive = () => speakingRef.current || Date.now() < echoUntilRef.current;
  const isEcho = (text) => {
    const words = normWords(text);
    if (words.length === 0) return true;
    const agent = new Set(normWords(agentTextRef.current));
    const hits = words.filter(w => agent.has(w)).length;
    return hits / words.length >= 0.5;
  };
  const isRealSpeech = (text) => {
    const words = normWords(text);
    return words.length >= 2 || (words[0] || '').length >= 4;
  };

  const resetTurn = () => {
    clearTimeout(pauseTimerRef.current);
    turnFinalRef.current = '';
    turnInterimRef.current = '';
    setInterim('');
  };

  const askAssistant = async (userText) => {
    const id = ++turnIdRef.current;
    setPhase('thinking');
    historyRef.current = [...historyRef.current, { sender: 'user', text: userText }].slice(-10);
    let reply;
    try {
      const sent = historyRef.current.map((m, idx) => (
        idx === historyRef.current.length - 1 && m.sender === 'user'
          ? { ...m, text: `${m.text}\n\n${VOICE_HINT[langRef.current]}` }
          : m
      ));
      const res = await axios.post(`${getAuthUrl()}/chat`, {
        messages: sent,
        mode: 'voice',
        lang: langRef.current
      }, { withCredentials: true, timeout: 45000 });
      reply = res.data && res.data.text ? res.data.text : ERROR_LINE[langRef.current];
    } catch (err) {
      reply = ERROR_LINE[langRef.current];
    }
    // The caller said something newer while we waited: answer that instead
    if (!inCallRef.current || id !== turnIdRef.current) return;
    historyRef.current = [...historyRef.current, { sender: 'assistant', text: reply }].slice(-10);
    addLine('agent', toSpeech(reply));
    if (typeof window !== 'undefined' && window.__vtSpeak) { window.__vtSpeak(); window.__vtSpeak = null; }
    await speak(reply);
  };

  // One finished thing the caller said
  const submitTurn = (raw) => {
    const said = redactNumbers(String(raw || '').replace(/\s+/g, ' ').trim());
    resetTurn();
    if (!said || !inCallRef.current) return;
    if (speakingRef.current) stopSpeaking();
    lastActivityRef.current = Date.now();
    stillThereRef.current = false;
    addLine('caller', said);
    askAssistant(said);
  };

  // Caller is talking (not echo): note it, and cut the agent off if needed
  const callerHeard = (text) => {
    lastActivityRef.current = Date.now();
    stillThereRef.current = false;
    if (speakingRef.current && isRealSpeech(text)) {
      stopSpeaking();
      setPhase('listening');
    }
  };

  // Wait for a short pause before treating the words as a finished question.
  // A finished phrase from the browser needs less wait than words in progress.
  const schedulePause = (ms) => {
    clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = setTimeout(() => {
      const text = `${turnFinalRef.current} ${turnInterimRef.current}`.trim();
      if (!text) return;
      submitTurn(text);
      // Drop the rest of this recognition session so the same words are not
      // sent twice; it restarts straight away.
      try { recognitionRef.current && recognitionRef.current.abort(); } catch (e) { /* ignore */ }
    }, ms);
  };

  const startRecognition = () => {
    const Recognition = getRecognitionClass();
    if (!Recognition || !wantListenRef.current || recActiveRef.current || micBlockedRef.current) return;
    const rec = new Recognition();
    recognitionRef.current = rec;
    rec.lang = langRef.current === 'en' ? 'en-IN' : 'hi-IN';
    rec.interimResults = true;
    // Android Chrome repeats words in continuous mode, so there each phrase is
    // its own short session (restarted at once); elsewhere one long session.
    rec.continuous = !(typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent));
    rec.maxAlternatives = 1;
    let finalsSeen = 0;

    rec.onstart = () => { restartFailsRef.current = 0; };

    rec.onresult = (event) => {
      let live = '';
      let gotFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const r = event.results[i];
        const text = r[0] ? r[0].transcript : '';
        if (r.isFinal) {
          if (i < finalsSeen) continue;
          finalsSeen = i + 1;
          if (echoActive() && isEcho(text)) continue;
          if (!text.trim()) continue;
          turnFinalRef.current = `${turnFinalRef.current} ${text}`.trim();
          gotFinal = true;
          callerHeard(text);
        } else {
          live += text;
        }
      }
      if (live.trim() && echoActive() && isEcho(live)) live = '';
      turnInterimRef.current = live.trim();
      if (live.trim()) callerHeard(live);
      const shown = `${turnFinalRef.current} ${turnInterimRef.current}`.trim();
      setInterim(shown);
      if (shown) schedulePause(gotFinal && !live.trim() ? 700 : 1400);
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        micBlockedRef.current = true;
        setNotice(langRef.current === 'en'
          ? 'Microphone access is blocked. Please allow the microphone for this site and try again.'
          : 'माइक की अनुमति नहीं मिली। कृपया इस साइट के लिए माइक की अनुमति दें और फिर से कोशिश करें।');
        if (!testMode) endCall(false);
        return;
      }
      if (event.error !== 'no-speech' && event.error !== 'aborted') restartFailsRef.current += 1;
    };

    rec.onend = () => {
      recActiveRef.current = false;
      if (!wantListenRef.current || micBlockedRef.current) return;
      // Words the browser had not finished yet still count
      if (turnInterimRef.current) {
        turnFinalRef.current = `${turnFinalRef.current} ${turnInterimRef.current}`.trim();
        turnInterimRef.current = '';
      }
      const fails = restartFailsRef.current;
      setTimeout(startRecognition, fails ? Math.min(500 * fails, 4000) : 50);
    };

    try {
      recActiveRef.current = true;
      rec.start();
    } catch (e) {
      recActiveRef.current = false;
      restartFailsRef.current += 1;
      setTimeout(startRecognition, 500);
    }
  };

  const stopRecognition = () => {
    wantListenRef.current = false;
    clearTimeout(pauseTimerRef.current);
    try { recognitionRef.current && recognitionRef.current.abort(); } catch (e) { /* ignore */ }
    recActiveRef.current = false;
  };

  const endCall = useCallback(async (sayGoodbye = true) => {
    const wasInCall = inCallRef.current;
    stopRecognition();
    clearInterval(idleTimerRef.current);
    turnIdRef.current += 1; // ignore any answer still on its way
    inCallRef.current = false;
    setInCall(false);
    resetTurn();
    stopSpeaking();
    if (wasInCall && sayGoodbye) {
      addLine('agent', GOODBYE[langRef.current]);
      inCallRef.current = true; // let the goodbye finish
      await speak(GOODBYE[langRef.current]);
      inCallRef.current = false;
    }
    setPhase('ended');
  }, [speak]);

  // Silence: ask once after 40 s, end the call after 2 minutes
  const startIdleWatch = () => {
    clearInterval(idleTimerRef.current);
    idleTimerRef.current = setInterval(() => {
      if (!inCallRef.current) return;
      if (speakingRef.current || turnFinalRef.current || turnInterimRef.current) { lastActivityRef.current = Date.now(); return; }
      const idle = Date.now() - lastActivityRef.current;
      if (idle > 120000) { endCall(true); return; }
      if (idle > 40000 && !stillThereRef.current) {
        stillThereRef.current = true;
        addLine('agent', STILL_THERE[langRef.current]);
        speak(STILL_THERE[langRef.current]);
      }
    }, 5000);
  };

  const askTyped = async (e) => {
    e.preventDefault();
    const q = testText.trim();
    if (!q) return;
    setTestText('');
    if (!inCallRef.current) { langRef.current = lang; inCallRef.current = true; setInCall(true); }
    const t0 = performance.now();
    const startedSpeaking = new Promise((r) => { window.__vtSpeak = r; });
    submitTurn(q); // same path as speech, so it also interrupts the agent
    await startedSpeaking;
    setNotice(`Test: reply started after ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  };

  const startCall = async () => {
    setNotice('');
    if (!supported) return;
    // Ask for the microphone up front so the browser prompt appears on the tap
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        stream.getTracks().forEach(t => t.stop());
      }
    } catch (e) {
      setNotice(lang === 'en'
        ? 'Microphone access is blocked. Please allow the microphone for this site and try again.'
        : 'माइक की अनुमति नहीं मिली। कृपया इस साइट के लिए माइक की अनुमति दें और फिर से कोशिश करें।');
      return;
    }
    if (!audioRef.current && typeof Audio !== 'undefined') {
      audioRef.current = new Audio();
      audioRef.current.play().catch(() => {});
    }
    langRef.current = lang;
    historyRef.current = [];
    micBlockedRef.current = false;
    restartFailsRef.current = 0;
    stillThereRef.current = false;
    lastActivityRef.current = Date.now();
    setTranscript([]);
    resetTurn();
    inCallRef.current = true;
    setInCall(true);
    addLine('agent', GREETING[lang]);
    // Listen from the first second, so the caller can talk over the greeting
    wantListenRef.current = true;
    startRecognition();
    startIdleWatch();
    await speak(GREETING[lang]);
  };

  // Tap while the agent talks: stop talking (the mic is already on)
  const interrupt = () => {
    stopSpeaking();
    if (inCallRef.current) setPhase('listening');
  };

  useEffect(() => () => {
    inCallRef.current = false;
    wantListenRef.current = false;
    clearInterval(idleTimerRef.current);
    clearTimeout(pauseTimerRef.current);
    try { recognitionRef.current && recognitionRef.current.abort(); } catch (e) { /* ignore */ }
    stopAudio();
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
  }, []);

  const closePanel = () => {
    if (inCallRef.current) endCall(false);
    setIsOpen(false);
  };

  const submitCallback = async (e) => {
    e.preventDefault();
    setCbState({ status: 'sending', text: '' });
    try {
      const res = await axios.post(`${getAuthUrl()}/callback-request`, {
        name: cbName.trim(),
        phone: cbPhone.trim(),
        lang,
        note: transcript.filter(l => l.who === 'caller').map(l => l.text).slice(-3).join(' | ').slice(0, 480)
      }, { withCredentials: true, timeout: 45000 });
      setCbState({ status: 'done', text: (res.data && res.data.message) || 'Thank you! Our team will call you back soon.' });
    } catch (err) {
      const msg = err.response && err.response.data && err.response.data.message;
      setCbState({ status: 'error', text: msg || 'Could not send your request. Please WhatsApp us on +91 98704 15174.' });
    }
  };

  const t = lang === 'en'
    ? { title: 'Talk to us', sub: 'AI voice assistant · Hindi or English', start: 'Start call', end: 'End call', again: 'Call again', callback: 'Request a call back', name: 'Your name', phone: 'Phone number', send: 'Send request', unsupported: 'Voice calls work in Chrome, Edge or Safari. You can use the chat instead.', note: 'You are talking to an AI. Never share card, bank or OTP details on this call.', tapSkip: 'Talk or tap to interrupt' }
    : { title: 'हमसे बात करें', sub: 'AI वॉइस सहायक · हिंदी या English', start: 'कॉल शुरू करें', end: 'कॉल खत्म करें', again: 'फिर से कॉल करें', callback: 'कॉल बैक मँगवाएँ', name: 'आपका नाम', phone: 'फ़ोन नंबर', send: 'भेजें', unsupported: 'वॉइस कॉल Chrome, Edge या Safari में चलती है। आप चैट का इस्तेमाल कर सकते हैं।', note: 'आप AI से बात कर रहे हैं। इस कॉल पर कार्ड, बैंक या OTP की जानकारी कभी न दें।', tapSkip: 'बोलकर या टैप करके रोकें' };

  const green = 'var(--primary-color, #0c3823)';

  return (
    <div className="ff-voice" style={{ position: 'fixed', bottom: '102px', right: '30px', zIndex: 8999, fontFamily: "'Inter', -apple-system, sans-serif" }}>
      {!isOpen && (
        <button
          className="ff-voice-toggle"
          aria-label="Call us: talk to our AI voice assistant"
          onClick={() => setIsOpen(true)}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.7rem 1.1rem', borderRadius: '999px', border: 'none',
            background: '#cf5c36', color: '#fff', fontWeight: 700, fontSize: '0.9rem',
            boxShadow: '0 8px 24px rgba(207, 92, 54, 0.3)', cursor: 'pointer'
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
          Call us
        </button>
      )}

      {isOpen && (
        <div className="ff-voice-panel" role="dialog" aria-label="Voice call with FreshFromFarms AI assistant" style={{
          position: 'absolute', bottom: 0, right: 0, width: '340px', maxHeight: '520px',
          background: '#fff', borderRadius: '16px', overflow: 'hidden',
          boxShadow: '0 16px 40px rgba(12, 56, 35, 0.18)', border: '1px solid rgba(12, 56, 35, 0.08)',
          display: 'flex', flexDirection: 'column'
        }}>
          <div style={{ background: green, color: '#fff', padding: '1rem 1.2rem', display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{t.title}</div>
              <div style={{ fontSize: '0.75rem', opacity: 0.85, marginTop: '0.15rem' }}>{t.sub}</div>
            </div>
            <button onClick={closePanel} aria-label="Close" style={{ background: 'none', border: 'none', color: '#fff', fontSize: '1.3rem', cursor: 'pointer', lineHeight: 1 }}>×</button>
          </div>

          {!inCall && (
            <div role="radiogroup" aria-label="Language" style={{ display: 'flex', gap: '0.5rem', padding: '0.8rem 1.2rem 0' }}>
              {[['hi', 'हिंदी'], ['en', 'English']].map(([code, label]) => (
                <button key={code} role="radio" aria-checked={lang === code} onClick={() => setLang(code)} style={{
                  flex: 1, padding: '0.5rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem',
                  border: `1.5px solid ${lang === code ? '#0c3823' : 'rgba(12,56,35,0.15)'}`,
                  background: lang === code ? 'rgba(12,56,35,0.07)' : '#fff', color: '#0c3823'
                }}>{label}</button>
              ))}
            </div>
          )}

          <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '0.8rem 1.2rem', minHeight: '120px', background: '#fafbfa', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {transcript.length === 0 && (
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#5a7065', lineHeight: 1.5 }}>
                {supported ? t.note : t.unsupported}
              </p>
            )}
            {transcript.map((line, i) => (
              <div key={i} style={{
                alignSelf: line.who === 'caller' ? 'flex-end' : 'flex-start', maxWidth: '88%',
                padding: '0.55rem 0.8rem', borderRadius: '10px', fontSize: '0.82rem', lineHeight: 1.45,
                background: line.who === 'caller' ? green : '#fff', color: line.who === 'caller' ? '#fff' : '#243a2e',
                border: line.who === 'caller' ? 'none' : '1px solid rgba(12,56,35,0.08)'
              }}>{line.text}</div>
            ))}
            {interim && (
              <div style={{ alignSelf: 'flex-end', maxWidth: '88%', padding: '0.55rem 0.8rem', borderRadius: '10px', fontSize: '0.82rem', background: 'rgba(12,56,35,0.08)', color: '#243a2e', fontStyle: 'italic' }}>{interim}</div>
            )}
          </div>

          {notice && <div style={{ padding: '0.5rem 1.2rem', fontSize: '0.78rem', color: '#a8361a', background: '#fdf1ec' }}>{notice}</div>}
          {testMode && (
            <form onSubmit={askTyped} style={{ display: 'flex', gap: '0.4rem', padding: '0.5rem 1.2rem' }}>
              <input value={testText} onChange={e => setTestText(e.target.value)} placeholder="Test: type a question" aria-label="Test question"
                style={{ flex: 1, padding: '0.45rem', border: '1px solid #ccc', borderRadius: 6, fontSize: '0.85rem' }} />
              <button type="submit" style={{ padding: '0.45rem 0.8rem', borderRadius: 6, border: 'none', background: '#0c3823', color: '#fff' }}>Ask</button>
            </form>
          )}

          <div style={{ padding: '0.8rem 1.2rem', borderTop: '1px solid rgba(12,56,35,0.06)' }}>
            {inCall ? (
              <>
                <button onClick={phase === 'speaking' ? interrupt : undefined} aria-live="polite" style={{
                  width: '100%', marginBottom: '0.6rem', padding: '0.55rem', borderRadius: '8px',
                  border: '1px dashed rgba(12,56,35,0.25)', background: '#fff', color: '#0c3823', fontSize: '0.82rem',
                  cursor: phase === 'speaking' ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem'
                }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: phase === 'listening' ? '#2ecc71' : (phase === 'thinking' ? '#f1c40f' : '#cf5c36'), display: 'inline-block' }} />
                  {LABELS[langRef.current][phase] || ''}{phase === 'speaking' ? ` · ${t.tapSkip}` : ''}
                </button>
                <button onClick={() => endCall(true)} style={{ width: '100%', padding: '0.7rem', borderRadius: '10px', border: 'none', background: '#c0392b', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{t.end}</button>
              </>
            ) : (
              <button onClick={startCall} disabled={!supported} style={{
                width: '100%', padding: '0.7rem', borderRadius: '10px', border: 'none', fontWeight: 700,
                background: supported ? green : '#b8c4bd', color: '#fff', cursor: supported ? 'pointer' : 'not-allowed'
              }}>{phase === 'ended' ? t.again : t.start}</button>
            )}

            {!showCallback && (
              <button onClick={() => setShowCallback(true)} style={{ width: '100%', marginTop: '0.5rem', padding: '0.5rem', border: 'none', background: 'none', color: '#cf5c36', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer', textDecoration: 'underline' }}>{t.callback}</button>
            )}

            {showCallback && (
              cbState.status === 'done' ? (
                <p style={{ margin: '0.6rem 0 0', fontSize: '0.82rem', color: '#0c3823' }}>{cbState.text}</p>
              ) : (
                <form onSubmit={submitCallback} style={{ marginTop: '0.6rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <input required minLength={2} maxLength={100} value={cbName} onChange={e => setCbName(e.target.value)} placeholder={t.name} aria-label={t.name} autoComplete="name"
                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid rgba(12,56,35,0.2)', fontSize: '0.85rem' }} />
                  <input required type="tel" inputMode="tel" maxLength={20} value={cbPhone} onChange={e => setCbPhone(e.target.value)} placeholder={t.phone} aria-label={t.phone} autoComplete="tel"
                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid rgba(12,56,35,0.2)', fontSize: '0.85rem' }} />
                  <button type="submit" disabled={cbState.status === 'sending'} style={{ padding: '0.6rem', borderRadius: '8px', border: 'none', background: '#cf5c36', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                    {cbState.status === 'sending' ? '…' : t.send}
                  </button>
                  {cbState.status === 'error' && <span style={{ fontSize: '0.78rem', color: '#a8361a' }}>{cbState.text}</span>}
                </form>
              )
            )}
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 480px) {
          .ff-voice { right: 16px !important; bottom: 92px !important; }
          .ff-voice-panel { width: calc(100vw - 32px) !important; max-height: 70vh !important; }
        }
      `}</style>
    </div>
  );
}
