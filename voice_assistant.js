// ============================================================================
// PRAJA MITRA AI (ప్రజా మిత్ర AI) — CONTROLLER & VOICE ENGINE
// Web Speech STT (te-IN) + TTS + Dialect Tolerant Intent Recognition
// ============================================================================

class PrajaMitraAI {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.isSpeaking = false;
    this.currentUtterance = null;
    this.currentScheme = null;
    this.teluguVoice = null;
    this.speechRate = 0.92; // Slightly paced for optimal rural comprehension
    this.bannerTimer = null;
    this.checkedDocs = new Set();

    // DOM Elements
    this.elements = {
      micButton: document.getElementById('micButton'),
      micContainer: document.getElementById('micContainer'),
      micStatusText: document.getElementById('micStatusText'),
      micStatusDot: document.getElementById('micStatusDot'),
      transcriptContainer: document.getElementById('transcriptContainer'),
      transcriptText: document.getElementById('transcriptText'),
      responseContainer: document.getElementById('responseContainer'),
      welcomeCard: document.getElementById('welcomeCard'),
      quickChipsContainer: document.getElementById('quickChipsContainer'),
      manualSearchInput: document.getElementById('manualSearchInput'),
      searchButton: document.getElementById('searchButton'),
      notificationBanner: document.getElementById('notificationBanner'),
      bannerText: document.getElementById('bannerText'),
      bannerCloseBtn: document.getElementById('bannerCloseBtn'),
      highContrastToggle: document.getElementById('highContrastToggle'),
      fontSizeBtns: document.querySelectorAll('[data-font-size]'),
      sttSupportedBadge: document.getElementById('sttSupportedBadge'),
      brandHomeBtn: document.getElementById('brandHomeBtn')
    };

    this.init();
  }

  init() {
    this.setupSpeechRecognition();
    this.setupSpeechSynthesis();
    this.renderQuickDemoChips();
    this.bindEvents();
    this.initAccessibility();

    // Re-initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  // Domain accent mapping with literal Tailwind classes so CDN generates all utilities
  getThemeAccent(color) {
    const themes = {
      emerald: {
        bar: 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600',
        badge: 'bg-emerald-50 text-emerald-900 border-emerald-200',
        iconBox: 'bg-emerald-100 text-emerald-700',
        stepBadge: 'bg-emerald-600 text-white'
      },
      amber: {
        bar: 'bg-gradient-to-r from-amber-500 via-orange-400 to-amber-600',
        badge: 'bg-amber-50 text-amber-900 border-amber-200',
        iconBox: 'bg-amber-100 text-amber-700',
        stepBadge: 'bg-amber-600 text-white'
      },
      rose: {
        bar: 'bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600',
        badge: 'bg-rose-50 text-rose-900 border-rose-200',
        iconBox: 'bg-rose-100 text-rose-700',
        stepBadge: 'bg-rose-600 text-white'
      },
      purple: {
        bar: 'bg-gradient-to-r from-purple-500 via-violet-500 to-indigo-600',
        badge: 'bg-purple-50 text-purple-900 border-purple-200',
        iconBox: 'bg-purple-100 text-purple-700',
        stepBadge: 'bg-purple-600 text-white'
      },
      sky: {
        bar: 'bg-gradient-to-r from-sky-500 via-cyan-500 to-blue-600',
        badge: 'bg-sky-50 text-sky-900 border-sky-200',
        iconBox: 'bg-sky-100 text-sky-700',
        stepBadge: 'bg-sky-600 text-white'
      },
      teal: {
        bar: 'bg-gradient-to-r from-teal-500 via-emerald-500 to-cyan-600',
        badge: 'bg-teal-50 text-teal-900 border-teal-200',
        iconBox: 'bg-teal-100 text-teal-700',
        stepBadge: 'bg-teal-600 text-white'
      },
      orange: {
        bar: 'bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600',
        badge: 'bg-orange-50 text-orange-900 border-orange-200',
        iconBox: 'bg-orange-100 text-orange-700',
        stepBadge: 'bg-orange-600 text-white'
      }
    };
    return themes[color] || themes.emerald;
  }

  // ==========================================================================
  // 1. SPEECH RECOGNITION (STT) SETUP (te-IN)
  // ==========================================================================
  setupSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("Web Speech API not supported in this browser.");
      if (this.elements.sttSupportedBadge) {
        this.elements.sttSupportedBadge.innerHTML = `
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">
            <i data-lucide="info" class="w-3.5 h-3.5"></i>
            వాయిస్ సపోర్ట్ లేదు (టైప్ లేదా బటన్లు వాడండి)
          </span>
        `;
        if (window.lucide) window.lucide.createIcons();
      }
      return;
    }

    try {
      this.recognition = new SpeechRecognition();
      this.recognition.lang = 'te-IN'; // Explicit Telugu - India
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;

      // Event: Recording started
      this.recognition.onstart = () => {
        this.isListening = true;
        this.stopSpeaking(); // Silence TTS if currently speaking
        this.updateMicUIState('listening');
      };

      // Event: Interim and Final Speech Results
      this.recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            finalTranscript += item[0].transcript;
          } else {
            interimTranscript += item[0].transcript;
          }
        }

        const displayText = finalTranscript || interimTranscript;
        if (displayText) {
          this.showTranscript(displayText, !finalTranscript);
        }

        if (finalTranscript) {
          this.handleQuery(finalTranscript.trim());
        }
      };

      // Event: Graceful Error Handling
      this.recognition.onerror = (event) => {
        console.error("Speech Recognition Error:", event.error);
        this.isListening = false;
        this.updateMicUIState('idle');

        switch (event.error) {
          case 'not-allowed':
          case 'permission-denied':
            this.showBanner(
              "మైక్రోఫోన్ అనుమతి తిరస్కరించబడింది. దయచేసి బ్రౌజర్ సెట్టింగ్స్‌లో మైక్ అనుమతించండి లేదా కింద ఉన్న బటన్లపై నొక్కండి.",
              "error"
            );
            break;
          case 'no-speech':
            this.showBanner(
              "ఏమీ వినపడలేదు! దయచేసి మైక్ బటన్ నొక్కి మళ్ళీ మాట్లాడండి.",
              "warning"
            );
            break;
          case 'audio-capture':
            this.showBanner(
              "మైక్రోఫోన్ కనుగొనబడలేదు. ఆడియో పరికరాన్ని తనిఖీ చేయండి.",
              "error"
            );
            break;
          case 'network':
            this.showBanner(
              "నెట్‌వర్క్ అంతరాయం ఏర్పడింది. దయచేసి ఇంటర్నెట్ తనిఖీ చేయండి లేదా కింద ఉన్న సూచన బటన్లను వాడండి.",
              "warning"
            );
            break;
          default:
            this.showBanner(
              "వాయిస్ రికగ్నిషన్‌లో సమస్య ఉంది. కింద ఉన్న ప్రశ్నల బటన్లను నొక్కండి.",
              "warning"
            );
        }
      };

      // Event: Recording ended
      this.recognition.onend = () => {
        this.isListening = false;
        if (this.elements.micContainer.classList.contains('is-listening')) {
          this.updateMicUIState('idle');
        }
      };
    } catch (err) {
      console.error("Failed to initialize Speech Recognition:", err);
    }
  }

  toggleListening() {
    if (!this.recognition) {
      this.showBanner("ఈ బ్రౌజర్‌లో వాయిస్ రికగ్నిషన్ సపోర్ట్ లేదు. దయచేసి క్రోమ్ బ్రౌజర్ వాడండి లేదా కింద ఉన్న ప్రశ్నల బటన్లను నొక్కండి.", "warning");
      this.elements.manualSearchInput?.focus();
      return;
    }

    if (this.isListening) {
      this.recognition.stop();
      this.isListening = false;
      this.updateMicUIState('idle');
    } else {
      try {
        this.hideBanner();
        this.recognition.start();
      } catch (e) {
        console.warn("Recognition already active or restart error:", e);
        this.recognition.stop();
      }
    }
  }

  // ==========================================================================
  // 2. SPEECH SYNTHESIS (TTS) SETUP (te-IN with Fallbacks)
  // ==========================================================================
  setupSpeechSynthesis() {
    if (!('speechSynthesis' in window)) {
      console.warn("Speech Synthesis is not supported in this browser.");
      return;
    }

    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      // Look for Telugu voice (te-IN or te)
      this.teluguVoice = voices.find(v => v.lang === 'te-IN' || v.lang.startsWith('te') || v.name.toLowerCase().includes('telugu'))
        || voices.find(v => v.lang === 'hi-IN' || v.lang.startsWith('hi'))
        || voices.find(v => v.lang === 'en-IN')
        || voices[0];
    };

    loadVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  speak(text) {
    if (!('speechSynthesis' in window) || !text) return;

    // Cancel any running speech before starting new speech
    this.stopSpeaking();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'te-IN';
    utterance.rate = this.speechRate;
    utterance.pitch = 1.0;

    if (this.teluguVoice) {
      utterance.voice = this.teluguVoice;
    }

    utterance.onstart = () => {
      this.isSpeaking = true;
      this.updateSpeakingUI(true);
    };

    utterance.onend = () => {
      this.isSpeaking = false;
      this.updateSpeakingUI(false);
    };

    utterance.onerror = (e) => {
      console.warn("TTS Error:", e);
      this.isSpeaking = false;
      this.updateSpeakingUI(false);
    };

    this.currentUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  }

  stopSpeaking() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      this.isSpeaking = false;
      this.updateSpeakingUI(false);
    }
  }

  replayCurrentVoice() {
    if (this.currentScheme && this.currentScheme.voiceResponse) {
      this.speak(this.currentScheme.voiceResponse);
    }
  }

  // ==========================================================================
  // 3. DIALECT-TOLERANT INTENT & KEYWORD MATCHER
  // ==========================================================================
  matchIntent(rawText) {
    if (!rawText || !rawText.trim()) return null;

    const normalized = rawText
      .toLowerCase()
      .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?'"|]/g, " ")
      .trim();

    const tokens = normalized.split(/\s+/).filter(Boolean);

    let bestMatch = null;
    let highestScore = 0;

    for (const scheme of SCHEMES_DATABASE) {
      let score = 0;

      // Exact substring match in Telugu title
      if (normalized.includes(scheme.titleTelugu.toLowerCase())) {
        score += 50;
      }

      // Check keywords and synonyms
      for (const kw of scheme.keywords) {
        const kwLower = kw.toLowerCase();

        // Full phrase match within spoken query
        if (normalized.includes(kwLower)) {
          score += kwLower.length > 5 ? 15 : 10;
        }

        // Token-level match
        for (const token of tokens) {
          if (token === kwLower) {
            score += 12;
          } else if (token.length >= 4 && kwLower.includes(token)) {
            score += 5; // Partial stem match
          }
        }
      }

      // Colloquialisms & domain heuristics
      if (scheme.id === 'rythu-bharosa-pmkisan') {
        if (/ఎరువు|విత్తన|పంట|ఖాతాలో|పెట్టుబడి|రైతు|సాగు/i.test(normalized)) score += 10;
      } else if (scheme.id === 'land-records-passbook') {
        if (/భూమి|పట్టా|1-b|1b|అడంగల్|పహణీ|సర్వే|మీభూమి|ధరణి/i.test(normalized)) score += 10;
      } else if (scheme.id === 'arogyasri-ayushman') {
        if (/ఆస్పత్రి|ఆసుపత్రి|రోగం|జబ్బు|ఆపరేషన్|వైద్యం|డాక్టర్|చికిత్స/i.test(normalized)) score += 10;
      } else if (scheme.id === 'social-pensions') {
        if (/వృద్ధాప్య|ముసలి|అవ్వ|తాత|వికలాంగ|దివ్యాంగ|వితంతు|పింఛను|పెన్షన్/i.test(normalized)) score += 10;
      } else if (scheme.id === 'ration-card-rice') {
        if (/రేషన్|బియ్యం|కోటా|డీలర్|సరుకులు|తెల్లకార్డు|ఈ-కేవైసీ/i.test(normalized)) score += 10;
      } else if (scheme.id === 'amma-vodi-vidya-deevena') {
        if (/స్కూల్|బడి|కాలేజీ|చదువు|ఫీజు|హాజరు|అమ్మ ఒడి/i.test(normalized)) score += 10;
      } else if (scheme.id === 'housing-indira-jagananna') {
        if (/ఇల్లు|ఇళ్ళు|ఇళ్లు|గృహ|కాలనీ|స్థలం|నిర్మాణం|పట్టా/i.test(normalized)) score += 10;
      } else if (scheme.id === 'mgnrega-employment') {
        if (/ఉపాధి|కూలీ|పని|జాబ్ కార్డు|వంద రోజులు/i.test(normalized)) score += 10;
      }

      if (score > highestScore) {
        highestScore = score;
        bestMatch = scheme;
      }
    }

    // Minimum threshold for confident match
    if (highestScore >= 10 && bestMatch) {
      return bestMatch;
    }

    return null;
  }

  // ==========================================================================
  // 4. QUERY PROCESSOR & REDESIGNED UI RENDERERS
  // ==========================================================================
  handleQuery(queryText) {
    if (!queryText || !queryText.trim()) return;

    this.showTranscript(queryText, false);
    if (this.elements.manualSearchInput) {
      this.elements.manualSearchInput.value = queryText;
    }
    this.updateMicUIState('processing');

    setTimeout(() => {
      const match = this.matchIntent(queryText);
      if (match) {
        this.currentScheme = match;
        this.checkedDocs.clear();
        this.renderSchemeResponse(match);
        this.speak(match.voiceResponse);
      } else {
        this.currentScheme = FALLBACK_RESPONSE;
        this.renderFallbackResponse(queryText);
        this.speak(FALLBACK_RESPONSE.voiceResponse);
      }
      this.updateMicUIState('idle');
    }, 220);
  }

  resetToWelcome() {
    this.stopSpeaking();
    this.currentScheme = null;
    this.checkedDocs.clear();
    if (this.elements.responseContainer) {
      this.elements.responseContainer.classList.add('hidden');
      this.elements.responseContainer.innerHTML = '';
    }
    if (this.elements.transcriptContainer) {
      this.elements.transcriptContainer.classList.add('hidden');
    }
    if (this.elements.manualSearchInput) {
      this.elements.manualSearchInput.value = '';
    }
    if (this.elements.welcomeCard) {
      this.elements.welcomeCard.classList.remove('hidden');
      this.elements.welcomeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  renderSchemeResponse(scheme) {
    if (this.elements.welcomeCard) {
      this.elements.welcomeCard.classList.add('hidden');
    }

    const accent = this.getThemeAccent(scheme.themeColor);
    const totalDocs = scheme.documents.length;
    const totalSteps = scheme.stepsTelugu.length;

    const container = this.elements.responseContainer;
    container.classList.remove('hidden');
    container.innerHTML = `
      <article class="scheme-card rounded-3xl fade-in-up">
        <!-- Top Domain Accent Strip -->
        <div class="scheme-accent-bar ${accent.bar}"></div>

        <div class="p-6 sm:p-8 lg:p-10">

          <!-- Top Toolbar: Category, Back & Helpline -->
          <div class="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-100">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold border ${accent.badge}">
                <i data-lucide="${scheme.icon || 'shield-check'}" class="w-4 h-4"></i>
                <span>${scheme.categoryTelugu}</span>
              </span>
              <span class="text-xs text-slate-500 font-medium hidden md:inline">
                ${scheme.categoryEnglish}
              </span>
            </div>

            <div class="flex items-center gap-2 no-print">
              <div class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 rounded-full border border-amber-200 text-amber-900 text-xs font-bold">
                <i data-lucide="phone-call" class="w-3.5 h-3.5 text-amber-600"></i>
                <span>సహాయం: ${scheme.helpline}</span>
              </div>
              <button id="btnBackHome" type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition">
                <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i>
                <span class="hidden sm:inline">అన్ని పథకాలు</span>
              </button>
            </div>
          </div>

          <!-- Scheme Masthead -->
          <div class="mt-6 flex items-start gap-4">
            <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl ${accent.iconBox} flex items-center justify-center shrink-0 shadow-sm">
              <i data-lucide="${scheme.icon || 'shield-check'}" class="w-7 h-7 sm:w-8 sm:h-8"></i>
            </div>
            <div class="min-w-0 flex-1">
              <h2 class="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug tracking-tight">
                ${scheme.titleTelugu}
              </h2>
              <p class="text-sm text-slate-500 font-medium mt-1">
                ${scheme.titleEnglish}
              </p>
              <!-- Compact Quick Stats Row -->
              <div class="flex flex-wrap items-center gap-2 mt-3">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                  <i data-lucide="file-check-2" class="w-3.5 h-3.5 text-emerald-600"></i>
                  ${totalDocs} ముఖ్య పత్రాలు
                </span>
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                  <i data-lucide="list-checks" class="w-3.5 h-3.5 text-emerald-600"></i>
                  ${totalSteps} సులభ దశలు
                </span>
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-xs font-semibold">
                  <i data-lucide="building-2" class="w-3.5 h-3.5 text-emerald-600"></i>
                  గ్రామ / వార్డు సచివాలయం
                </span>
              </div>
            </div>
          </div>

          <!-- Voice Explanation Panel -->
          <div id="voicePanel" class="voice-panel mt-7 p-5 sm:p-6 rounded-2xl ${this.isSpeaking ? 'is-speaking-panel' : ''}">
            <div class="flex items-start gap-4">
              <div class="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-600/20">
                <i data-lucide="volume-2" class="w-6 h-6"></i>
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span class="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-2.5">
                    <span>వాయిస్ సమాధానం (Voice Explanation)</span>
                    <span class="equalizer-container text-emerald-600 ${this.isSpeaking ? 'is-speaking' : ''}" id="cardEqualizer" aria-hidden="true">
                      <span class="equalizer-bar"></span>
                      <span class="equalizer-bar"></span>
                      <span class="equalizer-bar"></span>
                      <span class="equalizer-bar"></span>
                      <span class="equalizer-bar"></span>
                    </span>
                  </span>
                  <span class="text-xs font-semibold text-emerald-700 hidden sm:inline-flex items-center gap-1">
                    <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
                    సరళీకరించిన తెలుగు వివరణ
                  </span>
                </div>
                <p class="text-slate-900 font-medium text-base sm:text-lg leading-relaxed">
                  "${scheme.voiceResponse}"
                </p>
              </div>
            </div>

            <!-- Audio Controls Bar -->
            <div class="mt-4 pt-4 border-t border-emerald-200/70 flex flex-wrap items-center justify-between gap-3 no-print">
              <div class="flex flex-wrap items-center gap-2.5">
                <button id="btnReplayAudio" type="button"
                  class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition shadow-sm active:scale-95 touch-target-lg cursor-pointer">
                  <i data-lucide="rotate-ccw" class="w-4 h-4"></i>
                  <span>మళ్ళీ వినండి (Replay)</span>
                </button>
                <button id="btnStopAudio" type="button"
                  class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-bold text-sm transition active:scale-95 touch-target-lg cursor-pointer">
                  <i data-lucide="square" class="w-4 h-4 text-slate-600"></i>
                  <span>ఆపండి (Stop)</span>
                </button>
              </div>
              <span id="speakingStateLabel" class="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                <i data-lucide="headphones" class="w-4 h-4"></i>
                ${this.isSpeaking ? 'చదువుతున్నాను...' : 'వినడానికి Replay నొక్కండి'}
              </span>
            </div>
          </div>

          <!-- Detailed Summary Box -->
          <div class="mt-6 p-5 rounded-2xl bg-slate-50 border border-slate-200/70">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1.5">
              <i data-lucide="info" class="w-3.5 h-3.5 text-emerald-600"></i>
              పథకం యొక్క పూర్తి వివరాలు (Overview)
            </h3>
            <p class="text-slate-700 text-sm sm:text-base leading-relaxed font-medium">
              ${scheme.detailedSummary}
            </p>
          </div>

          <!-- ===============================================================
               SECTION A: INTERACTIVE DOCUMENT CHECKLIST (కావలసిన పత్రాలు)
          =============================================================== -->
          <section class="mt-9">
            <div class="flex flex-wrap items-end justify-between gap-3 mb-4">
              <div>
                <h3 class="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <span class="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0">
                    <i data-lucide="file-check-2" class="w-4 h-4"></i>
                  </span>
                  <span>కావలసిన పత్రాలు (Document Checklist)</span>
                </h3>
                <p class="text-xs sm:text-sm text-slate-500 mt-1">
                  మీ వద్ద సిద్ధంగా ఉన్న పత్రాలపై నొక్కి టిక్ (✓) చేయండి.
                </p>
              </div>

              <div class="flex items-center gap-2 no-print">
                <span id="docProgressBadge" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                  <i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-emerald-600"></i>
                  <span>0 / ${totalDocs} సిద్ధం</span>
                </span>
                <button id="btnToggleAllDocs" type="button"
                  class="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer">
                  అన్నీ టిక్
                </button>
              </div>
            </div>

            <!-- Live Readiness Progress Bar -->
            <div class="doc-progress-bar bg-slate-100 mb-4 no-print" role="progressbar" aria-valuemin="0" aria-valuemax="${totalDocs}" aria-valuenow="0" id="docProgressBarWrap">
              <div class="doc-progress-fill" id="docProgressFill" style="width: 0%;"></div>
            </div>

            <!-- Document Cards Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5" id="docChecklistGrid">
              ${scheme.documents.map((doc, idx) => `
                <button type="button"
                  data-doc-index="${idx}"
                  aria-pressed="false"
                  class="doc-pill fade-in-up stagger-${Math.min(idx + 1, 6)} p-4 rounded-2xl bg-white border-2 border-slate-200/80 flex items-start gap-3.5 shadow-sm touch-target-lg">
                  <div class="doc-check-circle w-6 h-6 rounded-full border-2 border-slate-300 bg-white flex items-center justify-center shrink-0 mt-0.5 text-transparent">
                    <i data-lucide="check" class="w-3.5 h-3.5 stroke-[3]"></i>
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-start gap-2">
                      <i data-lucide="${doc.icon || 'file-text'}" class="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"></i>
                      <h4 class="doc-title font-bold text-slate-900 text-sm leading-snug">${doc.name}</h4>
                    </div>
                    <p class="doc-note text-xs text-slate-500 mt-1 leading-snug">${doc.note || 'ధృవీకరణ పత్రం'}</p>
                  </div>
                </button>
              `).join('')}
            </div>
          </section>

          <!-- ===============================================================
               SECTION B: CONNECTED STEP-BY-STEP GUIDE (ఎలా దరఖాస్తు చేయాలి?)
          =============================================================== -->
          <section class="mt-9">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <h3 class="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <span class="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0">
                    <i data-lucide="route" class="w-4 h-4"></i>
                  </span>
                  <span>ఎలా దరఖాస్తు చేసుకోవాలి? (Step-by-Step Guide)</span>
                </h3>
                <p class="text-xs sm:text-sm text-slate-500 mt-1">
                  సులభంగా పూర్తి చేయడానికి ఈ క్రమంలో ముందుకు వెళ్లండి.
                </p>
              </div>
              <span class="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-600">
                మొత్తం ${totalSteps} దశలు
              </span>
            </div>

            <div class="step-timeline space-y-3.5">
              ${scheme.stepsTelugu.map((step, idx) => `
                <div class="step-row fade-in-up stagger-${Math.min(idx + 1, 6)}">
                  <div class="step-rail">
                    <div class="step-badge ${accent.stepBadge}">
                      ${idx + 1}
                    </div>
                    <div class="step-connector"></div>
                  </div>
                  <div class="step-item p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">
                      దశ ${idx + 1}
                    </div>
                    <p class="text-slate-900 font-semibold text-sm sm:text-base leading-relaxed">
                      ${step}
                    </p>
                  </div>
                </div>
              `).join('')}
            </div>
          </section>

          <!-- Action Footer: Official Portal, Print, WhatsApp & Copy -->
          <div class="mt-9 pt-6 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 no-print">
            <a href="${scheme.portalUrl}" target="_blank" rel="noopener noreferrer"
              class="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm sm:text-base shadow-lg shadow-emerald-600/20 active:scale-95 transition touch-target-lg">
              <span>${scheme.portalName || 'అధికారిక వెబ్‌సైట్ ఓపెన్ చేయండి'}</span>
              <i data-lucide="external-link" class="w-4 h-4 shrink-0"></i>
            </a>

            <div class="flex flex-wrap items-center gap-2.5">
              <button id="btnShareWhatsApp" type="button"
                class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-sm transition active:scale-95 touch-target-lg cursor-pointer">
                <i data-lucide="share-2" class="w-4 h-4 text-emerald-700"></i>
                <span>వాట్సాప్</span>
              </button>
              <button id="btnCopyDetails" type="button"
                class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition active:scale-95 touch-target-lg cursor-pointer">
                <i data-lucide="copy" class="w-4 h-4 text-slate-600"></i>
                <span>కాపీ</span>
              </button>
              <button id="btnPrintChecklist" type="button"
                class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-sm transition active:scale-95 touch-target-lg cursor-pointer">
                <i data-lucide="printer" class="w-4 h-4 text-amber-700"></i>
                <span>ప్రింట్</span>
              </button>
            </div>
          </div>

        </div>
      </article>
    `;

    if (window.lucide) {
      window.lucide.createIcons();
    }

    // Bind card buttons
    document.getElementById('btnBackHome')?.addEventListener('click', () => this.resetToWelcome());
    document.getElementById('btnReplayAudio')?.addEventListener('click', () => this.replayCurrentVoice());
    document.getElementById('btnStopAudio')?.addEventListener('click', () => this.stopSpeaking());
    document.getElementById('btnShareWhatsApp')?.addEventListener('click', () => this.shareOnWhatsApp(scheme));
    document.getElementById('btnCopyDetails')?.addEventListener('click', () => this.copySchemeDetails(scheme));
    document.getElementById('btnPrintChecklist')?.addEventListener('click', () => window.print());

    // Bind interactive document checklist toggles
    const docButtons = container.querySelectorAll('[data-doc-index]');
    docButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = btn.getAttribute('data-doc-index');
        if (this.checkedDocs.has(idx)) {
          this.checkedDocs.delete(idx);
          btn.classList.remove('is-checked');
          btn.setAttribute('aria-pressed', 'false');
        } else {
          this.checkedDocs.add(idx);
          btn.classList.add('is-checked');
          btn.setAttribute('aria-pressed', 'true');
        }
        this.updateDocProgress(totalDocs);
      });
    });

    // Bind Check-all / Reset toggle
    document.getElementById('btnToggleAllDocs')?.addEventListener('click', () => {
      const shouldCheckAll = this.checkedDocs.size < totalDocs;
      docButtons.forEach(btn => {
        const idx = btn.getAttribute('data-doc-index');
        if (shouldCheckAll) {
          this.checkedDocs.add(idx);
          btn.classList.add('is-checked');
          btn.setAttribute('aria-pressed', 'true');
        } else {
          this.checkedDocs.delete(idx);
          btn.classList.remove('is-checked');
          btn.setAttribute('aria-pressed', 'false');
        }
      });
      this.updateDocProgress(totalDocs);
    });

    // Scroll smoothly to response card
    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  updateDocProgress(totalDocs) {
    const done = this.checkedDocs.size;
    const pct = totalDocs > 0 ? Math.round((done / totalDocs) * 100) : 0;

    const badge = document.getElementById('docProgressBadge');
    const fill = document.getElementById('docProgressFill');
    const wrap = document.getElementById('docProgressBarWrap');
    const toggleBtn = document.getElementById('btnToggleAllDocs');

    if (badge) {
      badge.innerHTML = done === totalDocs && totalDocs > 0
        ? `<i data-lucide="badge-check" class="w-3.5 h-3.5 text-emerald-600"></i><span>అన్నీ సిద్ధం! (${done}/${totalDocs})</span>`
        : `<i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-emerald-600"></i><span>${done} / ${totalDocs} సిద్ధం</span>`;
      if (window.lucide) window.lucide.createIcons();
    }
    if (fill) fill.style.width = `${pct}%`;
    if (wrap) wrap.setAttribute('aria-valuenow', String(done));
    if (toggleBtn) toggleBtn.textContent = done === totalDocs ? 'రీసెట్' : 'అన్నీ టిక్';
  }

  renderFallbackResponse(queryText) {
    if (this.elements.welcomeCard) {
      this.elements.welcomeCard.classList.add('hidden');
    }

    const container = this.elements.responseContainer;
    container.classList.remove('hidden');
    container.innerHTML = `
      <article class="scheme-card rounded-3xl border border-amber-200 fade-in-up">
        <div class="scheme-accent-bar bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500"></div>

        <div class="p-6 sm:p-8">
          <div class="flex flex-wrap items-start justify-between gap-4 border-b border-amber-100 pb-5">
            <div class="flex items-start gap-3.5">
              <div class="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <i data-lucide="help-circle" class="w-6 h-6"></i>
              </div>
              <div>
                <h2 class="text-xl sm:text-2xl font-extrabold text-slate-900">
                  ${FALLBACK_RESPONSE.titleTelugu}
                </h2>
                <p class="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
                  ${FALLBACK_RESPONSE.titleEnglish}
                </p>
              </div>
            </div>
            <button id="btnBackHome" type="button"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition">
              <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i>
              <span>వెనుకకు</span>
            </button>
          </div>

          <div class="mt-5 p-5 rounded-2xl bg-amber-50/80 border border-amber-200">
            <p class="text-slate-900 text-base sm:text-lg font-medium leading-relaxed">
              "${FALLBACK_RESPONSE.voiceResponse}"
            </p>
            <div class="mt-4 flex flex-wrap items-center gap-2.5">
              <button id="btnReplayAudio" type="button"
                class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm transition touch-target-lg cursor-pointer">
                <i data-lucide="rotate-ccw" class="w-4 h-4"></i>
                <span>మళ్ళీ వినండి</span>
              </button>
              <button id="btnStopAudio" type="button"
                class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-bold text-sm transition touch-target-lg cursor-pointer">
                <i data-lucide="square" class="w-4 h-4"></i>
                <span>ఆపండి</span>
              </button>
            </div>
          </div>

          <div class="mt-7">
            <h3 class="text-base font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <i data-lucide="sparkles" class="w-4 h-4 text-emerald-600"></i>
              <span>మీరు ఈ క్రింది ముఖ్యమైన విషయాల గురించి అడగవచ్చు:</span>
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${FALLBACK_RESPONSE.suggestedChips.map((chip, idx) => `
                <button type="button"
                  data-suggested-query="${chip.query.replace(/"/g, '&quot;')}"
                  class="chip-hover-effect fade-in-up stagger-${Math.min(idx + 1, 6)} p-4 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-left flex items-center justify-between gap-3 transition touch-target-lg cursor-pointer">
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="w-10 h-10 rounded-xl bg-white border border-slate-200 text-emerald-600 flex items-center justify-center shrink-0">
                      <i data-lucide="${chip.icon}" class="w-5 h-5"></i>
                    </span>
                    <span class="text-sm font-bold text-slate-900 truncate">${chip.label}</span>
                  </div>
                  <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400 shrink-0"></i>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>ప్రభుత్వ సమాచార సహాయం కొరకు టోల్ ఫ్రీ <strong class="text-slate-800">1902</strong> కి కాల్ చేయవచ్చు.</span>
            <span class="text-slate-400">మీరు అడిగినది: "${queryText}"</span>
          </div>
        </div>
      </article>
    `;

    if (window.lucide) {
      window.lucide.createIcons();
    }

    document.getElementById('btnBackHome')?.addEventListener('click', () => this.resetToWelcome());
    document.getElementById('btnReplayAudio')?.addEventListener('click', () => this.replayCurrentVoice());
    document.getElementById('btnStopAudio')?.addEventListener('click', () => this.stopSpeaking());
    container.querySelectorAll('[data-suggested-query]').forEach(btn => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-suggested-query');
        if (q) this.handleQuery(q);
      });
    });

    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ==========================================================================
  // 5. QUICK DEMO CHIPS (EMERGENCY AUDITORIUM FAILSAFE)
  // ==========================================================================
  renderQuickDemoChips() {
    const container = this.elements.quickChipsContainer;
    if (!container) return;

    container.innerHTML = QUICK_DEMO_CHIPS.map(chip => `
      <button type="button"
        data-query="${chip.query.replace(/"/g, '&quot;')}"
        class="quick-chip-btn chip-hover-effect shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-emerald-50 active:bg-emerald-100 border border-slate-200 hover:border-emerald-400 text-slate-800 hover:text-emerald-900 text-xs sm:text-sm font-bold shadow-sm transition touch-target-lg cursor-pointer">
        <i data-lucide="${chip.icon}" class="w-4 h-4 text-emerald-600 shrink-0"></i>
        <span>${chip.label}</span>
      </button>
    `).join('');

    container.querySelectorAll('.quick-chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const query = btn.getAttribute('data-query');
        if (query) {
          this.handleQuery(query);
        }
      });
    });

    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  // ==========================================================================
  // 6. UI STATE & VISUAL HELPERS
  // ==========================================================================
  updateMicUIState(state) {
    const btn = this.elements.micButton;
    const container = this.elements.micContainer;
    const statusText = this.elements.micStatusText;
    const statusDot = this.elements.micStatusDot;

    if (!btn || !container || !statusText || !statusDot) return;

    container.classList.remove('is-listening');
    statusDot.className = 'w-2.5 h-2.5 rounded-full shrink-0';

    if (state === 'listening') {
      container.classList.add('is-listening');
      statusText.textContent = "వింటున్నాను... స్పష్టంగా మాట్లాడండి";
      statusDot.className = 'w-2.5 h-2.5 rounded-full shrink-0 bg-red-500 animate-ping';
      btn.setAttribute('aria-label', 'వాయిస్ రికార్డింగ్ ఆపండి');
    } else if (state === 'processing') {
      statusText.textContent = "ఆలోచిస్తున్నాను... పథకం వివరాలు తెస్తున్నాను...";
      statusDot.className = 'w-2.5 h-2.5 rounded-full shrink-0 bg-amber-500 animate-bounce';
      btn.setAttribute('aria-label', 'ప్రాసెస్ అవుతోంది');
    } else {
      statusText.textContent = "మైక్ సిద్ధంగా ఉంది — మాట్లాడటానికి నొక్కండి";
      statusDot.className = 'w-2.5 h-2.5 rounded-full shrink-0 bg-emerald-500';
      btn.setAttribute('aria-label', 'మాట్లాడటానికి మైక్ బటన్ నొక్కండి');
    }
  }

  updateSpeakingUI(isSpeaking) {
    const cardEqualizer = document.getElementById('cardEqualizer');
    const voicePanel = document.getElementById('voicePanel');
    const stateLabel = document.getElementById('speakingStateLabel');

    if (cardEqualizer) {
      cardEqualizer.classList.toggle('is-speaking', isSpeaking);
    }
    if (voicePanel) {
      voicePanel.classList.toggle('is-speaking-panel', isSpeaking);
    }
    if (stateLabel) {
      stateLabel.innerHTML = isSpeaking
        ? `<i data-lucide="volume-2" class="w-4 h-4"></i>చదువుతున్నాను...`
        : `<i data-lucide="headphones" class="w-4 h-4"></i>వినడానికి Replay నొక్కండి`;
      if (window.lucide) window.lucide.createIcons();
    }
  }

  showTranscript(text, isInterim = false) {
    const container = this.elements.transcriptContainer;
    const textEl = this.elements.transcriptText;
    if (!container || !textEl) return;

    container.classList.remove('hidden');
    textEl.textContent = text;

    if (isInterim) {
      textEl.classList.add('text-slate-500', 'italic');
      textEl.classList.remove('text-slate-900', 'font-bold');
    } else {
      textEl.classList.remove('text-slate-500', 'italic');
      textEl.classList.add('text-slate-900', 'font-bold');
    }
  }

  showBanner(message, type = "info") {
    const banner = this.elements.notificationBanner;
    const text = this.elements.bannerText;
    if (!banner || !text) return;

    if (this.bannerTimer) {
      clearTimeout(this.bannerTimer);
      this.bannerTimer = null;
    }

    text.textContent = message;
    banner.classList.remove(
      'hidden',
      'bg-amber-50', 'text-amber-900', 'border-amber-300',
      'bg-red-50', 'text-red-900', 'border-red-300',
      'bg-emerald-50', 'text-emerald-900', 'border-emerald-300'
    );

    if (type === "error") {
      banner.classList.add('bg-red-50', 'text-red-900', 'border-red-300');
    } else if (type === "success") {
      banner.classList.add('bg-emerald-50', 'text-emerald-900', 'border-emerald-300');
    } else {
      banner.classList.add('bg-amber-50', 'text-amber-900', 'border-amber-300');
    }

    banner.classList.remove('hidden');
  }

  hideBanner() {
    if (this.bannerTimer) {
      clearTimeout(this.bannerTimer);
      this.bannerTimer = null;
    }
    if (this.elements.notificationBanner) {
      this.elements.notificationBanner.classList.add('hidden');
    }
  }

  // ==========================================================================
  // 7. SHARE & COPY HELPERS
  // ==========================================================================
  shareOnWhatsApp(scheme) {
    const text = `📢 *ప్రజా మిత్ర AI - ప్రభుత్వ సంక్షేమ పథక సమాచారం*\n\n` +
      `*పథకం:* ${scheme.titleTelugu}\n` +
      `*వివరణ:* ${scheme.voiceResponse}\n\n` +
      `*కావలసిన పత్రాలు:* ${scheme.documents.map(d => d.name).join(', ')}\n\n` +
      `*దరఖాస్తు విధానం:*\n${scheme.stepsTelugu.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\n` +
      `*అధికారిక పోర్టల్:* ${scheme.portalUrl}\n` +
      `*హెల్ప్‌లైన్:* ${scheme.helpline}`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  copySchemeDetails(scheme) {
    const text = `ప్రజా మిత్ర AI - ${scheme.titleTelugu}\n\n` +
      `వివరణ: ${scheme.voiceResponse}\n\n` +
      `కావలసిన పత్రాలు: ${scheme.documents.map(d => d.name).join(', ')}\n\n` +
      `దరఖాస్తు దశలు:\n${scheme.stepsTelugu.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\n` +
      `పోర్టల్: ${scheme.portalUrl}\nసహాయం: ${scheme.helpline}`;
    navigator.clipboard.writeText(text).then(() => {
      this.showBanner("పథకం వివరాలు క్లిప్‌బోర్డ్‌కి కాపీ చేయబడ్డాయి!", "success");
      this.bannerTimer = setTimeout(() => this.hideBanner(), 3000);
    }).catch(() => {
      this.showBanner("కాపీ చేయడం సాధ్యం కాలేదు.", "warning");
    });
  }

  // ==========================================================================
  // 8. EVENT BINDINGS & ACCESSIBILITY
  // ==========================================================================
  bindEvents() {
    // Microphone Button Click
    this.elements.micButton?.addEventListener('click', () => {
      this.toggleListening();
    });

    // Brand Logo returns to welcome overview
    this.elements.brandHomeBtn?.addEventListener('click', () => {
      this.resetToWelcome();
    });

    // Banner close button
    this.elements.bannerCloseBtn?.addEventListener('click', () => {
      this.hideBanner();
    });

    // Manual Search Input Form
    const handleManualSearch = () => {
      const q = this.elements.manualSearchInput?.value.trim();
      if (q) {
        this.handleQuery(q);
      }
    };

    this.elements.searchButton?.addEventListener('click', handleManualSearch);
    this.elements.manualSearchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleManualSearch();
      }
    });

    // High Contrast Toggle
    this.elements.highContrastToggle?.addEventListener('click', () => {
      const isHighContrast = document.documentElement.classList.toggle('high-contrast');
      this.elements.highContrastToggle.setAttribute('aria-pressed', String(isHighContrast));
      localStorage.setItem('praja_high_contrast', isHighContrast ? 'true' : 'false');
    });

    // Font Size Scaling Buttons
    this.elements.fontSizeBtns?.forEach(btn => {
      btn.addEventListener('click', () => {
        const size = btn.getAttribute('data-font-size');
        this.setFontSize(size);
      });
    });

    // Quick-browse scheme directory cards on welcome view
    document.querySelectorAll('[data-welcome-query]').forEach(card => {
      card.addEventListener('click', () => {
        const query = card.getAttribute('data-welcome-query');
        if (query) this.handleQuery(query);
      });
    });
  }

  initAccessibility() {
    // Restore High Contrast
    const isHighContrast = localStorage.getItem('praja_high_contrast') === 'true';
    if (isHighContrast) {
      document.documentElement.classList.add('high-contrast');
    }
    this.elements.highContrastToggle?.setAttribute('aria-pressed', String(isHighContrast));

    // Restore Font Size
    const savedSize = localStorage.getItem('praja_font_size') || 'md';
    this.setFontSize(savedSize);
  }

  setFontSize(size) {
    document.documentElement.classList.remove('font-scale-sm', 'font-scale-md', 'font-scale-lg', 'font-scale-xl');
    document.documentElement.classList.add(`font-scale-${size}`);
    localStorage.setItem('praja_font_size', size);

    // Active state on buttons
    this.elements.fontSizeBtns.forEach(btn => {
      const isActive = btn.getAttribute('data-font-size') === size;
      btn.setAttribute('aria-pressed', String(isActive));
      if (isActive) {
        btn.classList.add('bg-emerald-600', 'text-white');
        btn.classList.remove('bg-slate-100', 'text-slate-700');
      } else {
        btn.classList.remove('bg-emerald-600', 'text-white');
        btn.classList.add('bg-slate-100', 'text-slate-700');
      }
    });
  }
}

// Global bootstrap on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.prajaMitra = new PrajaMitraAI();
});
