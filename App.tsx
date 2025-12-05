import React, { useEffect, useRef, useState } from 'react';
import { VisionService } from './services/visionService';
import { ThreeScene } from './services/threeScene';
import ControlPanel from './components/ControlPanel';
import { ShapeType, HandState } from './types';
import { COLORS } from './constants';

const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  
  // Services
  const visionServiceRef = useRef<VisionService | null>(null);
  const threeSceneRef = useRef<ThreeScene | null>(null);

  // State
  const [currentShape, setCurrentShape] = useState<ShapeType>(ShapeType.TREE);
  const [handState, setHandState] = useState<HandState>({
    isDetected: false,
    gesture: 'NEUTRAL',
    position: { x: 0, y: 0, z: 0 },
    rotation: 0,
    pinchDistance: 0
  });

  useEffect(() => {
    // 1. Initialize Three.js Scene
    if (containerRef.current && !threeSceneRef.current) {
        threeSceneRef.current = new ThreeScene(containerRef.current);
        threeSceneRef.current.start();
    }

    // 2. Initialize MediaPipe Vision
    const initVision = async () => {
        const service = new VisionService((state) => {
            setHandState(state);
            // Directly update Three.js loop to avoid React render lag for high-frequency updates
            if (threeSceneRef.current) {
                threeSceneRef.current.updateHandState(state);
            }
        });
        
        await service.initialize();
        if (videoRef.current) {
            try {
                await service.startCamera(videoRef.current);
            } catch (e) {
                console.error("Camera failed to start", e);
            }
        }
        visionServiceRef.current = service;
    };

    initVision();

    return () => {
        threeSceneRef.current?.stop();
        visionServiceRef.current?.stop();
    };
  }, []);

  const handleShapeChange = (shape: ShapeType) => {
    setCurrentShape(shape);
    threeSceneRef.current?.generateShape(shape);
  };

  const handleColorChange = (color: string) => {
    threeSceneRef.current?.setBaseColor(color);
  };

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden">
        {/* Hidden Video Element for MediaPipe */}
        <video 
            ref={videoRef} 
            className="absolute top-4 right-4 w-48 h-36 rounded-lg border border-white/20 opacity-30 object-cover z-0 pointer-events-none" 
            autoPlay 
            muted 
            playsInline 
        />

        {/* Three.js Container */}
        <div ref={containerRef} className="absolute inset-0 z-0" />

        {/* UI Overlay */}
        <ControlPanel 
            currentShape={currentShape}
            onShapeChange={handleShapeChange}
            onColorChange={handleColorChange}
            handDetected={handState.isDetected}
            gesture={handState.gesture}
        />
        
        {/* Decorative Vignette */}
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.8)_100%)]"></div>
    </div>
  );
};

export default App;