import { FilesetResolver, HandLandmarker, HandLandmarkerResult } from "@mediapipe/tasks-vision";
import { MP_VISION_PATH, FIST_THRESHOLD } from "../constants";
import { HandState } from "../types";

export class VisionService {
  private handLandmarker: HandLandmarker | null = null;
  private video: HTMLVideoElement | null = null;
  private lastVideoTime = -1;
  private requestRef: number | null = null;
  private onHandStateUpdate: (state: HandState) => void;

  constructor(onUpdate: (state: HandState) => void) {
    this.onHandStateUpdate = onUpdate;
  }

  public async initialize() {
    try {
      const vision = await FilesetResolver.forVisionTasks(MP_VISION_PATH);
      this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          delegate: "GPU"
        },
        runningMode: "VIDEO",
        numHands: 1
      });
      console.log("MediaPipe HandLandmarker loaded");
    } catch (error) {
      console.error("Error initializing MediaPipe:", error);
    }
  }

  public async startCamera(videoElement: HTMLVideoElement) {
    this.video = videoElement;
    
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Browser API navigator.mediaDevices.getUserMedia not available");
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: 640,
        height: 480,
        facingMode: "user"
      }
    });

    this.video.srcObject = stream;
    this.video.addEventListener("loadeddata", () => {
      this.predict();
    });
  }

  private predict = () => {
    if (!this.handLandmarker || !this.video) return;

    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const results = this.handLandmarker.detectForVideo(this.video, performance.now());
      this.processResults(results);
    }

    this.requestRef = requestAnimationFrame(this.predict);
  };

  private processResults(results: HandLandmarkerResult) {
    if (results.landmarks && results.landmarks.length > 0) {
      const landmarks = results.landmarks[0];
      
      // 0 = Wrist
      // 4 = Thumb Tip
      // 8 = Index Tip
      // 12 = Middle Tip
      // 16 = Ring Tip
      // 20 = Pinky Tip

      const wrist = landmarks[0];
      const thumbTip = landmarks[4];
      const indexTip = landmarks[8];
      
      // Calculate distances for gestures
      const thumbIndexDist = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y, thumbTip.z - indexTip.z);
      
      // Calculate "Openness" vs "Fist"
      // Average distance of tips (8, 12, 16, 20) to wrist (0)
      const tips = [8, 12, 16, 20];
      let totalDistToWrist = 0;
      tips.forEach(idx => {
        const tip = landmarks[idx];
        totalDistToWrist += Math.hypot(tip.x - wrist.x, tip.y - wrist.y, (tip.z || 0) - (wrist.z || 0));
      });
      const avgDist = totalDistToWrist / 4;

      let gesture: 'OPEN' | 'CLOSED' | 'NEUTRAL' = 'NEUTRAL';
      
      if (avgDist < FIST_THRESHOLD) {
        gesture = 'CLOSED';
      } else if (avgDist > 0.5) { 
        gesture = 'OPEN';
      }

      // X coordinate for rotation (inverted because webcam is mirrored usually)
      const rotationX = (1 - wrist.x) * 2 - 1; // Map 0..1 to -1..1

      this.onHandStateUpdate({
        isDetected: true,
        gesture,
        position: { x: wrist.x, y: wrist.y, z: wrist.z || 0 },
        rotation: rotationX,
        pinchDistance: thumbIndexDist
      });
    } else {
      this.onHandStateUpdate({
        isDetected: false,
        gesture: 'NEUTRAL',
        position: { x: 0, y: 0, z: 0 },
        rotation: 0,
        pinchDistance: 0
      });
    }
  }

  public stop() {
    if (this.requestRef) {
      cancelAnimationFrame(this.requestRef);
    }
    if (this.video && this.video.srcObject) {
      const stream = this.video.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
  }
}