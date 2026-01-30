import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Send, Loader2, Sparkles, PanelRightOpen, PanelRightClose, Bot } from 'lucide-react';
import client from '../api/client';
import ChatBubble from '../components/ChatBubble';
import MediaPlayer from '../components/MediaPlayer';
import TimestampPanel from '../components/TimestampPanel';

/**
 * Premium Chat Interface with Streaming & Media Player
 * Features: real-time chat, media sync, timestamp navigation
 */
const Chat = () => {
    const { sessionId } = useParams();
    const navigate = useNavigate();
    const [query, setQuery] = useState('');
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isStreaming, setIsStreaming] = useState(false);
    const [doc, setDoc] = useState(null);
    const [showMediaPanel, setShowMediaPanel] = useState(true);
    const bottomRef = useRef(null);
    const mediaPlayerRef = useRef(null);
    const inputRef = useRef(null);

    // Fetch document details
    useEffect(() => {
        if (sessionId) {
            client.get(`/upload/${sessionId}`)
                .then(res => setDoc(res.data))
                .catch(err => {
                    console.error(err);
                    if (err.response?.status === 404) {
                        navigate('/dashboard');
                    }
                });
        }
    }, [sessionId, navigate]);

    // Auto-scroll to bottom
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Focus input on load
    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!query.trim() || loading || isStreaming) return;

        const currentQuery = query;
        const userMessage = { role: 'user', content: currentQuery };
        
        // Add placeholder AI message immediately
        setMessages(prev => [...prev, userMessage, { role: 'ai', content: '', sources: [] }]);
        setQuery('');
        
        // Don't set global loading state to true, because we already added the specific message bubble
        // which will be updated in real-time. This prevents the separate "Typing..." indicator from appearing.
        setLoading(false);
        setIsStreaming(true);

        try {
            const token = localStorage.getItem('token');
            const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
            
            const response = await fetch(`${API_URL}/chat/stream`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ query: currentQuery })
            });

            if (!response.ok) throw new Error(response.statusText);

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let aiText = '';
            let aiSources = [];
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                buffer += chunk;
                
                const parts = buffer.split('\n\n');
                buffer = parts.pop(); // Keep incomplete part

                for (const part of parts) {
                    const lines = part.split('\n');
                    let eventType = 'message';
                    let data = null;

                    for (const line of lines) {
                        if (line.startsWith('event: ')) {
                            eventType = line.replace('event: ', '').trim();
                        } else if (line.startsWith('data: ')) {
                            const dataStr = line.replace('data: ', '').trim();
                            if (dataStr === '[DONE]') {
                                data = '[DONE]';
                            } else {
                                try {
                                    data = JSON.parse(dataStr);
                                } catch (e) {
                                    console.error('JSON Parse error', e);
                                }
                            }
                        }
                    }

                    if (data === '[DONE]') break;

                    if (eventType === 'sources' && data) {
                        aiSources = data;
                    } else if (data && data.content) {
                        aiText += data.content;
                    }
                    
                    // Update UI
                    setMessages(prev => {
                        const newMsgs = [...prev];
                        const lastMsg = newMsgs[newMsgs.length - 1];
                        if (lastMsg.role === 'ai') {
                            lastMsg.content = aiText;
                            lastMsg.sources = aiSources;
                        }
                        return newMsgs;
                    });
                }
            }

        } catch (error) {
            console.error('Chat error:', error);
            setMessages(prev => {
                 const newMsgs = [...prev];
                 // If last message is AI placeholder, update it with error
                 if (newMsgs.length > 0 && newMsgs[newMsgs.length-1].role === 'ai') {
                     newMsgs[newMsgs.length-1].content = 'Sorry, I encountered an error processing your request.';
                 }
                 return newMsgs;
            });
        } finally {
            setLoading(false);
            setIsStreaming(false);
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    };

    // Handle timestamp click to seek media
    const handleTimestampClick = (seconds) => {
        if (mediaPlayerRef.current) {
            mediaPlayerRef.current.seekTo(seconds);
            // Ensure media panel is visible
            if (!showMediaPanel) setShowMediaPanel(true);
        }
    };

    // Check if document is audio/video
    const isMediaFile = doc && (doc.file_type?.startsWith('video') || doc.file_type?.startsWith('audio'));
    const mediaType = doc?.file_type?.startsWith('video') ? 'video' : 'audio';

    return (
        <div className="h-screen flex bg-gray-50">
            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Header */}
                <header className="flex-shrink-0 bg-white/80 backdrop-blur-xl border-b border-gray-100 px-6 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Link
                                to="/dashboard"
                                className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                            <div>
                                <h1 className="font-semibold text-gray-900 truncate max-w-md">
                                    {doc?.filename || 'Chat'}
                                </h1>
                                <p className="text-xs text-gray-500">
                                    Ask questions about this document
                                </p>
                            </div>
                        </div>

                        {/* Media Panel Toggle */}
                        {isMediaFile && (
                            <button
                                onClick={() => setShowMediaPanel(!showMediaPanel)}
                                className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
                                title={showMediaPanel ? 'Hide Media' : 'Show Media'}
                            >
                                {showMediaPanel ? (
                                    <PanelRightClose className="w-5 h-5" />
                                ) : (
                                    <PanelRightOpen className="w-5 h-5" />
                                )}
                            </button>
                        )}
                    </div>
                </header>

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto px-6 py-6">
                    <div className="max-w-3xl mx-auto space-y-6">
                        {/* Welcome Message */}
                        {messages.length === 0 && (
                            <div className="text-center py-12">
                                <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                                    <Sparkles className="w-8 h-8 text-white" />
                                </div>
                                <h2 className="text-xl font-semibold text-gray-800 mb-2">
                                    Start a Conversation
                                </h2>
                                <p className="text-gray-500 max-w-md mx-auto mb-8">
                                    Ask any question about <span className="font-medium text-gray-700">{doc?.filename || 'your document'}</span> and I'll find the answer for you.
                                </p>

                                {/* Suggested Questions */}
                                <div className="flex flex-wrap justify-center gap-2">
                                    {[
                                        'What is this document about?',
                                        'Summarize the main points',
                                        'What are the key takeaways?'
                                    ].map((suggestion, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => setQuery(suggestion)}
                                            className="px-4 py-2 bg-white border border-gray-200 rounded-full text-sm text-gray-600 hover:border-blue-300 hover:text-blue-600 transition-colors"
                                        >
                                            {suggestion}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Chat Messages */}
                        {messages.map((msg, idx) => (
                            <ChatBubble
                                key={idx}
                                message={msg}
                                onTimestampClick={handleTimestampClick}
                            />
                        ))}

                        {/* Typing Indicator */}
                        {loading && (
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-md shadow-blue-500/20">
                                    <Bot className="w-4 h-4 text-white" />
                                </div>
                                <div className="px-4 py-3 bg-white border border-gray-100 rounded-2xl rounded-bl-md shadow-sm">
                                    <div className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                        <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                        <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                    </div>
                                </div>
                            </div>
                        )}

                        <div ref={bottomRef} />
                    </div>
                </div>

                {/* Input Area */}
                <div className="flex-shrink-0 bg-white/80 backdrop-blur-xl border-t border-gray-100 p-4">
                    <form onSubmit={handleSend} className="max-w-3xl mx-auto">
                        <div className="flex items-center gap-3">
                            <div className="flex-1 relative">
                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Ask a question..."
                                    disabled={loading || isStreaming}
                                    className="w-full px-5 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50 transition-all pr-12"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={loading || isStreaming || !query.trim()}
                                className="p-3.5 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl hover:from-blue-600 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-500/20"
                            >
                                <Send className="w-5 h-5" />
                            </button>
                        </div>
                        <p className="text-xs text-center text-gray-400 mt-3">
                            AI can make mistakes. Verify important information.
                        </p>
                    </form>
                </div>
            </div>

            {/* Media Panel (Collapsible) */}
            {isMediaFile && showMediaPanel && (
                <div className="w-96 flex-shrink-0 bg-white border-l border-gray-100 flex flex-col overflow-hidden">
                    {/* Media Player Section */}
                    <div className="p-4 border-b border-gray-100">
                        <h3 className="font-semibold text-gray-900 mb-4 text-sm">Media Player</h3>
                        <MediaPlayer
                            ref={mediaPlayerRef}
                            src={doc.file_path?.startsWith('http') ? doc.file_path : `http://localhost:8000/${doc.file_path}`}
                            type={mediaType}
                            title={doc.filename}
                        />
                    </div>

                    {/* Timestamp Panel Section */}
                    <div className="flex-1 p-4 flex flex-col min-h-0 overflow-hidden">
                        <TimestampPanel
                            docId={sessionId}
                            onTimestampClick={handleTimestampClick}
                            className="flex-1 flex flex-col min-h-0"
                        />
                    </div>

                    <p className="flex-shrink-0 text-xs text-gray-500 p-4 pt-0 text-center">
                        Click timestamps to jump to that moment
                    </p>
                </div>
            )}
        </div>
    );
};

export default Chat;
