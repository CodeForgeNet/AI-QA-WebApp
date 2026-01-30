"""
Database Migration: Add Transcription Fields to Documents Table

Run this script to add the new columns for timestamp extraction:
    python migrations/add_transcription_fields.py
"""

import psycopg2
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/ai_qa_app")


def run_migration():
    """Add transcription fields to documents table."""
    
    # Parse database URL
    # Format: postgresql://user:password@host:port/dbname
    url = DATABASE_URL.replace("postgresql://", "")
    auth_part, host_part = url.split("@")
    user, password = auth_part.split(":")
    host_db = host_part.split("/")
    host_port = host_db[0].split(":")
    host = host_port[0]
    port = host_port[1] if len(host_port) > 1 else "5432"
    dbname = host_db[1]
    
    print(f"Connecting to database: {host}:{port}/{dbname}")
    
    try:
        conn = psycopg2.connect(
            host=host,
            port=port,
            user=user,
            password=password,
            dbname=dbname
        )
        cursor = conn.cursor()
        
        # Check if columns already exist
        cursor.execute("""
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'documents' AND column_name = 'transcript'
        """)
        
        if cursor.fetchone():
            print("Migration already applied - columns exist.")
            return
        
        print("Adding transcription columns to documents table...")
        
        # Add new columns
        migration_sql = """
        ALTER TABLE documents 
        ADD COLUMN IF NOT EXISTS transcript TEXT DEFAULT NULL;
        
        ALTER TABLE documents 
        ADD COLUMN IF NOT EXISTS timestamps JSON DEFAULT NULL;
        
        ALTER TABLE documents 
        ADD COLUMN IF NOT EXISTS formatted_timestamps TEXT DEFAULT NULL;
        
        ALTER TABLE documents 
        ADD COLUMN IF NOT EXISTS processing_status VARCHAR(50) DEFAULT 'pending';
        """
        
        cursor.execute(migration_sql)
        conn.commit()
        
        print("✅ Migration completed successfully!")
        print("   Added columns: transcript, timestamps, formatted_timestamps, processing_status")
        
    except psycopg2.Error as e:
        print(f"❌ Database error: {e}")
        raise
    finally:
        if 'conn' in locals():
            conn.close()


if __name__ == "__main__":
    run_migration()
