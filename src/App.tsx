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
  Plus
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
  onRemove 
}: { 
  image: ImageFile; 
  watermark: Asset | null; 
  watermarkSettings: AssetSettings;
  logo: Asset | null;
  logoSettings: AssetSettings;
  onRemove: (id: string) => void;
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
    <div className="relative group rounded-[2rem] overflow-hidden bg-zinc-950 border border-zinc-800/50 shadow-2xl transition-all hover:border-zinc-600">
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-[8px] font-mono text-zinc-500 uppercase tracking-[0.2em]">Live Render</span>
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
      
      <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 via-black/40 to-transparent">
        <div className="flex items-center justify-between">
          <p className="text-[9px] text-zinc-400 truncate font-mono uppercase tracking-[0.2em]">{image.file.name}</p>
          <div className="flex gap-1">
            <div className="w-1 h-1 rounded-full bg-zinc-700" />
            <div className="w-1 h-1 rounded-full bg-zinc-700" />
            <div className="w-1 h-1 rounded-full bg-zinc-700" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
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
    <div className="min-h-screen bg-[#0A0A0A] text-zinc-100 font-sans selection:bg-zinc-700">
      {/* Header */}
      <header className="h-16 border-b border-zinc-800 flex items-center justify-between px-8 bg-[#0A0A0A]/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-white rounded-2xl flex items-center justify-center shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-white/20 shrink-0 transition-transform hover:scale-105 active:scale-95 cursor-default">
            <Layers className="text-[#0A0A0A]" size={20} strokeWidth={2.5} />
          </div>
          <h1 className="text-lg font-bold tracking-tight bg-gradient-to-br from-white to-zinc-400 bg-clip-text text-transparent">
            Batch Watermark <span className="text-zinc-500 font-medium italic">Pro</span>
          </h1>
        </div>
        
        <div className="flex items-center gap-4">
          <nav className="flex bg-zinc-900 p-1 rounded-full border border-zinc-800">
            <button 
              onClick={() => setActiveTab('upload')}
              className={cn(
                "px-6 py-1.5 rounded-full text-xs font-medium transition-all",
                activeTab === 'upload' ? "bg-zinc-100 text-black" : "text-zinc-400 hover:text-zinc-200"
              )}
            >
              Upload
            </button>
            <button 
              onClick={() => setActiveTab('adjust')}
              disabled={images.length === 0 || (!watermark && !logo)}
              className={cn(
                "px-6 py-1.5 rounded-full text-xs font-medium transition-all",
                activeTab === 'adjust' ? "bg-zinc-100 text-black" : "text-zinc-400 hover:text-zinc-200 disabled:opacity-30 disabled:cursor-not-allowed"
              )}
            >
              Adjust
            </button>
          </nav>
          
          <button
            onClick={downloadZip}
            disabled={images.length === 0 || (!watermark && !logo) || isProcessing}
            className="flex items-center gap-2 bg-zinc-100 text-black px-5 py-2 rounded-full text-xs font-bold hover:bg-white transition-all disabled:opacity-20 disabled:cursor-not-allowed"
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
                <div className="flex items-end justify-between border-b border-zinc-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-zinc-500 mb-1">
                      <div className="w-1 h-1 bg-zinc-500 rounded-full" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em]">Step 01</span>
                    </div>
                    <h2 className="text-4xl font-light tracking-tight text-white">Base Images</h2>
                    <p className="text-zinc-500 text-sm font-light">Select up to 30 high-resolution source images for batch processing.</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Capacity Status</span>
                    <div className="flex items-center gap-2 bg-zinc-900 px-4 py-2 rounded-full border border-zinc-800 shadow-inner">
                      <div className="flex gap-1">
                        {[...Array(30)].map((_, i) => (
                          <div 
                            key={i} 
                            className={cn(
                              "w-1.5 h-3 rounded-[1px] transition-colors",
                              i < images.length ? "bg-zinc-100" : "bg-zinc-800"
                            )} 
                          />
                        ))}
                      </div>
                      <span className="text-xs font-mono text-zinc-400 ml-2">
                        {images.length.toString().padStart(2, '0')}/30
                      </span>
                    </div>
                  </div>
                </div>

                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="group relative h-80 border border-zinc-800 rounded-[2rem] flex flex-col items-center justify-center gap-6 hover:border-zinc-600 hover:bg-zinc-900/30 transition-all cursor-pointer overflow-hidden bg-zinc-950/50"
                >
                  <div className="absolute inset-0 opacity-10 pointer-events-none" 
                    style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, #333 1px, transparent 0)', backgroundSize: '24px 24px' }} 
                  />
                  
                  <div className="relative">
                    <div className="w-20 h-20 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center group-hover:scale-110 transition-all duration-500 group-hover:border-zinc-700 shadow-2xl">
                      <Upload className="text-zinc-400 group-hover:text-zinc-100 transition-colors" size={28} />
                    </div>
                    <motion.div 
                      animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
                      transition={{ duration: 4, repeat: Infinity }}
                      className="absolute -inset-4 border border-zinc-800 rounded-full -z-10"
                    />
                  </div>

                  <div className="text-center space-y-2 relative">
                    <p className="text-lg font-light tracking-wide text-zinc-200">Drop your collection here</p>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-[0.3em] font-bold">Supported: RAW, JPG, PNG, WEBP</p>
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
                      className="relative aspect-square rounded-2xl overflow-hidden border border-zinc-800 group bg-zinc-900"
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
                      className="aspect-square rounded-2xl border border-dashed border-zinc-800 flex items-center justify-center text-zinc-600 hover:text-zinc-400 hover:border-zinc-600 hover:bg-zinc-900/50 transition-all"
                    >
                      <Plus size={24} />
                    </button>
                  )}
                </div>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                {/* Secondary Assets Header - Small & Compact */}
                <div className="lg:col-span-3 flex items-center gap-4">
                   <div className="h-px flex-1 bg-zinc-800" />
                   <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.4em] whitespace-nowrap">Asset Configuration</span>
                   <div className="h-px flex-1 bg-zinc-800" />
                </div>

                {/* Watermark Upload Section - Compact */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-zinc-300">Watermark</h3>
                    {watermark && (
                      <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Active</span>
                    )}
                  </div>

                  <div 
                    onClick={() => watermarkInputRef.current?.click()}
                    className={cn(
                      "group relative h-40 border border-zinc-800 rounded-2xl flex flex-col items-center justify-center gap-3 transition-all cursor-pointer overflow-hidden bg-zinc-950/30",
                      watermark ? "border-zinc-700" : "hover:border-zinc-600 hover:bg-zinc-900/50"
                    )}
                  >
                    {watermark ? (
                      <div className="flex flex-col items-center gap-3">
                        <div className="relative p-4 bg-zinc-900/80 rounded-xl border border-zinc-800 shadow-xl backdrop-blur-sm">
                          <img src={watermark.preview} alt="watermark" className="max-h-16 max-w-full object-contain" />
                          <button 
                            onClick={(e) => { e.stopPropagation(); setWatermark(null); }}
                            className="absolute -top-2 -right-2 p-1.5 bg-zinc-100 text-black rounded-full hover:bg-white shadow-xl"
                          >
                            <X size={12} />
                          </button>
                        </div>
                        <p className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest truncate max-w-[140px]">{watermark.file.name}</p>
                      </div>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center group-hover:scale-110 transition-transform">
                          <ImageIcon className="text-zinc-500" size={18} />
                        </div>
                        <p className="text-[10px] font-medium text-zinc-500">Upload Watermark</p>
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
                    <h3 className="text-sm font-medium text-zinc-300">Brand Logo</h3>
                    {logo && (
                      <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest">Active</span>
                    )}
                  </div>

                  <div 
                    onClick={() => logoInputRef.current?.click()}
                    className={cn(
                      "group relative h-40 border border-zinc-800 rounded-2xl flex flex-col items-center justify-center gap-3 transition-all cursor-pointer overflow-hidden bg-zinc-950/30",
                      logo ? "border-zinc-700" : "hover:border-zinc-600 hover:bg-zinc-900/50"
                    )}
                  >
                    {logo ? (
                      <div className="flex flex-col items-center gap-3">
                        <div className="relative p-4 bg-zinc-900/80 rounded-xl border border-zinc-800 shadow-xl backdrop-blur-sm">
                          <img src={logo.preview} alt="logo" className="max-h-16 max-w-full object-contain" />
                          <button 
                            onClick={(e) => { e.stopPropagation(); setLogo(null); }}
                            className="absolute -top-2 -right-2 p-1.5 bg-zinc-100 text-black rounded-full hover:bg-white shadow-xl"
                          >
                            <X size={12} />
                          </button>
                        </div>
                        <p className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest truncate max-w-[140px]">{logo.file.name}</p>
                      </div>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center group-hover:scale-110 transition-transform">
                          <ImageIcon className="text-zinc-500" size={18} />
                        </div>
                        <p className="text-[10px] font-medium text-zinc-500">Upload Logo</p>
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
                        className="p-6 bg-zinc-100 rounded-[2rem] flex flex-col gap-4 shadow-2xl"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center">
                            <Settings2 className="text-white" size={18} />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-black uppercase tracking-wider">Ready for Tuning</p>
                            <p className="text-[10px] text-zinc-600">Assets loaded successfully.</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => setActiveTab('adjust')}
                          className="w-full py-3 bg-black text-white rounded-2xl text-xs font-bold hover:bg-zinc-800 transition-all flex items-center justify-center gap-2"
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
                  <div className="flex bg-zinc-900 p-1.5 rounded-2xl border border-zinc-800 shadow-inner">
                    <button 
                      onClick={() => setAdjustTab('watermark')}
                      disabled={!watermark}
                      className={cn(
                        "flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all",
                        adjustTab === 'watermark' ? "bg-zinc-100 text-black shadow-xl" : "text-zinc-500 hover:text-zinc-300 disabled:opacity-20"
                      )}
                    >
                      Watermark
                    </button>
                    <button 
                      onClick={() => setAdjustTab('logo')}
                      disabled={!logo}
                      className={cn(
                        "flex-1 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all",
                        adjustTab === 'logo' ? "bg-zinc-100 text-black shadow-xl" : "text-zinc-500 hover:text-zinc-300 disabled:opacity-20"
                      )}
                    >
                      Logo
                    </button>
                  </div>
                </div>

                <div className="space-y-8 bg-zinc-900/40 p-8 rounded-[2.5rem] border border-zinc-800/50 backdrop-blur-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-zinc-400">
                      <Move size={16} />
                      <span className="text-[10px] font-bold uppercase tracking-widest">Position</span>
                    </div>
                    <button 
                      onClick={resetSettings}
                      className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-500 hover:text-zinc-100 hover:bg-zinc-700 transition-all"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  
                  <div className="space-y-8">
                    <div className="space-y-4">
                      <div className="flex justify-between text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                        <span>Horizontal</span>
                        <span className="text-zinc-300">{currentSettings.x}%</span>
                      </div>
                      <div className="relative h-1 bg-zinc-800 rounded-full">
                        <motion.div 
                          className="absolute h-full bg-zinc-100 rounded-full"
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
                      <div className="flex justify-between text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                        <span>Vertical</span>
                        <span className="text-zinc-300">{currentSettings.y}%</span>
                      </div>
                      <div className="relative h-1 bg-zinc-800 rounded-full">
                        <motion.div 
                          className="absolute h-full bg-zinc-100 rounded-full"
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

                <div className="space-y-8 bg-zinc-900/40 p-8 rounded-[2.5rem] border border-zinc-800/50 backdrop-blur-sm">
                  <div className="flex items-center gap-2 text-zinc-400">
                    <Maximize2 size={16} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Appearance</span>
                  </div>

                  <div className="space-y-8">
                    <div className="space-y-4">
                      <div className="flex justify-between text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                        <span>Scale</span>
                        <span className="text-zinc-300">{Math.round(currentSettings.scale * 100)}%</span>
                      </div>
                      <div className="relative h-1 bg-zinc-800 rounded-full">
                        <motion.div 
                          className="absolute h-full bg-zinc-100 rounded-full"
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
                      <div className="flex justify-between text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                        <span>Opacity</span>
                        <span className="text-zinc-300">{Math.round(currentSettings.opacity * 100)}%</span>
                      </div>
                      <div className="relative h-1 bg-zinc-800 rounded-full">
                        <motion.div 
                          className="absolute h-full bg-zinc-100 rounded-full"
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

                <div className="p-6 bg-zinc-900/20 border border-zinc-800/30 rounded-3xl">
                   <div className="flex gap-3">
                     <div className="w-1 h-1 rounded-full bg-zinc-700 mt-1.5" />
                     <p className="text-[9px] text-zinc-500 leading-relaxed uppercase tracking-[0.2em]">
                       All changes are applied in real-time to the batch preview on the right.
                     </p>
                   </div>
                </div>
              </aside>

              {/* Preview Grid */}
              <div className="flex-1 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-light tracking-tight">Batch Preview</h3>
                    <span className="text-[10px] font-mono text-zinc-600 bg-zinc-900 px-3 py-1 rounded-full border border-zinc-800">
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
      <footer className="mt-20 border-t border-zinc-900 py-16 px-8 max-w-[1600px] mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">
          <div className="space-y-4">
            <h3 className="text-zinc-100 font-bold text-sm uppercase tracking-widest">About Pro</h3>
            <p className="text-zinc-500 text-xs leading-relaxed max-w-xs">
              Batch Watermark Pro is a premium browser-based utility designed for photographers, 
              content creators, and brands to protect their visual assets at scale.
            </p>
          </div>
          <div className="space-y-4">
            <h3 className="text-zinc-100 font-bold text-sm uppercase tracking-widest">Features</h3>
            <ul className="text-zinc-500 text-xs space-y-2">
              <li>&bull; Bulk Watermark Adder</li>
              <li>&bull; Logo & Text Support</li>
              <li>&bull; Real-time GPU Rendering</li>
              <li>&bull; 100% Client-Side Privacy</li>
            </ul>
          </div>
          <div className="space-y-4">
            <h3 className="text-zinc-100 font-bold text-sm uppercase tracking-widest">Support</h3>
            <p className="text-zinc-500 text-xs leading-relaxed">
              For enterprise features or custom integrations, contact our support team. 
              Built for precision and speed.
            </p>
          </div>
        </div>
        <div className="pt-8 border-t border-zinc-900 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-zinc-600 text-[10px] font-mono uppercase tracking-[0.2em]">
            &copy; 2026 Batch Watermark Pro &bull; Secure Browser-Based Watermarking
          </p>
          <div className="flex gap-6 text-zinc-600 text-[10px] font-mono uppercase tracking-[0.2em]">
            <span className="hover:text-zinc-400 cursor-pointer transition-colors">Privacy Policy</span>
            <span className="hover:text-zinc-400 cursor-pointer transition-colors">Terms of Service</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
