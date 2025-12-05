import * as THREE from 'three';
import { ShapeType, HandState } from '../types';
import { PARTICLE_COUNT, COLORS } from '../constants';

// Shader for magical glowing particles
const vertexShader = `
  attribute float size;
  attribute vec3 customColor;
  varying vec3 vColor;
  void main() {
    vColor = customColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = `
  uniform vec3 color;
  uniform sampler2D pointTexture;
  varying vec3 vColor;
  void main() {
    gl_FragColor = vec4(color * vColor, 1.0);
    gl_FragColor = gl_FragColor * texture2D(pointTexture, gl_PointCoord);
    if (gl_FragColor.a < 0.5) discard;
  }
`;

export class ThreeScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private particles: THREE.Points | null = null;
  private requestRef: number | null = null;
  
  // Physics & State
  private targetPositions: Float32Array;
  private currentPositions: Float32Array;
  private particleSpeeds: Float32Array;
  private shapeType: ShapeType = ShapeType.TREE;
  private time = 0;
  private handState: HandState = {
    isDetected: false,
    gesture: 'NEUTRAL',
    position: {x:0, y:0, z:0},
    rotation: 0,
    pinchDistance: 0
  };
  
  // Interactive State
  private dispersionFactor = 0; // 0 = Tightly formed, 1 = Exploded
  private rotationVelocity = 0.002;
  private baseColor = new THREE.Color(COLORS.NEON_GREEN);

  constructor(container: HTMLElement) {
    this.container = container;
    
    // Init Three
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x050505, 0.02);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.z = 30;
    this.camera.position.y = 10;

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    // Buffers
    this.targetPositions = new Float32Array(PARTICLE_COUNT * 3);
    this.currentPositions = new Float32Array(PARTICLE_COUNT * 3);
    this.particleSpeeds = new Float32Array(PARTICLE_COUNT);

    this.initParticles();
    this.generateShape(ShapeType.TREE);
    
    // Lights
    const ambientLight = new THREE.AmbientLight(0x404040);
    this.scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1);
    dirLight.position.set(0, 10, 10);
    this.scene.add(dirLight);

    window.addEventListener('resize', this.onResize);
  }

  private initParticles() {
    const geometry = new THREE.BufferGeometry();
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);

    const colorObj = new THREE.Color();
    const colorValues = Object.values(COLORS);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.currentPositions[i * 3] = (Math.random() - 0.5) * 50;
      this.currentPositions[i * 3 + 1] = (Math.random() - 0.5) * 50;
      this.currentPositions[i * 3 + 2] = (Math.random() - 0.5) * 50;
      
      this.particleSpeeds[i] = 0.02 + Math.random() * 0.05;

      // Random Neon Colors
      const randomColor = colorValues[Math.floor(Math.random() * colorValues.length)];
      colorObj.set(randomColor);

      colors[i * 3] = colorObj.r;
      colors[i * 3 + 1] = colorObj.g;
      colors[i * 3 + 2] = colorObj.b;

      // Slightly smaller particles for higher density
      sizes[i] = 0.5 + Math.random() * 1.5; 
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(this.currentPositions, 3));
    geometry.setAttribute('customColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    // Create a soft glow texture programmatically
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 32, 32);
    }
    const texture = new THREE.CanvasTexture(canvas);

    const material = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: new THREE.Color(0xffffff) },
        pointTexture: { value: texture }
      },
      vertexShader,
      fragmentShader,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      transparent: true
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  public generateShape(type: ShapeType) {
    this.shapeType = type;
    const positions = this.targetPositions;
    // Access color buffer to update colors dynamically based on shape
    const colors = this.particles?.geometry.attributes.customColor.array as Float32Array;
    const colorObj = new THREE.Color();
    const colorValues = Object.values(COLORS);

    // Specific counts for Tree components
    const starCount = 300;
    const garlandCount = 1500;
    const treeBodyCount = PARTICLE_COUNT - starCount - garlandCount;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      let x = 0, y = 0, z = 0;
      const i3 = i * 3;
      const progress = i / PARTICLE_COUNT; // Normalized 0 to 1

      if (type === ShapeType.TREE) {
        // Special logic for Tree: Tree Body + Orange Garland + Star Top
        if (i < treeBodyCount) {
             // Tree Body
             const localProgress = i / treeBodyCount;
             const angle = i * 0.1;
             const radius = (1 - localProgress) * 12; 
             const height = localProgress * 25 - 12.5;
             
             x = Math.cos(angle) * radius;
             z = Math.sin(angle) * radius;
             y = height;

             // Force Varied Greens (Forest, Emerald, Lime, Pine)
             if (colors) {
                // Hue between 0.25 (Green-ish) and 0.4 (Teal-ish)
                // Saturation varied to create depth (0.5 to 1.0)
                // Lightness varied (0.2 dark forest to 0.7 bright lime)
                const hue = 0.25 + Math.random() * 0.1;
                const saturation = 0.6 + Math.random() * 0.4;
                const lightness = 0.2 + Math.random() * 0.5;
                
                colorObj.setHSL(hue, saturation, lightness);
                
                colors[i3] = colorObj.r;
                colors[i3+1] = colorObj.g;
                colors[i3+2] = colorObj.b;
             }
        } 
        else if (i < treeBodyCount + garlandCount) {
             // Garland (Orange)
             const j = i - treeBodyCount;
             const localProgress = j / garlandCount;
             
             // Spiral from top (y=12.5) to bottom (y=-12.5)
             const h = 12.5 - (localProgress * 25);
             // Radius of cone at this height
             const coneR = (12.5 - h) / 25 * 12; 
             
             const loops = 5;
             const angle = localProgress * Math.PI * 2 * loops;
             const r = coneR + 1.2; // Slightly offset from body
             
             x = Math.cos(angle) * r;
             z = Math.sin(angle) * r;
             y = h;

             // Force Orange/Gold for garland
             if (colors) {
                colorObj.setHex(0xFFA500); // Orange
                colors[i3] = colorObj.r;
                colors[i3+1] = colorObj.g;
                colors[i3+2] = colorObj.b;
             }
        } 
        else {
             // Star (Top)
             const k = i - (treeBodyCount + garlandCount);
             // 5 Point Star math on XY plane
             const starSize = 2.5;
             const branch = k % 5;
             const rand = Math.random();
             const angle = (branch / 5) * Math.PI * 2;
             
             // Points go from center (0) to tip
             // Create volume
             const r = rand * starSize;
             // Add thickness
             const thickness = (Math.random() - 0.5) * 0.5;
             
             x = Math.cos(angle + (Math.PI/2)) * r; // Rotate to point up
             y = Math.sin(angle + (Math.PI/2)) * r + 13.5; // Top of tree + offset
             z = thickness;

             // Force Yellow/Gold
             if (colors) {
                colorObj.setHex(0xFFFF00);
                colors[i3] = colorObj.r;
                colors[i3+1] = colorObj.g;
                colors[i3+2] = colorObj.b;
             }
        }

      } else {
        // --- Generic Logic for other shapes ---
        
        // Reset colors to random neon for other shapes so they don't look like a "green/orange" blob
        if (colors) {
            const randomColor = colorValues[Math.floor(i % colorValues.length)]; 
            colorObj.set(randomColor);
            colors[i3] = colorObj.r;
            colors[i3+1] = colorObj.g;
            colors[i3+2] = colorObj.b;
        }

        if (type === ShapeType.HEART) {
           const t = Math.random() * Math.PI * 2;
           const scale = 0.6;
           const hx = 16 * Math.pow(Math.sin(t), 3);
           const hy = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
           const thickness = (Math.random() - 0.5) * 6;
  
           x = hx * scale;
           y = hy * scale;
           z = thickness;
        }
        else if (type === ShapeType.SPHERE) {
          const phi = Math.acos(-1 + (2 * i) / PARTICLE_COUNT);
          const theta = Math.sqrt(PARTICLE_COUNT * Math.PI) * phi;
          const r = 12;
  
          x = r * Math.cos(theta) * Math.sin(phi);
          y = r * Math.sin(theta) * Math.sin(phi);
          z = r * Math.cos(phi);
        }
        else if (type === ShapeType.FIREWORKS) {
            const r = Math.random() * 20;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            
            x = r * Math.sin(phi) * Math.cos(theta);
            y = r * Math.sin(phi) * Math.sin(theta);
            z = r * Math.cos(phi);
        }
        else if (type === ShapeType.BUDDHA) {
            const h = progress * 20 - 10;
            let r = 0;
            if (h < -4) r = 8;
            else if (h < 4) r = 6 - ((h + 4) * 0.5);
            else r = 3;
  
            const angle = i * 0.15;
            r += Math.sin(angle * 5) * 0.2;
  
            x = Math.cos(angle) * r;
            z = Math.sin(angle) * r;
            y = h;
        }
      }

      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
    }
    
    // Notify Three.js that colors have changed
    if (this.particles && colors) {
        this.particles.geometry.attributes.customColor.needsUpdate = true;
    }
  }

  public updateHandState(state: HandState) {
    this.handState = state;
  }

  public setBaseColor(hex: string) {
      this.baseColor.set(hex);
  }

  private animate = () => {
    this.time += 0.01;
    
    // 1. Handle Gesture Logic
    let targetDispersion = 0;
    
    if (this.handState.isDetected) {
        // Rotation
        const targetRotY = this.handState.rotation * 0.05;
        // Smoothly interpolate rotation speed
        this.scene.rotation.y += targetRotY;

        // Dispersion / Scale
        if (this.handState.gesture === 'OPEN') {
            targetDispersion = 1.2; // Scatter wider
        } else if (this.handState.gesture === 'CLOSED') {
            targetDispersion = -0.6; // Contract tightly
        }

    } else {
        // Auto rotate if no hand
        this.scene.rotation.y += this.rotationVelocity;
    }

    // Smooth dispersion transition
    this.dispersionFactor += (targetDispersion - this.dispersionFactor) * 0.05;


    // 2. Update Particles
    if (this.particles) {
        const positions = this.particles.geometry.attributes.position.array as Float32Array;
        
        for (let i = 0; i < PARTICLE_COUNT; i++) {
            const i3 = i * 3;
            
            // Base target
            let tx = this.targetPositions[i3];
            let ty = this.targetPositions[i3 + 1];
            let tz = this.targetPositions[i3 + 2];

            // Apply Dispersion (Explosion effect)
            if (this.dispersionFactor > 0.1) {
                // Move away from center based on dispersion factor
                tx *= (1 + this.dispersionFactor * 3);
                ty *= (1 + this.dispersionFactor * 3);
                tz *= (1 + this.dispersionFactor * 3);
                
                // Add some noise
                tx += Math.sin(this.time * 5 + i) * this.dispersionFactor * 2;
                ty += Math.cos(this.time * 5 + i) * this.dispersionFactor * 2;
                tz += Math.sin(this.time * 5 + i * 0.5) * this.dispersionFactor * 2;
            } else if (this.dispersionFactor < -0.1) {
                // Contract
                 tx *= 0.4;
                 ty *= 0.4;
                 tz *= 0.4;
            }

            // Lerp current to target
            positions[i3] += (tx - positions[i3]) * this.particleSpeeds[i];
            positions[i3 + 1] += (ty - positions[i3 + 1]) * this.particleSpeeds[i];
            positions[i3 + 2] += (tz - positions[i3 + 2]) * this.particleSpeeds[i];
        }
        
        this.particles.geometry.attributes.position.needsUpdate = true;
        
        // Update shader uniforms
        const material = this.particles.material as THREE.ShaderMaterial;
        
        // Mix base color with white/gold for energy effect
        const activeColor = this.baseColor.clone();
        if (Math.abs(this.dispersionFactor) > 0.1) {
             // Flash white/bright on interaction
             activeColor.lerp(new THREE.Color(COLORS.WHITE), 0.3);
        }
        material.uniforms.color.value.lerp(activeColor, 0.1);
    }

    this.renderer.render(this.scene, this.camera);
    this.requestRef = requestAnimationFrame(this.animate);
  };

  public start() {
    this.animate();
  }

  public stop() {
    if (this.requestRef) cancelAnimationFrame(this.requestRef);
    window.removeEventListener('resize', this.onResize);
    this.container.innerHTML = '';
  }

  private onResize = () => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };
}