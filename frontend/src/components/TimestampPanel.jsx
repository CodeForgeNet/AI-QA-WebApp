import { useState, useEffect } from 'react';
import { Clock, ChevronDown, ChevronUp, Loader2, RefreshCw, AlertCircle, CheckCircle2, ListMusic } from 'lucide-react';
import client from '../api/client';

/**
 * Premium Timestamp Panel Component
 * Displays extracted topics with clickable timestamps for media navigation
 * 
 * Features:
 * - Real-time processing status updates
 * - Clickable timestamps to seek media player
 * - Collapsible/expandable view
 * - Reprocess button for failed extractions
 */
const TimestampPanel = ({ docId, onTimestampClick, className = '' }) => {
    const [timestampData, setTimestampData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isExpanded, setIsExpanded] = useState(true);
    const [isReprocessing, setIsReprocessing] = useState(false);

    // Fetch timestamps on mount and poll if processing
    useEffect(() => {
        fetchTimestamps();
        
        // Poll for updates if processing
        const interval = setInterval(() => {
            if (timestampData?.processing_status === 'processing' || 
                timestampData?.processing_status === 'pending') {
                fetchTimestamps(true); // Silent refresh
            }
        }, 3000); // Poll every 3 seconds

        return () => clearInterval(interval);
    }, [docId]);

    const fetchTimestamps = async (silent = false) => {
        if (!silent) setLoading(true);
        setError(null);
        
        try {
            const res = await client.get(`/upload/${docId}/timestamps`);
            setTimestampData(res.data);
        } catch (err) {
            // 400 = not a media file, ignore
            if (err.response?.status === 400) {
                setTimestampData(null);
            } else {
                setError(err.response?.data?.detail || 'Failed to load timestamps');
            }
        } finally {
            if (!silent) setLoading(false);
        }
    };

    const handleReprocess = async () => {
        setIsReprocessing(true);
        try {
            await client.post(`/upload/${docId}/reprocess`);
            // Start polling again
            setTimestampData(prev => ({ ...prev, processing_status: 'pending' }));
        } catch {
            setError('Failed to start reprocessing');
        } finally {
            setIsReprocessing(false);
        }
    };

    // Parse timestamp string to seconds
    // Handles: [HH:MM:SS], [MM:SS], [00:01:30], etc.
    const parseTimestamp = (ts) => {
        if (!ts) return 0;
        
        // Try to extract time from various formats
        // Match patterns like [00:01:30], [01:30], 00:01:30, 1:30, etc.
        const match = ts.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
        
        if (match) {
            if (match[3] !== undefined) {
                // HH:MM:SS format
                const h = parseInt(match[1], 10);
                const m = parseInt(match[2], 10);
                const s = parseInt(match[3], 10);
                const result = h * 3600 + m * 60 + s;
                return result;

            } else {
                // MM:SS format
                const m = parseInt(match[1], 10);
                const s = parseInt(match[2], 10);
                const result = m * 60 + s;
                return result;

            }
        }
        
        console.warn(`Failed to parse timestamp: "${ts}"`);
        return 0;
    };

    const handleTopicClick = (topic) => {

        const seconds = parseTimestamp(topic.timestamp);

        if (onTimestampClick) {
            onTimestampClick(seconds);
        }
    };

    // Loading state
    if (loading) {
        return (
            <div className={`bg-white rounded-xl border border-gray-100 p-4 ${className}`}>
                <div className="flex items-center justify-center gap-2 py-6 text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-sm">Loading timestamps...</span>
                </div>
            </div>
        );
    }

    // Not a media file or no data
    if (!timestampData) {
        return null;
    }

    // Processing status component
    const renderProcessingStatus = () => {
        const status = timestampData.processing_status;
        
        switch (status) {
            case 'pending':
                return (
                    <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 text-amber-700 rounded-lg text-sm">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Waiting to process...</span>
                    </div>
                );
            case 'processing':
                return (
                    <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Extracting timestamps...</span>
                    </div>
                );
            case 'failed':
                return (
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 px-3 py-2 bg-red-50 text-red-700 rounded-lg text-sm">
                            <AlertCircle className="w-4 h-4" />
                            <span>Extraction failed</span>
                        </div>
                        <button
                            onClick={handleReprocess}
                            disabled={isReprocessing}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        >
                            <RefreshCw className={`w-4 h-4 ${isReprocessing ? 'animate-spin' : ''}`} />
                            {isReprocessing ? 'Starting...' : 'Retry Extraction'}
                        </button>
                    </div>
                );
            case 'completed':
                return null; // Show topics instead
            default:
                return null;
        }
    };

    const isProcessing = ['pending', 'processing'].includes(timestampData.processing_status);
    const isFailed = timestampData.processing_status === 'failed';
    const isCompleted = timestampData.processing_status === 'completed';
    const hasTopics = timestampData.timestamps && timestampData.timestamps.length > 0;

    return (
        <div className={`bg-white rounded-xl border border-gray-100 overflow-hidden ${className}`}>
            {/* Header */}
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
            >
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg">
                        <ListMusic className="w-4 h-4 text-white" />
                    </div>
                    <div className="text-left">
                        <h3 className="font-semibold text-gray-900 text-sm">Topics & Timestamps</h3>
                        <p className="text-xs text-gray-500">
                            {isCompleted && hasTopics && `${timestampData.timestamps.length} topics detected`}
                            {isProcessing && 'Processing...'}
                            {isFailed && 'Extraction failed'}
                        </p>
                    </div>
                </div>
                {isExpanded ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                )}
            </button>

            {/* Content */}
            {isExpanded && (
                <div className="px-4 pb-4 border-t border-gray-100 flex-1 flex flex-col min-h-0 overflow-hidden">
                    {/* Processing status */}
                    {(isProcessing || isFailed) && (
                        <div className="pt-4">
                            {renderProcessingStatus()}
                        </div>
                    )}

                    {/* Topics list */}
                    {isCompleted && hasTopics && (
                        <div className="pt-4 space-y-2 flex-1 overflow-y-auto min-h-0 pr-1">
                            {timestampData.timestamps.map((topic, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => handleTopicClick(topic)}
                                    className="w-full group flex items-start gap-3 p-3 rounded-lg hover:bg-blue-50 transition-colors text-left cursor-pointer"
                                >
                                    {/* Timestamp badge */}
                                    <span className="flex-shrink-0 px-2.5 py-1 bg-gray-100 group-hover:bg-blue-100 text-gray-600 group-hover:text-blue-700 rounded-md text-xs font-mono font-medium transition-colors">
                                        {topic.timestamp}
                                    </span>
                                    {/* Topic name */}
                                    <span className="text-sm text-gray-700 group-hover:text-blue-900 transition-colors leading-relaxed">
                                        {topic.topic}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}

                    {/* No topics yet */}
                    {isCompleted && !hasTopics && (
                        <div className="pt-4 text-center py-6">
                            <Clock className="w-8 h-8 mx-auto text-gray-300 mb-2" />
                            <p className="text-sm text-gray-500">No topics detected</p>
                            <button
                                onClick={handleReprocess}
                                disabled={isReprocessing}
                                className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                            >
                                <RefreshCw className={`w-4 h-4 ${isReprocessing ? 'animate-spin' : ''}`} />
                                Try Again
                            </button>
                        </div>
                    )}

                    {/* Error state */}
                    {error && !isFailed && (
                        <div className="pt-4">
                            <div className="flex items-center gap-2 px-3 py-2 bg-red-50 text-red-700 rounded-lg text-sm">
                                <AlertCircle className="w-4 h-4" />
                                <span>{error}</span>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default TimestampPanel;
