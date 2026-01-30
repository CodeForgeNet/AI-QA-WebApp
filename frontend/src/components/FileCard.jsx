import { FileText, Video, Music, MoreVertical, Trash2, MessageCircle, Download, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useState } from 'react';

/**
 * Premium file card component for displaying uploaded documents
 * Features: file type icon, actions menu, hover effects
 */
const FileCard = ({ document, onChat, onDelete }) => {
    const [showMenu, setShowMenu] = useState(false);
    
    // Determine file type icon and color
    const getFileIcon = (fileType) => {
        if (fileType?.includes('pdf')) {
            return { Icon: FileText, color: 'text-red-500', bg: 'bg-red-50' };
        }
        if (fileType?.startsWith('video')) {
            return { Icon: Video, color: 'text-purple-500', bg: 'bg-purple-50' };
        }
        if (fileType?.startsWith('audio')) {
            return { Icon: Music, color: 'text-emerald-500', bg: 'bg-emerald-50' };
        }
        return { Icon: FileText, color: 'text-gray-500', bg: 'bg-gray-50' };
    };

    const { Icon, color, bg } = getFileIcon(document.file_type);
    
    // Format file size (if available)
    const formatSize = (bytes) => {
        if (!bytes) return '';
        const kb = bytes / 1024;
        if (kb < 1024) return `${kb.toFixed(1)} KB`;
        return `${(kb / 1024).toFixed(1)} MB`;
    };

    // Format date
    const formatDate = (dateStr) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric',
            year: 'numeric'
        });
    };

    // Check if media file
    const isMediaFile = document.file_type?.startsWith('video') || document.file_type?.startsWith('audio');
    
    // Get processing status badge
    const getStatusBadge = () => {
        if (!isMediaFile) return null;
        
        const status = document.processing_status;
        switch (status) {
            case 'pending':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full text-xs font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Pending
                    </span>
                );
            case 'processing':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Processing
                    </span>
                );
            case 'completed':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full text-xs font-medium">
                        <CheckCircle2 className="w-3 h-3" />
                        Ready
                    </span>
                );
            case 'failed':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-50 text-red-700 rounded-full text-xs font-medium">
                        <AlertCircle className="w-3 h-3" />
                        Failed
                    </span>
                );
            default:
                return null;
        }
    };

    return (
        <div className="group relative bg-white rounded-xl border border-gray-100 p-5 hover:shadow-lg hover:shadow-gray-100/80 hover:border-gray-200 transition-all duration-300 cursor-pointer">
            {/* Top Section: Icon + Status + Menu */}
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-xl ${bg} group-hover:scale-105 transition-transform duration-300`}>
                        <Icon className={`w-6 h-6 ${color}`} />
                    </div>
                    {getStatusBadge()}
                </div>
                
                {/* Actions Menu */}
                <div className="relative">
                    <button 
                        onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
                        className="p-2 rounded-lg hover:bg-gray-100 opacity-0 group-hover:opacity-100 transition-all duration-200"
                    >
                        <MoreVertical className="w-4 h-4 text-gray-400" />
                    </button>
                    
                    {showMenu && (
                        <div 
                            className="absolute right-0 top-full mt-1 w-40 bg-white rounded-lg shadow-xl border border-gray-100 py-1 z-10"
                            onMouseLeave={() => setShowMenu(false)}
                        >
                            <button 
                                onClick={() => onChat(document.id)}
                                className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                            >
                                <MessageCircle className="w-4 h-4" /> Chat
                            </button>
                            <button 
                                onClick={() => window.open(document.file_path, '_blank')}
                                className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                            >
                                <Download className="w-4 h-4" /> Download
                            </button>
                            <hr className="my-1" />
                            <button 
                                onClick={() => onDelete && onDelete(document.id)}
                                className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                            >
                                <Trash2 className="w-4 h-4" /> Delete
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* File Info */}
            <div onClick={() => onChat(document.id)} className="space-y-1">
                <h3 className="font-semibold text-gray-900 truncate text-sm" title={document.filename}>
                    {document.filename}
                </h3>
                <p className="text-xs text-gray-500">
                    {formatDate(document.upload_date)} 
                    {document.size && ` • ${formatSize(document.size)}`}
                </p>
            </div>

            {/* Quick Action Button */}
            <button 
                onClick={() => onChat(document.id)}
                className="mt-4 w-full py-2.5 rounded-lg bg-gradient-to-r from-blue-500 to-blue-600 text-white text-sm font-medium transition-all duration-300 hover:from-blue-600 hover:to-blue-700 shadow-md shadow-blue-500/20"
            >
                Start Chatting
            </button>
        </div>
    );
};

export default FileCard;
