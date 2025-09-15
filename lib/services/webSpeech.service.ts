/**
 * Web Speech API Service
 * A comprehensive wrapper around the native Web Speech API for speech recognition and synthesis
 * Replaces @echopilot/web-sdk with native browser capabilities
 */

import { EventEmitter } from 'events';

// TypeScript declarations for Web Speech API
declare global {
  interface Window {
    SpeechRecognition: typeof SpeechRecognition;
    webkitSpeechRecognition: typeof SpeechRecognition;
  }

  interface SpeechRecognition extends EventTarget {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    maxAlternatives: number;
    
    onstart: ((this: SpeechRecognition, ev: Event) => any) | null;
    onend: ((this: SpeechRecognition, ev: Event) => any) | null;
    onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => any) | null;
    onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null;
    
    start(): void;
    stop(): void;
    abort(): void;
  }

  const SpeechRecognition: {
    prototype: SpeechRecognition;
    new(): SpeechRecognition;
  };

  interface SpeechRecognitionEvent extends Event {
    readonly resultIndex: number;
    readonly results: SpeechRecognitionResultList;
  }

  interface SpeechRecognitionErrorEvent extends Event {
    readonly error: string;
    readonly message: string;
  }

  interface SpeechRecognitionResultList {
    readonly length: number;
    item(index: number): SpeechRecognitionResult;
    [index: number]: SpeechRecognitionResult;
  }

  interface SpeechRecognitionResult {
    readonly isFinal: boolean;
    readonly length: number;
    item(index: number): SpeechRecognitionAlternative;
    [index: number]: SpeechRecognitionAlternative;
  }

  interface SpeechRecognitionAlternative {
    readonly transcript: string;
    readonly confidence: number;
  }
}

export interface VoiceConfig {
  lang?: string;
  continuous?: boolean;
  interimResults?: boolean;
  maxAlternatives?: number;
}

export interface SynthesisConfig {
  voice?: SpeechSynthesisVoice | null;
  rate?: number;
  pitch?: number;
  volume?: number;
  lang?: string;
}

export interface VoiceMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: number;
}

export enum VoiceCallStatus {
  INACTIVE = 'INACTIVE',
  CONNECTING = 'CONNECTING',
  ACTIVE = 'ACTIVE',
  LISTENING = 'LISTENING',
  PROCESSING = 'PROCESSING',
  SPEAKING = 'SPEAKING',
  FINISHED = 'FINISHED',
  ERROR = 'ERROR'
}

class WebSpeechService extends EventEmitter {
  private recognition: SpeechRecognition | null = null;
  private synthesis: SpeechSynthesis | null = null;
  private isListening = false;
  private isSpeaking = false;
  private callStatus: VoiceCallStatus = VoiceCallStatus.INACTIVE;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private messages: VoiceMessage[] = [];
  private interimTranscript = '';
  private finalTranscript = '';
  
  // Configuration
  private voiceConfig: VoiceConfig = {
    lang: 'en-US',
    continuous: true,
    interimResults: true,
    maxAlternatives: 1
  };
  
  private synthesisConfig: SynthesisConfig = {
    rate: 1.0,
    pitch: 1.0,
    volume: 1.0,
    lang: 'en-US'
  };

  constructor() {
    super();
    // Only initialize on client-side
    if (typeof window !== 'undefined') {
      this.initializeSpeechAPIs();
    }
  }

  /**
   * Initialize Web Speech API components
   */
  private initializeSpeechAPIs(): void {
    try {
      // Check for browser support
      if (!this.isSpeechRecognitionSupported()) {
        console.warn('Speech Recognition not supported in this browser');
        this.emit('error', new Error('Speech Recognition not supported'));
        return;
      }

      if (!this.isSpeechSynthesisSupported()) {
        console.warn('Speech Synthesis not supported in this browser');
        this.emit('error', new Error('Speech Synthesis not supported'));
        return;
      }

      this.initializeSpeechRecognition();
      this.initializeSpeechSynthesis();
      
      this.emit('initialized');
    } catch (error) {
      console.error('Failed to initialize Web Speech APIs:', error);
      this.emit('error', error);
    }
  }

  /**
   * Initialize Speech Recognition
   */
  private initializeSpeechRecognition(): void {
    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      throw new Error('SpeechRecognition not available');
    }

    this.recognition = new SpeechRecognition();
    
    // Configure recognition
    this.recognition.continuous = this.voiceConfig.continuous ?? true;
    this.recognition.interimResults = this.voiceConfig.interimResults ?? true;
    this.recognition.lang = this.voiceConfig.lang ?? 'en-US';
    this.recognition.maxAlternatives = this.voiceConfig.maxAlternatives ?? 1;

    // Event handlers
    this.recognition.onstart = () => {
      console.log('Speech recognition started');
      this.isListening = true;
      this.setCallStatus(VoiceCallStatus.LISTENING);
      this.emit('listening-start');
    };

    this.recognition.onresult = (event: SpeechRecognitionEvent) => {
      console.log('Speech recognition result received:', event);
      this.interimTranscript = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        console.log(`Result ${i}: "${transcript}" (Final: ${event.results[i].isFinal})`);
        
        if (event.results[i].isFinal) {
          this.finalTranscript += transcript;
        } else {
          this.interimTranscript += transcript;
        }
      }

      // Emit interim results
      if (this.interimTranscript) {
        console.log('Emitting interim transcript:', this.interimTranscript);
        this.emit('interim-transcript', this.interimTranscript);
      }

      // Emit final transcript
      if (this.finalTranscript.trim()) {
        const message: VoiceMessage = {
          role: 'user',
          content: this.finalTranscript.trim(),
          timestamp: Date.now()
        };
        
        console.log('Emitting final message:', message);
        this.messages.push(message);
        this.emit('message', message);
        this.finalTranscript = '';
      }
    };

    this.recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error('Speech recognition error:', event.error);
      this.isListening = false;
      this.setCallStatus(VoiceCallStatus.ERROR);
      this.emit('error', new Error(`Speech recognition error: ${event.error}`));
    };

    this.recognition.onend = () => {
      console.log('Speech recognition ended, call status:', this.callStatus);
      this.isListening = false;
      this.emit('listening-end');
      
      // Auto-restart if call is still active and not speaking
      if (this.callStatus === VoiceCallStatus.ACTIVE && !this.isSpeaking) {
        console.log('Auto-restarting speech recognition...');
        setTimeout(() => {
          if (this.callStatus === VoiceCallStatus.ACTIVE && !this.isSpeaking) {
            this.startListening();
          }
        }, 500);
      }
    };
  }

  /**
   * Initialize Speech Synthesis
   */
  private initializeSpeechSynthesis(): void {
    this.synthesis = window.speechSynthesis;
    
    if (!this.synthesis) {
      throw new Error('SpeechSynthesis not available');
    }

    // Wait for voices to be loaded
    this.loadVoices();
  }

  /**
   * Load available voices
   */
  private loadVoices(): void {
    const voices = this.synthesis?.getVoices() || [];
    
    if (voices.length === 0) {
      // Voices not loaded yet, wait for them
      if (this.synthesis) {
        this.synthesis.onvoiceschanged = () => {
          this.loadVoices();
        };
      }
      return;
    }

    // Select default voice (prefer English)
    const englishVoice = voices.find(voice => 
      voice.lang.startsWith('en') && voice.default
    ) || voices.find(voice => 
      voice.lang.startsWith('en')
    ) || voices[0];

    this.synthesisConfig.voice = englishVoice;
    
    this.emit('voices-loaded', voices);
    console.log(`Loaded ${voices.length} voices, selected: ${englishVoice?.name}`);
  }

  /**
   * Start a voice call session
   */
  async start(assistantConfig?: any, options?: any): Promise<void> {
    try {
      console.log('Starting voice call session');
      
      this.setCallStatus(VoiceCallStatus.CONNECTING);
      this.messages = [];
      
      // Request microphone permissions
      await this.requestMicrophonePermission();
      
      this.setCallStatus(VoiceCallStatus.ACTIVE);
      this.emit('call-start');
      
      // Start listening
      this.startListening();
      
    } catch (error) {
      console.error('Failed to start voice call:', error);
      this.setCallStatus(VoiceCallStatus.ERROR);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Stop the voice call session
   */
  stop(): void {
    console.log('Stopping voice call session');
    
    this.stopListening();
    this.stopSpeaking();
    
    this.setCallStatus(VoiceCallStatus.FINISHED);
    this.emit('call-end');
  }

  /**
   * Start listening for speech
   */
  startListening(): void {
    if (!this.recognition || this.isListening) {
      return;
    }

    try {
      this.recognition.start();
    } catch (error) {
      console.error('Failed to start speech recognition:', error);
      this.emit('error', error);
    }
  }

  /**
   * Stop listening for speech
   */
  stopListening(): void {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
    }
  }

  /**
   * Speak text using speech synthesis
   */
  async speak(text: string): Promise<void> {
    if (!this.synthesis || !text.trim()) {
      return;
    }

    return new Promise((resolve, reject) => {
      try {
        // Stop any current speech
        this.stopSpeaking();

        const utterance = new SpeechSynthesisUtterance(text);
        this.currentUtterance = utterance;

        // Configure utterance
        if (this.synthesisConfig.voice) {
          utterance.voice = this.synthesisConfig.voice;
        }
        utterance.rate = this.synthesisConfig.rate ?? 1.0;
        utterance.pitch = this.synthesisConfig.pitch ?? 1.0;
        utterance.volume = this.synthesisConfig.volume ?? 1.0;
        utterance.lang = this.synthesisConfig.lang ?? 'en-US';

        // Event handlers
        utterance.onstart = () => {
          console.log('Speech synthesis started');
          this.isSpeaking = true;
          this.setCallStatus(VoiceCallStatus.SPEAKING);
          this.emit('speech-start');
          
          // Pause recognition while speaking
          this.stopListening();
        };

        utterance.onend = () => {
          console.log('Speech synthesis ended, resuming listening...');
          this.isSpeaking = false;
          this.currentUtterance = null;
          this.emit('speech-end');
          
          // Resume recognition after speaking
          if (this.callStatus === VoiceCallStatus.SPEAKING || this.callStatus === VoiceCallStatus.ACTIVE) {
            this.setCallStatus(VoiceCallStatus.ACTIVE);
            setTimeout(() => {
              console.log('Restarting speech recognition after AI speech...');
              this.startListening();
            }, 1000); // Longer delay to ensure speech is fully finished
          }
          
          resolve();
        };

        utterance.onerror = (event) => {
          console.error('Speech synthesis error:', event.error);
          this.isSpeaking = false;
          this.currentUtterance = null;
          this.emit('error', new Error(`Speech synthesis error: ${event.error}`));
          reject(new Error(`Speech synthesis error: ${event.error}`));
        };

        // Add message to history
        const message: VoiceMessage = {
          role: 'assistant',
          content: text,
          timestamp: Date.now()
        };
        
        this.messages.push(message);
        this.emit('message', message);

        // Start speaking
        if (this.synthesis) {
          this.synthesis.speak(utterance);
        }
        
      } catch (error) {
        console.error('Failed to start speech synthesis:', error);
        reject(error);
      }
    });
  }

  /**
   * Stop current speech synthesis
   */
  stopSpeaking(): void {
    if (this.synthesis && this.isSpeaking) {
      this.synthesis.cancel();
      this.isSpeaking = false;
      this.currentUtterance = null;
      this.emit('speech-end');
    }
  }

  /**
   * Send a message (for compatibility with EchoPilot interface)
   */
  async send(message: { type: string; message: VoiceMessage }): Promise<void> {
    if (message.type === 'add-message' && message.message.role === 'assistant') {
      await this.speak(message.message.content);
    }
  }

  /**
   * Toggle microphone mute
   */
  toggleMute(): boolean {
    if (this.isListening) {
      this.stopListening();
      return true; // muted
    } else {
      this.startListening();
      return false; // unmuted
    }
  }

  /**
   * Set call status and emit event
   */
  private setCallStatus(status: VoiceCallStatus): void {
    if (this.callStatus !== status) {
      this.callStatus = status;
      this.emit('status-change', status);
    }
  }

  /**
   * Request microphone permission
   */
  private async requestMicrophonePermission(): Promise<void> {
    try {
      console.log('Requesting microphone permission...');
      
      // Check if mediaDevices is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Your browser does not support microphone access. Please use a modern browser like Chrome, Edge, or Safari.');
      }
      
      // Check current permission status
      if (navigator.permissions) {
        const permissionStatus = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        console.log('Current microphone permission status:', permissionStatus.state);
        
        if (permissionStatus.state === 'denied') {
          throw new Error('Microphone access was denied. Please click the microphone icon in your address bar and select "Allow".');
        }
      }
      
      console.log('Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        } 
      });
      
      console.log('Microphone access granted successfully');
      
      // Stop the stream immediately as we only needed it for permission
      stream.getTracks().forEach(track => track.stop());
      
    } catch (error) {
      console.error('Microphone permission error:', error);
      
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
          throw new Error('Microphone access was denied. Please:\n1. Click the microphone icon 🎤 in your address bar\n2. Select "Always allow"\n3. Refresh the page and try again');
        } else if (error.name === 'NotFoundError') {
          throw new Error('No microphone found. Please check that your microphone is connected and working.');
        } else if (error.name === 'NotReadableError') {
          throw new Error('Microphone is being used by another application. Please close other apps using your microphone and try again.');
        } else {
          throw error; // Re-throw custom errors with specific instructions
        }
      }
      
      throw new Error('Unable to access microphone. Please check your browser settings and try again.');
    }
  }

  // Utility methods

  /**
   * Check if Speech Recognition is supported
   */
  static isSpeechRecognitionSupported(): boolean {
    return typeof window !== 'undefined' && 
           (!!window.SpeechRecognition || !!(window as any).webkitSpeechRecognition);
  }

  /**
   * Check if Speech Synthesis is supported
   */
  static isSpeechSynthesisSupported(): boolean {
    return typeof window !== 'undefined' && !!window.speechSynthesis;
  }

  /**
   * Instance method for Speech Recognition support
   */
  isSpeechRecognitionSupported(): boolean {
    return WebSpeechService.isSpeechRecognitionSupported();
  }

  /**
   * Instance method for Speech Synthesis support
   */
  isSpeechSynthesisSupported(): boolean {
    return WebSpeechService.isSpeechSynthesisSupported();
  }

  /**
   * Get available voices
   */
  getVoices(): SpeechSynthesisVoice[] {
    return this.synthesis?.getVoices() || [];
  }

  /**
   * Set voice configuration
   */
  setVoiceConfig(config: Partial<VoiceConfig>): void {
    this.voiceConfig = { ...this.voiceConfig, ...config };
    
    if (this.recognition) {
      this.recognition.continuous = this.voiceConfig.continuous ?? true;
      this.recognition.interimResults = this.voiceConfig.interimResults ?? true;
      this.recognition.lang = this.voiceConfig.lang ?? 'en-US';
      this.recognition.maxAlternatives = this.voiceConfig.maxAlternatives ?? 1;
    }
  }

  /**
   * Set synthesis configuration
   */
  setSynthesisConfig(config: Partial<SynthesisConfig>): void {
    this.synthesisConfig = { ...this.synthesisConfig, ...config };
  }

  /**
   * Get current call status
   */
  getCallStatus(): VoiceCallStatus {
    return this.callStatus;
  }

  /**
   * Get conversation messages
   */
  getMessages(): VoiceMessage[] {
    return [...this.messages];
  }

  /**
   * Clear conversation history
   */
  clearMessages(): void {
    this.messages = [];
  }

  /**
   * Check if currently listening
   */
  getIsListening(): boolean {
    return this.isListening;
  }

  /**
   * Check if currently speaking
   */
  getIsSpeaking(): boolean {
    return this.isSpeaking;
  }
}

// Create singleton instance
export const webSpeechService = new WebSpeechService();

// Export types and service
export { WebSpeechService };
export default webSpeechService;