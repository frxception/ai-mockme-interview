# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Primary Commands
```bash
npm run dev          # Start development server with Turbopack
npm run build        # Build production application
npm run start        # Start production server
npm run lint         # Run ESLint
npm run type-check   # TypeScript type checking
```

### Analysis & Maintenance
```bash
npm run analyze      # Bundle analysis (ANALYZE=true)
npm run clean        # Clean .next directory
```

## Tech Stack & Architecture

### Core Framework
- **Next.js 15.2.3** with App Router
- **React 19.0.0** with TypeScript 5
- **Tailwind CSS 4** with shadcn/ui components (New York style)

### State Management & Data
- **Zustand** for client state management
- **Firebase** (Auth, Firestore, Storage) for backend services
- **React Hook Form** with Zod validation for forms
- **Upstash Redis** for rate limiting and caching

### AI & External Services
- **Web Speech API** for native browser voice processing
- **@ai-sdk/google** for AI functionality  
- **Sentry** for error tracking

## Project Structure

```
/app/               # Next.js App Router
├── (auth)/         # Authentication routes (sign-in, sign-up)
├── (root)/         # Main app routes (challenges, interview, profile, etc.)
├── api/            # API routes
└── layout.tsx      # Root layout

/components/
├── ui/             # shadcn/ui reusable components
├── analytics/      # Analytics components
├── feedback/       # Feedback system
└── home/           # Homepage components

/lib/
├── actions/        # Server actions
├── config/         # Configuration files
├── hooks/          # Custom hooks
├── services/       # External service integrations
├── store/          # Zustand store definitions
└── utils.ts        # Utility functions
```

## Key Architectural Patterns

### Authentication & Database
- Firebase Authentication for user management
- Firestore for data persistence with real-time updates
- Server actions for data mutations
- Firebase Admin SDK for server-side operations

### UI Components
- shadcn/ui component library with Radix UI primitives
- Custom theme system with CSS variables
- Dark theme as default
- Responsive design with Tailwind CSS

### Interview System
- AI-powered mock interviews with real-time feedback
- Voice integration via native Web Speech API
- Interview history and progress tracking
- Gamification with XP system and leaderboards
- Zero-latency voice processing with local browser APIs

### Security & Performance
- Rate limiting middleware (10 requests/10 seconds)
- Security headers via middleware
- Image optimization with Next.js Image component
- Bundle analysis and optimization
- Error boundaries for graceful error handling

## Development Guidelines

### Code Organization
- Use Server Components by default, Client Components when needed
- Custom hooks in `/lib/hooks/` for business logic
- Server actions in `/lib/actions/` for data mutations
- Types defined in `/types/` directory
- Zustand stores in `/lib/store/`

### Styling
- Use Tailwind classes for styling
- Leverage shadcn/ui components for consistency
- Custom CSS variables for theming
- Follow the existing color scheme and spacing patterns

### Forms & Validation
- React Hook Form with Zod schemas for validation
- Server actions for form submissions
- Error handling with toast notifications

### Firebase Integration
- Use Firebase Admin SDK for server-side operations
- Client SDK for real-time subscriptions and authentication
- Proper error handling for Firebase operations
- Security rules should be configured on Firebase console