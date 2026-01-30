import { useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize, SkipBack, SkipForward } from 'lucide-react';

/**
 * Premium Media Player with Timestamp Sync
 * Features: seekTo, playback controls, progress bar, keyboard controls
 */
const MediaPlayer = forwardRef(({ src, type = 'video', title = '' }, ref) => {
    const mediaRef = useRef(null);
    const progressRef = useRef(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [showControls, setShowControls] = useState(true);

    // Expose seekTo method to parent via ref
    useImperativeHandle(ref, () => ({
        seekTo: (seconds) => {

            if (mediaRef.current) {
                const media = mediaRef.current;
                
                // Perform the seek
                try {
                    media.currentTime = seconds;

                    
                    // Try to play, but catch autoplay restrictions
                    media.play().catch(() => {

                    });
                    setIsPlaying(true);
                } catch (err) {
                    console.error('Seek failed:', err);
                }
            } else {
                console.warn('mediaRef.current is null');
            }
        },
        getCurrentTime: () => mediaRef.current?.currentTime || 0,
        play: () => mediaRef.current?.play(),
        pause: () => mediaRef.current?.pause(),
    }));

    useEffect(() => {
        const media = mediaRef.current;
        if (!media) return;

        const handleTimeUpdate = () => setCurrentTime(media.currentTime);
        const handleLoadedMetadata = () => setDuration(media.duration);
        const handlePlay = () => setIsPlaying(true);
        const handlePause = () => setIsPlaying(false);

        media.addEventListener('timeupdate', handleTimeUpdate);
        media.addEventListener('loadedmetadata', handleLoadedMetadata);
        media.addEventListener('play', handlePlay);
        media.addEventListener('pause', handlePause);

        return () => {
            media.removeEventListener('timeupdate', handleTimeUpdate);
            media.removeEventListener('loadedmetadata', handleLoadedMetadata);
            media.removeEventListener('play', handlePlay);
            media.removeEventListener('pause', handlePause);
        };
    }, []);

    // Format time as MM:SS or HH:MM:SS
    const formatTime = (seconds) => {
        if (!seconds || isNaN(seconds)) return '0:00';
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const togglePlay = () => {
        if (mediaRef.current) {
            if (isPlaying) {
                mediaRef.current.pause();
            } else {
                mediaRef.current.play();
            }
        }
    };

    const toggleMute = () => {
        if (mediaRef.current) {
            mediaRef.current.muted = !isMuted;
            setIsMuted(!isMuted);
        }
    };

    const handleProgressClick = (e) => {
        if (progressRef.current && mediaRef.current && duration) {
            const rect = progressRef.current.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const percentage = x / rect.width;
            mediaRef.current.currentTime = percentage * duration;
        }
    };

    const skip = (seconds) => {
        if (mediaRef.current) {
            mediaRef.current.currentTime = Math.max(0, Math.min(duration, currentTime + seconds));
        }
    };

    const handleFullscreen = () => {
        if (mediaRef.current) {
            if (mediaRef.current.requestFullscreen) {
                mediaRef.current.requestFullscreen();
            } else if (mediaRef.current.webkitRequestFullscreen) {
                mediaRef.current.webkitRequestFullscreen();
            }
        }
    };

    // Handle keyboard controls
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            
            switch (e.key) {
                case ' ':
                    e.preventDefault();
                    togglePlay();
                    break;
                case 'ArrowLeft':
                    skip(-10);
                    break;
                case 'ArrowRight':
                    skip(10);
                    break;
                case 'm':
                    toggleMute();
                    break;
                default:
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isPlaying, isMuted, currentTime, duration]);

    const progress = duration ? (currentTime / duration) * 100 : 0;

    return (
        <div 
            className="relative group bg-black rounded-xl overflow-hidden"
            onMouseEnter={() => setShowControls(true)}
            onMouseLeave={() => !isPlaying && setShowControls(true)}
        >
            {/* Media Element */}
            {type === 'video' ? (
                <video
                    ref={mediaRef}
                    src={src}
                    className="w-full aspect-video object-contain bg-black"
                    onClick={togglePlay}
                />
            ) : (
                <div className="w-full h-32 bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center">
                    <audio ref={mediaRef} src={src} />
                    <div className="text-center">
                        <div className="w-16 h-16 mx-auto mb-2 rounded-full bg-white/10 flex items-center justify-center">
                            {isPlaying ? (
                                <div className="flex items-center gap-1">
                                    <div className="w-1 h-6 bg-blue-500 rounded animate-pulse" />
                                    <div className="w-1 h-8 bg-blue-500 rounded animate-pulse delay-75" />
                                    <div className="w-1 h-5 bg-blue-500 rounded animate-pulse delay-150" />
                                </div>
                            ) : (
                                <Play className="w-6 h-6 text-white fill-white" />
                            )}
                        </div>
                        <p className="text-white/70 text-sm truncate max-w-[200px]">{title}</p>
                    </div>
                </div>
            )}

            {/* Controls Overlay */}
            <div 
                className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 transition-opacity duration-300 ${
                    showControls || !isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
            >
                {/* Progress Bar */}
                <div 
                    ref={progressRef}
                    onClick={handleProgressClick}
                    className="w-full h-1.5 bg-white/20 rounded-full mb-3 cursor-pointer group/progress"
                >
                    <div 
                        className="h-full bg-blue-500 rounded-full relative transition-all"
                        style={{ width: `${progress}%` }}
                    >
                        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow opacity-0 group-hover/progress:opacity-100 transition-opacity" />
                    </div>
                </div>

                {/* Control Buttons */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {/* Skip Back */}
                        <button 
                            onClick={() => skip(-10)}
                            className="p-2 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                        >
                            <SkipBack className="w-4 h-4" />
                        </button>

                        {/* Play/Pause */}
                        <button 
                            onClick={togglePlay}
                            className="p-3 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all"
                        >
                            {isPlaying ? (
                                <Pause className="w-5 h-5 fill-white" />
                            ) : (
                                <Play className="w-5 h-5 fill-white" />
                            )}
                        </button>

                        {/* Skip Forward */}
                        <button 
                            onClick={() => skip(10)}
                            className="p-2 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                        >
                            <SkipForward className="w-4 h-4" />
                        </button>

                        {/* Time Display */}
                        <span className="text-xs text-white/80 ml-2">
                            {formatTime(currentTime)} / {formatTime(duration)}
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Mute */}
                        <button 
                            onClick={toggleMute}
                            className="p-2 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                        >
                            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                        </button>

                        {/* Fullscreen (video only) */}
                        {type === 'video' && (
                            <button 
                                onClick={handleFullscreen}
                                className="p-2 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                            >
                                <Maximize className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
});

MediaPlayer.displayName = 'MediaPlayer';
export default MediaPlayer;
