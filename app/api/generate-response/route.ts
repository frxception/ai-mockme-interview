import { generateText } from 'ai';
import { google } from '@ai-sdk/google';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { userInput, type, context, currentQuestion, userName } = await request.json();

    let prompt = '';
    
    if (type === 'generate') {
      prompt = `You are an AI interview assistant helping ${userName || 'the user'} practice for technical interviews. 
      
Conversation so far: ${context.join(' ')}
      
User just said: "${userInput}"
      
Provide a helpful, encouraging response that:
      - Acknowledges their input
      - Asks follow-up questions if needed
      - Provides guidance for improvement
      - Keeps the conversation flowing naturally
      
Respond in a conversational, supportive tone. Keep responses concise (1-2 sentences).`;
    } else {
      // Handle silence or unclear speech
      if (userInput === '[SILENCE_OR_UNCLEAR]') {
        prompt = `You are conducting a technical interview. Current question: "${currentQuestion || 'Introduction'}"
        
Conversation context: ${context.slice(0, -1).join(' ')}
        
The user did not provide a clear response or remained silent after being asked the question.
        
As an interviewer:
        - Acknowledge that you didn't hear a clear response
        - Gently encourage them to try again
        - Rephrase the question if needed
        - Be supportive and patient
        
Respond professionally but warmly. Keep responses brief (1-2 sentences).`;
      } else {
        prompt = `You are conducting a technical interview. Current question: "${currentQuestion || 'Introduction'}"
        
Conversation context: ${context.join(' ')}
        
User just answered: "${userInput}"
        
As an interviewer:
        - If this seems like a complete answer, ask the next question or provide brief feedback
        - If the answer needs clarification, ask a follow-up question
        - If they seem stuck, provide a gentle hint
        - Keep the interview moving naturally
        
Respond professionally but warmly. Keep responses brief (1-2 sentences).`;
      }
    }

    const { text } = await generateText({
      model: google('gemini-2.0-flash-001'),
      prompt: prompt,
    });

    return NextResponse.json({ response: text });
  } catch (error) {
    console.error('Error generating AI response:', error);
    return NextResponse.json(
      { error: 'Failed to generate response' },
      { status: 500 }
    );
  }
}