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
  const fakeEcho = testMode && /[?&]fakeecho=1/.test(window.location.search);
  const echoTest = testMode && /[?&]echotest=1/.test(window.location.search);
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
  const lastAgentEndRef = useRef(0);     // when the agent last stopped talking
  const bargedRef = useRef(false);       // caller cut in during this speech
  const turnStartRef = useRef(0);        // when the caller's current turn was first heard
  const echoDroppedRef = useRef(0);      // test counter: agent words ignored as echo
  const fakeRecRef = useRef(null);       // test only: fake recognition that hears the speaker
  const turnIdRef = useRef(0);           // newest caller turn wins
  const lastActivityRef = useRef(0);
  const stillThereRef = useRef(false);
  const idleTimerRef = useRef(null);
  // iPhone/iPad (every browser there is Safari underneath), or no speech recognition at all
  const serverSttRef = useRef(false);

  useEffect(() => {
    const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const canRecord = typeof window !== 'undefined' && Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
      && Boolean(window.AudioContext || window.webkitAudioContext);
    const forceServer = /[?&]voicestt=server/.test(window.location.search);
    serverSttRef.current = canRecord && (isIOS || forceServer || !getRecognitionClass());
    setSupported((Boolean(getRecognitionClass()) || serverSttRef.current) && hasSpeech);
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
    bargedRef.current = false;
    if (serverSttRef.current) closeMic();
    agentTextRef.current = toSpeech(text);
    setPhase('speaking');
    try {
      if (!(await speakCloud(text, token)) && token === speakTokenRef.current) await speakBrowser(text, token);
    } finally {
      if (token === speakTokenRef.current) {
        speakingRef.current = false;
        lastAgentEndRef.current = Date.now();
        echoUntilRef.current = Date.now() + 2000; // the speaker's last words can still reach the mic
        lastActivityRef.current = Date.now();
        if (inCallRef.current) setPhase('listening');
        // Anything half-heard while the agent talked, with no cut-in, was the
        // agent's own voice: throw it away and start a clean listening session.
        if (!serverSttRef.current && !bargedRef.current) {
          resetTurn();
          try { recognitionRef.current && recognitionRef.current.abort(); } catch (e) { /* ignore */ }
        }
        // Open the iPhone mic only after the speaker has really gone quiet
        if (serverSttRef.current) setTimeout(openMic, 700);
      }
    }
  }, [speakBrowser]);

  // Caller started talking: stop the agent at once
  const stopSpeaking = () => {
    speakTokenRef.current += 1;
    if (speakingRef.current) { echoUntilRef.current = Date.now() + 800; lastAgentEndRef.current = Date.now(); bargedRef.current = true; }
    speakingRef.current = false;
    stopAudio();
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
  };

  const addLine = (who, text) => setTranscript(prev => [...prev, { who, text }]);

  // ---- Echo filter: is this text just the agent's own voice? ----
  const normWords = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  // Small words that every sentence shares; they say nothing about who spoke
  const STOP = new Set('a an the is are was of to in on for and or it this that you your i we be at by with my me do does what how when where which can will kya hai hain ka ki ke ko se me mein main aap ap tum yeh ye wo woh aur ya bhi to na nahi haan ji hi par pe tak liye kar karo'.split(' '));
  const contentWords = (s) => { const w = normWords(s); const c = w.filter(x => !STOP.has(x)); return c.length ? c : w; };
  const isEcho = (text, share = 0.35) => {
    const words = contentWords(text);
    if (words.length === 0) return true;
    const agent = new Set(contentWords(agentTextRef.current));
    const hits = words.filter(w => agent.has(w)).length;
    return hits / words.length >= share;
  };
  // Longest run of words, in order, that the text shares with what the agent said
  const longestRun = (a, b) => {
    let best = 0;
    const prev = new Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i += 1) {
      let diag = 0;
      for (let j = 1; j <= b.length; j += 1) {
        const tmp = prev[j];
        prev[j] = a[i - 1] === b[j - 1] ? diag + 1 : 0;
        if (prev[j] > best) best = prev[j];
        diag = tmp;
      }
    }
    return best;
  };
  // A finished turn that is really the agent's own words coming back through
  // the speaker: heard while it talked or just after, and repeating a stretch
  // of its reply word for word.
  const isAgentEcho = (text, heardAt) => {
    const recent = speakingRef.current || (heardAt - lastAgentEndRef.current) < 4000;
    if (!recent) return false;
    const words = normWords(text);
    const agentWords = normWords(agentTextRef.current);
    if (words.length === 0 || agentWords.length === 0) return false;
    const run = longestRun(words, agentWords);
    return run >= 4 || (run >= 2 && run / words.length >= 0.75);
  };
  // Heard while the agent talks or just after: is it the agent's own voice?
  // While it talks, most of the meaningful words match its reply. Just after,
  // the leftover echo repeats a stretch of its last words in order.
  const runEcho = (text) => {
    const words = normWords(text);
    if (words.length === 0) return true;
    const run = longestRun(words, normWords(agentTextRef.current));
    return run >= 3 || (run >= 2 && run / words.length >= 0.75);
  };
  const heardAsEcho = (text) => {
    if (speakingRef.current) return isEcho(text) || runEcho(text);
    if (Date.now() < echoUntilRef.current) return runEcho(text);
    return false;
  };
  const isRealSpeech = (text) => {
    const words = normWords(text);
    return words.length >= 2 || (words[0] || '').length >= 4;
  };

  const resetTurn = () => {
    clearTimeout(pauseTimerRef.current);
    turnFinalRef.current = '';
    turnInterimRef.current = '';
    turnStartRef.current = 0;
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
  const submitTurn = (raw, heardAt = Date.now(), typed = false) => {
    const said = redactNumbers(String(raw || '').replace(/\s+/g, ' ').trim());
    resetTurn();
    if (!said || !inCallRef.current) return;
    if (!typed && isAgentEcho(String(raw || ''), heardAt)) {
      echoDroppedRef.current += 1;
      if (serverSttRef.current && !speakingRef.current) openMic();
      return;
    }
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
    if (speakingRef.current && isRealSpeech(text) && normWords(text).length >= 3 && !heardAsEcho(text)) {
      stopSpeaking();
      // Words kept from before the cut-in were the agent's voice, not the caller's
      turnFinalRef.current = '';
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
      submitTurn(text, turnStartRef.current || Date.now());
      // Drop the rest of this recognition session so the same words are not
      // sent twice; it restarts straight away.
      try { recognitionRef.current && recognitionRef.current.abort(); } catch (e) { /* ignore */ }
    }, ms);
  };

  // Test only (?voicetest=1&fakeecho=1): a stand-in for the browser's speech
  // recognition that hears the agent's own voice through the speaker, the way a
  // phone on loudspeaker does: it picks up the agent's words while it talks
  // (a few misheard) and the last few words just after it stops. say() is the
  // caller speaking. If the agent ever answers its own words, the guard failed.
  const fakeEchoRef = useRef({ text: '', pos: 0, held: [] });
  const makeFakeRecognition = () => function FakeRecognition() {
    const rec = this;
    let running = false;
    let timer = null;
    const results = [];
    const emit = (idx) => {
      if (!running || !rec.onresult) return;
      const list = results.map((r) => { const a = [{ transcript: r.text }]; a.isFinal = r.final; return a; });
      rec.onresult({ resultIndex: idx, results: list });
    };
    const pushWords = (words, finalNow) => {
      let last = results[results.length - 1];
      if (!last || last.final || last.who !== 'agent') { last = { text: '', final: false, who: 'agent' }; results.push(last); }
      last.text = `${last.text} ${words.join(' ')}`.trim();
      if (finalNow || last.text.split(' ').length >= 8) last.final = true;
      emit(results.indexOf(last));
    };
    const tick = () => {
      const st = fakeEchoRef.current;
      const agentText = agentTextRef.current;
      if (st.text !== agentText) { st.text = agentText; st.pos = 0; st.held = []; }
      const words = agentText.split(/\s+/).filter(Boolean);
      if (speakingRef.current) {
        // keep the last 6 words back: the recogniser hands them over late
        const upto = Math.max(0, words.length - 6);
        if (st.pos < upto) {
          const take = words.slice(st.pos, Math.min(upto, st.pos + 3)).map((w, k) => ((st.pos + k) % 6 === 5 ? 'uh' : w));
          st.pos += take.length;
          pushWords(take, false);
        }
      } else if (Date.now() - lastAgentEndRef.current < 1500 && st.pos < words.length && !bargedRef.current) {
        const take = words.slice(st.pos);
        st.pos = words.length;
        pushWords(take, true);
      }
    };
    rec.say = (text) => {
      const words = String(text).split(/\s+/).filter(Boolean);
      const last = results[results.length - 1];
      if (last && !last.final) last.final = true;
      const mine = { text: '', final: false, who: 'caller' };
      results.push(mine);
      let i = 0;
      const step = () => {
        if (!running) {
          const rest = words.slice(i).join(' ');
          setTimeout(() => { const cur = fakeRecRef.current; if (cur && cur !== rec && rest) cur.say(rest); }, 150);
          return;
        }
        mine.text = words.slice(0, i + 2).join(' ');
        i += 2;
        if (i >= words.length) mine.final = true;
        emit(results.indexOf(mine));
        if (!mine.final) setTimeout(step, 250);
      };
      step();
    };
    const end = () => {
      if (!running) return;
      running = false;
      clearInterval(timer);
      setTimeout(() => rec.onend && rec.onend(), 0);
    };
    rec.start = () => {
      running = true;
      fakeRecRef.current = rec;
      setTimeout(() => rec.onstart && rec.onstart(), 0);
      timer = setInterval(tick, 300);
    };
    rec.abort = end;
    rec.stop = end;
  };

  const startRecognition = () => {
    const Recognition = (testMode && fakeEcho) ? makeFakeRecognition() : getRecognitionClass();
    if (serverSttRef.current || !Recognition || !wantListenRef.current || recActiveRef.current || micBlockedRef.current) return;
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
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const r = event.results[i];
        const text = r[0] ? r[0].transcript : '';
        if (r.isFinal) {
          if (i < finalsSeen) continue;
          finalsSeen = i + 1;
          if (heardAsEcho(text)) continue;
          if (!text.trim()) continue;
          turnFinalRef.current = `${turnFinalRef.current} ${text}`.trim();
          callerHeard(text);
        } else {
          live += text;
        }
      }
      if (live.trim() && heardAsEcho(live)) live = '';
      turnInterimRef.current = live.trim();
      if (live.trim()) callerHeard(live);
      const shown = `${turnFinalRef.current} ${turnInterimRef.current}`.trim();
      if (shown && !turnStartRef.current) turnStartRef.current = Date.now();
      // While the agent is still talking nothing heard is sent as a question;
      // a real cut-in stops the agent first (callerHeard), then this goes on.
      if (speakingRef.current) return;
      setInterim(shown);
      if (shown) schedulePause(turnInterimRef.current ? 1400 : 700);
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
    closeMic();
  };

  // ---- Server speech-to-text (iPhone, and browsers without speech recognition) ----
  // iPhone Safari's built-in recognition often hears the mic but returns no
  // words, so there the call records each turn itself and the server writes it
  // down. The mic is opened only while it is the caller's turn (the agent's
  // voice plays loud and clear on iPhone only with the mic closed); tap to
  // interrupt still works.
  const audioCtxRef = useRef(null);
  const micRef = useRef(null);          // { stream, source, proc, sink }
  const sttBusyRef = useRef(false);

  const closeMic = () => {
    const m = micRef.current;
    micRef.current = null;
    if (!m) return;
    try { m.proc.onaudioprocess = null; m.proc.disconnect(); m.source.disconnect(); m.sink.disconnect(); } catch (e) { /* ignore */ }
    try { m.stream.getTracks().forEach(t => t.stop()); } catch (e) { /* ignore */ }
  };

  const encodeWav = (chunks, inRate) => {
    const outRate = 16000;
    const total = chunks.reduce((n, c) => n + c.length, 0);
    const ratio = inRate / outRate;
    const outLen = Math.floor(total / ratio);
    const all = new Float32Array(total);
    let off = 0;
    chunks.forEach((c) => { all.set(c, off); off += c.length; });
    const pcm = new Float32Array(outLen);
    let peak = 0;
    for (let i = 0; i < outLen; i += 1) {
      const start = Math.floor(i * ratio);
      const end = Math.min(total, Math.floor((i + 1) * ratio));
      let sum = 0;
      for (let j = start; j < end; j += 1) sum += all[j];
      const v = end > start ? sum / (end - start) : 0;
      if (Math.abs(v) > peak) peak = Math.abs(v);
      pcm[i] = v;
    }
    // Normalise quiet phone recordings so the words are clear
    const gain = peak > 0 ? Math.min(8, 0.9 / peak) : 1;
    const buf = new ArrayBuffer(44 + outLen * 2);
    const dv = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i += 1) dv.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); dv.setUint32(4, 36 + outLen * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, outRate, true); dv.setUint32(28, outRate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    str(36, 'data'); dv.setUint32(40, outLen * 2, true);
    for (let i = 0; i < outLen; i += 1) {
      const v = Math.max(-1, Math.min(1, pcm[i] * gain));
      dv.setInt16(44 + i * 2, Math.round(v * 0x7fff), true);
    }
    let bin = '';
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };

  const transcribeTurn = async (chunks, rate, startedAt = Date.now()) => {
    sttBusyRef.current = true;
    setPhase('thinking');
    setInterim(langRef.current === 'en' ? 'Understanding…' : 'समझ रही हूँ…');
    let text = '';
    try {
      const res = await axios.post(`${getAuthUrl()}/stt`, { audio: encodeWav(chunks, rate), lang: langRef.current }, { timeout: 20000 });
      text = (res.data && res.data.text) || '';
    } catch (e) {
      text = '';
    }
    sttBusyRef.current = false;
    setInterim('');
    if (!inCallRef.current || !wantListenRef.current) return;
    if (text.trim()) {
      setNotice('');
      submitTurn(text, startedAt);
    } else {
      setNotice(langRef.current === 'en' ? "Sorry, I didn't catch that. Please say it again." : 'माफ़ कीजिए, ठीक से सुनाई नहीं दिया। कृपया फिर से बोलिए।');
      openMic();
    }
  };

  // Finds one spoken turn in the audio: starts when the sound rises above the
  // room's noise, ends after 1 s of quiet (or 15 s), then sends it to the server.
  const makeTurnDetector = (rate) => {
    const frameMs = (4096 / rate) * 1000;
    let noise = 0.004;
    let loudFrames = 0;
    let quietMs = 0;
    let voicedMs = 0;
    let speaking = false;
    let done = false;
    let chunks = [];
    let startedAt = 0;
    let warmMs = 0;
    const preRoll = [];
    return (data) => {
      if (done) return;
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length);
      const threshold = Math.max(0.012, noise * 3);
      // First moment after the mic opens: only learn the room's noise
      if (warmMs < 300) { warmMs += frameMs; noise = noise * 0.7 + Math.min(rms, 0.02) * 0.3; return; }
      if (!speaking) {
        preRoll.push(data);
        if (preRoll.length > 4) preRoll.shift();
        if (rms > threshold) loudFrames += 1; else { loudFrames = 0; noise = noise * 0.95 + rms * 0.05; }
        if (loudFrames >= 2) {
          speaking = true;
          startedAt = Date.now();
          chunks = preRoll.slice();
          voicedMs = loudFrames * frameMs;
          quietMs = 0;
          lastActivityRef.current = Date.now();
          stillThereRef.current = false;
          setInterim(langRef.current === 'en' ? 'Listening to you…' : 'सुन रही हूँ…');
        }
        return;
      }
      chunks.push(data);
      if (rms > threshold * 0.6) { quietMs = 0; voicedMs += frameMs; lastActivityRef.current = Date.now(); } else quietMs += frameMs;
      if (quietMs >= 1000 || chunks.length * frameMs >= 15000) {
        done = true;
        closeMic();
        if (voicedMs < 350) { setInterim(''); openMic(); return; }
        transcribeTurn(chunks, rate, startedAt);
      }
    };
  };

  // Test only (?voicetest=1): play a spoken question made by the cloud voice
  // through the same turn detector and server transcription as a real mic.
  const audioSelfTest = async (question) => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
    serverSttRef.current = true;
    if (!inCallRef.current) { langRef.current = lang; inCallRef.current = true; wantListenRef.current = true; setInCall(true); }
    const res = await axios.post(`${getAuthUrl()}/tts`, { text: question, lang: langRef.current }, { timeout: 20000 });
    const bytes = Uint8Array.from(atob(res.data.audio), c => c.charCodeAt(0));
    const ctx = audioCtxRef.current;
    const decoded = await ctx.decodeAudioData(bytes.buffer);
    const samples = decoded.getChannelData(0);
    const rate = decoded.sampleRate;
    const feed = makeTurnDetector(rate);
    const t0 = performance.now();
    const startedSpeaking = new Promise((r) => { window.__vtSpeak = r; });
    const all = new Float32Array(Math.floor(rate * 0.6) + samples.length + Math.floor(rate * 1.6));
    for (let i = 0; i < all.length; i += 1) all[i] = (Math.random() - 0.5) * 0.002; // quiet room noise
    all.set(samples, Math.floor(rate * 0.6));
    for (let i = 0; i + 4096 <= all.length; i += 4096) feed(all.slice(i, i + 4096));
    await startedSpeaking;
    const took = ((performance.now() - t0) / 1000).toFixed(1);
    setNotice(`Audio test: heard and answered, reply started after ${took} s`);
    if (!echoTest) return;
    // Echo test: once the reply has been spoken, play the reply itself into the
    // mic, as if the speaker's sound came back in. It must be ignored.
    while (speakingRef.current) await new Promise(r => setTimeout(r, 200));
    const reply = agentTextRef.current;
    const callersBefore = historyRef.current.filter(m => m.sender === 'user').length;
    const droppedBefore = echoDroppedRef.current;
    const er = await axios.post(`${getAuthUrl()}/tts`, { text: reply.slice(0, 1000), lang: langRef.current }, { timeout: 20000 });
    const eb = Uint8Array.from(atob(er.data.audio), c => c.charCodeAt(0));
    const ed = await ctx.decodeAudioData(eb.buffer);
    const es = ed.getChannelData(0);
    const er8 = ed.sampleRate;
    const efeed = makeTurnDetector(er8);
    const lead = Math.floor(er8 * 0.4);
    const eall = new Float32Array(lead + Math.min(es.length, er8 * 12) + Math.floor(er8 * 1.6));
    for (let i = 0; i < eall.length; i += 1) eall[i] = (Math.random() - 0.5) * 0.002;
    eall.set(es.subarray(0, Math.min(es.length, er8 * 12)), lead);
    for (let i = 0; i + 4096 <= eall.length; i += 4096) efeed(eall.slice(i, i + 4096));
    const tEnd = Date.now() + 25000;
    while (Date.now() < tEnd && echoDroppedRef.current === droppedBefore
      && historyRef.current.filter(m => m.sender === 'user').length === callersBefore) await new Promise(r => setTimeout(r, 300));
    const answeredItself = historyRef.current.filter(m => m.sender === 'user').length > callersBefore;
    setNotice(`Audio test: reply after ${took} s. Echo test: ${answeredItself ? 'FAILED, it answered its own voice' : (echoDroppedRef.current > droppedBefore ? "agent's own voice ignored" : 'no echo turn heard')}`);
  };

  const openMic = async () => {
    if (!serverSttRef.current || !inCallRef.current || !wantListenRef.current || micRef.current || speakingRef.current || sttBusyRef.current) return;
    setPhase('listening');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      setNotice(langRef.current === 'en'
        ? 'Microphone access is blocked. Please allow the microphone for this site and try again.'
        : 'माइक की अनुमति नहीं मिली। कृपया इस साइट के लिए माइक की अनुमति दें और फिर से कोशिश करें।');
      if (!testMode) endCall(false);
      return;
    }
    if (!inCallRef.current || !wantListenRef.current || micRef.current || speakingRef.current) { stream.getTracks().forEach(t => t.stop()); return; }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch (e) { /* ignore */ } }
    const source = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const sink = ctx.createGain();
    sink.gain.value = 0;
    source.connect(proc); proc.connect(sink); sink.connect(ctx.destination);
    micRef.current = { stream, source, proc, sink };

    micRef.current.feed = makeTurnDetector(ctx.sampleRate);
    proc.onaudioprocess = (ev) => {
      if (micRef.current && micRef.current.feed) micRef.current.feed(new Float32Array(ev.inputBuffer.getChannelData(0)));
    };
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
    if (fakeEcho) {
      if (!wantListenRef.current) { wantListenRef.current = true; startRecognition(); }
      if (fakeRecRef.current) fakeRecRef.current.say(q); else submitTurn(q, Date.now(), true);
    } // as if spoken
    else submitTurn(q, Date.now(), true); // same path as speech, so it also interrupts the agent
    await startedSpeaking;
    setNotice(`Test: reply started after ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  };

  const startCall = async () => {
    setNotice('');
    if (!supported) return;
    // Made on the tap itself, because iPhone only allows audio started by a tap
    if (serverSttRef.current && !audioCtxRef.current) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume().catch(() => {});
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
    if (serverSttRef.current) setTimeout(openMic, 400);
  };

  useEffect(() => () => {
    inCallRef.current = false;
    wantListenRef.current = false;
    clearInterval(idleTimerRef.current);
    clearTimeout(pauseTimerRef.current);
    try { recognitionRef.current && recognitionRef.current.abort(); } catch (e) { /* ignore */ }
    closeMic();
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
    ? { title: 'Talk to us', sub: 'AI voice assistant · Hindi or English', start: 'Start call', end: 'End call', again: 'Call again', callback: 'Request a call back', name: 'Your name', phone: 'Phone number', send: 'Send request', unsupported: 'Voice calls work in Chrome, Edge or Safari. You can use the chat instead.', note: 'You are talking to an AI. Never share card, bank or OTP details on this call.', tapSkip: 'Talk or tap to interrupt', tapOnly: 'Tap to interrupt' }
    : { title: 'हमसे बात करें', sub: 'AI वॉइस सहायक · हिंदी या English', start: 'कॉल शुरू करें', end: 'कॉल खत्म करें', again: 'फिर से कॉल करें', callback: 'कॉल बैक मँगवाएँ', name: 'आपका नाम', phone: 'फ़ोन नंबर', send: 'भेजें', unsupported: 'वॉइस कॉल Chrome, Edge या Safari में चलती है। आप चैट का इस्तेमाल कर सकते हैं।', note: 'आप AI से बात कर रहे हैं। इस कॉल पर कार्ड, बैंक या OTP की जानकारी कभी न दें।', tapSkip: 'बोलकर या टैप करके रोकें', tapOnly: 'रोकने के लिए टैप करें' };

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
          <span className="ff-voice-label">Call us</span>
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
              <button type="button" onClick={() => { const q = testText.trim(); if (q) { setTestText(''); audioSelfTest(q).catch(err => setNotice(`Audio test failed: ${err.message}`)); } }}
                style={{ padding: '0.45rem 0.8rem', borderRadius: 6, border: 'none', background: '#cf5c36', color: '#fff' }}>Speak</button>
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
                  {LABELS[langRef.current][phase] || ''}{phase === 'speaking' ? ` · ${serverSttRef.current ? t.tapOnly : t.tapSkip}` : ''}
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
        /* On phones only the icon shows, so the button covers less of the page. */
        @media (max-width: 640px) {
          .ff-voice { right: 10px !important; bottom: 74px !important; }
          .ff-voice-toggle { width: 48px; height: 48px; padding: 0 !important; justify-content: center; }
          .ff-voice-label { display: none; }
        }
        @media (max-width: 480px) {
          .ff-voice-panel { width: calc(100vw - 20px) !important; max-height: 70vh !important; }
        }
      `}</style>
    </div>
  );
}
