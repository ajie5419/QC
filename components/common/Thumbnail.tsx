
import React, { useState } from 'react';
import { XCircle, X } from 'lucide-react';

interface ThumbnailProps {
    src?: string;
    count?: number; // Optional badge count (e.g. "+2")
    alt?: string;
    className?: string;
}

export const Thumbnail: React.FC<ThumbnailProps> = ({ src, count = 0, alt = "Thumbnail", className = "" }) => {
    const [isZoomed, setIsZoomed] = useState(false);

    if (!src) return <span className="text-slate-300 text-[10px]">-</span>;

    return (
        <>
            <div 
                className={`relative w-8 h-8 mx-auto cursor-zoom-in z-10 group ${className}`} 
                onClick={(e) => { 
                    e.stopPropagation(); 
                    setIsZoomed(true); 
                }}
            >
                <img 
                    src={src} 
                    alt={alt} 
                    className="w-full h-full object-cover rounded border border-gray-200 group-hover:border-blue-400 transition-colors bg-white shadow-sm" 
                />
                {count > 1 && (
                    <div className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-blue-600 text-white text-[9px] flex items-center justify-center rounded-full border border-white font-bold shadow-sm">
                        {count}
                    </div>
                )}
            </div>

            {isZoomed && (
                <div 
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200" 
                    onClick={(e) => { 
                        e.stopPropagation(); 
                        setIsZoomed(false); 
                    }}
                >
                   <div className="relative p-2 outline-none max-w-[95vw] max-h-[95vh]" onClick={(e) => e.stopPropagation()}>
                      <img 
                        src={src} 
                        alt="Full size" 
                        className="max-w-full max-h-[90vh] rounded-lg shadow-2xl object-contain bg-black" 
                      />
                      <button 
                        onClick={() => setIsZoomed(false)} 
                        className="absolute -top-10 right-0 text-white/70 hover:text-white transition-colors flex items-center gap-1"
                      >
                          <XCircle className="w-8 h-8" />
                      </button>
                   </div>
                </div>
            )}
        </>
    );
};
