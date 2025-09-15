'use client';

import { getCurrentUser } from '@/lib/actions/auth.action';
import Controls from '@/components/Controls';
import { createFeedback } from '@/lib/actions/general.action';
import { cn } from '@/lib/utils';
import { webSpeechSvc, VoiceCallStatus, VoiceMessage } from '@/lib/nativeWebSpeech.sdk';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState, useRef, useCallback } from 'react';
import SpinnerLoader from './ui/loader';
import useSWR from 'swr';
import { AgentProps } from '@/types';
import { AppEvents } from '@/lib/services/app-events.service';

enum CallStatus {
  INACTIVE = 'INACTIVE',
  CONNECTING = 'CONNECTING',
  ACTIVE = 'ACTIVE',
  FINISHED = 'FINISHED',
}

interface SavedMessage {
  role: 'user' | 'system' | 'assistant';
  content: string;
}

const Agent = ({
  userName,
  userId,
  type,
  interviewId,
  questions,
}: AgentProps) => {
  const { data: user } = useSWR('current-user', getCurrentUser);

  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [callStatus, setCallStatus] = useState<CallStatus>(CallStatus.INACTIVE);
  const [messages, setMessages] = useState<SavedMessage[]>([]);
  const [callStartTime, setCallStartTime] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [interviewContext, setInterviewContext] = useState<string[]>([]);
  const aiResponseTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Check if Web Speech API is supported
    if (!webSpeechSvc.isSpeechRecognitionSupported()) {
      console.error('Speech Recognition not supported in this browser');
      alert('Voice interviews require a modern browser with speech recognition support (Chrome, Edge, Safari)');
      return;
    }

    const onCallStart = () => setCallStatus(CallStatus.ACTIVE);
    const onCallEnd = () => setCallStatus(CallStatus.INACTIVE);

    const onMessage = (message: VoiceMessage) => {
      console.log('Agent received message:', message);
      const newMessage: SavedMessage = {
        role: message.role,
        content: message.content,
      };

      setMessages((prev) => [...prev, newMessage]);

      // If user spoke, generate AI response
      if (message.role === 'user' && message.content.trim()) {
        console.log('Triggering AI response for user message:', message.content);
        generateAIResponse(message.content);
      } else if (message.role === 'user' && !message.content.trim()) {
        // Handle silent periods or unclear speech
        console.log('User speech was unclear or silent');
        const silentMessage: SavedMessage = {
          role: 'system',
          content: 'User did not provide a clear response or remained silent',
        };
        setMessages((prev) => [...prev, silentMessage]);

        // Generate appropriate AI response for silence
        generateAIResponse('[SILENCE_OR_UNCLEAR]');
      }
    };

    const onSpeechStart = () => setIsSpeaking(true);
    const onSpeechEnd = () => setIsSpeaking(false);

    const onError = (error: Error) => {
      console.error('Voice Error:', error);

      // Show more helpful error messages
      const errorMessage = error.message || 'An unknown error occurred';

      // Don't show generic messages, use the specific error from the service
      if (errorMessage.includes('Microphone access')) {
        alert(`🎤 ${errorMessage}\n\nTroubleshooting:\n• Check browser address bar for microphone icon\n• Ensure microphone is connected\n• Try refreshing the page`);
      } else {
        alert(`Voice Error: ${errorMessage}`);
      }
    };

    const onStatusChange = (status: VoiceCallStatus) => {
      switch (status) {
        case VoiceCallStatus.ACTIVE:
          setCallStatus(CallStatus.ACTIVE);
          break;
        case VoiceCallStatus.INACTIVE:
        case VoiceCallStatus.FINISHED:
          setCallStatus(CallStatus.INACTIVE);
          break;
        case VoiceCallStatus.CONNECTING:
          setCallStatus(CallStatus.CONNECTING);
          break;
      }
    };

    webSpeechSvc.on('call-start', onCallStart);
    webSpeechSvc.on('call-end', onCallEnd);
    webSpeechSvc.on('message', onMessage);
    webSpeechSvc.on('speech-start', onSpeechStart);
    webSpeechSvc.on('speech-end', onSpeechEnd);
    webSpeechSvc.on('error', onError);
    webSpeechSvc.on('status-change', onStatusChange);

    return () => {
      webSpeechSvc.off('call-start', onCallStart);
      webSpeechSvc.off('call-end', onCallEnd);
      webSpeechSvc.off('message', onMessage);
      webSpeechSvc.off('speech-start', onSpeechStart);
      webSpeechSvc.off('speech-end', onSpeechEnd);
      webSpeechSvc.off('error', onError);
      webSpeechSvc.off('status-change', onStatusChange);

      // Clear any pending timeouts
      if (aiResponseTimeoutRef.current) {
        clearTimeout(aiResponseTimeoutRef.current);
      }
    };
  }, [router]);

  useEffect(() => {
    const handleGenerateFeedback = async (messages: SavedMessage[]) => {
      setIsLoading(true);
      const { success, feedbackId: id } = await createFeedback({
        interviewId: interviewId!,
        userId: userId!,
        transcript: messages,
      });

      if (success && id) {
        router.push(`/interview/${interviewId}/feedback`);
      } else {
        console.error('Error saving feedback');
        router.push('/');
      }
      setIsLoading(false);
    };

    if (callStatus === CallStatus.FINISHED) {
      if (type === 'generate') {
        router.push('/');
      } else {
        handleGenerateFeedback(messages);
      }
    }
  }, [messages, callStatus, type, userId, router, interviewId]);

  useEffect(() => {
    // Track interview start
    if (callStatus === CallStatus.ACTIVE && interviewId) {
      AppEvents.trackUserEngagement('interview_start', 0, {
        interview_id: interviewId,
        type: type || 'unknown',
        question_count: questions?.length || 0,
      });
    }

    // Track interview end
    if (callStatus === CallStatus.FINISHED && interviewId) {
      const duration = Math.floor((Date.now() - callStartTime) / 1000);
      AppEvents.trackUserEngagement('interview_end', duration, {
        interview_id: interviewId,
        type: type || 'unknown',
        question_count: questions?.length || 0,
      });
    }
  }, [callStatus, interviewId, type, questions, callStartTime]);

  // Generate AI responses using Google Gemini
  const generateAIResponse = useCallback(async (userInput: string) => {
    try {
      console.log('generateAIResponse called with:', userInput);

      // Clear any existing timeout
      if (aiResponseTimeoutRef.current) {
        clearTimeout(aiResponseTimeoutRef.current);
      }

      // Add a slight delay to make conversation feel natural
      aiResponseTimeoutRef.current = setTimeout(async () => {
        console.log('Starting AI response generation...');
        const context = [...interviewContext, userInput];
        const currentQuestion = questions?.[currentQuestionIndex];

        console.log('Calling AI generation API...');
        const response = await fetch('/api/generate-response', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userInput,
            type,
            context,
            currentQuestion,
            userName: user?.name,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to generate AI response');
        }

        const { response: text } = await response.json();
        console.log('Generated AI response:', text);

        // Add AI response to messages array for feedback generation
        const aiMessage: SavedMessage = {
          role: 'assistant',
          content: text,
        };
        setMessages((prev) => [...prev, aiMessage]);

        // Speak the AI response
        console.log('Speaking AI response...');
        await webSpeechSvc.speak(text);

        // Update context
        setInterviewContext(prev => [...prev, userInput, text]);

        // Move to next question if appropriate
        if (type !== 'generate' && questions && currentQuestionIndex < questions.length - 1) {
          if (text.toLowerCase().includes('next') || text.toLowerCase().includes('let\'s move')) {
            setCurrentQuestionIndex(prev => prev + 1);
          }
        }
      }, 1000);
    } catch (error) {
      console.error('Error generating AI response:', error);
      const errorResponse = 'I apologize, I had trouble processing that. Could you please repeat your response?';

      // Add error response to messages
      const errorMessage: SavedMessage = {
        role: 'assistant',
        content: errorResponse,
      };
      setMessages((prev) => [...prev, errorMessage]);

      await webSpeechSvc.speak(errorResponse);
    }
  }, [type, user?.name, questions, currentQuestionIndex, interviewContext]);

  const handleCall = async () => {
    setCallStatus(CallStatus.CONNECTING);

    try {
      setCallStartTime(Date.now());
      setCurrentQuestionIndex(0);
      setInterviewContext([]);
      setMessages([]); // Reset messages for new interview

      if (type === 'generate' && interviewId) {
        await AppEvents.trackFeatureUsage('interview', 'start_generation', {
          interview_id: interviewId,
        });
      } else if (interviewId) {
        await AppEvents.trackFeatureUsage('interview', 'start_interview', {
          interview_id: interviewId,
          question_count: questions?.length || 0,
        });
      }

      // Start the voice session
      await webSpeechSvc.start();

      // Give initial greeting and first question
      setTimeout(async () => {
        let initialMessage = '';

        if (type === 'generate') {
          initialMessage = `Hello ${user?.name || 'there'}! I'm your AI interview assistant. I'm here to help you practice and improve your interview skills. What would you like to work on today?`;
        } else {
          const firstQuestion = questions?.[0];
          if (firstQuestion) {
            initialMessage = `Hello ${user?.name || 'there'}! Welcome to your technical interview. Let's start with our first question: ${firstQuestion.replace(/\*\*/g, '')}`;
          } else {
            initialMessage = `Hello ${user?.name || 'there'}! Welcome to your technical interview. Let's begin!`;
          }
        }

        // Add initial message to messages array for feedback generation
        const initialAiMessage: SavedMessage = {
          role: 'assistant',
          content: initialMessage,
        };
        setMessages((prev) => [...prev, initialAiMessage]);

        await webSpeechSvc.speak(initialMessage);
        setInterviewContext([initialMessage]);
      }, 2000);

    } catch (error) {
      console.error('Error starting call:', error);
      await AppEvents.trackError(error as Error, {
        context: 'interview_call_start',
        interview_id: interviewId || 'unknown',
        type: type || 'unknown',
      });
      setCallStatus(CallStatus.INACTIVE);
    }
  };

  const handleDisconnectCall = async () => {
    setCallStatus(CallStatus.FINISHED);
    const duration = Math.floor((Date.now() - callStartTime) / 1000);
    if (interviewId) {
      await AppEvents.trackFeatureUsage('interview', 'end_interview', {
        interview_id: interviewId,
        duration,
        type: type || 'unknown',
      });
    }
    webSpeechSvc.stop();
  };

  const latestMessage = messages[messages.length - 1]?.content;

  if (isLoading) {
    return <SpinnerLoader />;
  }

  return (
    <>
      <div className='call-view'>
        <div className='card-interviewer'>
          <div className='avatar'>
            <Image
              src='/ai-avatar.png'
              alt='EchoPilot'
              width={65}
              height={54}
              className='object-cover'
            ></Image>
            {isSpeaking && <span className='animate-speak' />}
          </div>
          <h3>AI Interviewer</h3>
        </div>
        <div className='card-border'>
          <div className='card-content'>
            <Image
              src={user?.photoURL || '/robot.png'}
              alt='user avatar'
              width={540}
              height={540}
              className='rounded-full object-cover size-[120px]'
            />
            <h3>{userName}</h3>
          </div>
        </div>
      </div>
      {messages.length > 0 && (
        <div className='transcript-border'>
          <div className='transcript'>
            <p
              key={latestMessage}
              className={cn(
                'transition-opacity duration-500 opacity-0',
                'animate-fadeIn opacity-100'
              )}
            >
              {latestMessage}
            </p>
          </div>
        </div>
      )}
      <div className='w-full flex justify-center'>
        <Controls
          agent={webSpeechSvc}
          isLoading={callStatus === CallStatus.CONNECTING}
          isConnected={callStatus === CallStatus.ACTIVE}
          onStartCall={handleCall}
          onStopCall={handleDisconnectCall}
          disabled={false}
        />
      </div>
    </>
  );
};

export default Agent;
