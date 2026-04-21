/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  Image as ImageIcon, 
  X, 
  Download, 
  Settings2, 
  Maximize2, 
  Move, 
  Layers,
  Trash2,
  Plus,
  Sun,
  Moon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { cn } from './lib/utils';

interface AssetSettings {
  x: number; // 0 to 100 (percentage)
  y: number; // 0 to 100 (percentage)
  scale: number; // 0.1 to 2.0
  opacity: number; // 0 to 1
}

interface ImageFile {
  id: string;
  file: File;
  preview: string;
}

interface Asset {
  file: File;
  preview: string;
}

// Preview Component
function WatermarkPreview({ 
  image, 
  watermark, 
  watermarkSettings,
  logo,
  logoSettings,
  onRemove,
  isDarkMode
}: { 
  image: ImageFile; 
  watermark: Asset | null; 
  watermarkSettings: AssetSettings;
  logo: Asset | null;
  logoSettings: AssetSettings;
  onRemove: (id: string) => void;
  isDarkMode: boolean;
  key?: React.Key;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loadImage = (src: string): Promise<HTMLImageElement> => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });
    };

    const render = async () => {
      try {
        const [baseImg, wmImg, lImg] = await Promise.all([
          loadImage(image.preview),
          watermark ? loadImage(watermark.preview) : Promise.resolve(null),
          logo ? loadImage(logo.preview) : Promise.resolve(null)
        ]);

        const displayWidth = 800; // Higher internal res for sharper preview
        const scaleFactor = displayWidth / baseImg.width;
        const displayHeight = baseImg.height * scaleFactor;

        canvas.width = displayWidth;
        canvas.height = displayHeight;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(baseImg, 0, 0, displayWidth, displayHeight);

        if (wmImg) {
          const wmWidth = wmImg.width * watermarkSettings.scale * (displayWidth / 1000) * (1 / scaleFactor);
          const wmHeight = (wmWidth / wmImg.width) * wmImg.height;
          const dWmWidth = wmWidth * scaleFactor;
          const dWmHeight = wmHeight * scaleFactor;
          const xPos = (watermarkSettings.x / 100) * (displayWidth - dWmWidth);
          const yPos = (watermarkSettings.y / 100) * (displayHeight - dWmHeight);
          ctx.globalAlpha = watermarkSettings.opacity;
          ctx.drawImage(wmImg, xPos, yPos, dWmWidth, dWmHeight);
        }

        if (lImg) {
          const lWidth = lImg.width * logoSettings.scale * (displayWidth / 1000) * (1 / scaleFactor);
          const lHeight = (lWidth / lImg.width) * lImg.height;
          const dLWidth = lWidth * scaleFactor;
          const dLHeight = lHeight * scaleFactor;
          const xPos = (logoSettings.x / 100) * (displayWidth - dLWidth);
          const yPos = (logoSettings.y / 100) * (displayHeight - dLHeight);
          ctx.globalAlpha = logoSettings.opacity;
          ctx.drawImage(lImg, xPos, yPos, dLWidth, dLHeight);
        }
      } catch (err) {
        console.error('Preview render error:', err);
      }
    };

    render();
  }, [image.preview, watermark?.preview, watermarkSettings, logo?.preview, logoSettings]);

  return (
    <div className={cn(
      "relative group rounded-[2rem] overflow-hidden shadow-2xl transition-all",
      isDarkMode 
        ? "bg-zinc-950 border border-zinc-800/50 hover:border-zinc-600" 
        : "bg-white border border-zinc-200 hover:border-zinc-300"
    )}>
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        <span className={cn("text-[8px] font-mono uppercase tracking-[0.2em]", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>Live Render</span>
      </div>
      
      <canvas ref={canvasRef} className="w-full h-auto block" />
      
      <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0">
        <button 
          onClick={() => onRemove(image.id)}
          className="p-2.5 bg-red-500/90 hover:bg-red-500 text-white rounded-full backdrop-blur-md shadow-xl transition-all hover:scale-110"
        >
          <Trash2 size={14} />
        </button>
      </div>
      
      <div className={cn(
        "absolute bottom-0 left-0 right-0 p-4 transition-colors",
        isDarkMode 
          ? "bg-gradient-to-t from-black/90 via-black/40 to-transparent" 
          : "bg-gradient-to-t from-zinc-100/90 via-zinc-100/40 to-transparent"
      )}>
        <div className="flex items-center justify-between">
          <p className={cn("text-[9px] truncate font-mono uppercase tracking-[0.2em]", isDarkMode ? "text-zinc-400" : "text-zinc-600")}>{image.file.name}</p>
          <div className="flex gap-1">
            <div className={cn("w-1 h-1 rounded-full", isDarkMode ? "bg-zinc-700" : "bg-zinc-300")} />
            <div className={cn("w-1 h-1 rounded-full", isDarkMode ? "bg-zinc-700" : "bg-zinc-300")} />
            <div className={cn("w-1 h-1 rounded-full", isDarkMode ? "bg-zinc-700" : "bg-zinc-300")} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [images, setImages] = useState<ImageFile[]>([]);
  const [watermark, setWatermark] = useState<Asset | null>(null);
  const [logo, setLogo] = useState<Asset | null>(null);
  
  const [watermarkSettings, setWatermarkSettings] = useState<AssetSettings>({
    x: 51,
    y: 53,
    scale: 0.79,
    opacity: 0.19,
  });

  const [logoSettings, setLogoSettings] = useState<AssetSettings>({
    x: 95,
    y: 3,
    scale: 0.25,
    opacity: 1,
  });

  const resetSettings = () => {
    if (adjustTab === 'watermark') {
      setWatermarkSettings({
        x: 51,
        y: 53,
        scale: 0.79,
        opacity: 0.19,
      });
    } else {
      setLogoSettings({
        x: 95,
        y: 3,
        scale: 0.25,
        opacity: 1,
      });
    }
  };

  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState<'upload' | 'adjust'>('upload');
  const [adjustTab, setAdjustTab] = useState<'watermark' | 'logo'>('watermark');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const watermarkInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    if (images.length + files.length > 30) {
      alert('Maximum 30 images allowed');
      return;
    }

    const newImages = files.map(file => ({
      id: Math.random().toString(36).substring(7),
      file,
      preview: URL.createObjectURL(file),
    }));

    setImages(prev => [...prev, ...newImages]);
  };

  const handleWatermarkUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (watermark) URL.revokeObjectURL(watermark.preview);
      setWatermark({
        file,
        preview: URL.createObjectURL(file),
      });
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (logo) URL.revokeObjectURL(logo.preview);
      setLogo({
        file,
        preview: URL.createObjectURL(file),
      });
    }
  };

  const removeImage = (id: string) => {
    setImages(prev => {
      const filtered = prev.filter(img => img.id !== id);
      const removed = prev.find(img => img.id === id);
      if (removed) URL.revokeObjectURL(removed.preview);
      return filtered;
    });
  };

  const generateWatermarkedImage = async (
    imageFile: ImageFile, 
    wmImg: HTMLImageElement | null,
    lImg: HTMLImageElement | null
  ): Promise<Blob> => {
    return new Promise<Blob>((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { alpha: true });
      const img = new Image();
      img.src = imageFile.preview;

      img.onload = () => {
        // Use natural dimensions to ensure no scaling occurs on the base image
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        
        if (!ctx) return reject('No context');

        // Set high quality rendering settings
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // Draw original image at full resolution
        ctx.drawImage(img, 0, 0);

        // Draw Watermark
        if (wmImg) {
          const wmWidth = wmImg.width * watermarkSettings.scale * (canvas.width / 1000);
          const wmHeight = (wmWidth / wmImg.width) * wmImg.height;
          const xPos = (watermarkSettings.x / 100) * (canvas.width - wmWidth);
          const yPos = (watermarkSettings.y / 100) * (canvas.height - wmHeight);
          
          ctx.save();
          ctx.globalAlpha = watermarkSettings.opacity;
          ctx.drawImage(wmImg, xPos, yPos, wmWidth, wmHeight);
          ctx.restore();
        }

        // Draw Logo
        if (lImg) {
          const lWidth = lImg.width * logoSettings.scale * (canvas.width / 1000);
          const lHeight = (lWidth / lImg.width) * lImg.height;
          const xPos = (logoSettings.x / 100) * (canvas.width - lWidth);
          const yPos = (logoSettings.y / 100) * (canvas.height - lHeight);
          
          ctx.save();
          ctx.globalAlpha = logoSettings.opacity;
          ctx.drawImage(lImg, xPos, yPos, lWidth, lHeight);
          ctx.restore();
        }

        // Match original format and use maximum quality (1.0)
        // If original type is unknown, default to image/png for lossless
        const outputType = imageFile.file.type || 'image/png';
        
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject('Blob generation failed');
        }, outputType, 1.0);
      };
      img.onerror = () => reject('Image load failed');
    });
  };

  const downloadZip = async () => {
    if (images.length === 0 || (!watermark && !logo)) return;
    setIsProcessing(true);

    try {
      const zip = new JSZip();
      
      let wmImg: HTMLImageElement | null = null;
      if (watermark) {
        wmImg = new Image();
        wmImg.src = watermark.preview;
        await new Promise<null>((resolve) => {
          wmImg!.onload = () => resolve(null);
          wmImg!.onerror = () => resolve(null);
        });
      }

      let lImg: HTMLImageElement | null = null;
      if (logo) {
        lImg = new Image();
        lImg.src = logo.preview;
        await new Promise<null>((resolve) => {
          lImg!.onload = () => resolve(null);
          lImg!.onerror = () => resolve(null);
        });
      }

      for (const imgFile of images) {
        const blob = await generateWatermarkedImage(imgFile, wmImg, lImg);
        zip.file(`watermarked_${imgFile.file.name}`, blob);
      }

      const content = await zip.generateAsync({ type: 'blob' });
      saveAs(content, 'watermarked_images.zip');
    } catch (error) {
      console.error('Error generating ZIP:', error);
      alert('Failed to generate ZIP. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const currentSettings = adjustTab === 'watermark' ? watermarkSettings : logoSettings;
  const setCurrentSettings = adjustTab === 'watermark' ? setWatermarkSettings : setLogoSettings;

  return (
    <div className={cn(
      "min-h-screen font-sans transition-colors duration-300",
      isDarkMode ? "bg-[#0A0A0A] text-zinc-100 selection:bg-zinc-700" : "bg-zinc-50 text-zinc-900 selection:bg-zinc-200"
    )}>
      {/* Header */}
      <header className={cn(
        "h-16 border-b flex items-center justify-between px-8 backdrop-blur-xl sticky top-0 z-50 transition-colors",
        isDarkMode ? "border-zinc-800 bg-[#0A0A0A]/80" : "border-zinc-200 bg-white/80"
      )}>
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-9 h-9 rounded-2xl flex items-center justify-center shadow-[0_8px_30px_rgb(0,0,0,0.12)] border shrink-0 transition-transform hover:scale-105 active:scale-95 cursor-default",
            isDarkMode ? "bg-white border-white/20" : "bg-black border-black/20"
          )}>
            <Layers className={isDarkMode ? "text-[#0A0A0A]" : "text-white"} size={20} strokeWidth={2.5} />
          </div>
          <h1 className={cn(
            "text-lg font-bold tracking-tight bg-clip-text text-transparent",
            isDarkMode ? "bg-gradient-to-br from-white to-zinc-400" : "bg-gradient-to-br from-black to-zinc-600"
          )}>
            Batch Watermark <span className="text-zinc-500 font-medium italic">Pro</span>
          </h1>
        </div>
        
        <div className="flex items-center gap-4">
          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={cn(
              "p-2.5 rounded-full transition-all hover:scale-110 active:scale-95",
              isDarkMode ? "bg-zinc-900 text-zinc-400 hover:text-white" : "bg-white text-zinc-500 hover:text-black shadow-sm border border-zinc-200"
            )}
            title={isDarkMode ? "Switch to Day Mode" : "Switch to Night Mode"}
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <nav className={cn(
            "flex p-1 rounded-full border transition-colors",
            isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-zinc-200 shadow-sm"
          )}>
            <button 
              onClick={() => setActiveTab('upload')}
              className={cn(
                "px-6 py-1.5 rounded-full text-xs font-medium transition-all",
                activeTab === 'upload' 
                  ? (isDarkMode ? "bg-zinc-100 text-black" : "bg-black text-white shadow-md") 
                  : (isDarkMode ? "text-zinc-400 hover:text-zinc-200" : "text-zinc-500 hover:text-zinc-900")
              )}
            >
              Upload
            </button>
            <button 
              onClick={() => setActiveTab('adjust')}
              disabled={images.length === 0 || (!watermark && !logo)}
              className={cn(
                "px-6 py-1.5 rounded-full text-xs font-medium transition-all",
                activeTab === 'adjust' 
                  ? (isDarkMode ? "bg-zinc-100 text-black" : "bg-black text-white shadow-md") 
                  : (isDarkMode ? "text-zinc-400 hover:text-zinc-200 disabled:opacity-30" : "text-zinc-500 hover:text-zinc-900 disabled:opacity-20")
              )}
            >
              Adjust
            </button>
          </nav>
          
          <button
            onClick={downloadZip}
            disabled={images.length === 0 || (!watermark && !logo) || isProcessing}
            className={cn(
              "flex items-center gap-2 px-5 py-2 rounded-full text-xs font-bold transition-all disabled:cursor-not-allowed",
              isDarkMode 
                ? "bg-zinc-100 text-black hover:bg-white disabled:opacity-20" 
                : "bg-black text-white hover:bg-zinc-800 disabled:opacity-10 shadow-lg"
            )}
          >
            {isProcessing ? (
              <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
            ) : (
              <Download size={16} />
            )}
            {isProcessing ? 'Processing...' : 'Export ZIP'}
          </button>
        </div>
      </header>

      <main className="p-8 max-w-[1600px] mx-auto">
        <AnimatePresence mode="wait">
          {activeTab === 'upload' ? (
            <motion.div 
              key="upload"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-12"
            >
              {/* Image Upload Section - THE MAIN STAGE */}
              <section className="space-y-8">
                <div className={cn(
                  "flex items-end justify-between border-b pb-4 transition-colors",
                  isDarkMode ? "border-zinc-800" : "border-zinc-200"
                )}>
                  <div className="space-y-1">
                    <div className={cn(
                      "flex items-center gap-2 mb-1",
                      isDarkMode ? "text-zinc-500" : "text-zinc-400"
                    )}>
                      <div className={cn("w-1 h-1 rounded-full", isDarkMode ? "bg-zinc-500" : "bg-zinc-400")} />
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em]">Step 01</span>
                    </div>
                    <h2 className={cn(
                      "text-4xl font-light tracking-tight",
                      isDarkMode ? "text-white" : "text-black"
                    )}>Base Images</h2>
                    <p className={cn("text-sm font-light", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>Select up to 30 high-resolution source images for batch processing.</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className={cn("text-[10px] font-mono uppercase tracking-widest", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>Capacity Status</span>
                    <div className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-full border shadow-inner transition-colors",
                      isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-zinc-200"
                    )}>
                      <div className="flex gap-1">
                        {[...Array(30)].map((_, i) => (
                          <div 
                            key={i} 
                            className={cn(
                              "w-1.5 h-3 rounded-[1px] transition-colors",
                              i < images.length 
                                ? (isDarkMode ? "bg-zinc-100" : "bg-black") 
                                : (isDarkMode ? "bg-zinc-800" : "bg-zinc-100")
                            )} 
                          />
                        ))}
                      </div>
                      <span className={cn("text-xs font-mono ml-2", isDarkMode ? "text-zinc-400" : "text-zinc-500")}>
                        {images.length.toString().padStart(2, '0')}/30
                      </span>
                    </div>
                  </div>
                </div>

                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "group relative h-80 border rounded-[2rem] flex flex-col items-center justify-center gap-6 transition-all cursor-pointer overflow-hidden",
                    isDarkMode 
                      ? "border-zinc-800 bg-zinc-950/50 hover:border-zinc-600 hover:bg-zinc-900/30" 
                      : "border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-xl shadow-sm"
                  )}
                >
                  <div className={cn(
                    "absolute inset-0 opacity-10 pointer-events-none transition-opacity",
                    isDarkMode ? "opacity-10" : "opacity-5"
                  )} 
                    style={{ backgroundImage: isDarkMode ? 'radial-gradient(circle at 2px 2px, #333 1px, transparent 0)' : 'radial-gradient(circle at 2px 2px, #000 1px, transparent 0)', backgroundSize: '24px 24px' }} 
                  />
                  
                  <div className="relative">
                    <div className={cn(
                      "w-20 h-20 rounded-full border flex items-center justify-center group-hover:scale-110 transition-all duration-500 shadow-2xl",
                      isDarkMode ? "bg-zinc-900 border-zinc-800 group-hover:border-zinc-700" : "bg-zinc-50 border-zinc-200 group-hover:border-zinc-300"
                    )}>
                      <Upload className={cn("transition-colors", isDarkMode ? "text-zinc-400 group-hover:text-zinc-100" : "text-zinc-500 group-hover:text-black")} size={28} />
                    </div>
                    <motion.div 
                      animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
                      transition={{ duration: 4, repeat: Infinity }}
                      className={cn("absolute -inset-4 border rounded-full -z-10", isDarkMode ? "border-zinc-800" : "border-zinc-200")}
                    />
                  </div>

                  <div className="text-center space-y-2 relative">
                    <p className={cn("text-lg font-light tracking-wide", isDarkMode ? "text-zinc-200" : "text-zinc-900")}>Drop your collection here</p>
                    <p className={cn("text-[10px] uppercase tracking-[0.3em] font-bold", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>Supported: RAW, JPG, PNG, WEBP</p>
                  </div>
                  
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleImageUpload} 
                    multiple 
                    accept="image/*" 
                    className="hidden" 
                  />
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 lg:grid-cols-10 gap-4">
                  {images.map((img) => (
                    <motion.div 
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      key={img.id} 
                      className={cn(
                        "relative aspect-square rounded-2xl overflow-hidden border group transition-colors",
                        isDarkMode ? "border-zinc-800 bg-zinc-900" : "border-zinc-200 bg-white"
                      )}
                    >
                      <img src={img.preview} alt="preview" className="w-full h-full object-cover grayscale-[0.5] group-hover:grayscale-0 transition-all duration-500" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button 
                          onClick={(e) => { e.stopPropagation(); removeImage(img.id); }}
                          className="p-2 bg-red-500 text-white rounded-full hover:scale-110 transition-transform shadow-xl"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                  {images.length < 30 && images.length > 0 && (
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className={cn(
                        "aspect-square rounded-2xl border border-dashed flex items-center justify-center transition-all",
                        isDarkMode 
                          ? "border-zinc-800 text-zinc-600 hover:text-zinc-400 hover:border-zinc-600 hover:bg-zinc-900/50" 
                          : "border-zinc-200 text-zinc-400 hover:text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50"
                      )}
                    >
                      <Plus size={24} />
                    </button>
                  )}
                </div>
              </section>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                {/* Secondary Assets Header - Small & Compact */}
                <div className="lg:col-span-3 flex items-center gap-4">
                   <div className={cn("h-px flex-1", isDarkMode ? "bg-zinc-800" : "bg-zinc-200")} />
                   <span className={cn("text-[10px] font-bold uppercase tracking-[0.4em] whitespace-nowrap", isDarkMode ? "text-zinc-600" : "text-zinc-400")}>Asset Configuration</span>
                   <div className={cn("h-px flex-1", isDarkMode ? "bg-zinc-800" : "bg-zinc-200")} />
                </div>

                {/* Watermark Upload Section - Compact */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className={cn("text-sm font-medium", isDarkMode ? "text-zinc-300" : "text-zinc-700")}>Watermark</h3>
                    {watermark && (
                      <span className={cn("text-[9px] font-mono uppercase tracking-widest", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>Active</span>
                    )}
                  </div>

                  <div 
                    onClick={() => watermarkInputRef.current?.click()}
                    className={cn(
                      "group relative h-40 border rounded-2xl flex flex-col items-center justify-center gap-3 transition-all cursor-pointer overflow-hidden",
                      isDarkMode 
                        ? (watermark ? "border-zinc-700 bg-zinc-950/30" : "border-zinc-800 bg-zinc-950/30 hover:border-zinc-600 hover:bg-zinc-900/50") 
                        : (watermark ? "border-zinc-300 bg-white" : "border-zinc-200 bg-white hover:border-zinc-300 shadow-sm")
                    )}
                  >
                    {watermark ? (
                      <div className="flex flex-col items-center gap-3">
                        <div className={cn(
                          "relative p-4 rounded-xl border shadow-xl backdrop-blur-sm",
                          isDarkMode ? "bg-zinc-900/80 border-zinc-800" : "bg-white border-zinc-100"
                        )}>
                          <img src={watermark.preview} alt="watermark" className="max-h-16 max-w-full object-contain" />
                          <button 
                            onClick={(e) => { e.stopPropagation(); setWatermark(null); }}
                            className={cn(
                              "absolute -top-2 -right-2 p-1.5 rounded-full shadow-xl transition-colors",
                              isDarkMode ? "bg-zinc-100 text-black hover:bg-white" : "bg-black text-white hover:bg-zinc-800"
                            )}
                          >
                            <X size={12} />
                          </button>
                        </div>
                        <p className={cn("text-[9px] font-mono uppercase tracking-widest truncate max-w-[140px]", isDarkMode ? "text-zinc-600" : "text-zinc-400")}>{watermark.file.name}</p>
                      </div>
                    ) : (
                      <>
                        <div className={cn(
                          "w-10 h-10 rounded-full border flex items-center justify-center group-hover:scale-110 transition-transform",
                          isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-zinc-50 border-zinc-200"
                        )}>
                          <ImageIcon className={isDarkMode ? "text-zinc-500" : "text-zinc-400"} size={18} />
                        </div>
                        <p className={cn("text-[10px] font-medium", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>Upload Watermark</p>
                      </>
                    )}
                    <input 
                      type="file" 
                      ref={watermarkInputRef} 
                      onChange={handleWatermarkUpload} 
                      accept="image/*" 
                      className="hidden" 
                    />
                  </div>
                </section>

                {/* Logo Upload Section - Compact */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className={cn("text-sm font-medium", isDarkMode ? "text-zinc-300" : "text-zinc-700")}>Brand Logo</h3>
                    {logo && (
                      <span className={cn("text-[9px] font-mono uppercase tracking-widest", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>Active</span>
                    )}
                  </div>

                  <div 
                    onClick={() => logoInputRef.current?.click()}
                    className={cn(
                      "group relative h-40 border rounded-2xl flex flex-col items-center justify-center gap-3 transition-all cursor-pointer overflow-hidden",
                      isDarkMode 
                        ? (logo ? "border-zinc-700 bg-zinc-950/30" : "border-zinc-800 bg-zinc-950/30 hover:border-zinc-600 hover:bg-zinc-900/50") 
                        : (logo ? "border-zinc-300 bg-white" : "border-zinc-200 bg-white hover:border-zinc-300 shadow-sm")
                    )}
                  >
                    {logo ? (
                      <div className="flex flex-col items-center gap-3">
                        <div className={cn(
                          "relative p-4 rounded-xl border shadow-xl backdrop-blur-sm",
                          isDarkMode ? "bg-zinc-900/80 border-zinc-800" : "bg-white border-zinc-100"
                        )}>
                          <img src={logo.preview} alt="logo" className="max-h-16 max-w-full object-contain" />
                          <button 
                            onClick={(e) => { e.stopPropagation(); setLogo(null); }}
                            className={cn(
                              "absolute -top-2 -right-2 p-1.5 rounded-full shadow-xl transition-colors",
                              isDarkMode ? "bg-zinc-100 text-black hover:bg-white" : "bg-black text-white hover:bg-zinc-800"
                            )}
                          >
                            <X size={12} />
                          </button>
                        </div>
                        <p className={cn("text-[9px] font-mono uppercase tracking-widest truncate max-w-[140px]", isDarkMode ? "text-zinc-600" : "text-zinc-400")}>{logo.file.name}</p>
                      </div>
                    ) : (
                      <>
                        <div className={cn(
                          "w-10 h-10 rounded-full border flex items-center justify-center group-hover:scale-110 transition-transform",
                          isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-zinc-50 border-zinc-200"
                        )}>
                          <ImageIcon className={isDarkMode ? "text-zinc-500" : "text-zinc-400"} size={18} />
                        </div>
                        <p className={cn("text-[10px] font-medium", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>Upload Logo</p>
                      </>
                    )}
                    <input 
                      type="file" 
                      ref={logoInputRef} 
                      onChange={handleLogoUpload} 
                      accept="image/*" 
                      className="hidden" 
                    />
                  </div>
                </section>

                {/* Status / Next Step Card - Compact */}
                <div className="flex flex-col justify-end h-full pb-0 lg:pb-0">
                  <AnimatePresence>
                    {images.length > 0 && (watermark || logo) && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className={cn(
                          "p-6 rounded-[2rem] flex flex-col gap-4 shadow-2xl transition-colors",
                          isDarkMode ? "bg-zinc-100" : "bg-black"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn("w-10 h-10 rounded-full flex items-center justify-center", isDarkMode ? "bg-black" : "bg-white")}>
                            <Settings2 className={isDarkMode ? "text-white" : "text-black"} size={18} />
                          </div>
                          <div>
                            <p className={cn("text-xs font-bold uppercase tracking-wider", isDarkMode ? "text-black" : "text-white")}>Ready for Tuning</p>
                            <p className={isDarkMode ? "text-zinc-600 text-[10px]" : "text-zinc-400 text-[10px]"}>Assets loaded successfully.</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => setActiveTab('adjust')}
                          className={cn(
                            "w-full py-3 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2",
                            isDarkMode ? "bg-black text-white hover:bg-zinc-800" : "bg-white text-black hover:bg-zinc-100"
                          )}
                        >
                          Continue to Adjust
                          <Plus size={14} className="rotate-45" />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

            </motion.div>
          ) : (
            <motion.div 
              key="adjust"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-col lg:flex-row gap-12"
            >
              {/* Controls Sidebar */}
              <aside className="w-full lg:w-80 space-y-8 shrink-0">
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.4em]">Control Panel</span>
                  <div className={cn(
                    "flex p-1.5 rounded-2xl border shadow-inner transition-colors",
                    isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-zinc-100/50 border-zinc-200"
                  )}>
                    <button 
                      onClick={() => setAdjustTab('watermark')}
                      disabled={!watermark}
                      className={cn(
                        "flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all",
                        adjustTab === 'watermark' 
                          ? (isDarkMode ? "bg-zinc-100 text-black shadow-xl" : "bg-black text-white shadow-lg") 
                          : (isDarkMode ? "text-zinc-500 hover:text-zinc-300 disabled:opacity-20" : "text-zinc-400 hover:text-zinc-600 disabled:opacity-10")
                      )}
                    >
                      Watermark
                    </button>
                    <button 
                      onClick={() => setAdjustTab('logo')}
                      disabled={!logo}
                      className={cn(
                        "flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all",
                        adjustTab === 'logo' 
                          ? (isDarkMode ? "bg-zinc-100 text-black shadow-xl" : "bg-black text-white shadow-lg") 
                          : (isDarkMode ? "text-zinc-500 hover:text-zinc-300 disabled:opacity-20" : "text-zinc-400 hover:text-zinc-600 disabled:opacity-10")
                      )}
                    >
                      Logo
                    </button>
                  </div>
                </div>

                <div className={cn(
                  "space-y-8 p-8 rounded-[2.5rem] border backdrop-blur-sm transition-colors",
                  isDarkMode ? "bg-zinc-900/40 border-zinc-800/50" : "bg-white border-zinc-200 shadow-sm"
                )}>
                  <div className="flex items-center justify-between">
                    <div className={cn("flex items-center gap-2", isDarkMode ? "text-zinc-400" : "text-zinc-500")}>
                      <Move size={16} />
                      <span className="text-[10px] font-bold uppercase tracking-widest">Position</span>
                    </div>
                    <button 
                      onClick={resetSettings}
                      className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center transition-all",
                        isDarkMode ? "bg-zinc-800 text-zinc-500 hover:text-zinc-100 hover:bg-zinc-700" : "bg-zinc-100 text-zinc-400 hover:text-black hover:bg-zinc-200"
                      )}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  
                  <div className="space-y-8">
                    <div className="space-y-4">
                      <div className={cn("flex justify-between text-[10px] font-mono uppercase tracking-widest", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>
                        <span>Horizontal</span>
                        <span className={isDarkMode ? "text-zinc-300" : "text-zinc-900"}>{currentSettings.x}%</span>
                      </div>
                      <div className={cn("relative h-1 rounded-full", isDarkMode ? "bg-zinc-800" : "bg-zinc-100")}>
                        <motion.div 
                          className={cn("absolute h-full rounded-full", isDarkMode ? "bg-zinc-100" : "bg-black")}
                          animate={{ width: `${currentSettings.x}%` }}
                        />
                        <input 
                          type="range" 
                          min="0" max="100" 
                          value={currentSettings.x} 
                          onChange={(e) => setCurrentSettings(s => ({ ...s, x: parseInt(e.target.value) }))}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className={cn("flex justify-between text-[10px] font-mono uppercase tracking-widest", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>
                        <span>Vertical</span>
                        <span className={isDarkMode ? "text-zinc-300" : "text-zinc-900"}>{currentSettings.y}%</span>
                      </div>
                      <div className={cn("relative h-1 rounded-full", isDarkMode ? "bg-zinc-800" : "bg-zinc-100")}>
                        <motion.div 
                          className={cn("absolute h-full rounded-full", isDarkMode ? "bg-zinc-100" : "bg-black")}
                          animate={{ width: `${currentSettings.y}%` }}
                        />
                        <input 
                          type="range" 
                          min="0" max="100" 
                          value={currentSettings.y} 
                          onChange={(e) => setCurrentSettings(s => ({ ...s, y: parseInt(e.target.value) }))}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className={cn(
                  "space-y-8 p-8 rounded-[2.5rem] border backdrop-blur-sm transition-colors",
                  isDarkMode ? "bg-zinc-900/40 border-zinc-800/50" : "bg-white border-zinc-200 shadow-sm"
                )}>
                  <div className={cn("flex items-center gap-2", isDarkMode ? "text-zinc-400" : "text-zinc-500")}>
                    <Maximize2 size={16} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Appearance</span>
                  </div>

                  <div className="space-y-8">
                    <div className="space-y-4">
                      <div className={cn("flex justify-between text-[10px] font-mono uppercase tracking-widest", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>
                        <span>Scale</span>
                        <span className={isDarkMode ? "text-zinc-300" : "text-zinc-900"}>{Math.round(currentSettings.scale * 100)}%</span>
                      </div>
                      <div className={cn("relative h-1 rounded-full", isDarkMode ? "bg-zinc-800" : "bg-zinc-100")}>
                        <motion.div 
                          className={cn("absolute h-full rounded-full", isDarkMode ? "bg-zinc-100" : "bg-black")}
                          animate={{ width: `${(currentSettings.scale * 100) / 2}%` }}
                        />
                        <input 
                          type="range" 
                          min="5" max="200" 
                          value={currentSettings.scale * 100} 
                          onChange={(e) => setCurrentSettings(s => ({ ...s, scale: parseInt(e.target.value) / 100 }))}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className={cn("flex justify-between text-[10px] font-mono uppercase tracking-widest", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>
                        <span>Opacity</span>
                        <span className={isDarkMode ? "text-zinc-300" : "text-zinc-900"}>{Math.round(currentSettings.opacity * 100)}%</span>
                      </div>
                      <div className={cn("relative h-1 rounded-full", isDarkMode ? "bg-zinc-800" : "bg-zinc-100")}>
                        <motion.div 
                          className={cn("absolute h-full rounded-full", isDarkMode ? "bg-zinc-100" : "bg-black")}
                          animate={{ width: `${currentSettings.opacity * 100}%` }}
                        />
                        <input 
                          type="range" 
                          min="0" max="100" 
                          value={currentSettings.opacity * 100} 
                          onChange={(e) => setCurrentSettings(s => ({ ...s, opacity: parseInt(e.target.value) / 100 }))}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className={cn(
                  "p-6 border rounded-3xl transition-colors",
                  isDarkMode ? "bg-zinc-900/20 border-zinc-800/30" : "bg-white border-zinc-100 shadow-sm"
                )}>
                   <div className="flex gap-3">
                     <div className={cn("w-1 h-1 rounded-full mt-1.5", isDarkMode ? "bg-zinc-700" : "bg-zinc-300")} />
                     <p className={cn("text-[9px] leading-relaxed uppercase tracking-[0.2em]", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>
                       All changes are applied in real-time to the batch preview on the right.
                     </p>
                   </div>
                </div>
              </aside>

              {/* Preview Grid */}
              <div className="flex-1 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <h3 className={cn("text-lg font-light tracking-tight", isDarkMode ? "text-white" : "text-black")}>Batch Preview</h3>
                    <span className={cn(
                      "text-[10px] font-mono px-3 py-1 rounded-full border transition-colors",
                      isDarkMode ? "text-zinc-600 bg-zinc-900 border-zinc-800" : "text-zinc-500 bg-white border-zinc-100 shadow-sm"
                    )}>
                      {images.length} UNITS
                    </span>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
                  {images.map((img) => (
                    <WatermarkPreview 
                      key={img.id} 
                      image={img} 
                      watermark={watermark} 
                      watermarkSettings={watermarkSettings}
                      logo={logo}
                      logoSettings={logoSettings}
                      onRemove={removeImage} 
                      isDarkMode={isDarkMode}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* SEO Section - Hidden from UI but visible to search engines */}
      <section className="sr-only" aria-hidden="true">
        <h2>Free Online Batch Watermark Adder</h2>
        <p>
          Protect your copyright images with our free online bulk watermarking tool. 
          Batch Watermark Pro allows you to add logos and text to up to 30 images at once. 
          Our tool is the fastest batch watermark photos online solution because all processing happens in your browser. 
          No images are uploaded to any server, making it 100% secure and private.
        </p>
        <ul>
          <li>Add watermark to multiple photos online for free</li>
          <li>Fast bulk image watermarking with real-time preview</li>
          <li>High-resolution export in ZIP format</li>
          <li>No sign-up or installation required</li>
          <li>Browser-based local processing for maximum security</li>
        </ul>
      </section>

      {/* Footer */}
      <footer className={cn(
        "mt-20 border-t py-16 px-8 max-w-[1600px] mx-auto transition-colors",
        isDarkMode ? "border-zinc-900" : "border-zinc-200"
      )}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">
          <div className="space-y-4">
            <h3 className={cn("font-bold text-sm uppercase tracking-widest", isDarkMode ? "text-zinc-100" : "text-zinc-900")}>About Pro</h3>
            <p className={cn("text-xs leading-relaxed max-w-xs", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>
              Batch Watermark Pro is a premium browser-based utility designed for photographers, 
              content creators, and brands to protect their visual assets at scale.
            </p>
          </div>
          <div className="space-y-4">
            <h3 className={cn("font-bold text-sm uppercase tracking-widest", isDarkMode ? "text-zinc-100" : "text-zinc-900")}>Features</h3>
            <ul className={cn("text-xs space-y-2", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>
              <li>&bull; Bulk Watermark Adder</li>
              <li>&bull; Logo & Text Support</li>
              <li>&bull; Real-time GPU Rendering</li>
              <li>&bull; 100% Client-Side Privacy</li>
            </ul>
          </div>
          <div className="space-y-4">
            <h3 className={cn("font-bold text-sm uppercase tracking-widest", isDarkMode ? "text-zinc-100" : "text-zinc-900")}>Support</h3>
            <p className={cn("text-xs leading-relaxed", isDarkMode ? "text-zinc-500" : "text-zinc-400")}>
              For enterprise features or custom integrations, contact our support team. 
              Built for precision and speed.
            </p>
          </div>
        </div>
        <div className={cn(
          "pt-8 border-t flex flex-col md:flex-row items-center justify-between gap-4 transition-colors",
          isDarkMode ? "border-zinc-900" : "border-zinc-200"
        )}>
          <p className="text-zinc-600 text-[10px] font-mono uppercase tracking-[0.2em]">
            &copy; 2026 Batch Watermark Pro &bull; Secure Browser-Based Watermarking
          </p>
          <div className="flex gap-6 text-zinc-600 text-[10px] font-mono uppercase tracking-[0.2em]">
            <span className={cn("cursor-pointer transition-colors", isDarkMode ? "hover:text-zinc-400" : "hover:text-zinc-900")}>Privacy Policy</span>
            <span className={cn("cursor-pointer transition-colors", isDarkMode ? "hover:text-zinc-400" : "hover:text-zinc-900")}>Terms of Service</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
