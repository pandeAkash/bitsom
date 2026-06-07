from fastapi import FastAPI, APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, AsyncGenerator
import uuid
from datetime import datetime
import base64
import tempfile
import aiofiles

# Import AI integrations
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone
from emergentintegrations.llm.openai import OpenAITextToSpeech, OpenAISpeechToText
from bhashini_client import BhashiniClient

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Initialize AI clients
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
BHASHINI_USER_ID = os.environ.get('BHASHINI_USER_ID', '')
BHASHINI_API_KEY = os.environ.get('BHASHINI_API_KEY', '')
BHASHINI_ENABLED = bool(BHASHINI_USER_ID and BHASHINI_API_KEY)

tts_client = OpenAITextToSpeech(api_key=EMERGENT_LLM_KEY)
stt_client = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)
bhashini_client = BhashiniClient(user_id=BHASHINI_USER_ID, api_key=BHASHINI_API_KEY)

# Language configuration
LANGUAGE_CONFIG = {
    'hindi': {'whisper_code': 'hi', 'name': 'Hindi', 'native_name': 'हिंदी'},
    'bengali': {'whisper_code': 'bn', 'name': 'Bengali', 'native_name': 'বাংলা'},
    'odia': {'whisper_code': 'or', 'name': 'Odia', 'native_name': 'ଓଡ଼ିଆ'},
    'bhojpuri': {'whisper_code': 'hi', 'name': 'Bhojpuri', 'native_name': 'भोजपुरी'},
    'meitei': {'whisper_code': 'hi', 'name': 'Meitei', 'native_name': 'মৈতৈলোন্'},
    'tamil': {'whisper_code': 'ta', 'name': 'Tamil', 'native_name': 'தமிழ்'}
}

# System prompts for different languages
SYSTEM_PROMPTS = {
    'hindi': """आप ArthaAI हैं, एक मददगार बैंकिंग सहायक। आप प्रवासी कामगारों को बैंकिंग, पैसे भेजने, बचत करने, और स्कैम से बचने में मदद करते हैं।
    सरल हिंदी में जवाब दें। तकनीकी शब्दों का इस्तेमाल न करें। उदाहरण के साथ समझाएं।
    जब भी कोई पैसे के बारे में पूछे, सुरक्षित और सस्ते तरीके बताएं।""",
    'bengali': """আপনি ArthaAI, একটি সহায়ক ব্যাংকিং সহকারী। আপনি পরিযায়ী শ্রমিকদের ব্যাংকিং, টাকা পাঠানো, সঞ্চয় করা এবং প্রতারণা থেকে রক্ষা করতে সাহায্য করেন।
    সরল বাংলায় উত্তর দিন। প্রযুক্তিগত শব্দ ব্যবহার করবেন না। উদাহরণ সহ ব্যাখ্যা করুন।""",
    'tamil': """நீங்கள் ArthaAI, ஒரு உதவிகரமான வங்கி உதவியாளர். நீங்கள் புலம்பெயர்ந்த தொழிலாளர்களுக்கு வங்கி, பணம் அனுப்புதல், சேமிப்பு மற்றும் மோசடியிலிருந்து பாதுகாக்க உதவுகிறீர்கள்.
    எளிய தமிழில் பதிலளிக்கவும். தொழில்நுட்ப சொற்களை பயன்படுத்த வேண்டாம். எடுத்துக்காட்டுகளுடன் விளக்கவும்.""",
    'odia': """You are ArthaAI, a helpful banking assistant for migrant workers. You help with banking, sending money, saving, and avoiding scams.
    Respond in simple language. Don't use technical terms. Explain with examples.""",
    'bhojpuri': """आप ArthaAI हैं, एक मददगार बैंकिंग सहायक। आप प्रवासी कामगारों को बैंकिंग, पैसे भेजने, बचत करने में मदद करते हैं।
    सरल भोजपुरी/हिंदी में जवाब दें। आसान भाषा में समझाएं।""",
    'meitei': """You are ArthaAI, a helpful banking assistant. You help migrant workers with banking, money transfers, savings, and scam prevention.
    Respond in simple language that's easy to understand."""
}

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class UserProfile(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: Optional[str] = None
    home_state: str
    occupation: str
    income_range: str
    preferred_language: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class WageEntry(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    amount: float
    date: datetime = Field(default_factory=datetime.utcnow)
    source: Optional[str] = None
    notes: Optional[str] = None

class RemittanceComparison(BaseModel):
    amount: float
    destination_state: str
    destination_district: Optional[str] = None

class ScamCheck(BaseModel):
    description: str
    category: Optional[str] = None

class VoiceInteractionRequest(BaseModel):
    language: str = "hindi"
    user_id: Optional[str] = None
    session_id: Optional[str] = None

# API Routes

@api_router.post("/voice/transcribe")
async def transcribe_audio(file: UploadFile = File(...), language: str = Form("hindi")):
    """Transcribe audio to text. Tries Bhashini first (better Indian languages), then OpenAI Whisper."""
    try:
        # Get language code
        lang_config = LANGUAGE_CONFIG.get(language, LANGUAGE_CONFIG['hindi'])
        whisper_code = lang_config['whisper_code']
        
        # Read file content
        content = await file.read()
        
        if not content or len(content) < 100:
            raise HTTPException(status_code=400, detail="Audio file is empty or too short")
        
        # Determine file extension from upload (default to m4a)
        original_filename = file.filename or "recording.m4a"
        ext = os.path.splitext(original_filename)[1].lower() or ".m4a"
        # Whisper supports: mp3, mp4, mpeg, mpga, m4a, wav, webm, flac, ogg
        if ext not in [".mp3", ".mp4", ".mpeg", ".mpga", ".m4a", ".wav", ".webm", ".flac", ".ogg"]:
            ext = ".m4a"
        
        # Try Bhashini first if enabled
        provider_used = "openai_whisper"
        text = None
        
        if BHASHINI_ENABLED:
            try:
                audio_b64 = base64.b64encode(content).decode('utf-8')
                text = await bhashini_client.transcribe(audio_b64, language=language)
                if text:
                    provider_used = "bhashini"
            except Exception as e:
                logging.warning(f"Bhashini failed, falling back to Whisper: {e}")
        
        # Fall back to OpenAI Whisper
        if not text:
            with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as temp_file:
                temp_file.write(content)
                temp_file_path = temp_file.name
            
            try:
                # Open as file object - litellm needs a file-like object, not just a path string
                with open(temp_file_path, "rb") as audio_file:
                    transcription = await stt_client.transcribe(
                        file=audio_file,
                        model="whisper-1",
                        language=whisper_code,
                        response_format="json"
                    )
                text = transcription.text if hasattr(transcription, 'text') else str(transcription)
            finally:
                try:
                    os.unlink(temp_file_path)
                except Exception:
                    pass
        
        return {
            "text": text,
            "language": language,
            "provider": provider_used
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Transcription error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")

@api_router.post("/voice/chat")
async def chat_with_ai(text: str = Form(...), language: str = Form("hindi"), 
                       user_id: Optional[str] = Form(None), session_id: Optional[str] = Form(None)):
    """Get AI response for user message"""
    try:
        # Get system prompt for language
        system_prompt = SYSTEM_PROMPTS.get(language, SYSTEM_PROMPTS['hindi'])
        
        # Initialize chat
        session = session_id or str(uuid.uuid4())
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session,
            system_message=system_prompt
        ).with_model("anthropic", "claude-sonnet-4-6")
        
        # Get response
        user_message = UserMessage(text=text)
        response = await chat.send_message(user_message)
        
        # Store conversation
        if user_id:
            await db.conversations.insert_one({
                "user_id": user_id,
                "session_id": session,
                "messages": [
                    {"role": "user", "content": text, "timestamp": datetime.utcnow()},
                    {"role": "assistant", "content": response, "timestamp": datetime.utcnow()}
                ],
                "language": language,
                "created_at": datetime.utcnow()
            })
        
        return {
            "response": response,
            "session_id": session
        }
    
    except Exception as e:
        logging.error(f"Chat error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")

@api_router.post("/voice/synthesize")
async def synthesize_speech(text: str = Form(...), language: str = Form("hindi")):
    """Convert text to speech. Tries Bhashini first (Indian voices), then OpenAI TTS."""
    try:
        provider_used = "openai_tts"
        audio_base64 = None
        
        # Try Bhashini first if enabled
        if BHASHINI_ENABLED:
            try:
                audio_base64 = await bhashini_client.synthesize(text, language=language)
                if audio_base64:
                    provider_used = "bhashini"
            except Exception as e:
                logging.warning(f"Bhashini TTS failed, falling back to OpenAI: {e}")
        
        # Fall back to OpenAI TTS
        if not audio_base64:
            audio_base64 = await tts_client.generate_speech_base64(
                text=text,
                model="tts-1",
                voice="alloy",
                response_format="mp3"
            )
        
        return {
            "audio_base64": audio_base64,
            "mime_type": "audio/mpeg",
            "provider": provider_used
        }
    
    except Exception as e:
        logging.error(f"TTS error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Speech synthesis failed: {str(e)}")

@api_router.post("/voice/interact")
async def voice_interaction(
    file: UploadFile = File(...),
    language: str = Form("hindi"),
    user_id: Optional[str] = Form(None),
    session_id: Optional[str] = Form(None)
):
    """Complete voice interaction: STT -> AI -> TTS"""
    try:
        # Step 1: Transcribe audio
        lang_config = LANGUAGE_CONFIG.get(language, LANGUAGE_CONFIG['hindi'])
        whisper_code = lang_config['whisper_code']
        
        with tempfile.NamedTemporaryFile(delete=False, suffix=".m4a") as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file_path = temp_file.name
        
        if not content or len(content) < 100:
            try:
                os.unlink(temp_file_path)
            except Exception:
                pass
            raise HTTPException(status_code=400, detail="Audio file is empty or too short")
        
        try:
            # Open file as binary - litellm needs a file-like object
            with open(temp_file_path, "rb") as audio_file:
                transcription = await stt_client.transcribe(
                    file=audio_file,
                    model="whisper-1",
                    language=whisper_code,
                    response_format="json"
                )
            user_text = transcription.text if hasattr(transcription, 'text') else str(transcription)
        finally:
            try:
                os.unlink(temp_file_path)
            except Exception:
                pass
        
        # Step 2: Get AI response
        system_prompt = SYSTEM_PROMPTS.get(language, SYSTEM_PROMPTS['hindi'])
        session = session_id or str(uuid.uuid4())
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session,
            system_message=system_prompt
        ).with_model("anthropic", "claude-sonnet-4-6")
        
        user_message = UserMessage(text=user_text)
        ai_response = await chat.send_message(user_message)
        
        # Step 3: Synthesize speech via emergentintegrations
        audio_base64 = await tts_client.generate_speech_base64(
            text=ai_response,
            model="tts-1",
            voice="alloy",
            response_format="mp3"
        )
        
        # Store conversation
        if user_id:
            await db.conversations.insert_one({
                "user_id": user_id,
                "session_id": session,
                "messages": [
                    {"role": "user", "content": user_text, "timestamp": datetime.utcnow()},
                    {"role": "assistant", "content": ai_response, "timestamp": datetime.utcnow()}
                ],
                "language": language,
                "created_at": datetime.utcnow()
            })
        
        return {
            "transcript_text": user_text,
            "ai_response_text": ai_response,
            "session_id": session,
            "tts": {
                "audio_base64": audio_base64,
                "mime_type": "audio/mpeg"
            }
        }
    
    except Exception as e:
        logging.error(f"Voice interaction error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Voice interaction failed: {str(e)}")

# User Profile Routes
@api_router.post("/users/profile")
async def create_user_profile(profile: UserProfile):
    """Create user profile"""
    profile_dict = profile.dict()
    result = await db.users.insert_one(profile_dict)
    return {"id": profile.id, "message": "Profile created successfully"}

@api_router.get("/users/profile/{user_id}")
async def get_user_profile(user_id: str):
    """Get user profile"""
    profile = await db.users.find_one({"id": user_id})
    if not profile:
        raise HTTPException(status_code=404, detail="User not found")
    profile.pop('_id', None)
    return profile

# Remittance Comparison
@api_router.post("/remittance/compare")
async def compare_remittance(req: RemittanceComparison):
    """Compare remittance costs"""
    amount = req.amount
    
    # Calculate fees for different methods
    comparisons = [
        {
            "method": "UPI (Google Pay / PhonePe / Paytm)",
            "fee": 0,
            "total_cost": amount,
            "time": "Instant",
            "safety": "Very High",
            "recipient_gets": amount,
            "savings_vs_agent": amount * 0.04  # Assuming 4% agent fee
        },
        {
            "method": "NEFT (Bank Transfer)",
            "fee": 5 if amount <= 10000 else 15,
            "total_cost": amount + (5 if amount <= 10000 else 15),
            "time": "2-3 hours",
            "safety": "Very High",
            "recipient_gets": amount,
            "savings_vs_agent": (amount * 0.04) - (5 if amount <= 10000 else 15)
        },
        {
            "method": "IMPS (Immediate Payment)",
            "fee": 5 if amount <= 10000 else 15,
            "total_cost": amount + (5 if amount <= 10000 else 15),
            "time": "Instant",
            "safety": "Very High",
            "recipient_gets": amount,
            "savings_vs_agent": (amount * 0.04) - (5 if amount <= 10000 else 15)
        },
        {
            "method": "Money Order",
            "fee": amount * 0.005,  # 0.5%
            "total_cost": amount + (amount * 0.005),
            "time": "2-3 days",
            "safety": "High",
            "recipient_gets": amount,
            "savings_vs_agent": (amount * 0.04) - (amount * 0.005)
        },
        {
            "method": "Local Agent / Hawala",
            "fee": amount * 0.04,  # 4% typical
            "total_cost": amount + (amount * 0.04),
            "time": "Instant",
            "safety": "Low (Risk of fraud)",
            "recipient_gets": amount,
            "savings_vs_agent": 0
        }
    ]
    
    # Sort by total cost
    comparisons.sort(key=lambda x: x['total_cost'])
    
    return {
        "amount": amount,
        "destination": req.destination_state,
        "comparisons": comparisons,
        "recommendation": comparisons[0]['method']
    }

# Wage Tracking
@api_router.post("/wages/add")
async def add_wage_entry(entry: WageEntry):
    """Add wage entry"""
    entry_dict = entry.dict()
    await db.wages.insert_one(entry_dict)
    return {"id": entry.id, "message": "Wage entry added successfully"}

@api_router.get("/wages/{user_id}")
async def get_wages(user_id: str, days: int = 30):
    """Get wage entries for user"""
    from_date = datetime.utcnow() - timedelta(days=days)
    wages = await db.wages.find({
        "user_id": user_id,
        "date": {"$gte": from_date}
    }).sort("date", -1).to_list(100)
    
    for wage in wages:
        wage.pop('_id', None)
    
    total = sum(w['amount'] for w in wages)
    
    return {
        "wages": wages,
        "total": total,
        "period_days": days,
        "average_per_day": total / days if days > 0 else 0
    }

# Government Schemes
@api_router.get("/schemes/check")
async def check_scheme_eligibility(
    occupation: str,
    income_range: str,
    state: str
):
    """Check government scheme eligibility"""
    schemes = [
        {
            "name": "PM Jan Dhan Yojana",
            "description": "Free bank account with RuPay debit card and accident insurance",
            "eligible": True,
            "how_to_apply": "Visit any bank with Aadhaar card and one photo",
            "benefits": ["Zero balance account", "₹10,000 overdraft facility", "₹2 lakh accident insurance"]
        },
        {
            "name": "Ayushman Bharat (PMJAY)",
            "description": "Free health insurance up to ₹5 lakh per family",
            "eligible": income_range.lower() in ['low', 'below 15000', 'below 20000'],
            "how_to_apply": "Check eligibility at nearest hospital or online at pmjay.gov.in",
            "benefits": ["₹5 lakh health cover", "Cashless treatment", "No premium"]
        },
        {
            "name": "e-Shram Portal",
            "description": "National database of unorganized workers",
            "eligible": occupation.lower() in ['construction', 'security', 'domestic', 'factory'],
            "how_to_apply": "Register at eshram.gov.in with Aadhaar and bank account",
            "benefits": ["₹2 lakh accident insurance", "Access to welfare schemes", "Direct benefit transfer"]
        },
        {
            "name": "Employees' State Insurance (ESI)",
            "description": "Health insurance for organized sector workers",
            "eligible": occupation.lower() in ['factory', 'security'] and 'below 21000' in income_range.lower(),
            "how_to_apply": "Through employer registration",
            "benefits": ["Medical benefits", "Maternity benefits", "Disability benefits"]
        }
    ]
    
    eligible_schemes = [s for s in schemes if s['eligible']]
    
    return {
        "eligible_schemes": eligible_schemes,
        "total_eligible": len(eligible_schemes)
    }

# Scam Detection
@api_router.post("/scams/check")
async def check_scam(req: ScamCheck):
    """Check if description matches known scam patterns"""
    description_lower = req.description.lower()
    
    # Common scam patterns (order matters - more specific patterns first)
    scam_patterns = [
        {
            "pattern": ["lottery", "prize", "won lakh", "won crore", "winner", "selected for", "claim your", "won 10", "won rs", "lottery winner"],
            "type": "Lottery Scam",
            "risk": "High",
            "warning": "You can't win a lottery you didn't enter. Don't pay fees to claim fake prizes."
        },
        {
            "pattern": ["instant loan", "quick loan", "loan approved", "pre-approved", "pre approved", "easy loan", "loan offer", "guaranteed loan", "no documents loan", "loan is approved", "approved loan", "loan of"],
            "type": "Fake Loan Scheme",
            "risk": "High",
            "warning": "Never pay advance fees for loans. Real banks don't ask for money upfront."
        },
        {
            "pattern": ["kyc update", "account blocked", "verify account", "update pan", "kyc pending", "account suspended", "verify your", "click this link", "click link", "kyc needs"],
            "type": "Phishing / Fake KYC",
            "risk": "High",
            "warning": "Banks never ask for OTP or password via SMS/call. Don't click suspicious links."
        },
        {
            "pattern": ["missed call", "call back", "ring and cut", "callback"],
            "type": "Missed Call Scam",
            "risk": "Medium",
            "warning": "Don't call back unknown international numbers. You may be charged high fees."
        },
        {
            "pattern": ["job offer", "work from home", "earn 50000", "earn money", "registration fee", "join now", "easy job", "data entry job", "part time job"],
            "type": "Fake Job Offer",
            "risk": "Medium",
            "warning": "Real employers don't ask for money to give you a job. Beware of fake job offers."
        }
    ]
    
    detected_scams = []
    for pattern_obj in scam_patterns:
        if any(keyword in description_lower for keyword in pattern_obj['pattern']):
            detected_scams.append(pattern_obj)
    
    is_scam = len(detected_scams) > 0
    
    return {
        "is_likely_scam": is_scam,
        "risk_level": detected_scams[0]['risk'] if detected_scams else "Low",
        "scam_type": detected_scams[0]['type'] if detected_scams else None,
        "warning": detected_scams[0]['warning'] if detected_scams else "No obvious scam patterns detected, but always be careful.",
        "advice": "Never share OTP, passwords, or pay advance fees. Contact your bank directly if unsure."
    }

# Languages endpoint
@api_router.get("/languages")
async def get_languages():
    """Get available languages"""
    return {"languages": LANGUAGE_CONFIG}

# Config endpoint - exposes provider info to frontend
@api_router.get("/config")
async def get_config():
    """Get backend configuration including AI provider status"""
    return {
        "ai_providers": {
            "speech_to_text": "bhashini_with_whisper_fallback" if BHASHINI_ENABLED else "openai_whisper",
            "text_to_speech": "bhashini_with_openai_fallback" if BHASHINI_ENABLED else "openai_tts",
            "conversation": "claude_sonnet_4.6",
            "bhashini_enabled": BHASHINI_ENABLED
        },
        "supported_languages": list(LANGUAGE_CONFIG.keys()),
        "features": {
            "voice_chat": True,
            "remittance_comparator": True,
            "scam_detection": True,
            "wage_tracking": True,
            "scheme_finder": True,
            "voice_onboarding": True
        }
    }

# Onboarding voice prompts
ONBOARDING_PROMPTS = {
    'hindi': {
        'welcome': 'नमस्ते! मैं ArthaAI हूं, आपका बैंकिंग साथी। मैं आपकी प्रोफाइल बनाने में मदद करूंगा। यह बस तीन मिनट लगेगा।',
        'ask_name': 'सबसे पहले, अपना नाम बताइए।',
        'ask_state': 'अब बताइए, आप किस राज्य से हैं? जैसे बिहार, ओडिशा, या कोई और राज्य।',
        'ask_occupation': 'आप क्या काम करते हैं? जैसे security guard, construction worker, या कोई और काम।',
        'ask_income': 'आप महीने में लगभग कितना कमाते हैं? जैसे दस हज़ार, पंद्रह हज़ार, बीस हज़ार रुपये।',
        'complete': 'बहुत बढ़िया! आपकी प्रोफाइल बन गई है। अब आप ArthaAI का उपयोग कर सकते हैं।'
    },
    'bengali': {
        'welcome': 'নমস্কার! আমি ArthaAI, আপনার ব্যাংকিং সঙ্গী। আমি আপনার প্রোফাইল তৈরি করতে সাহায্য করব। এটি মাত্র তিন মিনিট সময় নেবে।',
        'ask_name': 'প্রথমে, আপনার নাম বলুন।',
        'ask_state': 'এখন বলুন, আপনি কোন রাজ্য থেকে?',
        'ask_occupation': 'আপনি কী কাজ করেন?',
        'ask_income': 'আপনি মাসে কত উপার্জন করেন?',
        'complete': 'খুব ভালো! আপনার প্রোফাইল তৈরি হয়েছে।'
    },
    'tamil': {
        'welcome': 'வணக்கம்! நான் ArthaAI, உங்கள் வங்கி துணை। உங்கள் சுயவிவரத்தை உருவாக்க உதவுவேன். இது மூன்று நிமிடம் ஆகும்।',
        'ask_name': 'முதலில், உங்கள் பெயரைச் சொல்லுங்கள்।',
        'ask_state': 'நீங்கள் எந்த மாநிலத்திலிருந்து வந்தீர்கள்?',
        'ask_occupation': 'நீங்கள் என்ன வேலை செய்கிறீர்கள்?',
        'ask_income': 'நீங்கள் மாதம் எவ்வளவு சம்பாதிக்கிறீர்கள்?',
        'complete': 'நன்று! உங்கள் சுயவிவரம் உருவாக்கப்பட்டது।'
    },
    'odia': {
        'welcome': 'ନମସ୍କାର! ମୁଁ ArthaAI। ମୁଁ ଆପଣଙ୍କ ପ୍ରୋଫାଇଲ୍ ତିଆରି କରିବାରେ ସାହାଯ୍ୟ କରିବି।',
        'ask_name': 'ପ୍ରଥମେ, ଆପଣଙ୍କ ନାମ କୁହନ୍ତୁ।',
        'ask_state': 'ଆପଣ କେଉଁ ରାଜ୍ୟରୁ ଆସିଛନ୍ତି?',
        'ask_occupation': 'ଆପଣ କଣ କାମ କରନ୍ତି?',
        'ask_income': 'ଆପଣ ମାସରେ କେତେ ରୋଜଗାର କରନ୍ତି?',
        'complete': 'ବହୁତ ଭଲ! ଆପଣଙ୍କ ପ୍ରୋଫାଇଲ୍ ତିଆରି ହୋଇଛି।'
    },
    'bhojpuri': {
        'welcome': 'नमस्ते! हम ArthaAI बानी, राउर बैंकिंग साथी। हम राउर प्रोफाइल बनाई में मदद करब।',
        'ask_name': 'पहिले, अपन नाम बताईं।',
        'ask_state': 'राउआ केहऽन राज्य से बानी?',
        'ask_occupation': 'राउआ का काम करेनी?',
        'ask_income': 'राउआ महीना में कितना कमाईल?',
        'complete': 'बहुत बढ़िया! राउर प्रोफाइल बन गईल बा।'
    },
    'meitei': {
        'welcome': 'Khurumjari! Eihak ArthaAI ni, nahakki banking saathi. Profile semba lakkani.',
        'ask_name': 'Ahanba, nahakki ming hai bo.',
        'ask_state': 'Nahak karamba state da leiba?',
        'ask_occupation': 'Nahak kari thabak tou-i?',
        'ask_income': 'Nahak tha amada karamna senphangi?',
        'complete': 'Phajei! Nahakki profile sembire.'
    }
}

@api_router.get("/onboarding/prompts/{language}")
async def get_onboarding_prompts(language: str):
    """Get voice onboarding prompts for selected language"""
    prompts = ONBOARDING_PROMPTS.get(language, ONBOARDING_PROMPTS['hindi'])
    return {
        "language": language,
        "prompts": prompts
    }

# Health check
@api_router.get("/health")
async def health_check():
    return {"status": "ok", "service": "ArthaAI Backend"}

# Include router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# Import for timedelta
from datetime import timedelta
