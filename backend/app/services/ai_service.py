import httpx
from app.core.config import settings

# OpenRouter Configuration
OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions"

# Primary and fallback models (in order of preference)
# These are verified free models from OpenRouter as of Jan 2026
OPENROUTER_MODELS = [
    "deepseek/deepseek-r1-0528:free",              # Primary: DeepSeek R1 - very capable
    "google/gemma-3n-e2b-it:free",                 # Fallback 1: Google Gemma 3
    "qwen/qwen3-coder:free",                       # Fallback 2: Qwen 3 Coder - good for reasoning
    "moonshotai/kimi-k2:free",                     # Fallback 3: Kimi K2
    "nvidia/nemotron-nano-9b-v2:free",             # Fallback 4: NVIDIA Nemotron
    "openai/gpt-oss-20b:free",                     # Fallback 5: OpenAI OSS model
]

OPENROUTER_MODEL = OPENROUTER_MODELS[0]  # Default model for backward compatibility


def generate_text(prompt: str, model_index: int = 0) -> str:
    """
    Generates text using OpenRouter API with fallback models.
    Will try multiple free models if the primary fails.
    """
    if not settings.OPENROUTER_API_KEY:
        return "Error: OPENROUTER_API_KEY not configured."
    
    # Try models in order until one works
    for i in range(model_index, len(OPENROUTER_MODELS)):
        current_model = OPENROUTER_MODELS[i]
        print(f"Trying model: {current_model}")
        
        try:
            headers = {
                "Authorization": f"Bearer {settings.OPENROUTER_API_KEY}",
                "Content-Type": "application/json",
                "HTTP-Referer": "http://localhost:3000",  # Required by OpenRouter
                "X-Title": "AI QA App"
            }
            
            payload = {
                "model": current_model,
                "messages": [
                    {"role": "user", "content": prompt}
                ],
                "max_tokens": 2048,
                "temperature": 0.7
            }
            
            with httpx.Client(timeout=60.0) as client:
                response = client.post(OPENROUTER_API_URL, json=payload, headers=headers)
                
                # Check for provider errors (404, 402, 503, etc.) and try fallback
                if response.status_code in [404, 402, 503, 502, 429]:
                    error_text = response.text
                    print(f"Model {current_model} unavailable ({response.status_code}): {error_text}")
                    continue  # Try next model
                
                response.raise_for_status()
                
                data = response.json()
                
                # Check for error in response body (some errors come with 200 status)
                if "error" in data:
                    print(f"Model {current_model} returned error: {data['error']}")
                    continue  # Try next model
                
                return data["choices"][0]["message"]["content"]
                
        except httpx.HTTPStatusError as e:
            print(f"OpenRouter HTTP Error with {current_model}: {e.response.status_code} - {e.response.text}")
            continue  # Try next model
        except Exception as e:
            print(f"OpenRouter Error with {current_model}: {e}")
            continue  # Try next model
    
    # All models failed
    return "Error: All AI models are currently unavailable. Please try again later."


async def generate_text_async(prompt: str, model_index: int = 0) -> str:
    """
    Async version for streaming/non-blocking calls with fallback models.
    """
    if not settings.OPENROUTER_API_KEY:
        return "Error: OPENROUTER_API_KEY not configured."
    
    # Try models in order until one works
    for i in range(model_index, len(OPENROUTER_MODELS)):
        current_model = OPENROUTER_MODELS[i]
        print(f"Async trying model: {current_model}")
        
        try:
            headers = {
                "Authorization": f"Bearer {settings.OPENROUTER_API_KEY}",
                "Content-Type": "application/json",
                "HTTP-Referer": "http://localhost:3000",
                "X-Title": "AI QA App"
            }
            
            payload = {
                "model": current_model,
                "messages": [
                    {"role": "user", "content": prompt}
                ],
                "max_tokens": 2048,
                "temperature": 0.7
            }
            
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(OPENROUTER_API_URL, json=payload, headers=headers)
                
                # Check for provider errors (404, 503, etc.) and try fallback
                if response.status_code in [404, 402, 503, 502, 429]:
                    error_text = response.text
                    print(f"Model {current_model} unavailable ({response.status_code}): {error_text}")
                    continue  # Try next model
                
                response.raise_for_status()
                
                data = response.json()
                
                # Check for error in response body
                if "error" in data:
                    print(f"Model {current_model} returned error: {data['error']}")
                    continue  # Try next model
                
                return data["choices"][0]["message"]["content"]
                
        except httpx.HTTPStatusError as e:
            print(f"OpenRouter HTTP Error with {current_model}: {e.response.status_code} - {e.response.text}")
            continue  # Try next model
        except Exception as e:
            print(f"OpenRouter Error with {current_model}: {e}")
            continue  # Try next model
    
    # All models failed
    return "Error: All AI models are currently unavailable. Please try again later."


async def generate_text_stream_async(prompt: str, model_index: int = 0):
    """
    Generator that yields text chunks for streaming responses.
    """
    if not settings.OPENROUTER_API_KEY:
        yield "Error: OPENROUTER_API_KEY not configured."
        return
    
    # Try models in order until one works
    for i in range(model_index, len(OPENROUTER_MODELS)):
        current_model = OPENROUTER_MODELS[i]
        print(f"Stream trying model: {current_model}")
        
        try:
            headers = {
                "Authorization": f"Bearer {settings.OPENROUTER_API_KEY}",
                "Content-Type": "application/json",
                "HTTP-Referer": "http://localhost:3000",
                "X-Title": "AI QA App"
            }
            
            payload = {
                "model": current_model,
                "messages": [
                    {"role": "user", "content": prompt}
                ],
                "max_tokens": 2048,
                "temperature": 0.7,
                "stream": True  # Enable streaming
            }
            
            async with httpx.AsyncClient(timeout=60.0) as client:
                async with client.stream("POST", OPENROUTER_API_URL, json=payload, headers=headers) as response:
                    
                    if response.status_code != 200:
                        error_text = await response.aread()
                        print(f"Model {current_model} unavailable ({response.status_code}): {error_text}")
                        continue
                    
                    async for line in response.aiter_lines():
                        if line.startswith("data: "):
                            data_str = line[6:]
                            if data_str.strip() == "[DONE]":
                                break
                            
                            try:
                                import json
                                json_data = json.loads(data_str)
                                content = json_data["choices"][0]["delta"].get("content", "")
                                if content:
                                    yield content
                            except Exception:
                                pass
                    return  # Success, exit function
                
        except Exception as e:
            print(f"OpenRouter Stream Error with {current_model}: {e}")
            continue
            
    yield "Error: All AI models are currently unavailable."


def transcribe_audio(file_path: str) -> str:
    """
    Placeholder for audio transcription.
    OpenRouter doesn't support audio directly - would need Whisper API or similar.
    """
    # TODO: Implement with Whisper API or Groq's Whisper endpoint
    return "Transcription Simulation: [00:00] Hello World"
