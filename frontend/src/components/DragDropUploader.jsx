import { useState, useRef } from 'react';
import { Upload, FileText, Video, Music, X, CheckCircle, Loader2 } from 'lucide-react';
import client from '../api/client';

/**
 * Premium Drag & Drop File Uploader
 * Features: visual feedback, progress bar, file preview, animated states
 */
const DragDropUploader = ({ onUploadSuccess }) => {
    const [isDragging, setIsDragging] = useState(false);
    const [uploadState, setUploadState] = useState('idle'); // idle | uploading | success | error
    const [progress, setProgress] = useState(0);
    const [selectedFile, setSelectedFile] = useState(null);
    const [errorMessage, setErrorMessage] = useState('');
    const fileInputRef = useRef(null);

    const ACCEPTED_TYPES = {
        'application/pdf': { icon: FileText, label: 'PDF Document', color: 'text-red-500' },
        'video/mp4': { icon: Video, label: 'Video File', color: 'text-purple-500' },
        'video/webm': { icon: Video, label: 'Video File', color: 'text-purple-500' },
        'video/quicktime': { icon: Video, label: 'Video File', color: 'text-purple-500' },
        'audio/mpeg': { icon: Music, label: 'Audio File', color: 'text-emerald-500' },
        'audio/wav': { icon: Music, label: 'Audio File', color: 'text-emerald-500' },
        'audio/mp3': { icon: Music, label: 'Audio File', color: 'text-emerald-500' },
    };

    const getFileInfo = (file) => {
        const type = ACCEPTED_TYPES[file.type];
        if (type) return type;
        if (file.type.startsWith('video/')) return { icon: Video, label: 'Video File', color: 'text-purple-500' };
        if (file.type.startsWith('audio/')) return { icon: Music, label: 'Audio File', color: 'text-emerald-500' };
        return { icon: FileText, label: 'Document', color: 'text-gray-500' };
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (file) handleFile(file);
    };

    const handleFile = async (file) => {
        setSelectedFile(file);
        setUploadState('uploading');
        setProgress(0);
        setErrorMessage('');

        const formData = new FormData();
        formData.append('file', file);

        try {
            await client.post('/upload/', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                onUploadProgress: (progressEvent) => {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    setProgress(percentCompleted);
                },
            });
            
            setUploadState('success');
            setTimeout(() => {
                setUploadState('idle');
                setSelectedFile(null);
                setProgress(0);
                if (onUploadSuccess) onUploadSuccess();
            }, 2000);
        } catch (error) {
            console.error('Upload failed', error);
            setUploadState('error');
            setErrorMessage(error.response?.data?.detail || 'Upload failed. Please try again.');
        }
    };

    const resetUpload = () => {
        setUploadState('idle');
        setSelectedFile(null);
        setProgress(0);
        setErrorMessage('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const formatSize = (bytes) => {
        if (!bytes) return '';
        const kb = bytes / 1024;
        if (kb < 1024) return `${kb.toFixed(1)} KB`;
        return `${(kb / 1024).toFixed(1)} MB`;
    };

    return (
        <div className="w-full">
            {/* Dropzone */}
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => uploadState === 'idle' && fileInputRef.current?.click()}
                className={`
                    relative p-8 rounded-2xl border-2 border-dashed transition-all duration-300 cursor-pointer
                    ${isDragging 
                        ? 'border-blue-500 bg-blue-50/50 scale-[1.02]' 
                        : uploadState === 'error'
                        ? 'border-red-300 bg-red-50/30'
                        : uploadState === 'success'
                        ? 'border-emerald-300 bg-emerald-50/30'
                        : 'border-gray-200 bg-gray-50/50 hover:border-gray-300 hover:bg-gray-50'}
                `}
            >
                <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept=".pdf,audio/*,video/*"
                    onChange={handleFileSelect}
                    disabled={uploadState !== 'idle'}
                />

                {/* Idle State */}
                {uploadState === 'idle' && !selectedFile && (
                    <div className="text-center">
                        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center mb-4 shadow-lg shadow-blue-500/20">
                            <Upload className="w-8 h-8 text-white" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-1">
                            Drop your files here
                        </h3>
                        <p className="text-sm text-gray-500 mb-4">
                            or <span className="text-blue-500 font-medium">browse</span> to upload
                        </p>
                        <div className="flex items-center justify-center gap-4 text-xs text-gray-400">
                            <span className="flex items-center gap-1">
                                <FileText className="w-3.5 h-3.5" /> PDF
                            </span>
                            <span className="flex items-center gap-1">
                                <Video className="w-3.5 h-3.5" /> Video
                            </span>
                            <span className="flex items-center gap-1">
                                <Music className="w-3.5 h-3.5" /> Audio
                            </span>
                        </div>
                    </div>
                )}

                {/* Uploading State */}
                {uploadState === 'uploading' && selectedFile && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-4">
                            {(() => {
                                const { icon: FileIcon, color } = getFileInfo(selectedFile);
                                return (
                                    <div className={`p-3 rounded-xl bg-gray-100 ${color}`}>
                                        <FileIcon className="w-6 h-6" />
                                    </div>
                                );
                            })()}
                            <div className="flex-1 min-w-0">
                                <p className="font-medium text-gray-800 truncate">{selectedFile.name}</p>
                                <p className="text-xs text-gray-500">{formatSize(selectedFile.size)}</p>
                            </div>
                            <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
                        </div>
                        
                        {/* Progress Bar */}
                        <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                            <div 
                                className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-300"
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                        <p className="text-xs text-center text-gray-500">Uploading... {progress}%</p>
                    </div>
                )}

                {/* Success State */}
                {uploadState === 'success' && (
                    <div className="text-center">
                        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center mb-4 shadow-lg shadow-emerald-500/20">
                            <CheckCircle className="w-8 h-8 text-white" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-800">
                            Upload Complete!
                        </h3>
                        <p className="text-sm text-gray-500">
                            {selectedFile?.name}
                        </p>
                    </div>
                )}

                {/* Error State */}
                {uploadState === 'error' && (
                    <div className="text-center">
                        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-red-500 to-red-600 flex items-center justify-center mb-4 shadow-lg shadow-red-500/20">
                            <X className="w-8 h-8 text-white" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-1">
                            Upload Failed
                        </h3>
                        <p className="text-sm text-red-500 mb-4">
                            {errorMessage}
                        </p>
                        <button 
                            onClick={(e) => { e.stopPropagation(); resetUpload(); }}
                            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition-colors"
                        >
                            Try Again
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DragDropUploader;
