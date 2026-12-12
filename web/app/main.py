from fastapi import FastAPI, Request, UploadFile, Form, HTTPException, Header
from fastapi.templating import Jinja2Templates
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from typing import Optional
import httpx
import os
from dotenv import load_dotenv
import json

# Load environment variables
load_dotenv()

# Get API configuration from environment variables
API_BASE_URL = os.getenv("API_BASE_URL")
API_JWT_TOKEN = os.getenv("API_JWT_TOKEN")

if not API_BASE_URL or not API_JWT_TOKEN:
    raise ValueError("API_BASE_URL and API_JWT_TOKEN must be set in environment variables")

# Create FastAPI app instance
app = FastAPI()

# Get the base directory
BASE_DIR = Path(__file__).resolve().parent

# Configure templates directory
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))

# Mount static files directory
app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")

@app.get("/")
async def index(request: Request):
    return templates.TemplateResponse(
        "index.html",
        {"request": request}
    )

@app.post("/api/audio/cart/enrich")
async def proxy_audio_enrich(
    audio: UploadFile,
    pincode: str = Form(...),
):
    # Debug logging
    print(f"Attempting to call API: {API_BASE_URL}/audio/cart/enrich")
    
    async with httpx.AsyncClient() as client:
        try:
            # Read the audio file content
            audio_content = await audio.read()
            
            # Prepare the form data
            files = {'audio': (audio.filename, audio_content, audio.content_type)}
            data = {'pincode': pincode}
            
            # Debug the full URL and request details
            full_url = f"{API_BASE_URL}/audio/cart/enrich"
            print(f"Full URL: {full_url}")
            print(f"Request data: {data}")
            
            # Forward the request
            response = await client.post(
                full_url,
                files=files,
                data=data,
                headers={
                    'Authorization': API_JWT_TOKEN
                },
                timeout=30.0
            )
            
            # Debug response
            print(f"Response status: {response.status_code}")
            print(f"Response headers: {response.headers}")
            
            # Check if response is successful and contains content
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"API request failed with status code: {response.status_code}"
                )
            
            try:
                return response.json()
            except json.JSONDecodeError:
                # If response cannot be parsed as JSON, return error
                raise HTTPException(
                    status_code=502,
                    detail="Invalid JSON response from API"
                )
            
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="Request timeout")
        except httpx.HTTPError as e:
            raise HTTPException(status_code=502, detail=f"API request failed: {str(e)}")

@app.get("/api/cart/enrich/{task_id}")
async def proxy_task_status(task_id: str):
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(
                f"{API_BASE_URL}/cart/enrich/{task_id}",
                headers={
                    'Authorization': API_JWT_TOKEN
                },
                timeout=10.0
            )
            
            # Check if response is successful and contains content
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"API request failed with status code: {response.status_code}"
                )
            
            try:
                return response.json()
            except json.JSONDecodeError:
                raise HTTPException(
                    status_code=502,
                    detail="Invalid JSON response from API"
                )
            
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="Request timeout")
        except httpx.HTTPError as e:
            raise HTTPException(status_code=502, detail=f"API request failed: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
