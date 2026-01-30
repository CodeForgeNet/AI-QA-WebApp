import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LogOut, Search, Grid, List, Plus, FileText, Sparkles } from 'lucide-react';
import client from '../api/client';
import DragDropUploader from '../components/DragDropUploader';
import FileCard from '../components/FileCard';

/**
 * Premium Dashboard Page
 * Features: file grid, search, view toggle, upload modal
 */
const Dashboard = () => {
    const [documents, setDocuments] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState('grid'); // grid | list
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const navigate = useNavigate();

    const fetchDocuments = async () => {
        setIsLoading(true);
        try {
            const res = await client.get('/upload/');
            setDocuments(res.data);
        } catch (error) {
            console.error('Error fetching documents', error);
            if (error.response && error.response.status === 401) {
                navigate('/login');
            }
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchDocuments();
    }, []);

    // Poll for status updates when any media file is processing
    useEffect(() => {
        const hasProcessingMedia = documents.some(doc => {
            const isMedia = doc.file_type?.startsWith('video') || doc.file_type?.startsWith('audio');
            const isProcessing = ['pending', 'processing'].includes(doc.processing_status);
            return isMedia && isProcessing;
        });

        if (hasProcessingMedia) {
            const interval = setInterval(() => {
                fetchDocuments();
            }, 5000); // Poll every 5 seconds

            return () => clearInterval(interval);
        }
    }, [documents]);

    const handleLogout = () => {
        localStorage.removeItem('token');
        navigate('/login');
    };

    const handleChat = (docId) => {
        navigate(`/chat/${docId}`);
    };

    const handleDelete = async (docId) => {
        if (!confirm('Are you sure you want to delete this document?')) return;
        try {
            await client.delete(`/upload/${docId}`);
            fetchDocuments();
        } catch (error) {
            console.error('Error deleting document', error);
        }
    };

    // Filter documents by search query
    const filteredDocuments = documents.filter(doc => 
        doc.filename.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-gray-100/80">
            {/* Header */}
            <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-gray-100">
                <div className="max-w-7xl mx-auto px-6 py-4">
                    <div className="flex items-center justify-between">
                        {/* Logo */}
                        <Link to="/" className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                                <Sparkles className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
                                DocuMind AI
                            </span>
                        </Link>

                        {/* Search Bar */}
                        <div className="flex-1 max-w-xl mx-8">
                            <div className="relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search your documents..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                />
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setShowUploadModal(true)}
                                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl text-sm font-medium hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg shadow-blue-500/20"
                            >
                                <Plus className="w-4 h-4" />
                                Upload
                            </button>
                            <button
                                onClick={handleLogout}
                                className="p-2.5 rounded-xl hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
                                title="Logout"
                            >
                                <LogOut className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-6 py-8">
                {/* Stats & View Toggle */}
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 mb-1">My Documents</h1>
                        <p className="text-sm text-gray-500">
                            {documents.length} document{documents.length !== 1 ? 's' : ''} uploaded
                        </p>
                    </div>

                    {/* View Toggle */}
                    <div className="flex items-center gap-1 p-1 bg-gray-200 rounded-lg">
                        <button
                            disabled
                            className="p-2 rounded-md bg-white text-gray-900 shadow-sm transition-colors cursor-default"
                        >
                            <Grid className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Loading State */}
                {isLoading && (
                    <div className="flex items-center justify-center py-20">
                        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                )}

                {/* Empty State */}
                {!isLoading && documents.length === 0 && (
                    <div className="text-center py-20">
                        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
                            <FileText className="w-10 h-10 text-gray-400" />
                        </div>
                        <h3 className="text-xl font-semibold text-gray-800 mb-2">No documents yet</h3>
                        <p className="text-gray-500 mb-6 max-w-sm mx-auto">
                            Upload your first PDF, audio, or video file to start asking questions with AI.
                        </p>
                        <button
                            onClick={() => setShowUploadModal(true)}
                            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-medium hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg shadow-blue-500/20"
                        >
                            <Plus className="w-5 h-5" />
                            Upload Your First File
                        </button>
                    </div>
                )}

                {/* Documents Grid */}
                {!isLoading && filteredDocuments.length > 0 && (
                    <div className={
                        viewMode === 'grid'
                            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5'
                            : 'space-y-3'
                    }>
                        {filteredDocuments.map((doc) => (
                            <FileCard
                                key={doc.id}
                                document={doc}
                                onChat={handleChat}
                                onDelete={handleDelete}
                            />
                        ))}
                    </div>
                )}

                {/* No Search Results */}
                {!isLoading && documents.length > 0 && filteredDocuments.length === 0 && (
                    <div className="text-center py-16">
                        <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-500">No documents match "{searchQuery}"</p>
                    </div>
                )}
            </main>

            {/* Upload Modal */}
            {showUploadModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div 
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-gray-900">Upload Document</h2>
                            <button
                                onClick={() => setShowUploadModal(false)}
                                className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
                            >
                                ✕
                            </button>
                        </div>
                        
                        <DragDropUploader
                            onUploadSuccess={() => {
                                fetchDocuments();
                                setTimeout(() => setShowUploadModal(false), 2000);
                            }}
                        />

                        <p className="mt-4 text-xs text-center text-gray-400">
                            Supported formats: PDF, MP3, MP4, WAV, WebM
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Dashboard;
