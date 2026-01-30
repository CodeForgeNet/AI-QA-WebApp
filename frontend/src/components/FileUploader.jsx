import { useState } from 'react';
import client from '../api/client';

const FileUploader = ({ onUploadSuccess }) => {
    const [uploading, setUploading] = useState(false);

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            await client.post('/upload/', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });
            alert('Upload Successful');
            if (onUploadSuccess) onUploadSuccess();
        } catch (error) {
            console.error('Upload failed', error);
            alert('Upload Failed');
        } finally {
            setUploading(false);
            e.target.value = null; // Reset input
        }
    };

    return (
        <div className="p-4 border-2 border-dashed border-gray-300 rounded-lg text-center">
            <label className="cursor-pointer">
                <span className="text-blue-500 hover:text-blue-700 font-semibold">
                    {uploading ? 'Uploading...' : 'Click to Upload PDF/Audio/Video'}
                </span>
                <input 
                    type="file" 
                    className="hidden" 
                    onChange={handleFileChange} 
                    disabled={uploading}
                    accept=".pdf,audio/*,video/*"
                />
            </label>
        </div>
    );
};
export default FileUploader;
