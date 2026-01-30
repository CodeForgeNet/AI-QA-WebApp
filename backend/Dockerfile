FROM python:3.13-slim

WORKDIR /app

# Install system dependencies (needed for some python packages + media processing)
RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Expose port 8000 (Local Dev)
EXPOSE 8000

# Command for Local Dev (Docker Compose)
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
