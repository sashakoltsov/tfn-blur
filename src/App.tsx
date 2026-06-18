import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  RefreshCw, Download, Copy, Code, Layers, Info, 
  Sliders, Palette, Eye, EyeOff, SlidersHorizontal, 
  Sparkles, Check, ChevronRight, HelpCircle, Navigation,
  Image, Maximize2, Move, Disc, Target, Globe
} from 'lucide-react';

// Splits compound shapes (like an 'O') into individual subpaths robustly
const splitPath = (d) => {
  if (!d) return [];
  const parts = d.match(/[Mm][^Mm]+/g);
  if (!parts) return [d];
  return parts.map(part => part.trim().replace(/^[Mm]/, 'M'));
};

const SAMPLE_SVGS = {
  figmaO: `<svg viewBox="0 0 600 400" width="100%" height="100%">
  <!-- Compound Path with a central hole (The classic Figma Logo 'O') -->
  <path d="M 300 200 C 300 270 240 330 160 330 C 80 330 20 270 20 200 C 20 130 80 70 160 70 C 240 70 300 130 300 200 Z M 230 200 C 230 160 200 130 160 130 C 120 130 90 160 90 200 C 90 240 120 270 160 270 C 200 270 230 240 230 200 Z" fill="#3b82f6" fill-rule="evenodd" />
  <!-- Additional geometric accent shape -->
  <path d="M 350 100 Q 450 50 520 150 T 470 300 Q 370 350 320 250 Z" fill="#10b981" />
</svg>`,
  starHole: `<svg viewBox="0 0 600 400" width="100%" height="100%">
  <!-- Square with a Star Hole -->
  <path d="M 50 50 L 350 50 L 350 350 L 50 350 Z M 200 100 L 230 160 L 300 170 L 250 220 L 260 290 L 200 250 L 140 290 L 150 220 L 100 170 L 170 160 Z" fill="#8b5cf6" fill-rule="evenodd" />
</svg>`
};

export default function App() {
  const [svgInput, setSvgInput] = useState(SAMPLE_SVGS.figmaO);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [primaryColor, setPrimaryColor] = useState('#5551ff');
  const [transparentBg, setTransparentBg] = useState(false); // Transparent background tumbler
  const [artworkScale, setArtworkScale] = useState(0.6); // Scale of artwork (10% to 100% of canvas)
  
  // Independent extreme global controls
  const [globalBlurA, setGlobalBlurA] = useState(0);
  const [globalBlurB, setGlobalBlurB] = useState(40);
  
  const [slices, setSlices] = useState(20);
  const [ditherAmount, setDitherAmount] = useState(0.04); // 0 to 1
  const [ditherSize, setDitherSize] = useState(1); // 1 to 4px grain size
  const [showHelper, setShowHelper] = useState(true); // Helper toggle
  const [exportSize, setExportSize] = useState(3000); // Export size slider (2000px to 5000px)

  // Smart Filter Mask States (Circular Mask)
  const [useCircularMask, setUseCircularMask] = useState(false);
  const [maskX, setMaskX] = useState(50); // percentage (0 - 100)
  const [maskY, setMaskY] = useState(50); // percentage (0 - 100)
  const [maskRadius, setMaskRadius] = useState(180); // in pixels on 800x800 template
  const [maskBlurA, setMaskBlurA] = useState(10); // inside blur transition
  const [maskBlurB, setMaskBlurB] = useState(50); // outside blur transition
  const [maskOpacity, setMaskOpacity] = useState(1.0);
  const [showMaskHelper, setShowMaskHelper] = useState(true);
  
  // Extracted Layers State
  const [layers, setLayers] = useState([]);
  const [selectedLayerId, setSelectedLayerId] = useState(null);
  
  const canvasRef = useRef(null);
  const [dimensions] = useState({ width: 800, height: 800 });
  const [svgMeta, setSvgMeta] = useState({ vx: 0, vy: 0, vw: 800, vh: 800 });
  const [error, setError] = useState(null);

  useEffect(() => {
    try {
      setError(null);
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgInput, 'image/svg+xml');
      const errorNode = doc.querySelector('parsererror');
      if (errorNode) throw new Error("Invalid SVG markup structure.");

      const svgEl = doc.querySelector('svg');
      if (!svgEl) throw new Error("Could not find root <svg> element.");

      const vBox = svgEl.getAttribute('viewBox');
      let vx = 0, vy = 0, vw = 800, vh = 600;
      if (vBox) {
        const parts = vBox.split(/[\s,]+/).map(Number);
        if (parts.length === 4 && !parts.some(isNaN)) {
          vx = parts[0];
          vy = parts[1];
          vw = parts[2];
          vh = parts[3];
        }
      } else {
        vw = parseFloat(svgEl.getAttribute('width')) || 800;
        vh = parseFloat(svgEl.getAttribute('height')) || 600;
      }
      setSvgMeta({ vx, vy, vw, vh });

      const extracted = [];
      let uniqueId = 0;

      const shapes = svgEl.querySelectorAll('path, rect, circle, ellipse, polygon, polyline');
      shapes.forEach((shape) => {
        const tagName = shape.tagName.toLowerCase();
        
        if (tagName === 'path') {
          const d = shape.getAttribute('d') || '';
          const subpaths = splitPath(d);
          
          subpaths.forEach((subD, index) => {
            extracted.push({
              id: `layer-${uniqueId++}`,
              type: 'path',
              d: subD,
              role: index === 0 ? 'primary' : 'hole',
              angle: Math.floor(Math.random() * 360),
              blurA: globalBlurA,
              blurB: globalBlurB,
              opacity: 1.0,
              visible: true,
              label: index === 0 ? `Shape Component (${uniqueId})` : `Hole Subpath (${uniqueId})`
            });
          });
        } else if (tagName === 'circle') {
          const cx = parseFloat(shape.getAttribute('cx')) || 0;
          const cy = parseFloat(shape.getAttribute('cy')) || 0;
          const r = parseFloat(shape.getAttribute('r')) || 0;
          extracted.push({
            id: `layer-${uniqueId++}`,
            type: 'circle',
            cx, cy, r,
            role: 'primary',
            angle: Math.floor(Math.random() * 360),
            blurA: globalBlurA,
            blurB: globalBlurB,
            opacity: 1.0,
            visible: true,
            label: `Circle Shape (${uniqueId})`
          });
        } else if (tagName === 'rect') {
          const x = parseFloat(shape.getAttribute('x')) || 0;
          const y = parseFloat(shape.getAttribute('y')) || 0;
          const rw = parseFloat(shape.getAttribute('width')) || 0;
          const rh = parseFloat(shape.getAttribute('height')) || 0;
          const rx = parseFloat(shape.getAttribute('rx')) || 0;
          extracted.push({
            id: `layer-${uniqueId++}`,
            type: 'rect',
            x, y, width: rw, height: rh, rx,
            role: 'primary',
            angle: Math.floor(Math.random() * 360),
            blurA: globalBlurA,
            blurB: globalBlurB,
            opacity: 1.0,
            visible: true,
            label: `Rectangle Shape (${uniqueId})`
          });
        }
      });

      setLayers(extracted);
      if (extracted.length > 0) {
        setSelectedLayerId(extracted[0].id);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [svgInput]);

  // Synchronize dynamic global slider adjustment to individual layers
  const handleGlobalBlurAChange = (val) => {
    setGlobalBlurA(val);
    setLayers(prev => prev.map(layer => ({ ...layer, blurA: val })));
  };

  const handleGlobalBlurBChange = (val) => {
    setGlobalBlurB(val);
    setLayers(prev => prev.map(layer => ({ ...layer, blurB: val })));
  };

  const randomizeAllAngles = () => {
    setLayers(prev => prev.map(layer => ({
      ...layer,
      angle: Math.floor(Math.random() * 360)
    })));
  };

  const updateLayerParam = (id, key, value) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, [key]: value } : l));
  };

  const renderPipeline = useCallback((canvas, targetWidth, targetHeight, forceNoHelpers = false) => {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    // Scale parameter bounds proportionately for exports
    const resFactor = targetWidth / dimensions.width;

    // Draw Master canvas background
    if (transparentBg) {
      ctx.clearRect(0, 0, targetWidth, targetHeight);
    } else {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }

    const scale = Math.min((targetWidth * artworkScale) / svgMeta.vw, (targetHeight * artworkScale) / svgMeta.vh);
    const translateX = (targetWidth - svgMeta.vw * scale) / 2 - svgMeta.vx * scale;
    const translateY = (targetHeight - svgMeta.vh * scale) / 2 - svgMeta.vy * scale;

    let helperGuideData = null;

    // Generate circular mask buffer offscreen if active
    let maskCanvas = null;
    let maskCtx = null;
    if (useCircularMask) {
      maskCanvas = document.createElement('canvas');
      maskCanvas.width = targetWidth;
      maskCanvas.height = targetHeight;
      maskCtx = maskCanvas.getContext('2d');

      const mX = (maskX / 100) * targetWidth;
      const mY = (maskY / 100) * targetHeight;
      const mR = maskRadius * resFactor;
      const mBlurA = maskBlurA * resFactor;
      const mBlurB = maskBlurB * resFactor;

      // Clean, mathematically perfect radial gradient mask transition without double-exposure bands
      const rStart = Math.max(0, mR - mBlurA);
      const rEnd = mR + mBlurB;

      const maskGrad = maskCtx.createRadialGradient(mX, mY, rStart, mX, mY, rEnd);
      maskGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      maskGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      maskCtx.save();
      maskCtx.globalAlpha = maskOpacity;
      maskCtx.fillStyle = maskGrad;
      maskCtx.fillRect(0, 0, targetWidth, targetHeight);
      maskCtx.restore();
    }

    layers.forEach(layer => {
      if (!layer.visible) return;

      const useAlphaCutout = transparentBg && layer.role === 'hole';
      const drawColor = useAlphaCutout ? '#ffffff' : (layer.role === 'hole' ? bgColor : primaryColor);

      const drawShapeOnContext = (targetCtx) => {
        targetCtx.save();
        targetCtx.translate(translateX, translateY);
        targetCtx.scale(scale, scale);

        targetCtx.fillStyle = drawColor;
        targetCtx.beginPath();
        if (layer.type === 'path') {
          const p = new Path2D(layer.d);
          targetCtx.fill(p);
        } else if (layer.type === 'circle') {
          targetCtx.arc(layer.cx, layer.cy, layer.r, 0, Math.PI * 2);
          targetCtx.fill();
        } else if (layer.type === 'rect') {
          if (layer.rx > 0) {
            targetCtx.roundRect(layer.x, layer.y, layer.width, layer.height, layer.rx);
          } else {
            targetCtx.rect(layer.x, layer.y, layer.width, layer.height);
          }
          targetCtx.fill();
        }
        targetCtx.restore();
      };

      // Vector boundaries mapping
      const offscreenShape = document.createElement('canvas');
      offscreenShape.width = targetWidth;
      offscreenShape.height = targetHeight;
      const osCtx = offscreenShape.getContext('2d');
      drawShapeOnContext(osCtx);

      const rad = (layer.angle * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      const rawPixels = osCtx.getImageData(0, 0, targetWidth, targetHeight);
      const pixelData = rawPixels.data;

      let sumX = 0, sumY = 0, activeCount = 0;
      const scanStep = Math.max(1, Math.floor(targetWidth / 200));
      
      for (let y = 0; y < targetHeight; y += scanStep) {
        for (let x = 0; x < targetWidth; x += scanStep) {
          const idx = (y * targetWidth + x) * 4;
          if (pixelData[idx + 3] > 10) {
            sumX += x;
            sumY += y;
            activeCount++;
          }
        }
      }

      let cx = targetWidth / 2;
      let cy = targetHeight / 2;
      let tMin = -targetWidth / 3;
      let tMax = targetWidth / 3;

      if (activeCount > 0) {
        cx = sumX / activeCount;
        cy = sumY / activeCount;

        let foundMin = Infinity;
        let foundMax = -Infinity;

        for (let y = 0; y < targetHeight; y += scanStep) {
          for (let x = 0; x < targetWidth; x += scanStep) {
            const idx = (y * targetWidth + x) * 4;
            if (pixelData[idx + 3] > 10) {
              const t = (x - cx) * cos + (y - cy) * sin;
              if (t < foundMin) foundMin = t;
              if (t > foundMax) foundMax = t;
            }
          }
        }

        tMin = foundMin - 5 * resFactor;
        tMax = foundMax + 5 * resFactor;
      }

      if (Math.abs(tMax - tMin) < 10) {
        tMin -= 10;
        tMax += 10;
      }

      if (layer.id === selectedLayerId && activeCount > 0 && !forceNoHelpers) {
        helperGuideData = {
          startX: cx + tMin * cos,
          startY: cy + tMin * sin,
          endX: cx + tMax * cos,
          endY: cy + tMax * sin,
          cx, cy
        };
      }

      const isBlurred = layer.blurA > 0 || layer.blurB > 0;

      // Draw helper function with support for both blurred and sharp elements
      const drawLayerOutputs = (blurredBuffer) => {
        const shapeRenderCanvas = document.createElement('canvas');
        shapeRenderCanvas.width = targetWidth;
        shapeRenderCanvas.height = targetHeight;
        const srCtx = shapeRenderCanvas.getContext('2d');

        if (useCircularMask && maskCanvas) {
          // Sharp Layer Outside circular filter mask (Inverted alpha calculation)
          const sharpCanvas = document.createElement('canvas');
          sharpCanvas.width = targetWidth;
          sharpCanvas.height = targetHeight;
          const shCtx = sharpCanvas.getContext('2d');
          
          shCtx.drawImage(offscreenShape, 0, 0);
          shCtx.globalCompositeOperation = 'destination-out';
          shCtx.drawImage(maskCanvas, 0, 0);

          // Now draw the fully blurred buffer first
          srCtx.drawImage(blurredBuffer, 0, 0);
          
          // Draw the masked sharp shape on top of it.
          // This naturally blends them: Blurred * Mask + Sharp * (1 - Mask) without alpha drop (no halos!)
          srCtx.drawImage(sharpCanvas, 0, 0);
        } else {
          srCtx.drawImage(blurredBuffer, 0, 0);
        }

        ctx.save();
        ctx.globalAlpha = layer.opacity;
        if (useAlphaCutout) {
          ctx.globalCompositeOperation = 'destination-out';
        }
        ctx.drawImage(shapeRenderCanvas, 0, 0);
        ctx.restore();
      };

      if (!isBlurred) {
        // Handle sharp rendering with masking
        drawLayerOutputs(offscreenShape);
        return;
      }

      const offscreenAccum = document.createElement('canvas');
      offscreenAccum.width = targetWidth;
      offscreenAccum.height = targetHeight;
      const accumCtx = offscreenAccum.getContext('2d');

      const getCoordsAtPercent = (p) => {
        const dist = tMin + p * (tMax - tMin);
        return {
          x: cx + dist * cos,
          y: cy + dist * sin
        };
      };

      const step = 1 / (slices - 1);

      // Slice Accumulation Loop (Additive Partition of Unity)
      for (let i = 0; i < slices; i++) {
        const progress = i / (slices - 1);
        
        const rawBlurRadius = layer.blurA + (layer.blurB - layer.blurA) * progress;
        const blurRadius = rawBlurRadius * resFactor;

        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = targetWidth;
        sliceCanvas.height = targetHeight;
        const sliceCtx = sliceCanvas.getContext('2d');

        sliceCtx.filter = `blur(${Math.max(0.1, blurRadius)}px)`;
        sliceCtx.drawImage(offscreenShape, 0, 0);

        sliceCtx.filter = 'none';
        sliceCtx.globalCompositeOperation = 'destination-in';

        let cStart, cEnd, sliceGrad;

        if (i === 0) {
          cStart = getCoordsAtPercent(0);
          cEnd = getCoordsAtPercent(step);
          sliceGrad = sliceCtx.createLinearGradient(cStart.x, cStart.y, cEnd.x, cEnd.y);
          sliceGrad.addColorStop(0, 'rgba(255,255,255,1)');
          sliceGrad.addColorStop(1, 'rgba(255,255,255,0)');
        } else if (i === slices - 1) {
          cStart = getCoordsAtPercent(1 - step);
          cEnd = getCoordsAtPercent(1);
          sliceGrad = sliceCtx.createLinearGradient(cStart.x, cStart.y, cEnd.x, cEnd.y);
          sliceGrad.addColorStop(0, 'rgba(255,255,255,0)');
          sliceGrad.addColorStop(1, 'rgba(255,255,255,1)');
        } else {
          cStart = getCoordsAtPercent(progress - step);
          cEnd = getCoordsAtPercent(progress + step);
          sliceGrad = sliceCtx.createLinearGradient(cStart.x, cStart.y, cEnd.x, cEnd.y);
          sliceGrad.addColorStop(0, 'rgba(255,255,255,0)');
          sliceGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
          sliceGrad.addColorStop(1, 'rgba(255,255,255,0)');
        }

        sliceCtx.fillStyle = sliceGrad;
        sliceCtx.fillRect(0, 0, targetWidth, targetHeight);

        accumCtx.save();
        accumCtx.globalCompositeOperation = 'lighter';
        accumCtx.drawImage(sliceCanvas, 0, 0);
        accumCtx.restore();
      }

      drawLayerOutputs(offscreenAccum);
    });

    if (ditherAmount > 0) {
      const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
      const data = imgData.data;
      const grainSize = Math.max(1, Math.round(ditherSize * resFactor));

      for (let y = 0; y < targetHeight; y += grainSize) {
        for (let x = 0; x < targetWidth; x += grainSize) {
          const noise = (Math.random() - 0.5) * ditherAmount * 255;

          for (let dy = 0; dy < grainSize && (y + dy) < targetHeight; dy++) {
            for (let dx = 0; dx < grainSize && (x + dx) < targetWidth; dx++) {
              const idx = ((y + dy) * targetWidth + (x + dx)) * 4;
              if (data[idx + 3] > 0) {
                data[idx] = Math.min(255, Math.max(0, data[idx] + noise));     // Red
                data[idx + 1] = Math.min(255, Math.max(0, data[idx + 1] + noise)); // Green
                data[idx + 2] = Math.min(255, Math.max(0, data[idx + 2] + noise)); // Blue
              }
            }
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    if (showHelper && helperGuideData && !forceNoHelpers) {
      const { startX, startY, endX, endY } = helperGuideData;
      const activeLayer = layers.find(l => l.id === selectedLayerId);

      if (activeLayer) {
        ctx.save();

        // Guide line
        ctx.strokeStyle = '#22d3ee'; // Cyan-400
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = '#10b981';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(startX, startY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(endX, endY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (activeLayer.blurA > 0) {
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(startX, startY, 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (activeLayer.blurB > 0) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(endX, endY, 14, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`A: ${activeLayer.blurA}px`, startX, startY - 14);
        ctx.fillText(`B: ${activeLayer.blurB}px`, endX, endY - 18);

        ctx.restore();
      }
    }

    // Render Circular Mask Photoshop guides
    if (useCircularMask && showMaskHelper && !forceNoHelpers) {
      const mX = (maskX / 100) * targetWidth;
      const mY = (maskY / 100) * targetHeight;
      const mR = maskRadius * resFactor;
      const mBlurA = maskBlurA * resFactor;
      const mBlurB = maskBlurB * resFactor;

      ctx.save();

      // Main Outer Mask Radius
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)'; // Cyan-400
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(mX, mY, mR, 0, Math.PI * 2);
      ctx.stroke();

      // Inside Edge Blur Limit A
      if (mR > mBlurA) {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)'; // Emerald Green
        ctx.lineWidth = 1.5;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.arc(mX, mY, mR - mBlurA, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Outside Edge Blur Limit B
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)'; // Rose Red
      ctx.lineWidth = 1.5;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.arc(mX, mY, mR + mBlurB, 0, Math.PI * 2);
      ctx.stroke();

      // Center Handle crosshair
      ctx.setLineDash([]);
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mX, mY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mX - 12, mY); ctx.lineTo(mX + 12, mY);
      ctx.moveTo(mX, mY - 12); ctx.lineTo(mX, mY + 12);
      ctx.stroke();

      // Label
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`FILTER MASK: R ${maskRadius}px`, mX, mY - 18);

      ctx.restore();
    }
  }, [
    layers, bgColor, primaryColor, slices, ditherAmount, ditherSize, dimensions, 
    svgMeta, selectedLayerId, showHelper, transparentBg, artworkScale,
    useCircularMask, maskX, maskY, maskRadius, maskBlurA, maskBlurB, maskOpacity, showMaskHelper
  ]);

  // Handle preview rendering updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      renderPipeline(canvas, dimensions.width, dimensions.height, false);
    }
  }, [renderPipeline, dimensions]);

  // Exports at high resolution without guide overlays
  const downloadCanvasAsPNG = () => {
    const exportCanvas = document.createElement('canvas');
    renderPipeline(exportCanvas, exportSize, exportSize, true); // true completely strips guide helpers during generation
    
    const url = exportCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-blur-${exportSize}px.png`;
    a.click();
  };

  const selectedLayer = layers.find(l => l.id === selectedLayerId);

  return (
    <div className="flex h-screen w-full bg-[#0a0d12] text-slate-200 font-sans overflow-hidden select-none">
      
      {/* Left Sidebar Menu */}
      <div className="w-[380px] border-r border-slate-800 bg-[#0d1117] flex flex-col shadow-2xl z-10">
        
        {/* Header Branding */}
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg text-white">
              <Layers size={18} className="animate-pulse" />
            </div>
            <div>
              <h1 className="text-md font-bold tracking-tight text-white flex items-center gap-1.5">
                Raster Smart Blur
                <span className="text-[9px] bg-cyan-500/10 text-cyan-400 px-1.5 py-0.5 rounded font-mono">v3.2</span>
              </h1>
              <p className="text-[11px] text-slate-500">Photoshop circular mask & progressive cuts</p>
            </div>
          </div>
        </div>

        {/* Dynamic Workspace Panels */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-6">
          
          {/* SVG Code Intake */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                <Code size={13} className="text-slate-500" /> Vector SVG Input
              </label>
              <div className="flex gap-1.5">
                <button 
                  onClick={() => setSvgInput(SAMPLE_SVGS.figmaO)}
                  className="text-[10px] bg-slate-800 hover:bg-slate-700 px-2 py-0.5 rounded transition"
                >
                  Figma Ring
                </button>
                <button 
                  onClick={() => setSvgInput(SAMPLE_SVGS.starHole)}
                  className="text-[10px] bg-slate-800 hover:bg-slate-700 px-2 py-0.5 rounded transition"
                >
                  Star Hole
                </button>
              </div>
            </div>
            <textarea
              className="w-full h-24 bg-[#070a0e] border border-slate-800 rounded-lg p-2.5 text-[10px] font-mono text-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500/50 resize-none transition"
              value={svgInput}
              onChange={(e) => setSvgInput(e.target.value)}
              placeholder="Paste SVG code..."
            />
            {error && <div className="text-red-400 text-[10px] bg-red-950/20 px-2 py-1 rounded border border-red-900/30">{error}</div>}
          </div>

          {/* Global Master Controls Block */}
          <div className="flex flex-col gap-4 bg-slate-900/30 p-3.5 rounded-xl border border-slate-800/80">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
              <Globe size={14} className="text-cyan-400" />
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Global Master Controls
              </h3>
            </div>

            {/* Global Blur Side A */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400 font-medium">Master Blur Side A (Start)</span>
                <span className="font-mono text-emerald-400">{globalBlurA}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="120"
                value={globalBlurA}
                onChange={(e) => handleGlobalBlurAChange(Number(e.target.value))}
                className="w-full accent-emerald-500 bg-slate-800 h-1 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Global Blur Side B */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400 font-medium">Master Blur Side B (End)</span>
                <span className="font-mono text-rose-400">{globalBlurB}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="120"
                value={globalBlurB}
                onChange={(e) => handleGlobalBlurBChange(Number(e.target.value))}
                className="w-full accent-rose-500 bg-slate-800 h-1 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Slices */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400 font-medium">Gradient Slices (Smoothness)</span>
                <span className="font-mono text-cyan-400">{slices} Bands</span>
              </div>
              <input
                type="range"
                min="5"
                max="30"
                value={slices}
                onChange={(e) => setSlices(Number(e.target.value))}
                className="w-full accent-cyan-500 bg-slate-800 h-1 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Artwork Scale Slider */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-slate-400 font-medium flex items-center gap-1">
                  <Move size={12} className="text-cyan-400" /> Artwork Scale
                </span>
                <span className="text-cyan-400 font-bold font-mono">{Math.round(artworkScale * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={artworkScale}
                onChange={(e) => setArtworkScale(Number(e.target.value))}
                className="w-full accent-cyan-500 bg-slate-800 h-1 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <button
              onClick={randomizeAllAngles}
              className="w-full py-2 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 rounded-lg text-[11px] font-semibold transition flex items-center justify-center gap-1.5"
            >
              <RefreshCw size={11} />
              Randomize Angle Vectors
            </button>
          </div>

          {/* Extracted Layer List Manager */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
              <SlidersHorizontal size={13} className="text-slate-500" /> Extracted Sub-Paths & Holes
            </label>
            <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto border border-slate-800/80 rounded-lg bg-[#070a0e] p-1.5 scrollbar-thin">
              {layers.map((layer) => (
                <div
                  key={layer.id}
                  onClick={() => setSelectedLayerId(layer.id)}
                  className={`flex items-center justify-between p-2 rounded-md cursor-pointer transition ${selectedLayerId === layer.id ? 'bg-cyan-500/10 border border-cyan-500/30' : 'hover:bg-slate-800/50 border border-transparent'}`}
                >
                  <div className="flex items-center gap-2">
                    <span 
                      className="w-3.5 h-3.5 rounded border border-slate-700 block" 
                      style={{ backgroundColor: layer.role === 'hole' ? (transparentBg ? 'transparent' : bgColor) : primaryColor }}
                    />
                    <span className="text-[11px] font-medium text-slate-300 truncate max-w-[170px]">
                      {layer.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                    <select
                      value={layer.role}
                      onChange={(e) => updateLayerParam(layer.id, 'role', e.target.value)}
                      className="text-[9px] bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-slate-300 focus:outline-none cursor-pointer"
                    >
                      <option value="primary">Primary</option>
                      <option value="hole">Hole (BG)</option>
                    </select>
                    <button
                      onClick={() => updateLayerParam(layer.id, 'visible', !layer.visible)}
                      className="text-slate-400 hover:text-white transition"
                    >
                      {layer.visible ? <Eye size={12} /> : <EyeOff size={12} className="text-slate-600" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Selected Layer Fine-Tuning */}
          {selectedLayer && (
            <div className="flex flex-col gap-4 bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={12} /> Fine-Tune Layer
                </h3>
                <span className="text-[10px] text-slate-500 truncate max-w-[150px]">{selectedLayer.label}</span>
              </div>

              {/* Layer Angle */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Blur Direction Angle</span>
                  <span className="font-mono text-cyan-400">{selectedLayer.angle}°</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="359"
                  value={selectedLayer.angle}
                  onChange={(e) => updateLayerParam(selectedLayer.id, 'angle', Number(e.target.value))}
                  className="w-full accent-cyan-500 bg-slate-800 h-1 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Layer Blur Side A */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Blur Side A (Start)</span>
                  <span className="font-mono text-emerald-400">{selectedLayer.blurA}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="120"
                  value={selectedLayer.blurA}
                  onChange={(e) => updateLayerParam(selectedLayer.id, 'blurA', Number(e.target.value))}
                  className="w-full accent-emerald-500 bg-slate-800 h-1 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Layer Blur Side B */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Blur Side B (End)</span>
                  <span className="font-mono text-rose-400">{selectedLayer.blurB}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="120"
                  value={selectedLayer.blurB}
                  onChange={(e) => updateLayerParam(selectedLayer.id, 'blurB', Number(e.target.value))}
                  className="w-full accent-rose-500 bg-slate-800 h-1 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Layer Opacity */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Layer Opacity</span>
                  <span className="font-mono text-cyan-400">{Math.round(selectedLayer.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={selectedLayer.opacity}
                  onChange={(e) => updateLayerParam(selectedLayer.id, 'opacity', Number(e.target.value))}
                  className="w-full accent-cyan-500 bg-slate-800 h-1 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* Radial Filter Mask Settings Block (Photoshop Smart Filter Mask) */}
          <div className="flex flex-col gap-4 bg-cyan-950/20 p-3.5 rounded-xl border border-cyan-800/30">
            <div className="flex items-center justify-between border-b border-cyan-800/20 pb-2">
              <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <Disc size={13} /> Circular Filter Mask
              </h3>
              <button 
                onClick={() => setUseCircularMask(!useCircularMask)}
                className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 focus:outline-none ${useCircularMask ? 'bg-cyan-500' : 'bg-slate-800'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform duration-200 shadow-md ${useCircularMask ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>

            {useCircularMask && (
              <React.Fragment>
                {/* Mask Positioning X */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Mask Position X</span>
                    <span className="font-mono text-cyan-400">{maskX}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={maskX}
                    onChange={(e) => setMaskX(Number(e.target.value))}
                    className="w-full accent-cyan-500 bg-slate-800 h-1 cursor-pointer"
                  />
                </div>

                {/* Mask Positioning Y */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Mask Position Y</span>
                    <span className="font-mono text-cyan-400">{maskY}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={maskY}
                    onChange={(e) => setMaskY(Number(e.target.value))}
                    className="w-full accent-cyan-500 bg-slate-800 h-1 cursor-pointer"
                  />
                </div>

                {/* Mask Radius Size */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Mask Radius Size</span>
                    <span className="font-mono text-cyan-400">{maskRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="400"
                    value={maskRadius}
                    onChange={(e) => setMaskRadius(Number(e.target.value))}
                    className="w-full accent-cyan-500 bg-slate-800 h-1 cursor-pointer"
                  />
                </div>

                {/* Mask Blur A */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Inner Mask Edge Blur (A)</span>
                    <span className="font-mono text-emerald-400">{maskBlurA}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="150"
                    value={maskBlurA}
                    onChange={(e) => setMaskBlurA(Number(e.target.value))}
                    className="w-full accent-emerald-500 bg-slate-800 h-1 cursor-pointer"
                  />
                </div>

                {/* Mask Blur B */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Outer Mask Edge Blur (B)</span>
                    <span className="font-mono text-rose-400">{maskBlurB}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="150"
                    value={maskBlurB}
                    onChange={(e) => setMaskBlurB(Number(e.target.value))}
                    className="w-full accent-rose-500 bg-slate-800 h-1 cursor-pointer"
                  />
                </div>

                {/* Mask Opacity */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Filter Mask Weight (Opacity)</span>
                    <span className="font-mono text-cyan-400">{Math.round(maskOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={maskOpacity}
                    onChange={(e) => setMaskOpacity(Number(e.target.value))}
                    className="w-full accent-cyan-500 bg-slate-800 h-1 cursor-pointer"
                  />
                </div>

                {/* Mask Helper Guide Toggle */}
                <div className="flex items-center justify-between bg-[#0b1320] p-2 rounded border border-cyan-500/10">
                  <span className="text-[10px] text-slate-300">Render Mask Visual Guides</span>
                  <button 
                    onClick={() => setShowMaskHelper(!showMaskHelper)}
                    className={`w-7 h-4 rounded-full p-0.5 transition-colors focus:outline-none ${showMaskHelper ? 'bg-cyan-500' : 'bg-slate-800'}`}
                  >
                    <div className={`w-3 h-3 rounded-full bg-white transition-transform ${showMaskHelper ? 'translate-x-3' : 'translate-x-0'}`} />
                  </button>
                </div>
              </React.Fragment>
            )}
          </div>

          {/* Color & Aesthetic Parameters */}
          <div className="flex flex-col gap-4 bg-[#070a0e] p-3.5 rounded-xl border border-slate-800/80">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Palette size={12} /> Color & Aesthetics
            </h3>

            {/* Switch 1: Helper Overlay Tumbler */}
            <div className="flex items-center justify-between bg-slate-900/40 p-2.5 rounded-lg border border-slate-800/60">
              <div className="flex items-center gap-2">
                <Navigation size={14} className="text-cyan-400" />
                <span className="text-[11px] text-slate-300 font-semibold">Render Helper Guides</span>
              </div>
              <button 
                onClick={() => setShowHelper(!showHelper)}
                className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 focus:outline-none ${showHelper ? 'bg-cyan-500' : 'bg-slate-800'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform duration-200 shadow-md ${showHelper ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Switch 2: Transparent BG Alpha Tumbler */}
            <div className="flex items-center justify-between bg-slate-900/40 p-2.5 rounded-lg border border-slate-800/60">
              <div className="flex items-center gap-2">
                <EyeOff size={14} className="text-purple-400" />
                <span className="text-[11px] text-slate-300 font-semibold">Transparent Cutouts (Alpha Holes)</span>
              </div>
              <button 
                onClick={() => setTransparentBg(!transparentBg)}
                className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 focus:outline-none ${transparentBg ? 'bg-purple-500' : 'bg-slate-800'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform duration-200 shadow-md ${transparentBg ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* Custom Background Color */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] text-slate-400 font-semibold">Master Background Color (Holes)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  disabled={transparentBg}
                  className={`w-7 h-7 rounded cursor-pointer bg-transparent border-0 ${transparentBg ? 'opacity-30 cursor-not-allowed' : ''}`}
                />
                <input
                  type="text"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  disabled={transparentBg}
                  className={`flex-1 bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[11px] font-mono text-slate-300 focus:outline-none focus:ring-1 focus:ring-cyan-500 uppercase ${transparentBg ? 'opacity-30 cursor-not-allowed' : ''}`}
                />
              </div>
            </div>

            {/* Custom Primary Shape Color */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] text-slate-400 font-semibold">Primary Shapes Fill Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
                <input
                  type="text"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[11px] font-mono text-slate-300 focus:outline-none focus:ring-1 focus:ring-cyan-500 uppercase"
                />
              </div>
            </div>

            {/* Thin Dither / Grain Amount */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Thin Dither (Grain Noise)</span>
                <span className="font-mono text-cyan-400">{Math.round(ditherAmount * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="0.3"
                step="0.01"
                value={ditherAmount}
                onChange={(e) => setDitherAmount(Number(e.target.value))}
                className="w-full accent-cyan-500 bg-slate-800 h-1"
              />
            </div>

            {/* Dither Pixel Size */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-slate-400">Dither Pixel Size</span>
              <div className="grid grid-cols-4 gap-1.5 bg-slate-900 p-1 rounded-lg border border-slate-800">
                {[1, 2, 3, 4].map((size) => (
                  <button
                    key={size}
                    onClick={() => setDitherSize(size)}
                    className={`py-1 text-[10px] rounded font-medium transition ${ditherSize === size ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    {size}px
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Action Panel Footer */}
        <div className="p-5 border-t border-slate-800 bg-[#070a0e]/90 flex flex-col gap-4">
          
          {/* Custom Export Size Slider */}
          <div className="flex flex-col gap-1.5 bg-slate-900 p-3 rounded-xl border border-slate-800">
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400 font-semibold flex items-center gap-1"><Maximize2 size={12} /> Target Export Scale</span>
              <span className="text-cyan-400 font-bold font-mono">{exportSize} × {exportSize}px</span>
            </div>
            <input
              type="range"
              min="2000"
              max="5000"
              step="100"
              value={exportSize}
              onChange={(e) => setExportSize(Number(e.target.value))}
              className="w-full accent-cyan-500 bg-slate-800 h-1 mt-1 cursor-pointer"
            />
          </div>

          <button
            onClick={downloadCanvasAsPNG}
            className="w-full py-2.5 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 active:scale-95 shadow-lg shadow-cyan-500/10"
          >
            <Download size={14} /> Download HQ PNG ({exportSize}px)
          </button>
        </div>
      </div>

      {/* Main Interactive Work Area */}
      <div className="flex-1 relative flex flex-col items-center justify-center bg-[#070a0e]">
        
        {/* Backdrop Checkered Grate (Constant visualizer for transparent mode) */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-40" 
          style={{
            backgroundImage: `linear-gradient(45deg, #161e2b 25%, transparent 25%, transparent 75%, #161e2b 75%, #161e2b), linear-gradient(45deg, #161e2b 25%, transparent 25%, transparent 75%, #161e2b 75%, #161e2b)`,
            backgroundSize: `24px 24px`,
            backgroundPosition: `0 0, 12px 12px`
          }}
        />

        {/* Canvas Display Frame */}
        <div className="relative w-full h-full max-w-4xl max-h-[80%] flex items-center justify-center p-8">
          <div className="bg-[#0f141d]/80 p-3 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden flex items-center justify-center backdrop-blur-sm">
            <canvas 
              ref={canvasRef}
              className="max-w-full max-h-full rounded-lg object-contain shadow-inner cursor-crosshair"
              style={{
                width: dimensions.width,
                height: dimensions.height,
                backgroundImage: transparentBg ? `linear-gradient(45deg, #bbb 25%, transparent 25%, transparent 75%, #bbb 75%, #bbb), linear-gradient(45deg, #bbb 25%, transparent 25%, transparent 75%, #bbb 75%, #bbb)` : 'none',
                backgroundSize: '16px 16px',
                backgroundPosition: '0 0, 8px 8px',
                backgroundColor: transparentBg ? '#f0f0f0' : 'transparent'
              }}
            />
          </div>
        </div>

        {/* Dynamic Status / Info Bar */}
        <div className="absolute bottom-6 flex items-center gap-4 bg-slate-900/60 backdrop-blur border border-slate-800 px-4 py-2.5 rounded-full text-[11px] text-slate-400 shadow-xl">
          <span className="flex items-center gap-1">
            <Check size={12} className="text-cyan-400" /> 
            {transparentBg ? 'Alpha-Cut Mode' : 'Standard Paint Mode'}
          </span>
          {useCircularMask && (
            <>
              <span className="h-3 w-[1px] bg-slate-800" />
              <span className="text-cyan-400 font-semibold flex items-center gap-1">
                <Target size={12} /> Mask Active
              </span>
            </>
          )}
          <span className="h-3 w-[1px] bg-slate-800" />
          <span>Canvas viewport: <span className="font-mono text-slate-300">{dimensions.width}×{dimensions.height}px</span></span>
          <span className="h-3 w-[1px] bg-slate-800" />
          <span>Dither: <span className="font-mono text-slate-300">{ditherSize}px</span></span>
        </div>
      </div>
    </div>
  );
}