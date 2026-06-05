"""
Bhashini API integration for Indian language Speech-to-Text and Text-to-Speech.
Bhashini is India's government AI platform with better support for Indian languages and dialects.

To use Bhashini:
1. Register at https://bhashini.gov.in/ulca/user/register
2. Get your User ID and API Key (Inference API Key)
3. Add to /app/backend/.env:
   BHASHINI_USER_ID=your-user-id
   BHASHINI_API_KEY=your-api-key

When Bhashini credentials are not set, the system automatically falls back to OpenAI Whisper.
"""
import os
import base64
import logging
import httpx
from typing import Optional, Dict, Any

logger = logging.getLogger(__name__)

# Bhashini API endpoints
BHASHINI_PIPELINE_URL = "https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline"
BHASHINI_INFERENCE_URL = "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"

# Language codes for Bhashini (ISO 639-1)
BHASHINI_LANGUAGE_CODES = {
    'hindi': 'hi',
    'bengali': 'bn',
    'odia': 'or',
    'tamil': 'ta',
    'telugu': 'te',
    'marathi': 'mr',
    'gujarati': 'gu',
    'kannada': 'kn',
    'malayalam': 'ml',
    'punjabi': 'pa',
    'assamese': 'as',
    'urdu': 'ur',
    'bhojpuri': 'hi',  # Bhashini may have dedicated bhojpuri pipeline
    'meitei': 'mni',
    'english': 'en',
}


class BhashiniClient:
    """Client for Bhashini Speech-to-Text and Text-to-Speech APIs."""

    def __init__(self, user_id: str, api_key: str):
        self.user_id = user_id
        self.api_key = api_key
        self.enabled = bool(user_id and api_key)

    async def transcribe(
        self,
        audio_base64: str,
        language: str = 'hindi'
    ) -> Optional[str]:
        """
        Transcribe audio using Bhashini ASR pipeline.
        Returns transcribed text or None if failed.
        """
        if not self.enabled:
            return None

        lang_code = BHASHINI_LANGUAGE_CODES.get(language, 'hi')

        try:
            # Build pipeline request
            payload = {
                "pipelineTasks": [
                    {
                        "taskType": "asr",
                        "config": {
                            "language": {"sourceLanguage": lang_code},
                            "serviceId": "",
                            "audioFormat": "wav",
                            "samplingRate": 16000
                        }
                    }
                ],
                "inputData": {
                    "audio": [{"audioContent": audio_base64}]
                }
            }

            headers = {
                "userID": self.user_id,
                "ulcaApiKey": self.api_key,
                "Authorization": self.api_key,
                "Content-Type": "application/json"
            }

            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    BHASHINI_INFERENCE_URL,
                    json=payload,
                    headers=headers
                )

                if response.status_code != 200:
                    logger.warning(f"Bhashini ASR failed: {response.status_code} - {response.text[:200]}")
                    return None

                data = response.json()
                # Extract transcript from response
                pipeline_response = data.get("pipelineResponse", [])
                if pipeline_response and len(pipeline_response) > 0:
                    output = pipeline_response[0].get("output", [])
                    if output and len(output) > 0:
                        return output[0].get("source", "")

                return None

        except Exception as e:
            logger.warning(f"Bhashini ASR error: {str(e)}")
            return None

    async def synthesize(
        self,
        text: str,
        language: str = 'hindi',
        gender: str = 'female'
    ) -> Optional[str]:
        """
        Convert text to speech using Bhashini TTS.
        Returns base64 audio or None if failed.
        """
        if not self.enabled:
            return None

        lang_code = BHASHINI_LANGUAGE_CODES.get(language, 'hi')

        try:
            payload = {
                "pipelineTasks": [
                    {
                        "taskType": "tts",
                        "config": {
                            "language": {"sourceLanguage": lang_code},
                            "serviceId": "",
                            "gender": gender,
                            "samplingRate": 22050
                        }
                    }
                ],
                "inputData": {
                    "input": [{"source": text}]
                }
            }

            headers = {
                "userID": self.user_id,
                "ulcaApiKey": self.api_key,
                "Authorization": self.api_key,
                "Content-Type": "application/json"
            }

            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    BHASHINI_INFERENCE_URL,
                    json=payload,
                    headers=headers
                )

                if response.status_code != 200:
                    logger.warning(f"Bhashini TTS failed: {response.status_code} - {response.text[:200]}")
                    return None

                data = response.json()
                pipeline_response = data.get("pipelineResponse", [])
                if pipeline_response and len(pipeline_response) > 0:
                    audio_list = pipeline_response[0].get("audio", [])
                    if audio_list and len(audio_list) > 0:
                        return audio_list[0].get("audioContent", "")

                return None

        except Exception as e:
            logger.warning(f"Bhashini TTS error: {str(e)}")
            return None
