# CareerPilot

CareerPilot is a cutting-edge AI-powered web application designed to revolutionize technical interview preparation. Built with modern web technologies, it offers immersive mock interviews, real-time AI feedback, voice interactions, and gamified learning experiences to help developers excel in their career journey.

## ✨ Key Features

### 🤖 AI-Powered Interview System
- **Intelligent Mock Interviews**: Practice with AI-driven interview scenarios tailored to your skill level
- **Real-time Feedback Generation**: Get instant, detailed feedback on your responses using Google's Gemini AI
- **Voice Integration**: Natural voice conversations powered by native Web Speech API
- **Adaptive Interview Flow**: Dynamic question progression based on your performance

### 📊 Progress Tracking & Analytics
- **Performance Metrics**: Detailed analytics on interview performance and improvement trends
- **Interview History**: Complete record of all past interviews with searchable and filterable results
- **Skill Assessment**: Track proficiency across different technical domains
- **Progress Visualization**: Interactive charts and graphs showing your growth over time

### 🎮 Gamification System
- **Experience Points (XP)**: Earn XP for completing interviews, maintaining streaks, and achieving milestones
- **Achievement System**: Unlock badges and achievements for various accomplishments
- **Global Leaderboard**: Compete with other users and climb the rankings
- **Streak Tracking**: Maintain daily/weekly interview streaks for bonus rewards

### 👤 User Experience
- **Personalized Profiles**: Customizable user profiles showcasing achievements and progress
- **Responsive Design**: Seamless experience across desktop, tablet, and mobile devices
- **Dark Theme**: Eye-friendly dark mode interface with custom color schemes
- **Real-time Notifications**: Instant feedback and progress updates

### 🔒 Security & Performance
- **Rate Limiting**: Advanced rate limiting using Upstash Redis to prevent abuse
- **Error Tracking**: Comprehensive error monitoring with Sentry integration
- **Authentication**: Secure Firebase Authentication with multiple sign-in options
- **Data Protection**: Secure data handling and privacy compliance

## 🛠️ Technical Architecture

### Core Framework & Runtime
- **[Next.js 15.2.3](https://nextjs.org/)** - React framework with App Router for full-stack development
- **[React 19.0.0](https://react.dev/)** - Latest React version with concurrent features
- **[TypeScript 5](https://www.typescriptlang.org/)** - Type-safe development with strict mode
- **[Node.js](https://nodejs.org/)** - JavaScript runtime environment

### Frontend Technologies
- **[Tailwind CSS 4](https://tailwindcss.com/)** - Utility-first CSS framework with custom configuration
- **[shadcn/ui](https://ui.shadcn.com/)** - Modern component library built on Radix UI (New York style)
- **[Radix UI](https://www.radix-ui.com/)** - Headless, accessible UI components
- **[Framer Motion 12.6.3](https://www.framer.com/motion/)** - Production-ready motion library
- **[Lucide React](https://lucide.dev/)** - Beautiful & customizable SVG icons
- **[React Icons](https://react-icons.github.io/react-icons/)** - Popular icon library

### State Management & Forms
- **[Zustand 5.0.3](https://zustand-demo.pmnd.rs/)** - Lightweight state management solution
- **[React Hook Form 7.54.2](https://react-hook-form.com/)** - Performant forms with easy validation
- **[Zod 3.24.2](https://zod.dev/)** - TypeScript-first schema validation
- **[@hookform/resolvers](https://github.com/react-hook-form/resolvers)** - Validation resolvers for React Hook Form

### Backend & Database
- **[Firebase 11.5.0](https://firebase.google.com/)**
  - **Authentication**: Secure user authentication with multiple providers
  - **Firestore**: NoSQL document database with real-time updates
  - **Storage**: File storage for user uploads and assets
  - **Analytics**: User behavior tracking and performance monitoring
- **[Firebase Admin 13.2.0](https://firebase.google.com/docs/admin/setup)** - Server-side Firebase operations
- **[Upstash Redis](https://upstash.com/)** - Serverless Redis for caching and rate limiting

### AI & Voice Integration
- **[@ai-sdk/google](https://sdk.vercel.ai/providers/ai-sdk-providers/google)** - Google Gemini AI integration
- **[AI SDK 4.2.0](https://sdk.vercel.ai/)** - AI toolkit for building conversational interfaces
- **[Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)** - Native browser speech recognition and synthesis
- **Google Gemini 2.0 Flash** - Advanced AI model for interview feedback and conversation

### Development & Production Tools
- **[ESLint 9](https://eslint.org/)** - Code linting with Next.js and TypeScript rules
- **[@next/bundle-analyzer](https://www.npmjs.com/package/@next/bundle-analyzer)** - Bundle size analysis
- **[Sentry](https://sentry.io/)** - Error tracking and performance monitoring
- **[next-sitemap](https://github.com/iamvishnusankar/next-sitemap)** - Automatic sitemap generation

## 🏗️ Project Structure

```
careerpilot/
├── app/                    # Next.js 13+ App Router
│   ├── (auth)/            # Authentication routes
│   │   ├── sign-in/       # Sign in page
│   │   └── sign-up/       # Sign up page
│   ├── (root)/            # Main application routes
│   │   ├── challenges/    # Technical challenges
│   │   ├── interview/     # Interview interface
│   │   ├── interview-history/ # Past interviews
│   │   ├── leaderboard/   # Global rankings
│   │   └── profile/       # User profiles
│   ├── api/               # API routes
│   │   ├── suggestions/   # AI suggestions endpoint
│   │   ├── sync-filters/  # Filter synchronization
│   │   └── vapi/          # Voice API webhooks
│   ├── layout.tsx         # Root layout with providers
│   ├── loading.tsx        # Global loading UI
│   ├── globals.css        # Global styles and CSS variables
│   └── favicon.ico        # Application favicon
├── components/            # React components
│   ├── ui/               # Reusable UI components (shadcn/ui)
│   ├── analytics/        # Analytics and metrics components
│   ├── feedback/         # Feedback system components
│   ├── home/            # Homepage-specific components
│   ├── Agent.tsx        # Voice AI agent component
│   ├── Controls.tsx     # Interview controls
│   └── providers.tsx    # App-wide providers
├── lib/                  # Utility libraries
│   ├── actions/         # Server actions for data mutations
│   ├── config/          # Configuration files
│   ├── hooks/           # Custom React hooks
│   ├── services/        # External service integrations
│   ├── store/           # Zustand store definitions
│   └── utils.ts         # Utility functions
├── constants/           # Application constants
├── types/              # TypeScript type definitions
├── firebase/           # Firebase configuration
│   ├── client.ts       # Client-side Firebase config
│   └── admin.ts        # Server-side Firebase Admin config
└── public/             # Static assets
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- npm, yarn, pnpm, or bun package manager
- Firebase project
- Upstash Redis database
- Modern browser with Web Speech API support (Chrome, Edge, Safari, Firefox)
- Google AI API key

### Environment Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/careerpilot.git
   cd careerpilot
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   # or
   pnpm install
   # or
   bun install
   ```

3. **Environment Variables**
   Copy `.env.example` to `.env.local` and configure:
   
   ```bash
   cp .env.example .env.local
   ```
   
   Fill in your API keys and configuration values:
   ```env
   # Firebase Configuration
   NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   # ... other Firebase config
   
   # Redis Configuration
   UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
   UPSTASH_REDIS_REST_TOKEN=your_redis_token
   
   # Voice Configuration (Web Speech API - No keys needed!)
   # Supported browsers: Chrome, Edge, Safari, Firefox (latest versions)
   
   # AI Configuration
   GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_key
   ```

4. **Run the development server**
   ```bash
   npm run dev
   # or
   yarn dev
   # or
   pnpm dev
   # or
   bun dev
   ```

5. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## 📋 Available Scripts

### Development
```bash
npm run dev          # Start development server with Turbopack
npm run build        # Build production application
npm run start        # Start production server
npm run lint         # Run ESLint code linting
npm run type-check   # Run TypeScript type checking
```

### Analysis & Maintenance
```bash
npm run analyze      # Analyze bundle size (sets ANALYZE=true)
npm run clean        # Clean .next directory
```

## 🔧 Configuration Details

### Next.js Configuration
- **Turbopack** enabled for fast development builds
- **Bundle analyzer** integration for optimization insights
- **Image optimization** with multiple allowed domains
- **Security headers** via middleware
- **Compression** enabled for production builds

### TypeScript Configuration
- **Strict mode** enabled for maximum type safety
- **Path aliases** configured (`@/*` maps to root directory)
- **ES2017** target for optimal browser compatibility
- **Bundler** module resolution for modern builds

### Tailwind CSS Setup
- **Custom color scheme** with CSS variables for theming
- **Dark theme** as default with system preference support
- **Custom design tokens** for consistent spacing and typography
- **Component variants** optimized for shadcn/ui integration

### Security Features
- **Rate limiting** middleware (10 requests per 10 seconds)
- **CORS protection** with secure headers
- **XSS protection** and content security policies
- **HTTPS enforcement** in production

## 🧪 Development Workflow

### Code Quality
- **ESLint** with Next.js and TypeScript rules
- **TypeScript strict mode** for compile-time safety
- **Component-based architecture** for maintainability
- **Custom hooks** for business logic separation

### Performance Optimization
- **Server Components** by default for optimal performance
- **Client Components** only when necessary for interactivity
- **Image optimization** with Next.js Image component
- **Bundle splitting** for reduced initial load times
- **Redis caching** for frequently accessed data

### Error Handling
- **React Error Boundaries** for graceful failure recovery
- **Server-side error tracking** with Sentry
- **Comprehensive logging** for debugging and monitoring
- **Graceful degradation** for offline scenarios

## 🔑 API Integration Guide

### Firebase Services
- **Authentication**: Multi-provider sign-in with secure sessions
- **Firestore**: Real-time data synchronization with offline support
- **Storage**: Secure file uploads with automatic optimization
- **Analytics**: User behavior tracking and performance metrics

### Voice AI Integration
- **Web Speech API**: Native browser speech recognition and synthesis
- **Real-time transcription**: Local speech-to-text processing
- **Voice synthesis**: Browser-native AI response generation
- **Audio controls**: Native microphone and speaker management
- **Zero latency**: Local processing eliminates network delays
- **Privacy-first**: Speech processing happens locally in browser

### AI-Powered Features
- **Google Gemini**: Advanced conversation AI for interview feedback
- **Prompt engineering**: Optimized prompts for accurate responses
- **Context management**: Maintains conversation context across sessions
- **Response streaming**: Real-time AI response generation

## 🎯 Feature Flags

The application supports feature flags for gradual rollouts:

```typescript
// Enable/disable technical challenges
NEXT_PUBLIC_ENABLE_TECHNICAL_CHALLENGES=true
```

## 📱 Browser Compatibility

- **Chrome** 90+ (recommended)
- **Firefox** 88+
- **Safari** 14+
- **Edge** 90+

**Voice features require**:
- Web Speech API support (Chrome 25+, Edge 79+, Safari 14.1+, Firefox 117+)
- Microphone permissions
- Secure context (HTTPS)
- Modern browser with speech synthesis support

## 🚀 Deployment

### Vercel (Recommended)
1. Connect your GitHub repository to Vercel
2. Configure environment variables in Vercel dashboard
3. Deploy automatically on every push to main branch

### Environment-specific Configuration
- **Development**: Local environment with hot reloading
- **Preview**: Feature branch deployments for testing
- **Production**: Optimized builds with compression and analytics

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow TypeScript strict mode requirements
- Use shadcn/ui components for consistency
- Implement proper error handling
- Add JSDoc comments for complex functions
- Follow the existing code style and patterns

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

- **Documentation**: Comprehensive guides in `/docs`
- **Issues**: GitHub Issues for bug reports and feature requests
- **Discussions**: GitHub Discussions for community support

---

Built with ❤️ using Next.js, React, and modern web technologies.
