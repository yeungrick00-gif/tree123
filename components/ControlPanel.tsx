import React from 'react';
import { ShapeType } from '../types';
import { COLORS } from '../constants';

interface ControlPanelProps {
  currentShape: ShapeType;
  onShapeChange: (shape: ShapeType) => void;
  onColorChange: (color: string) => void;
  handDetected: boolean;
  gesture: string;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  currentShape,
  onShapeChange,
  onColorChange,
  handDetected,
  gesture
}) => {
  return (
    <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
      
      {/* --- TOP CENTER: Title & Feedback (Atmosphere) --- */}
      <div className="w-full flex flex-col items-center pt-8 md:pt-12 px-4 text-center z-0 relative">
        <h1 className="text-4xl md:text-5xl lg:text-6xl text-transparent bg-clip-text bg-gradient-to-b from-red-500 via-yellow-400 to-green-500 drop-shadow-[0_0_15px_rgba(255,215,0,0.5)] font-bold tracking-widest uppercase font-serif animate-pulse">
            MERRY CHRISTMAS
        </h1>
        
        {/* Hand Status Pill */}
        <div className={`mt-4 px-4 py-1.5 rounded-full border backdrop-blur-md transition-all duration-300 flex items-center gap-2 ${handDetected ? 'border-green-500/50 bg-green-900/20' : 'border-red-500/30 bg-red-900/10'}`}>
            <div className={`w-2 h-2 rounded-full ${handDetected ? 'bg-green-400 animate-ping' : 'bg-red-500'}`}></div>
            <span className={`text-xs font-bold uppercase tracking-wider ${handDetected ? 'text-green-400' : 'text-red-400/70'}`}>
                {handDetected ? `Signal: ${gesture}` : 'No Hand Detected'}
            </span>
        </div>
        
        <p className="text-white/40 text-[10px] md:text-xs mt-2 font-light tracking-wider">
           Open Hand: Disperse | Fist: Contract | Move: Rotate
        </p>
      </div>

      {/* --- LEFT SIDEBAR: Operations (Controls) --- */}
      <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-auto z-20">
        <div className="flex flex-col items-center bg-black/40 backdrop-blur-xl p-3 rounded-2xl border border-white/10 shadow-2xl gap-5 w-24 max-h-[80vh] overflow-y-auto no-scrollbar transition-all hover:bg-black/60">
            
            {/* Shape Selectors */}
            <div className="flex flex-col gap-2 w-full">
                <span className="text-[9px] text-white/30 uppercase tracking-widest text-center font-bold">Shape</span>
                {Object.values(ShapeType).map((shape) => (
                    <button
                        key={shape}
                        onClick={() => onShapeChange(shape)}
                        className={`w-full py-2 rounded-lg text-[10px] md:text-xs font-bold transition-all duration-200 border flex justify-center items-center truncate px-1
                            ${currentShape === shape 
                                ? 'bg-white/90 text-black border-white shadow-[0_0_10px_rgba(255,255,255,0.3)]' 
                                : 'bg-transparent text-white/50 border-transparent hover:bg-white/10 hover:text-white'
                            }`}
                    >
                        {shape}
                    </button>
                ))}
            </div>

            <div className="w-10 h-px bg-white/10 shrink-0"></div>

            {/* Color Selectors */}
            <div className="flex flex-col gap-2 w-full items-center">
                 <span className="text-[9px] text-white/30 uppercase tracking-widest text-center font-bold">Tint</span>
                 <div className="flex flex-col gap-3">
                    {Object.entries(COLORS).map(([name, hex]) => (
                        <button
                            key={name}
                            onClick={() => onColorChange(hex)}
                            className="w-5 h-5 md:w-6 md:h-6 rounded-full border border-white/20 hover:scale-110 transition-transform shadow-[0_0_5px_rgba(0,0,0,0.5)]"
                            style={{ backgroundColor: hex }}
                            title={name}
                        />
                    ))}
                 </div>
            </div>

            <div className="w-10 h-px bg-white/10 shrink-0"></div>

            {/* Fullscreen */}
            <button 
                onClick={() => {
                    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
                    else document.exitFullscreen();
                }}
                className="p-2 rounded-full bg-white/5 hover:bg-white/20 text-white/50 hover:text-white transition-all border border-white/5"
                title="Toggle Fullscreen"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
            </button>
        </div>
      </div>

    </div>
  );
};

export default ControlPanel;