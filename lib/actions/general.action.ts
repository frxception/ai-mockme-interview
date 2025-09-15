'use server';

import { feedbackSchema } from '@/constants';
import { db } from '@/firebase/admin';
import {
  CreateFeedbackParams,
  Feedback,
  GenerateInterviewParams,
  GetFeedbackByInterviewIdParams,
  GetLatestInterviewsParams,
  Interview,
  User,
} from '@/types';
import { google } from '@ai-sdk/google';
import { generateObject } from 'ai';
import axios from 'axios';
import { unstable_cache } from 'next/cache';

// Cache configuration
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}
const cache = new Map<string, CacheEntry<unknown>>();

const getCachedData = <T>(key: string): T | null => {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data as T;
  }
  return null;
};

const setCachedData = <T>(key: string, data: T) => {
  cache.set(key, { data, timestamp: Date.now() });
};

export async function getInterviewByUserId(
  userId: string,
  page: number = 1,
  pageSize: number = 10,
  search?: string,
  filters?: {
    type?: string[];
    techstack?: string[];
    level?: string[];
  }
): Promise<{ interviews: Interview[]; total: number }> {
  try {
    if (!userId) {
      throw new Error('User ID is required');
    }

    const cacheKey = `interviews-${userId}-${page}-${pageSize}-${search}-${JSON.stringify(
      filters
    )}`;
    const cachedData = getCachedData<{
      interviews: Interview[];
      total: number;
    }>(cacheKey);
    if (cachedData) return cachedData;

    let query = db.collection('interviews').where('userId', '==', userId);

    // Apply filters
    if (filters?.type && filters.type.length > 0) {
      query = query.where('type', 'in', filters.type);
    }
    if (filters?.techstack && filters.techstack.length > 0) {
      query = query.where('techstack', 'array-contains-any', filters.techstack);
    }
    if (filters?.level && filters.level.length > 0) {
      query = query.where('level', 'in', filters.level);
    }

    // Apply search
    if (search) {
      query = query
        .where('role', '>=', search)
        .where('role', '<=', search + '\uf8ff');
    }

    try {
      // Use batch operations for parallel queries (requires composite index)
      const [feedbackSnapshot, totalSnapshot, interviewsSnapshot] =
        await Promise.all([
          db.collection('feedback').where('userId', '==', userId).get(),
          query.count().get(),
          query
            .orderBy('createdAt', 'desc')
            .limit(pageSize)
            .offset((page - 1) * pageSize)
            .get(),
        ]);

      const feedbackMap = new Map<string, Feedback[]>();
      feedbackSnapshot.forEach((doc) => {
        const data = doc.data();
        const feedback = { id: doc.id, ...data } as Feedback;
        if (!feedbackMap.has(data.interviewId)) {
          feedbackMap.set(data.interviewId, []);
        }
        feedbackMap.get(data.interviewId)?.push(feedback);
      });

      const total = totalSnapshot.data().count;
      const interviews: Interview[] = interviewsSnapshot.docs.map((doc) => {
        const interviewData = { id: doc.id, ...doc.data() } as Interview;
        const feedbacks = feedbackMap.get(doc.id);
        if (feedbacks && feedbacks.length > 0) {
          return {
            ...interviewData,
            completed: true,
            feedbacks: feedbacks.sort(
              (a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            ),
          };
        }
        return interviewData;
      });

      const result = { interviews, total };
      setCachedData(cacheKey, result);
      return result;
    } catch (indexError) {
      console.warn('Composite index not available for getInterviewByUserId, using simplified query:', indexError);

      // Fallback to simplified query without orderBy
      const feedbackSnapshot = await db.collection('feedback').where('userId', '==', userId).get();

      // Use the most basic query possible to avoid any index requirements
      const interviewsSnapshot = await db.collection('interviews').get();

      let interviewData = interviewsSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Interview[];

      // Filter by userId first
      interviewData = interviewData.filter(interview => interview.userId === userId);

      // Apply additional filters manually
      if (filters?.type && filters.type.length > 0) {
        interviewData = interviewData.filter(interview =>
          filters.type!.includes(interview.type)
        );
      }

      if (filters?.techstack && filters.techstack.length > 0) {
        interviewData = interviewData.filter(interview =>
          interview.techstack &&
          interview.techstack.some(tech => filters.techstack!.includes(tech))
        );
      }

      if (filters?.level && filters.level.length > 0) {
        interviewData = interviewData.filter(interview =>
          filters.level!.includes(interview.level)
        );
      }

      if (search) {
        interviewData = interviewData.filter(interview =>
          interview.role &&
          interview.role.toLowerCase().includes(search.toLowerCase())
        );
      }

      // Build feedback map
      const feedbackMap = new Map<string, Feedback[]>();
      feedbackSnapshot.forEach((doc) => {
        const data = doc.data();
        const feedback = { id: doc.id, ...data } as Feedback;
        if (!feedbackMap.has(data.interviewId)) {
          feedbackMap.set(data.interviewId, []);
        }
        feedbackMap.get(data.interviewId)?.push(feedback);
      });

      // Sort manually in JavaScript
      interviewData.sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      // Apply pagination manually
      const total = interviewData.length;
      const startIndex = (page - 1) * pageSize;
      const paginatedInterviews = interviewData.slice(startIndex, startIndex + pageSize);

      // Add feedback data to interviews
      const interviews: Interview[] = paginatedInterviews.map((interview) => {
        const feedbacks = feedbackMap.get(interview.id);
        if (feedbacks && feedbacks.length > 0) {
          return {
            ...interview,
            completed: true,
            feedbacks: feedbacks.sort(
              (a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            ),
          };
        }
        return interview;
      });

      const result = { interviews, total };
      setCachedData(cacheKey, result);
      return result;
    }
  } catch (error) {
    console.error('Error fetching interviews:', error);
    if (error instanceof Error) {
      throw new Error(`Failed to fetch interviews: ${error.message}`);
    }
    throw new Error('Failed to fetch interviews');
  }
}

export async function getLatestInterviews(
  params: GetLatestInterviewsParams
): Promise<{ interviews: Interview[]; total: number }> {
  const { userId, limit = 10, page = 1, search, filters } = params;

  try {
    // Try the full query first (requires composite index)
    let query = db
      .collection('interviews')
      .where('finalized', '==', true)
      .orderBy('createdAt', 'desc');

    if (userId) {
      query = query.where('userId', 'not-in', [
        userId,
        'KxjWu1BhMqPZqad1ZLGaPdDELaT2',
        'NkJPi6swUpfZJaOv0N1HpvDETpj2',
      ]);
    }

    // Apply filters
    if (filters?.type && filters.type.length > 0) {
      query = query.where('type', 'in', filters.type);
    }
    if (filters?.techstack && filters.techstack.length > 0) {
      query = query.where('techstack', 'array-contains-any', filters.techstack);
    }
    if (filters?.level && filters.level.length > 0) {
      query = query.where('level', 'in', filters.level);
    }

    // Apply search
    if (search) {
      query = query
        .where('title', '>=', search)
        .where('title', '<=', search + '\uf8ff');
    }

    // Get total count and paginated results
    const [totalSnapshot, interviews] = await Promise.all([
      query.count().get(),
      query
        .limit(limit)
        .offset((page - 1) * limit)
        .get()
    ]);

    const total = totalSnapshot.data().count;

    return {
      interviews: interviews.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Interview[],
      total,
    };
  } catch (error) {
    console.warn('Composite index not available for getLatestInterviews, using simplified query:', error);

    // Fallback to simplified query without orderBy
    try {
      // Start with the most basic query possible - no compound where clauses
      const snapshot = await db.collection('interviews').get();

      let interviewData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Interview[];

      // Apply all filters manually

      // Filter by finalized status
      interviewData = interviewData.filter(interview => interview.finalized);

      // Filter by userId (exclude specific users)
      if (userId) {
        const excludedUsers = [userId, 'KxjWu1BhMqPZqad1ZLGaPdDELaT2', 'NkJPi6swUpfZJaOv0N1HpvDETpj2'];
        interviewData = interviewData.filter(interview => !excludedUsers.includes(interview.userId));
      }

      // Apply type filter
      if (filters?.type && filters.type.length > 0) {
        interviewData = interviewData.filter(interview =>
          filters.type!.includes(interview.type)
        );
      }

      // Apply techstack filter
      if (filters?.techstack && filters.techstack.length > 0) {
        interviewData = interviewData.filter(interview =>
          interview.techstack &&
          interview.techstack.some(tech => filters.techstack!.includes(tech))
        );
      }

      // Apply level filter
      if (filters?.level && filters.level.length > 0) {
        interviewData = interviewData.filter(interview =>
          filters.level!.includes(interview.level)
        );
      }

      // Apply search filter
      if (search) {
        interviewData = interviewData.filter(interview =>
          interview?.title &&
          interview?.title.toLowerCase().includes(search.toLowerCase())
        );
      }

      // Sort manually in JavaScript
      interviewData.sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      // Apply pagination manually
      const total = interviewData.length;
      const startIndex = (page - 1) * limit;
      const paginatedInterviews = interviewData.slice(startIndex, startIndex + limit);

      return {
        interviews: paginatedInterviews,
        total,
      };
    } catch (fallbackError) {
      console.error('Error in fallback query for getLatestInterviews:', fallbackError);
      if (fallbackError instanceof Error) {
        throw new Error(`Failed to fetch latest interviews: ${fallbackError.message}`);
      }
      throw new Error('Failed to fetch latest interviews');
    }
  }
}

export const getCachedInterviewById = unstable_cache(
  async (id: string) => {
    try {
      const interview = await getInterviewById(id);
      return interview;
    } catch (error) {
      console.error('Error fetching interview:', error);
      return null;
    }
  },
  ['interview-by-id'],
  {
    revalidate: 60, // Cache for 60 seconds
    tags: ['interview'],
  }
);

export async function getInterviewById(id: string): Promise<Interview | null> {
  const interview = await db.collection('interviews').doc(id).get();

  return {
    id,
    ...interview.data(),
  } as Interview | null;
}

export async function createFeedback(params: CreateFeedbackParams) {
  const { interviewId, userId, transcript } = params;

  try {
    console.log('Creating feedback with transcript:', transcript);
    const formattedTranscript = transcript
      .map(
        (sentence: { role: string; content: string }) =>
          `- ${sentence.role}: ${sentence.content}\n`
      )
      .join('');

    console.log('Formatted transcript for AI:', formattedTranscript);

    const {
      object: {
        totalScore,
        categoryScores,
        strengths,
        areasForImprovement,
        finalAssessment,
      },
    } = await generateObject({
      model: google('gemini-2.0-flash-001', {
        structuredOutputs: true,
      }),
      schema: feedbackSchema,
      prompt: `
        You are an AI interviewer analyzing a mock interview. Your task is to evaluate the candidate based on structured categories. Be thorough and detailed in your analysis. Don't be lenient with the candidate. If there are mistakes or areas for improvement, point them out.
        
        IMPORTANT: Pay special attention to:
        - Silent periods or unclear responses marked as "User did not provide a clear response or remained silent"
        - Incomplete answers or early termination of the interview
        - Quality and depth of responses
        - Overall engagement level
        
        Interview Transcript:
        ${formattedTranscript}

        Please score the candidate from 0 to 100 in the following areas. Do not add categories other than the ones provided:
        - **Communication Skills**: Clarity, articulation, structured responses. Score lower if candidate was silent or unclear.
        - **Technical Knowledge**: Understanding of key concepts for the role. Score based on actual responses given.
        - **Problem-Solving**: Ability to analyze problems and propose solutions. Consider what was actually demonstrated.
        - **Cultural & Role Fit**: Alignment with company values and job role. Factor in engagement and professionalism.
        - **Confidence & Clarity**: Confidence in responses, engagement, and clarity. Score significantly lower for silent periods.
        
        Be honest and accurate in your assessment. If the interview was very short or the candidate didn't respond properly, reflect this in the scores and feedback.
        `,
      system:
        'You are a professional interviewer analyzing a mock interview. Your task is to evaluate the candidate based on structured categories',
    });

    const feedback = await db.collection('feedback').add({
      interviewId,
      userId,
      totalScore,
      categoryScores,
      strengths,
      areasForImprovement,
      finalAssessment,
      createdAt: new Date().toISOString(),
    });

    return {
      success: true,
      feedbackId: feedback.id,
    };
  } catch (error) {
    console.error('Error saving feedback', error);

    return {
      success: false,
    };
  }
}

export async function getFeedbackByInterviewId(
  params: GetFeedbackByInterviewIdParams
): Promise<Feedback[] | null> {
  const { interviewId, userId } = params;

  try {
    // Try the full query first (requires composite index)
    const feedbacks = await db
      .collection('feedback')
      .where('interviewId', '==', interviewId)
      .where('userId', '==', userId)
      .orderBy('createdAt', 'desc')
      .get();

    if (feedbacks.empty) return null;

    return feedbacks.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Feedback[];
  } catch (error) {
    console.warn('Composite index not available, using simplified query:', error);

    // Fallback to simplified query without orderBy
    const feedbacks = await db
      .collection('feedback')
      .where('interviewId', '==', interviewId)
      .where('userId', '==', userId)
      .get();

    if (feedbacks.empty) return null;

    // Sort manually in JavaScript
    const feedbackData = feedbacks.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Feedback[];

    return feedbackData.sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }
}

export async function generateInterview(params: GenerateInterviewParams) {
  const api = `${process.env.NEXT_PUBLIC_BASE_URL}/api/interview/generate`;

  const response = await axios.post(api, params);

  return response.data;
}

export async function updateUserProfile(params: User) {
  const { id, ...userData } = params;

  const userRef = db.collection('users').doc(id);

  await userRef.update(userData);
}

export async function getLeaderboard(): Promise<User[]> {
  const leaderboard = await db
    .collection('users')
    .orderBy('experiencePoints', 'desc')
    .where('experiencePoints', '>=', 100)
    .limit(10)
    .get();

  return leaderboard.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as User[] | [];
}

export interface FilterOptions {
  type: Array<{ value: string; label: string }>;
  techstack: Array<{ value: string; label: string }>;
  level: Array<{ value: string; label: string }>;
}

// Add this new function to update filter options
export async function updateFilterOptions(interview: Interview) {
  try {
    const filterOptionsRef = db.collection('filters').doc('options');

    // Get current options
    const currentOptions = await filterOptionsRef.get();
    const currentData = currentOptions.data() || {
      types: [],
      techstacks: [],
      levels: [],
    };

    // Convert arrays to Sets
    const typesSet = new Set(currentData.types || []);
    const techstacksSet = new Set(currentData.techstacks || []);
    const levelsSet = new Set(currentData.levels || []);

    // Update sets with new values
    typesSet.add(interview.type);
    interview.techstack.forEach((tech) => techstacksSet.add(tech));
    levelsSet.add(interview.level);

    // Convert sets to arrays and save
    await filterOptionsRef.set({
      types: Array.from(typesSet),
      techstacks: Array.from(techstacksSet),
      levels: Array.from(levelsSet),
    });
  } catch (error) {
    console.error('Error updating filter options:', error);
  }
}

export async function getFilterOptions(): Promise<FilterOptions> {
  try {
    const cacheKey = 'filter-options';
    const cachedData = getCachedData<FilterOptions>(cacheKey);
    if (cachedData) return cachedData;

    const filterOptionsDoc = await db
      .collection('filters')
      .doc('options')
      .get();

    if (!filterOptionsDoc.exists) {
      return {
        type: [],
        techstack: [],
        level: [],
      };
    }

    const data = filterOptionsDoc.data();

    // Format the options
    const typeOptions = (data?.types || [])
      .filter(Boolean)
      .map((value: string) => ({
        value,
        label: value
          .split('_')
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' '),
      }));

    const techStackOptions = (data?.techstacks || [])
      .filter(Boolean)
      .map((value: string) => ({
        value,
        label: value
          .split('_')
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' '),
      }));

    const levelOptions = (data?.levels || [])
      .filter(Boolean)
      .map((value: string) => ({
        value,
        label: value.charAt(0).toUpperCase() + value.slice(1),
      }));

    const result = {
      type: typeOptions,
      techstack: techStackOptions,
      level: levelOptions,
    };

    // Cache the result
    setCachedData(cacheKey, result);
    return result;
  } catch (error) {
    console.error('Error fetching filter options:', error);
    if (error instanceof Error) {
      throw new Error(`Failed to fetch filter options: ${error.message}`);
    }
    throw new Error('Failed to fetch filter options');
  }
}

export async function getCompletedInterviewsByUserId(
  userId: string
): Promise<{ interviews: Interview[]; total: number }> {
  try {
    if (!userId) {
      throw new Error('User ID is required');
    }

    const cacheKey = `completed-interviews-${userId}`;
    const cachedData = getCachedData<{
      interviews: Interview[];
      total: number;
    }>(cacheKey);
    if (cachedData) return cachedData;

    // First, get all feedbacks for the user
    const feedbackSnapshot = await db
      .collection('feedback')
      .where('userId', '==', userId)
      .get();

    // Create a map of interview IDs that have feedback
    const completedInterviewIds = new Set<string>();
    feedbackSnapshot.forEach((doc) => {
      const data = doc.data();
      completedInterviewIds.add(data.interviewId);
    });

    // Convert Set to Array for the query
    const completedInterviewIdsArray = Array.from(completedInterviewIds);

    // If no completed interviews, return empty result
    if (completedInterviewIdsArray.length === 0) {
      return { interviews: [], total: 0 };
    }

    const interviews: Interview[] = [];

    completedInterviewIdsArray.map(async (id) => {
      // Get the interview
      const interview = await db.collection('interviews').doc(id).get();
      interviews.push({
        id: interview.id,
        ...interview.data(),
      } as Interview);
    });

    // get feedbacks for each interview
    const feedbacks = await db
      .collection('feedback')
      .where('interviewId', 'in', completedInterviewIdsArray)
      .get();

    feedbacks.forEach((doc) => {
      const data = doc.data();
      const feedback = { id: doc.id, ...data } as Feedback;
      const interview = interviews.find(
        (interview) => interview.id === feedback.interviewId
      );
      if (interview) {
        interview.feedbacks = [feedback];
      }
    });

    const result = { interviews, total: interviews.length };

    setCachedData(cacheKey, result);
    return result;
  } catch (error) {
    console.error('Error fetching completed interviews:', error);
    throw error;
  }
}
