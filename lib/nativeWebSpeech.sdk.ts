/**
 * Voice Service Export
 * Now using native Web Speech API instead of @echopilot/web-sdk
 * This provides the same interface but with better performance and zero cost
 */

import { webSpeechService } from '@/lib/services/webSpeech.service';

// Export the Web Speech Service with the same interface name for compatibility
export const webSpeechSvc = webSpeechService;

// Also export with new name for clarity
export const voiceSvc = webSpeechService;

// Export types for TypeScript support
export { VoiceCallStatus } from '@/lib/services/webSpeech.service';
export type { VoiceMessage, VoiceConfig, SynthesisConfig } from '@/lib/services/webSpeech.service';
