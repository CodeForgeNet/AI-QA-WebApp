"""
Transcription Service using Groq Whisper
Extracts timestamps and detects topics from audio/video files
"""

import httpx
import tempfile
import os
import subprocess
from typing import List, Dict, Optional, Tuple
from groq import Groq
import re
from app.core.config import settings

# Groq client for Whisper transcription
_groq_client = None


def compress_audio(input_path: str) -> Optional[str]:
    """
    Compress audio/video file for Groq Whisper API (max 25MB).
    Uses multiple strategies:
    1. Try to extract audio only from video (reduces size significantly)
    2. Compress to low bitrate mono AAC
    3. If still too large, returns None (caller should handle)
    
    Returns path to compressed file or None if failed.
    """
    MAX_SIZE_BYTES = 24 * 1024 * 1024  # 24MB to be safe (limit is 25MB)
    
    try:
        # Create temp file for output
        temp_output = tempfile.NamedTemporaryFile(delete=False, suffix=".mp3")
        output_path = temp_output.name
        temp_output.close()
        
        # Strategy 1: Try ffmpeg first (best quality and compatibility)
        ffmpeg_available = subprocess.run(
            ["which", "ffmpeg"], capture_output=True
        ).returncode == 0
        
        if ffmpeg_available:
            # FFmpeg: Extract audio, convert to mono MP3 at 32kbps (very small, good for speech)
            cmd = [
                "ffmpeg", "-y",
                "-i", input_path,
                "-vn",  # No video
                "-acodec", "libmp3lame",
                "-ac", "1",  # Mono
                "-ar", "16000",  # 16kHz sample rate (Whisper optimal)
                "-b:a", "32k",  # 32kbps bitrate
                output_path
            ]
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
            
            if result.returncode == 0 and os.path.exists(output_path):
                new_size = os.path.getsize(output_path)
                print(f"FFmpeg compressed: {os.path.getsize(input_path)/1024/1024:.2f}MB -> {new_size/1024/1024:.2f}MB")
                
                if new_size <= MAX_SIZE_BYTES:
                    return output_path
                else:
                    print(f"Still too large ({new_size/1024/1024:.2f}MB), trying lower quality...")
                    # Try even lower quality
                    os.unlink(output_path)
                    cmd[cmd.index("32k")] = "16k"  # 16kbps
                    result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
                    if result.returncode == 0:
                        new_size = os.path.getsize(output_path)
                        print(f"FFmpeg ultra-compressed: {new_size/1024/1024:.2f}MB")
                        if new_size <= MAX_SIZE_BYTES:
                            return output_path
        
        # Strategy 2: Try afconvert (macOS) if ffmpeg failed
        if os.path.exists(output_path):
            os.unlink(output_path)
        
        # Change extension for AAC
        output_path = output_path.replace('.mp3', '.m4a')
        
        # First, extract audio using afconvert (works with some formats)
        cmd = [
            "afconvert",
            "-d", "aac",
            "-f", "m4af",
            "-b", "16000",  # Very low bitrate
            "-c", "1",  # Mono
            input_path,
            output_path
        ]
        
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
        
        if result.returncode == 0 and os.path.exists(output_path):
            new_size = os.path.getsize(output_path)
            print(f"afconvert compressed: {os.path.getsize(input_path)/1024/1024:.2f}MB -> {new_size/1024/1024:.2f}MB")
            
            if new_size <= MAX_SIZE_BYTES:
                return output_path
            else:
                print(f"Compressed file still too large: {new_size/1024/1024:.2f}MB")
                os.unlink(output_path)
                return None
        else:
            print(f"afconvert failed: {result.stderr}")
            if os.path.exists(output_path):
                os.unlink(output_path)
            return None
            
    except subprocess.TimeoutExpired:
        print("Compression timed out after 5 minutes")
        if 'output_path' in locals() and os.path.exists(output_path):
            os.unlink(output_path)
        return None
    except Exception as e:
        print(f"Compression error: {e}")
        if 'output_path' in locals() and os.path.exists(output_path):
            os.unlink(output_path)
        return None


def get_groq_client() -> Optional[Groq]:
    """Lazy load Groq client."""
    global _groq_client
    if _groq_client is None and settings.GROQ_API_KEY:
        _groq_client = Groq(api_key=settings.GROQ_API_KEY)
    return _groq_client


def format_timestamp(seconds: float) -> str:
    """Convert seconds to [HH:MM:SS] format."""
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    return f"[{hours:02d}:{minutes:02d}:{secs:02d}]"


async def download_file_from_url(url: str) -> Optional[str]:
    """Download file from URL (Cloudinary) to temp file for processing."""
    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.get(url)
            response.raise_for_status()
            
            # Determine extension from URL or content type
            ext = ".mp3"  # Default
            if ".mp4" in url:
                ext = ".mp4"
            elif ".wav" in url:
                ext = ".wav"
            elif ".m4a" in url:
                ext = ".m4a"
            elif ".webm" in url:
                ext = ".webm"
            
            # Save to temp file
            temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=ext)
            temp_file.write(response.content)
            temp_file.close()
            return temp_file.name
    except Exception as e:
        print(f"Error downloading file: {e}")
        return None


def transcribe_with_groq(file_path: str) -> Tuple[str, List[Dict]]:
    """
    Transcribe audio/video file using Groq Whisper.
    
    Returns:
        Tuple[str, List[Dict]]: (full_transcript, segments)
        segments = [{"start": 0.0, "end": 5.0, "text": "Hello world"}]
    """
    client = get_groq_client()
    if not client:
        return "Error: GROQ_API_KEY not configured.", []
    
    transcription = None
    try:
        # Check file size (Groq/OpenAI limit is ~25MB)
        file_to_upload = file_path
        compressed_file = None
        MAX_SIZE_BYTES = 25 * 1024 * 1024  # 25MB
        
        try:
            file_size = os.path.getsize(file_path)
            if file_size > MAX_SIZE_BYTES:
                print(f"File size ({file_size/1024/1024:.2f}MB) exceeds limit. Compressing...")
                compressed_file = compress_audio(file_path)
                if compressed_file:
                    file_to_upload = compressed_file
        except Exception as e:
            print(f"Pre-processing warning: {e}")

        try:
            with open(file_to_upload, "rb") as audio_file:
                # Use Whisper large-v3-turbo for fast transcription with timestamps
                transcription = client.audio.transcriptions.create(
                    file=(os.path.basename(file_to_upload), audio_file),
                    model="whisper-large-v3-turbo",
                    response_format="verbose_json",
                )
        finally:
            # Clean up compressed file if created
            if compressed_file and os.path.exists(compressed_file):
                try:
                    os.unlink(compressed_file)
                except Exception:
                    pass
            
        # Extract segments with timestamps
        segments = []
        
        # Handle response based on format
        if transcription and hasattr(transcription, 'segments') and transcription.segments:
            for seg in transcription.segments:
                # Segments can be dict or object depending on SDK version
                if isinstance(seg, dict):
                    segments.append({
                        "start": seg.get("start", 0),
                        "end": seg.get("end", 0),
                        "text": seg.get("text", "").strip()
                    })
                else:
                    segments.append({
                        "start": getattr(seg, "start", 0),
                        "end": getattr(seg, "end", 0),
                        "text": getattr(seg, "text", "").strip()
                    })
        
        full_text = ""
        if transcription:
             full_text = transcription.text if hasattr(transcription, 'text') else ""
        
        return full_text, segments
            
    except Exception as e:
        print(f"Groq Transcription Error: {e}")
        return f"Error transcribing audio: {str(e)}", []


def detect_topics_with_ai(transcript: str, segments: List[Dict]) -> List[Dict]:
    """
    Use OpenRouter AI to detect topics from transcript segments.
    
    Returns:
        List[Dict]: [{"timestamp": "[00:00:00]", "topic": "Introduction"}]
    """
    if not transcript or not segments:
        return []
    
    if not settings.OPENROUTER_API_KEY:
        # Fallback: return segments without topic detection
        return [
            {"timestamp": format_timestamp(seg["start"]), "topic": seg["text"][:50] + "..."}
            for seg in segments[:10]  # Limit to first 10
        ]
    
    try:
        # Build context from segments
        # Limit total context to avoid token limits if necessary, though 3 min is fine
        # We'll take the whole transcript.
        segment_context = "\n".join([
            f"{format_timestamp(seg['start'])} - {format_timestamp(seg['end'])}: {seg['text']}"
            for seg in segments
        ])
        
        prompt = f"""You are an advanced video content analyzer. Your task is to analyze the following transcript of a video and extract the key topics discussed throughout the ENTIRE duration.

Instructions:
1. Read the WHOLE transcript from start to finish.
2. Identify the main topics or chapter markers.
3. For a 3-minute video, you should find 3-5 distinct topics.
4. If the video discusses one main thing, break it down into sub-steps or logical parts.
5. Provide the timestamp where each new topic begins.
6. Topic names should be short and descriptive (3-6 words).
7. Format EXACTLY as: [HH:MM:SS] Topic Name
8. Ensure you cover the beginning, middle, and end of the video.

Transcript:
{segment_context}

Output only the timestamp and topic pairs:"""

        headers = {
            "Authorization": f"Bearer {settings.OPENROUTER_API_KEY}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:3000",
            "X-Title": "AI QA App - Topic Detection"
        }
        
        # Models to try in order of preference (same as ai_service.py)
        # These are verified free models from OpenRouter as of Jan 2026
        OPENROUTER_MODELS = [
            "deepseek/deepseek-r1-0528:free",
            "google/gemma-3n-e2b-it:free",
            "qwen/qwen3-coder:free",
            "moonshotai/kimi-k2:free",
            "nvidia/nemotron-nano-9b-v2:free",
            "openai/gpt-oss-20b:free",
        ]
        
        for current_model in OPENROUTER_MODELS:
            print(f"Topic detection trying model: {current_model}")
            
            try:
                payload = {
                    "model": current_model,
                    "messages": [{"role": "user", "content": prompt}],
                    "max_tokens": 4096,
                    "temperature": 0.3
                }
                
                with httpx.Client(timeout=120.0) as client:
                    response = client.post(
                        "https://openrouter.ai/api/v1/chat/completions",
                        json=payload,
                        headers=headers
                    )
                    
                    # Check for provider errors and try fallback
                    if response.status_code in [404, 402, 503, 502, 429]:
                        print(f"Model {current_model} unavailable ({response.status_code})")
                        continue
                    
                    response.raise_for_status()
                    
                    data = response.json()
                    
                    # Check for error in response body
                    if "error" in data:
                        print(f"Model {current_model} returned error: {data['error']}")
                        continue
                    
                    if "choices" not in data or not data["choices"]:
                        raise ValueError("Invalid response from AI provider")
                        
                    ai_response = data["choices"][0]["message"]["content"]
                    print(f"DEBUG: AI Topic Response: {ai_response}")
                    
                    # Parse AI response into structured format
                    topics = parse_topic_response(ai_response)
                    
                    # Fallback if AI returned empty topics but success
                    if not topics:
                        print("DEBUG: AI returned success but no valid topics parsed.")
                        if segments:
                             return [{"timestamp": "[00:00:00]", "topic": "General Content (Topic Detection Parse Failed)"}]
                        return []
                        
                    return topics
                    
            except Exception as model_error:
                print(f"Model {current_model} failed: {model_error}")
                continue
        
        # All models failed
        print("Topic Detection: All models failed")
        return [{"timestamp": "[00:00:00]", "topic": "Full Video Content (All AI Models Unavailable)"}]
            
    except Exception as e:
        print(f"Topic Detection Error: {e}")
        # Fallback: Return a single topic for the whole video ensuring no "fake" topics
        return [{"timestamp": "[00:00:00]", "topic": "Full Video Content (Topic Detection Failed)"}]




def parse_topic_response(response: str) -> List[Dict]:
    """
    Parse AI response into structured topic list.
    Robustly handles various timestamp formats:
    - [00:00:00] Topic
    - 00:00:00 - Topic
    - **[00:00:00]** Topic
    """
    topics = []
    lines = response.strip().split("\n")
    
    # Regex for HH:MM:SS or MM:SS
    # Matches: [00:00], (00:00:00), 00:00, etc.
    timestamp_pattern = re.compile(r'[\[\(]?(\d{1,2}:\d{2}(?::\d{2})?)[\]\)]?')
    
    for line in lines:
        line = line.strip()
        if not line:
            continue
            
        match = timestamp_pattern.search(line)
        if match:

            clean_ts = match.group(1)      # Just the time numbers
            
            # Format nicely as [HH:MM:SS] if not already
            if clean_ts.count(':') == 1:
                clean_ts = "00:" + clean_ts
            formatted_ts = f"[{clean_ts.zfill(8)}]"
            
            # Extract topic text (everything after the timestamp match)
            # Find where the match ends in the line
            match_end = match.end()
            topic_text = line[match_end:].strip()
            
            # Cleanup separators
            topic_text = re.sub(r'^[:\-\s]+', '', topic_text)
            
            if topic_text:
                topics.append({
                    "timestamp": formatted_ts,
                    "topic": topic_text
                })
    
    return topics


async def process_media_file(file_path_or_url: str, doc_id: int) -> Dict:
    """
    Main function to process audio/video file.
    
    1. Download if URL (Cloudinary)
    2. Transcribe with Groq Whisper
    3. Detect topics with AI
    4. Return structured result
    
    Returns:
        Dict: {
            "transcript": "full text...",
            "segments": [...],
            "topics": [{"timestamp": "[00:00:00]", "topic": "..."}],
            "formatted_timestamps": "[00:00:00] Topic 1\n[00:01:30] Topic 2..."
        }
    """
    temp_file = None
    
    try:
        # Step 1: Get file path (download if URL)
        if file_path_or_url.startswith("http"):
            temp_file = await download_file_from_url(file_path_or_url)
            if not temp_file:
                return {"error": "Failed to download file from cloud storage"}
            file_path = temp_file
        else:
            file_path = file_path_or_url
        
        # Step 2: Transcribe with Groq Whisper
        transcript, segments = transcribe_with_groq(file_path)
        
        if transcript.startswith("Error"):
            return {"error": transcript}
        
        # Step 3: Detect topics with AI
        topics = detect_topics_with_ai(transcript, segments)
        
        # Step 4: Format output
        formatted_timestamps = "\n".join([
            f"{t['timestamp']} {t['topic']}" for t in topics
        ])
        
        return {
            "doc_id": doc_id,
            "transcript": transcript,
            "segments": segments,
            "topics": topics,
            "formatted_timestamps": formatted_timestamps,
            "status": "completed"
        }
        
    except Exception as e:
        print(f"Media Processing Error: {e}")
        return {"error": str(e), "status": "failed"}
        
    finally:
        # Cleanup temp file
        if temp_file and os.path.exists(temp_file):
            try:
                os.unlink(temp_file)
            except Exception:
                pass


def process_media_file_sync(file_path_or_url: str, doc_id: int) -> Dict:
    """
    Synchronous wrapper for background task processing.
    """
    import asyncio
    
    try:
        loop = asyncio.get_event_loop()
    except RuntimeError:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
    
    return loop.run_until_complete(process_media_file(file_path_or_url, doc_id))
