# Product Requirements Document (PRD)
# ArthaAI - Banking Guidance Mobile App

## 1. Executive Summary

**App Name:** ArthaAI  
**Target Users:** Migrant workers (security guards, house help, construction workers, factory workers) from states like Bihar, Odisha, West Bengal, North-Eastern states, Rajasthan, and Kerala  
**Core Problem:** Financial exclusion and lack of accessible banking guidance for low-literacy, non-English speaking migrant workers  
**Solution:** Voice-first AI-powered mobile app providing financial guidance, banking tutorials, and remittance support in regional languages

## 2. Product Vision

ArthaAI is the only voice-first financial companion built for India's migrant workers in their own regional languages. It helps them send money home at lower cost, build savings habits, understand their rights, and stay safe from financial exploitation — all without needing English language skills.

## 3. Target Users (Personas)

### Primary Persona: Manoj (Security Guard)
- **Age:** 28-35
- **Location:** Working in metro cities, from rural areas
- **Digital Literacy:** Low to medium
- **Primary Challenge:** Understanding ATMs, banking services, and formal financial products
- **Language:** Hindi, Bhojpuri, or regional language
- **Income:** Irregular, ₹10,000-15,000/month

### Secondary Personas:
- **Kalavathi** (Domestic Worker) - Single income, no safety net
- **Brijesh** (Construction Worker) - Irregular earnings, cash-based
- **Dhiru** (Factory Worker) - High remittance costs via agents

## 4. Core Features (MVP Scope)

### 4.1 Must-Have Features (Phase 1) ✅ COMPLETED

#### A. Voice-First AI Chat Assistant ✅
- Conversational AI with OpenAI Whisper (STT) + Claude (chat) + OpenAI TTS (speech)
- 6 Indian languages supported
- Both push-to-talk and continuous modes
- Haptic feedback for better mobile UX

#### B. Voice-Based Sign Up (Under 3 Minutes) ✅
- Welcome screen → Language selection (6 languages)
- Voice-guided 4-step profile setup (name, state, occupation, income)
- Both voice AND text input options available
- Replay voice prompts feature
- Progress indicator (Step X of 4)
- Auto-save to local storage + MongoDB
- Skip option for users who want to explore first

#### C. Banking Services Landing Page ✅
- Grid of 6 services with large icons
- Interactive forms for each service

#### D. Remittance Cost Comparator ✅
- Compare UPI/NEFT/IMPS/Money Order/Agent
- Shows savings vs agents

#### E. Scam Alert System ✅
- 5 scam types detected
- Risk levels and warnings

### 4.2 Should-Have Features (Phase 2) ✅ COMPLETED

#### F. Wage Tracker ✅
- Daily wage logging
- 30-day summary

#### G. Government Scheme Finder ✅
- PM Jan Dhan, Ayushman Bharat, e-Shram, ESI
- Eligibility checker

### 4.3 Enhanced Features (Phase 3) ✅ COMPLETED

#### H. Bhashini API Integration ✅
- Optional Bhashini support (Indian govt AI platform)
- Better Indian dialect support
- Auto-fallback to OpenAI Whisper when Bhashini credentials not set
- To enable: Add `BHASHINI_USER_ID` and `BHASHINI_API_KEY` to `/app/backend/.env`

#### I. Mobile UX Polish ✅
- Haptic feedback on all voice interactions
- Pulse animation during recording
- Permission-aware UI with graceful fallback to text

#### A. Voice-First AI Chat Assistant
- **Description:** Conversational AI guide that understands and responds in 6 Indian languages
- **Languages:** Hindi, Bengali, Odia, Bhojpuri, Meitei, Tamil
- **Interaction Modes:**
  - Push-to-talk (hold to record)
  - Continuous conversation mode
- **Capabilities:**
  - Answer banking questions
  - Provide step-by-step guidance
  - Explain financial terms in simple language
- **Tech Stack:** OpenAI Whisper (STT), Claude/GPT (Conversation), OpenAI TTS (Speech)

#### B. Voice-Based Sign Up (Under 3 Minutes)
- **User Flow:**
  1. Welcome screen → Select language
  2. Voice-guided profile setup (name, state, job type, income)
  3. No typing required, all voice-based
- **Data Collected:** Name, home state, occupation, approximate income range

#### C. Banking Services Landing Page
- **Layout:** Simple grid with large icons and voice prompts
- **Services:**
  - Open Bank Account
  - Transfer/Receive Money
  - Check Balance
  - Banking Schemes
  - Government Schemes
  - Savings Options
  - ATM Usage Tutorial
  - Other Banking Services
- **Interaction:** Tap icon OR use voice command ("I want to send money home")

#### D. Remittance Cost Comparator
- **Input:** Amount to send, destination (home state/district)
- **Output:** Comparison of different money transfer methods:
  - Bank transfer (NEFT/IMPS/UPI)
  - Money order
  - Agent services (local hawala)
- **Display:** Shows fees, time taken, safety rating
- **Goal:** Help users save 25%+ on remittance fees

#### E. Scam Alert System
- **Features:**
  - Real-time alerts about common financial scams
  - Location-based scam warnings
  - "Is this a scam?" voice query feature
  - Explanation of how to identify fake agents, fraud calls, fake loans
- **Database:** Community-reported scams, common fraud patterns

### 4.2 Should-Have Features (Phase 2)

#### F. Wage Tracker
- **Input:** Voice logging of daily wages ("I earned 500 rupees today")
- **Features:**
  - Track multiple income sources
  - Daily/weekly/monthly summaries
  - Expected vs actual wage comparison
  - Simple visualizations (bar charts)
- **Storage:** MongoDB with user-specific wage history

#### G. Government Scheme Finder
- **Functionality:**
  - AI checks eligibility for government schemes
  - Schemes covered: PM Jan Dhan, PMJAY, ESI, PF, e-Shram
  - State-specific schemes
  - Step-by-step application guidance
- **Output:** "You are eligible for [scheme]. Here's how to apply..."

## 5. User Journeys

### Journey 1: First-Time User (Voice Sign-Up)
1. Opens app → Language selection screen (6 options with audio names)
2. Selects Hindi → Hears: "Namaste! Main aapki madad karunga. Aapka naam kya hai?"
3. Speaks: "Mera naam Manoj hai"
4. System: "Aap kahan se hain?" → User: "Bihar"
5. System: "Aap kya kaam karte hain?" → User: "Security guard"
6. System: "Aap mahine mein kitna kamate hain?" → User: "12,000 rupee"
7. Profile created → Home screen with services

### Journey 2: Sending Money Home (Remittance Comparison)
1. Home screen → Tap "Send Money" icon OR say "Paisa bhejne ke baare mein batao"
2. System: "Kitna paisa bhejenge?" → User: "5000 rupee"
3. System: "Kahan bhejna hai?" → User: "Bihar, Patna"
4. Shows comparison:
   - UPI: ₹0 fee, instant
   - NEFT: ₹5 fee, 2-3 hours
   - Agent: ₹150-200 fee, instant
5. Tap/Say "UPI se bhejo" → Step-by-step tutorial

### Journey 3: Learning About ATM (Voice Chat)
1. Tap microphone → Say: "ATM kaise use karte hain?"
2. AI responds with voice + on-screen text:
   - "ATM use karna bohot aasan hai..."
   - Step-by-step visual tutorial with voice narration
3. User asks follow-up: "Pin number kya hota hai?"
4. AI explains in simple language
5. User satisfied → Ends conversation

### Journey 4: Checking for Scams
1. User receives SMS about "instant loan"
2. Opens app → "Yeh scam hai kya?" (Is this a scam?)
3. Describes SMS content or uploads screenshot
4. AI analyzes → "Haan, yeh scam ho sakta hai. Yeh fake loan scheme hai..."
5. Shows similar scam reports in the area

### Journey 5: Tracking Wages
1. End of workday → User opens Wage Tracker
2. Tap "Add Entry" OR voice: "Aaj ki kamai"
3. System: "Aaj kitna kamaya?" → "550 rupee"
4. Saved → Shows weekly total: "Is hafte mein 3,200 rupee"

## 6. Technical Architecture

### 6.1 Frontend (Expo React Native)
- **Framework:** Expo SDK 54
- **Navigation:** Bottom Tab Navigation
  - Home (Voice Chat)
  - Services (Banking Guide)
  - Track (Wage Tracker)
  - Schemes (Government Schemes)
  - Profile
- **Audio:** expo-audio for recording and playback
- **Storage:** @react-native-async-storage for local data
- **UI Libraries:**
  - @expo/vector-icons for icons
  - react-native-gesture-handler for touch interactions
  - expo-linear-gradient for visual polish

### 6.2 Backend (FastAPI + Python)
- **Framework:** FastAPI
- **Database:** MongoDB (Motor async driver)
- **AI Integrations:**
  - OpenAI Whisper API (Speech-to-Text)
  - Anthropic Claude / OpenAI GPT (Conversational AI)
  - OpenAI TTS API (Text-to-Speech)
- **Authentication:** JWT-based (optional, Phase 2)
- **API Structure:**
  - `/api/voice/transcribe` - Convert speech to text
  - `/api/voice/chat` - Process conversation
  - `/api/voice/synthesize` - Convert text to speech
  - `/api/voice/interact` - Complete flow (STT → AI → TTS)
  - `/api/remittance/compare` - Remittance comparison
  - `/api/schemes/check` - Government scheme eligibility
  - `/api/wages/track` - Wage tracking CRUD
  - `/api/scams/check` - Scam detection

### 6.3 Data Models

#### User Profile
```python
{
  "_id": ObjectId,
  "name": str,
  "phone": str (optional),
  "home_state": str,
  "occupation": str,
  "income_range": str,
  "preferred_language": str,
  "created_at": datetime,
  "last_active": datetime
}
```

#### Conversation History
```python
{
  "_id": ObjectId,
  "user_id": ObjectId,
  "session_id": str,
  "messages": [
    {
      "role": "user" | "assistant",
      "content": str,
      "audio_uri": str (optional),
      "timestamp": datetime
    }
  ],
  "language": str,
  "created_at": datetime
}
```

#### Wage Entry
```python
{
  "_id": ObjectId,
  "user_id": ObjectId,
  "amount": float,
  "date": datetime,
  "source": str (optional),
  "notes": str (optional)
}
```

#### Scam Report
```python
{
  "_id": ObjectId,
  "title": str,
  "description": str,
  "category": str,
  "location": str,
  "reported_count": int,
  "severity": str,
  "created_at": datetime
}
```

## 7. Multi-Language Support

### Implementation Strategy
- **UI Language:** Hardcoded translations for 6 languages
- **AI Prompts:** Language-specific system prompts
- **Voice Recognition:** Language code passed to Whisper API
- **TTS Output:** Language-specific voice selection

### Language Mapping
- Hindi → Whisper: "hi", TTS voice: "alloy" or "echo"
- Bengali → Whisper: "bn", TTS voice: "alloy"
- Odia → Whisper: "or", TTS voice: "alloy"
- Bhojpuri → Whisper: "hi" (closest), TTS voice: "alloy"
- Meitei → Whisper: "hi" (closest), TTS voice: "alloy"
- Tamil → Whisper: "ta", TTS voice: "alloy"

## 8. Design Principles

### Voice-First Design
- Every feature must be usable by voice
- Large, thumb-friendly buttons (minimum 48x48 dp)
- High contrast colors for outdoor visibility
- Simple icons with text labels

### Low-Literacy Friendly
- No financial jargon
- Use metaphors and simple language
- Visual step-by-step tutorials
- Confirmations before actions

### Trust & Privacy
- Clear explanations of data usage
- No dark patterns
- Transparent recommendations
- User control over voice recordings

### Mobile-First Constraints
- Works on 3G/4G networks
- Optimized for basic smartphones
- Graceful offline degradation
- Battery-efficient

## 9. Success Metrics

### Activation (First Week)
- 70%+ complete voice sign-up within 24 hours
- 50%+ use voice chat at least once

### Engagement (Monthly)
- 50%+ weekly active users at month 6
- Average 3+ sessions per week per active user
- 60%+ retention month-over-month

### Impact (Quarterly)
- 25%+ savings on remittance fees (self-reported)
- 4.2/5 trust score
- 30%+ referral rate

### Feature Adoption
- Voice chat: 70%+ of users
- Remittance comparator: 50%+ of users
- Wage tracker: 40%+ of users
- Scam alerts: 80%+ awareness

## 10. Out of Scope (Not in MVP)

- ❌ Actual money transfers (only guidance)
- ❌ Loan disbursement
- ❌ Insurance purchase
- ❌ Credit scoring
- ❌ USSD/Basic phone support (future)
- ❌ Community features / peer-to-peer
- ❌ Employer partnerships
- ❌ Physical agent network

## 11. Privacy & Compliance

- **Data Minimization:** Collect only essential information
- **Audio Storage:** Voice recordings stored temporarily, deleted after 30 days
- **Encryption:** All data encrypted in transit (HTTPS) and at rest
- **User Consent:** Clear consent for voice recording and data usage
- **RBI Compliance:** Follow guidelines for financial information services
- **No PII Exposure:** Never log sensitive financial details

## 12. Development Phases

### Phase 1: Core Voice + Banking Guide (Weeks 1-3)
- Voice recording and playback
- AI chat integration (all 6 languages)
- Voice-based sign-up
- Banking services landing page
- Remittance comparator
- Scam alert system

### Phase 2: Tracking + Schemes (Weeks 4-5)
- Wage tracker with voice input
- Government scheme finder
- User dashboard with summaries

### Phase 3: Polish + Testing (Week 6)
- UI/UX refinement
- Performance optimization
- Mobile device testing
- User feedback integration

## 13. Assumptions & Dependencies

### Assumptions
- Users have basic smartphones with microphone
- 3G/4G connectivity available most of the time
- Voice recognition accuracy acceptable for Indian languages
- Users willing to grant microphone permissions

### Dependencies
- OpenAI API availability and pricing
- Anthropic Claude API access
- Emergent LLM Key balance
- MongoDB Atlas availability

## 14. Risk Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| Low voice recognition accuracy | High | Use Whisper which supports Indian languages, implement retry mechanisms |
| User privacy concerns | High | Clear consent flows, transparent data policies |
| High API costs | Medium | Monitor usage, implement rate limiting, optimize audio quality |
| Low user adoption | High | Focus on word-of-mouth, clear value proposition, solve real pain points |
| Network connectivity issues | Medium | Implement offline mode for critical features, optimize for low bandwidth |

## 15. Future Enhancements (Post-MVP)

- USSD support for feature phones
- Offline voice processing with local Whisper
- Community mode for shared devices
- Integration with actual banking APIs
- Micro-insurance guidance
- Credit history building tips
- Regional dialect fine-tuning
- Employer/NGO partnerships

---

**Document Version:** 1.0  
**Last Updated:** January 2025  
**Owner:** Development Team
