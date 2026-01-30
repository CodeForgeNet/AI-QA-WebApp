import { User, Bot, Clock } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

/**
 * Premium Chat Bubble Component
 * Features: user/ai distinction, timestamp sources, markdown rendering
 */
const ChatBubble = ({ message, onTimestampClick }) => {
    const isUser = message.role === 'user';
    
    // Parse timestamps from text (format: [[HH:MM:SS]] or [[MM:SS]])
    const parseTimestamps = (text) => {
        const regex = /\[\[(\d{1,2}:)?\d{1,2}:\d{2}\]\]/g;
        const parts = [];
        let lastIndex = 0;
        let match;

        while ((match = regex.exec(text)) !== null) {
            // Text before timestamp
            if (match.index > lastIndex) {
                parts.push({ type: 'text', content: text.slice(lastIndex, match.index) });
            }
            // Timestamp
            const timeStr = match[0].slice(2, -2); // Remove [[ and ]]
            parts.push({ type: 'timestamp', content: timeStr });
            lastIndex = regex.lastIndex;
        }
        
        // Remaining text
        if (lastIndex < text.length) {
            parts.push({ type: 'text', content: text.slice(lastIndex) });
        }

        return parts.length > 0 ? parts : [{ type: 'text', content: text }];
    };

    // Convert timestamp string to seconds
    const timestampToSeconds = (timeStr) => {
        const parts = timeStr.split(':').map(Number);
        if (parts.length === 3) {
            return parts[0] * 3600 + parts[1] * 60 + parts[2];
        }
        return parts[0] * 60 + parts[1];
    };

    const parsedContent = parseTimestamps(message.content);

    // Custom markdown components for styling
    const markdownComponents = {
        strong: ({ children }) => (
            <strong className={`font-semibold ${isUser ? 'text-white' : 'text-gray-900'}`}>
                {children}
            </strong>
        ),
        em: ({ children }) => (
            <em className={`italic ${isUser ? 'text-white/90' : 'text-gray-700'}`}>
                {children}
            </em>
        ),
        p: ({ children }) => (
            <p className="mb-2 last:mb-0">{children}</p>
        ),
        ul: ({ children }) => (
            <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>
        ),
        ol: ({ children }) => (
            <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>
        ),
        li: ({ children }) => (
            <li className="ml-2">{children}</li>
        ),
        code: ({ children }) => (
            <code className={`px-1.5 py-0.5 rounded text-xs font-mono ${isUser ? 'bg-white/20' : 'bg-gray-100 text-gray-800'}`}>
                {children}
            </code>
        ),
        pre: ({ children }) => (
            <pre className={`p-3 rounded-lg my-2 overflow-x-auto text-xs ${isUser ? 'bg-white/10' : 'bg-gray-100'}`}>
                {children}
            </pre>
        ),
        h1: ({ children }) => (
            <h1 className={`text-lg font-bold mb-2 ${isUser ? 'text-white' : 'text-gray-900'}`}>{children}</h1>
        ),
        h2: ({ children }) => (
            <h2 className={`text-base font-bold mb-2 ${isUser ? 'text-white' : 'text-gray-900'}`}>{children}</h2>
        ),
        h3: ({ children }) => (
            <h3 className={`text-sm font-bold mb-1 ${isUser ? 'text-white' : 'text-gray-900'}`}>{children}</h3>
        ),
        blockquote: ({ children }) => (
            <blockquote className={`border-l-3 pl-3 my-2 italic ${isUser ? 'border-white/50 text-white/80' : 'border-blue-300 text-gray-600'}`}>
                {children}
            </blockquote>
        ),
    };

    return (
        <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
            {/* AI Avatar */}
            {!isUser && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-md shadow-blue-500/20">
                    <Bot className="w-4 h-4 text-white" />
                </div>
            )}

            {/* Message Content */}
            <div className={`max-w-[75%] ${isUser ? 'order-first' : ''}`}>
                <div 
                    className={`
                        px-4 py-3 rounded-2xl
                        ${isUser 
                            ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-br-md' 
                            : 'bg-white border border-gray-100 text-gray-800 rounded-bl-md shadow-sm'}
                    `}
                >
                    {/* Parsed Content with Markdown Rendering and Clickable Timestamps */}
                    <div className="text-sm leading-relaxed">
                        {/* Show Typing Indicator if AI message is empty (loading/starting stream) */}
                        {!isUser && !message.content ? (
                            <div className="flex items-center gap-1.5 py-1">
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                            </div>
                        ) : (
                            // Existing Content Rendering
                            parsedContent.map((part, idx) => {
                                if (part.type === 'timestamp') {
                                    return (
                                        <button
                                            key={idx}
                                            onClick={() => onTimestampClick && onTimestampClick(timestampToSeconds(part.content))}
                                            className={`
                                                inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-xs
                                                ${isUser 
                                                    ? 'bg-white/20 hover:bg-white/30 text-white' 
                                                    : 'bg-blue-50 hover:bg-blue-100 text-blue-600'}
                                                transition-colors cursor-pointer
                                            `}
                                        >
                                            <Clock className="w-3 h-3" />
                                            {part.content}
                                        </button>
                                    );
                                }
                                return (
                                    <span key={idx} className="markdown-content">
                                        <ReactMarkdown components={markdownComponents}>
                                            {part.content}
                                        </ReactMarkdown>
                                    </span>
                                );
                            })
                        )}
                    </div>
                </div>


            </div>

            {/* User Avatar */}
            {isUser && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
                    <User className="w-4 h-4 text-gray-600" />
                </div>
            )}
        </div>
    );
};

export default ChatBubble;
