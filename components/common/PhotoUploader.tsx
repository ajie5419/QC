
import React, { useState } from 'react';
import { Image as ImageIcon, X, Edit, Loader2 } from 'lucide-react';
import { compressImage } from '../../utils/imageCompression';
import { useToast } from '../Toast';
import { dbService } from '../../services/db';

interface PhotoUploaderProps {
    label?: string;
    value?: string;
    onChange: (url: string) => void;
    onRemove?: () => void;
    disabled?: boolean;
    color?: 'blue' | 'green' | 'purple';
    className?: string;
}

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({ 
    label = "Upload Photo", 
    value, 
    onChange, 
    onRemove, 
    disabled, 
    color = 'blue',
    className 
}) => {
    const toast = useToast();
    const [isProcessing, setIsProcessing] = useState(false);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setIsProcessing(true);
            try {
                // 1. Efficient compression (Smartly handles PNG/JPG)
                const compressedBlob = await compressImage(file, { maxWidth: 1200, maxHeight: 1200, quality: 0.8 });
                
                // 2. Determine correct extension based on output blob type
                const ext = compressedBlob.type.split('/')[1] || 'jpeg';
                const originalName = file.name.replace(/\.[^/.]+$/, "");
                const fileName = `${originalName}.${ext}`;

                // 3. Wrap as File for Multer
                const uploadFile = new File([compressedBlob], fileName, { type: compressedBlob.type });

                // 4. Direct upload
                const serverUrl = await dbService.uploadFile(uploadFile);
                onChange(serverUrl);
            } catch (err: any) {
                console.error("Upload error:", err);
                toast.error(err.message || "Upload Failed");
            } finally {
                // Reset input value to allow re-uploading same file if needed
                e.target.value = '';
                setIsProcessing(false);
            }
        }
    };

    const colorClasses = {
        blue: { border: 'hover:border-blue-300', iconBg: 'bg-blue-50', iconColor: 'text-blue-500' },
        green: { border: 'hover:border-green-300', iconBg: 'bg-green-50', iconColor: 'text-green-500' },
        purple: { border: 'hover:border-purple-300', iconBg: 'bg-purple-50', iconColor: 'text-purple-500' },
    }[color];

    return (
        <div className={`border-2 border-dashed border-gray-200 rounded-xl p-4 flex flex-col items-center justify-center min-h-[160px] bg-slate-50/30 transition-colors relative group ${!disabled ? colorClasses.border : ''} ${className}`}>
            {value ? (
                <>
                    <img src={value} alt="Preview" className="h-32 object-contain rounded-lg shadow-sm" />
                    {!disabled && (
                        <div className="absolute bottom-2 right-2 flex gap-1">
                             <label className="p-2 bg-white rounded-full shadow-md cursor-pointer hover:bg-gray-100 transition opacity-0 group-hover:opacity-100">
                                <Edit className="w-4 h-4 text-gray-600" />
                                <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                            </label>
                            {onRemove && (
                                <button type="button" onClick={onRemove} className="p-2 bg-white rounded-full shadow-md hover:bg-red-50 transition opacity-0 group-hover:opacity-100">
                                    <X className="w-4 h-4 text-red-500" />
                                </button>
                            )}
                        </div>
                    )}
                </>
            ) : (
                <label className={`flex flex-col items-center cursor-pointer ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
                    {isProcessing ? (
                        <Loader2 className={`w-8 h-8 animate-spin ${colorClasses.iconColor} mb-2`} />
                    ) : (
                        <div className={`w-12 h-12 ${colorClasses.iconBg} ${colorClasses.iconColor} rounded-full flex items-center justify-center mb-2 group-hover:scale-110 transition-transform`}>
                            <ImageIcon className="w-6 h-6" />
                        </div>
                    )}
                    <span className="text-sm font-medium text-gray-600">{isProcessing ? 'Processing...' : label}</span>
                    <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} disabled={disabled || isProcessing} />
                </label>
            )}
        </div>
    );
};
