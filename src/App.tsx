import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type CSSProperties } from 'react';
import { Activity, Camera, Music2, CircleHelp, Download, Eraser, FolderOpen, Grid3X3, Hand, Lock, Move, Pencil, Play, RotateCcw, Save, Sparkles, Unlock, Square, Circle, PaintBucket, Settings2, Scissors, MousePointer2, Bone, Lasso, Scan, ZoomIn, Brush, PencilLine, Waves, Spline, Pipette, Crosshair, Dumbbell, SlidersHorizontal } from 'lucide-react';
import { identityLayerTransform, sampleMesh, sampleLayer, sampleEffect, putStudioKey } from './studioChannels';
import { applyMotionEasing, createRigPreset, createSceneChunk, defaultMeshPoints, normalizeRig, solveTwoBoneIK, starterRig, createBlankRig, type CraftRig, type MotionKeyframe, type SceneChunk, type SceneLayer, type StudioKey, type Vec2 } from './rig';
import { bindLayerArtwork, captureMeshBindPose, captureRigPose, triangleAffine, assertValidAnimationDocument, artworkBoundsMesh, meshTopologyErrors, smoothMeshVertex, removeArtworkMesh, mirrorVertexInfluences, editMeshVertex, restoreProjectBackup, animationDocumentFrameToScene, createBlankCel, createBone, deformPointWithArtworkMesh, duplicateCel, duplicateLayer as duplicateAnimationLayer, mergeVectorLayerDown, exposureAtFrame, mergeSceneIntoAnimationDocument, moveExposure, shiftExposures, paintArtworkMeshVertex, refineArtworkMesh, reparentLayer, removeExposure, sceneToAnimationDocument, solveFabrikChain, type AnimationDocument, type ArtworkMesh, type Bone2 } from './animationDocument';
import { eraseVectorStroke, type EraserSettings } from './eraserWorkflow';
import { brushDefaults, defaultBrush, parseBrush, stabilizedPoint, documentBrushWidth, type BrushKind, type BrushSettings } from './brushWorkflow';
import { resampleStroke, deleteStrokeNode, moveStrokeNode, strokeIntersectsRect, joinStrokes, strokeBounds, transformStroke } from './drawing';
import { trimStroke, strokeLength, taperStroke, distanceToSegment, hitTestStroke, insertPointOnStroke, isPointInPolygon, lassoStrokeIndices, pressureWidth, setSmoothNodeHandles, clearNodeHandles, splitStrokeAtPoint, rotateStroke, scaleStroke, shapePoints, smoothStroke, translateStroke } from './drawing';
import { screenToDocument, zoomAtPoint, pointerPressure, pointerHitRadius } from './viewport';
import { playbackFrame, timelineFrameAt } from './playback';
import { deleteProject, listScenes, loadAnimationDocument, loadScene, saveProject, saveRecoverySnapshot, listRecoverySnapshots, type RecoverySnapshot } from './storage';
import { restoreRigBindBones, readLibrary, writeLibrary, instantiateLibraryRig, mirrorRigBranch, removeRigBone, duplicateRigBranch, moveRigJoint, translateRigBranches, transformRigBranches, type LibraryEntry } from './studioLibrary';
import { traceScanContours } from './vectorize';
import { buildWeightedLimbMesh, deformSkinMesh, type SkinBoneTransform } from './skinning';
import { archiveCloudProject, createCloudProject, createGpuRenderJob, getCloudProject, getGpuRenderJob, listCloudProjects, updateCloudProject, type CloudProject, type GpuRenderJob } from './api';
import AIStudioPanel from './ai/AIStudioPanel';
import { applyAIProjectPatch } from './ai/projectPatch';
import { buildRifeInterpolationPatch, interpolateRifeFrames } from './ai/frameInterpolation';

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

type SelectionHandle = 'move' | 'scale' | 'rotate' | 'skew';
function selectionHandles(b: NonNullable<ReturnType<typeof strokeBounds>>, w:number, h:number):Record<SelectionHandle,Vec2> {
  return {move:{x:b.left+b.width/2,y:b.top+b.height/2},
    scale:{x:b.left+b.width+5/w,y:b.top+b.height+5/h},
    rotate:{x:b.left+b.width/2,y:b.top-25/h},
    skew:{x:b.left+b.width+5/w,y:b.top-5/h}};
}
function isCustomDescendant(bones: CraftRig['bones'], candidateId: string, ancestorId: string): boolean {
  let current = bones.find(bone => bone.id === candidateId);
  const visited = new Set<string>();
  while (current?.parentId) {
    if (current.parentId === ancestorId) return true;
    if (visited.has(current.parentId)) return true;
    visited.add(current.parentId);
    current = bones.find(bone => bone.id === current?.parentId);
  }
  return false;
}

export default function App() {
  const [rig, setRig] = useState<CraftRig>(() => createBlankRig());
  const cloudHydrationIdRef = useRef<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [sceneId, setSceneId] = useState(() => location.pathname.split('/').filter(Boolean).pop() || 'scene-001');
  const [sceneName, setSceneName] = useState('Untitled scene');
  const [documentWidth, setDocumentWidth] = useState(1080);
  const [documentHeight, setDocumentHeight] = useState(1920);
  const [backgroundColor,setBackgroundColor]=useState('#10141d');
  const [backgroundTransparent,setBackgroundTransparent]=useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [compactWorkspace,setCompactWorkspace]=useState(()=>{try{return localStorage.getItem('craftos-workspace-density')==='compact';}catch{return false;}});
  const changeWorkspaceDensity=(compact:boolean)=>{setCompactWorkspace(compact);try{localStorage.setItem('craftos-workspace-density',compact?'compact':'comfortable');}catch{/* storage unavailable */}};
  const [mobileInspector,setMobileInspector]=useState(false);
  // Browsers only permit orientation locking in fullscreen on supported devices.
  const [fullscreen,setFullscreen]=useState(false);
  useEffect(()=>{
    const sync=()=>setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange',sync);
    return ()=>document.removeEventListener('fullscreenchange',sync);
  },[]);
  const enterLandscape=async()=>{
    try {
      if(!document.fullscreenElement && document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen();
      const orientation=screen.orientation as ScreenOrientation & {lock?:(value:string)=>Promise<void>};
      if(orientation?.lock) await orientation.lock('landscape');
    } catch { /* Unsupported or denied: rotate the device manually. */ }
  };
  useEffect(()=>{
    if(!fullscreen) return;
    return ()=>{try{screen.orientation?.unlock?.();}catch{/* unsupported */}};
  },[fullscreen]);
  type WorkspaceLayout = { inspector: boolean; timeline: boolean; tools: boolean; focus: boolean; inspectorWidth: number; timelineHeight: number };
  const defaultLayout: WorkspaceLayout = {inspector:true,timeline:true,tools:true,focus:false,inspectorWidth:300,timelineHeight:220};
  const [layout,setLayout]=useState<WorkspaceLayout>(()=>{try {const raw=JSON.parse(localStorage.getItem('craftos-motion-layout')||'{}');return {...defaultLayout,...raw,inspectorWidth:Math.max(220,Math.min(480,Number(raw.inspectorWidth)||300)),timelineHeight:Math.max(120,Math.min(480,Number(raw.timelineHeight)||220))};}catch{return defaultLayout;}});
  const [layoutMenu,setLayoutMenu]=useState(false);
  useEffect(()=>{
    const dismiss=(event:globalThis.PointerEvent)=>{
      const target=event.target;
      if(target instanceof Element && !target.closest('.rail-family')){
        document.querySelectorAll<HTMLDetailsElement>('.rail-family[open]').forEach(family=>{family.open=false;});
      }
    };
    document.addEventListener('pointerdown',dismiss);
    return ()=>document.removeEventListener('pointerdown',dismiss);
  },[]);

  useEffect(()=>{try{localStorage.setItem('craftos-motion-layout',JSON.stringify(layout));}catch{/* storage unavailable */}},[layout]);
  const resizePanel=(event:PointerEvent<HTMLDivElement>,panel:'inspector'|'timeline')=>{
    event.preventDefault(); const el=event.currentTarget;el.setPointerCapture(event.pointerId);
    const x=event.clientX,y=event.clientY,w=layout.inspectorWidth,h=layout.timelineHeight;
    const move=(e:globalThis.PointerEvent)=>setLayout(old=>({...old,...(panel==='inspector'?{inspectorWidth:Math.max(220,Math.min(480,w+x-e.clientX))}:{timelineHeight:Math.max(120,Math.min(480,h+y-e.clientY))})}));
    const end=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);};
    el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  };

  const [showProjectSettings, setShowProjectSettings] = useState(false);
  const [aiPanelOpen,setAiPanelOpen]=useState(false);
  const spacePanRef = useRef(false);
  const [hydrated, setHydrated] = useState(false);
  const [saved, setSaved] = useState<'saving' | 'saved' | 'cloud' | 'local' | 'error'>('local');
  const [activeTool, setActiveTool] = useState<'select' | 'rig-select' | 'pose' | 'lasso' | 'marquee' | 'eyedropper' | 'node' | 'cut' | 'hand' | 'draw' | 'pencil' | 'sketch' | 'line' | 'rectangle' | 'ellipse' | 'polyline' | 'polygon' | 'freeform' | 'fill' | 'eraser' | 'mesh' | 'weight' | 'bone' | 'zoom'>('select');
  const [showConnections,setShowConnections]=useState(false);
  const [propertyTab,setPropertyTab]=useState<'Tool'|'Object'|'Frame'|'Document'>('Tool');
  useEffect(()=>{setPropertyTab('Tool');},[activeTool]);
  const [showGrid, setShowGrid] = useState(true);
  const [onionSkin, setOnionSkin] = useState(true);
  const [onionSettings,setOnionSettings]=useState({
    drawing:{enabled:true,previous:1,next:1,opacity:0.32,tint:'#ff5ca8'},
    rig:{enabled:true,previous:1,next:1,opacity:0.32,tint:'#00e5ff'}
  });
  const [onionRange, setOnionRange] = useState(1);
  const [onionOpacity, setOnionOpacity] = useState(0.32);
  const [backgroundImage, setBackgroundImage] = useState<string | undefined>(undefined);
  const [scanCleanup, setScanCleanup] = useState(false);
  const [vectorThreshold,setVectorThreshold] = useState(128);
  const [audioDataUrl, setAudioDataUrl] = useState<string | undefined>(undefined);
  const [audioName, setAudioName] = useState<string | undefined>(undefined);
  const [cameraKeys,setCameraKeys]=useState<Array<{frame:number;x:number;y:number;zoom:number;rotation:number}>>([{frame:0,x:0.5,y:0.5,zoom:1,rotation:0}]);
  const [cameraPreview,setCameraPreview]=useState(false);
  const [safeZones,setSafeZones]=useState(true);
  const cameraAt=(frame:number)=>{
    const keys=[...cameraKeys].sort((a,b)=>a.frame-b.frame);
    const a=[...keys].reverse().find(k=>k.frame<=frame)??keys[0],z=keys.find(k=>k.frame>=frame)??keys[keys.length-1];
    const t=Math.max(0,Math.min(1,(frame-a.frame)/Math.max(1,z.frame-a.frame)));
    return {frame,x:a.x+(z.x-a.x)*t,y:a.y+(z.y-a.y)*t,zoom:a.zoom+(z.zoom-a.zoom)*t,rotation:a.rotation+(z.rotation-a.rotation)*t};
  };
  const editCamera=(patch:Partial<{x:number;y:number;zoom:number;rotation:number}>)=>{
    const key={...cameraAt(currentFrame),...patch,frame:currentFrame};
    setCameraKeys(items=>[...items.filter(k=>k.frame!==currentFrame),key].sort((a,b)=>a.frame-b.frame));
  };
  const [audioOffsetFrames,setAudioOffsetFrames]=useState(0);
  const [audioMarkers,setAudioMarkers]=useState<Array<{frame:number;label:string}>>([]);
  const [waveform,setWaveform]=useState<number[]>([]);
  const [audioDuration,setAudioDuration]=useState(0);
  const audioStartedRef=useRef(false);
  const makeScene=(...args:Parameters<typeof createSceneChunk>):SceneChunk=>({...createSceneChunk(...args),studioKeys,effectAmount,audioOffsetFrames,audioMarkers,cameraKeys,backgroundColor,backgroundTransparent,onionSettings,maxBoneInfluences,sceneMarkers});

  const [glowEnabled, setGlowEnabled] = useState(false);
  const [effectMode, setEffectMode] = useState<NonNullable<SceneChunk['effectMode']>>('none');
  const [studioKeys,setStudioKeys]=useState<StudioKey[]>([]);
  const [effectAmount,setEffectAmount]=useState(1);
  const [meshPoints, setMeshPoints] = useState<Vec2[]>(()=>defaultMeshPoints());
  const [strokes, setStrokes] = useState<SceneChunk['drawings']>([]);
  const [animationDocument,setAnimationDocument]=useState<AnimationDocument|null>(null);
  const [localReload,setLocalReload]=useState(0);
  const [layers, setLayers] = useState<SceneLayer[]>([{id:'layer-ink',name:'Ink',visible:true,opacity:1}]);
  const [activeLayerId, setActiveLayerId] = useState('layer-ink');
  const [bindingLayers,setBindingLayers]=useState<string[]>([]);
  const [bindingMode,setBindingMode]=useState<'mesh'|'rigid'>('mesh');
  const imageLayerInput=useRef<HTMLInputElement>(null);
  const imageLayerCache=useRef(new Map<string,HTMLImageElement>());
  const [imageLayerVersion,setImageLayerVersion]=useState(0);
  useEffect(()=>{
    let live=true;
    const celRasterUrls=(animationDocument?.layers??[]).flatMap(layer=>layer.cels.map(cel=>cel.rasterDataUrl).filter((url):url is string=>!!url));
    const urls=new Set([...layers.map(layer=>layer.imageDataUrl).filter((url):url is string=>!!url),...celRasterUrls]);
    for(const url of imageLayerCache.current.keys())if(!urls.has(url))imageLayerCache.current.delete(url);
    for(const url of urls){
      if(imageLayerCache.current.has(url))continue;
      const image=new Image();image.onload=()=>{if(live){imageLayerCache.current.set(url,image);setImageLayerVersion(v=>v+1);}};
      image.src=url;
    }
    return()=>{live=false;};
  },[layers,animationDocument?.layers]);
  const importImageLayer=async(file?:File)=>{
    if(!file)return;
    if(file.size>8*1024*1024){setCloudError('Image must be 8 MB or smaller.');return;}
    try{
      const url=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);});
      const id='image-'+crypto.randomUUID();
      setLayers(items=>[...items,{id,name:file.name,visible:true,locked:false,opacity:1,blendMode:'normal',imageDataUrl:url,imageTransform:{x:0.5,y:0.5,scale:1,rotation:0}}]);
      setActiveLayerId(id);
    }catch{setCloudError('Could not import image.');}
  };

  const [,setStrokeUndo] = useState<SceneChunk['drawings'][]>([]);
  const [,setStrokeRedo] = useState<SceneChunk['drawings'][]>([]);
  const [eraserSize,setEraserSize]=useState<number>(()=>{try{const n=Number(localStorage.getItem('craftos.eraser-size'));return n>=1&&n<=100?n:20;}catch{return 20;}});
  useEffect(()=>{try{localStorage.setItem('craftos.eraser-size',String(eraserSize));}catch{/* storage unavailable */}},[eraserSize]);
  const [brushSettings,setBrushSettings]=useState<Record<BrushKind,BrushSettings>>(()=>{
    const defaults=brushDefaults();
    try {
      const saved=JSON.parse(localStorage.getItem('craftos.brush-settings.v1')??'null');
      if(saved)for(const key of ['draw','pencil','sketch'] as const)if(saved[key])defaults[key]=parseBrush(saved[key],defaults[key]);
    }catch{/* unavailable or invalid preferences */}
    return defaults;
  });
  const brushPresetInput=useRef<HTMLInputElement>(null);
  const brushCursor=useRef<HTMLDivElement>(null);
  const saveProjectBrushes=()=>{try{localStorage.setItem('craftos.project-brushes.'+sceneId,JSON.stringify(brushSettings));setCloudError('Project brush settings saved.');}catch{setCloudError('Could not save project brush settings.');}};
  const loadProjectBrushes=()=>{try{const raw=localStorage.getItem('craftos.project-brushes.'+sceneId);if(!raw)throw new Error('No brush settings saved for this project.');const saved=JSON.parse(raw),defaults=brushDefaults();for(const key of ['draw','pencil','sketch'] as const)if(saved[key])defaults[key]=parseBrush(saved[key],defaults[key]);setBrushSettings(defaults);}catch(error){setCloudError(error instanceof Error?error.message:'Could not load project brushes.');}};
  const exportBrushPreset=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({format:'craftos-brush',version:1,brush:brushSettings[brushKind]},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='craftos-'+brushKind+'-brush.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),2000);};
  const importBrushPreset=async(file?:File)=>{if(!file)return;try{if(file.size>65536)throw new Error('Brush preset is too large');const data=JSON.parse(await file.text());if(data.format!=='craftos-brush'||data.version!==1)throw new Error('Invalid brush preset');const next=parseBrush(data.brush);setBrushSettings(previous=>({...previous,[brushKind]:next}));}catch(error){setCloudError(error instanceof Error?error.message:'Could not import brush preset');}};
  const updateBrushCursor=(event:PointerEvent<HTMLCanvasElement>)=>{const el=brushCursor.current;if(!el)return;const size=brush.sizeSpace==='screen'?brush.width:brush.width*zoom/100;el.style.display='block';el.style.width=size+'px';el.style.height=size+'px';el.style.left=event.clientX+'px';el.style.top=event.clientY+'px';};
  const brushKind:BrushKind=activeTool==='pencil'||activeTool==='sketch'?activeTool:'draw';
  const brush=brushSettings[brushKind];
  const updateBrush=(patch:Partial<BrushSettings>)=>setBrushSettings(previous=>({...previous,[brushKind]:{...previous[brushKind],...patch}}));
  useEffect(()=>{try{localStorage.setItem('craftos.brush-settings.v1',JSON.stringify(brushSettings));}catch{/* storage may be unavailable */}},[brushSettings]);
  const drawColor=brush.color,drawWidth=brush.width,drawSmoothing=brush.smoothing,brushOpacity=brush.opacity,pressureGamma=brush.gamma,taperStart=brush.start,taperEnd=brush.end,brushPreset=brush.preset;
  const setDrawColor=(color:string)=>updateBrush({color}),setDrawWidth=(width:number)=>updateBrush({width}),setDrawSmoothing=(smoothing:number)=>updateBrush({smoothing});
  const setBrushOpacity=(opacity:number)=>updateBrush({opacity}),setPressureGamma=(gamma:number)=>updateBrush({gamma}),setTaperStart=(start:number)=>updateBrush({start}),setTaperEnd=(end:number)=>updateBrush({end}),setBrushPreset=(preset:BrushSettings['preset'])=>updateBrush({preset});
  const [activeStroke, setActiveStroke] = useState<Array<Vec2 & {pressure?:number}> | null>(null);
  const drawingStartRef = useRef<Vec2 | null>(null);
  const shapeDraftRef = useRef<Vec2[]>([]);
  const [boneDraftStart, setBoneDraftStart] = useState<Vec2 | null>(null);
  const [boneDraftEnd, setBoneDraftEnd] = useState<Vec2 | null>(null);
  const [rigMode,setRigMode]=useState<'setup'|'pose'>('setup');
  const [library,setLibrary]=useState<LibraryEntry[]>([]);
  const [libraryName,setLibraryName]=useState('Untitled asset');
  useEffect(()=>{try{setLibrary(readLibrary());}catch{ /* Library can be refreshed from the inspector. */ }},[]);
  const [selectedBoneId, setSelectedBoneId] = useState<string | null>(null);
  const [selectedBoneIds,setSelectedBoneIds]=useState<string[]>([]);
  const [boneDeletePolicy,setBoneDeletePolicy]=useState<'descendants'|'detach'|'reparent'>('detach');
  const [eraserDetails,setEraserDetails]=useState<Omit<EraserSettings,'size'>>(()=>{try{const d=JSON.parse(localStorage.getItem('craftos.eraser-details')||'{}');return {hardness:typeof d.hardness==='number'?clamp(d.hardness,0,1):1,opacity:typeof d.opacity==='number'?clamp(d.opacity,0,1):1,tip:d.tip==='square'?'square':'round',pressure:d.pressure===true};}catch{return {hardness:1,opacity:1,tip:'round',pressure:false};}});
  useEffect(()=>{try{localStorage.setItem('craftos.eraser-details',JSON.stringify(eraserDetails));}catch{/* storage unavailable */}},[eraserDetails]);
  const [eraserMode,setEraserMode]=useState<'stroke'|'segment'>(()=>{try{return localStorage.getItem('craftos.eraser-mode')==='segment'?'segment':'stroke';}catch{return 'stroke';}});
  useEffect(()=>{try{localStorage.setItem('craftos.eraser-mode',eraserMode);}catch{/* storage unavailable */}},[eraserMode]);
  const [marqueeStart,setMarqueeStart]=useState<Vec2|null>(null);
  const [selectedStrokeIndices,setSelectedStrokeIndices]=useState<number[]>([]);
  const [snapSelection,setSnapSelection]=useState(false);
  const [selectedNode,setSelectedNode]=useState<{strokeIndex:number;pointIndex:number}|null>(null);
  const [maxBoneInfluences,setMaxBoneInfluences]=useState(4);
  const [sceneMarkers,setSceneMarkers]=useState<Array<{frame:number;label:string}>>([]);
  const [markerLabel,setMarkerLabel]=useState('Marker');
  const [viewportRotation,setViewportRotation]=useState(0);
  const [weightAmount,setWeightAmount]=useState(0.25);
  const [weightRadius,setWeightRadius]=useState(34);
  const [weightFalloff,setWeightFalloff]=useState<'linear'|'smooth'|'constant'>('linear');
  const [meshResolution,setMeshResolution]=useState(3);
  const [meshElement,setMeshElement]=useState<'vertex'|'edge'|'face'>('vertex');
  const [meshSelection,setMeshSelection]=useState<number[]>([]);
  const [weightMode,setWeightMode]=useState<'add'|'subtract'>('add');
  const [selectedMeshVertex,setSelectedMeshVertex]=useState<number|null>(null);
  const [customRigBinding, setCustomRigBinding] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [showCharacter, setShowCharacter] = useState(false);
  const [viewportPan, setViewportPan] = useState<Vec2>({x:0,y:0});
  const [currentFrame, setCurrentFrame] = useState(0);
  const [timelineZoom,setTimelineZoom]=useState(1);
  const [playing, setPlaying] = useState(false);
  const [playbackStats,setPlaybackStats]=useState({fps:0,late:0,frames:0});
  const [exporting, setExporting] = useState(false);
  const [transparentPng,setTransparentPng]=useState(false);
  const [exportRange,setExportRange]=useState<'scene'|'work'>('scene');
  const [exportAudio,setExportAudio]=useState(true);
  const [pngExport,setPngExport]=useState(false);
  const [localProjects, setLocalProjects] = useState<Pick<SceneChunk,'id'|'name'|'updatedAt'>[]>([]);
  const [localPanel, setLocalPanel] = useState(false);
  const [recoverySnapshots,setRecoverySnapshots]=useState<RecoverySnapshot[]|null>(null);
  const [cloudProjects, setCloudProjects] = useState<CloudProject[]>([]);
  const [cloudPanel, setCloudPanel] = useState(false);
  const [cloudProjectId, setCloudProjectId] = useState<string | null>(null);
  const [cloudRevision, setCloudRevision] = useState<number | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [cloudConflict,setCloudConflict]=useState(false);
  const [gpuJobId,setGpuJobId]=useState<string|null>(null);
  const [gpuJob,setGpuJob]=useState<GpuRenderJob|null>(null);
  const [gpuBusy,setGpuBusy]=useState(false);
  const displayMesh=sampleMesh(studioKeys,currentFrame,meshPoints);
  const effectAt=sampleEffect(studioKeys,currentFrame,effectMode,effectAmount);
  const [keyframes, setKeyframes] = useState<MotionKeyframe[]>([{ frame: 0, target: createBlankRig().target, root: createBlankRig().root, easing: 'linear' }]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const scanInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const audioOutputConnectedRef = useRef(false);
  const dragRef = useRef(false);
  const dragModeRef = useRef<'target' | 'root'>('target');
  const panDragRef = useRef<{startX:number;startY:number;panX:number;panY:number}|null>(null);
  const pointersRef = useRef(new Map<number,{x:number;y:number}>());
  const pinchRef = useRef<{distance:number;zoom:number;center:Vec2;pan:Vec2}|null>(null);
  const meshDragRef = useRef<number | null>(null);
  const [rigTransform,setRigTransform]=useState<'select'|'translate'|'rotate'|'scale'>('select');
  const rigTranslateRef=useRef<{start:Vec2;bones:CraftRig['bones'];ids:string[]}|null>(null);
  const rigAffineRef = useRef<{pivot:Vec2;start:Vec2;bones:CraftRig['bones'];ids:string[];mode:'rotate'|'scale'}|null>(null);
  const customBoneDragRef = useRef<{id:string;part:'start'|'end';offset:Vec2}|null>(null);
  const posedBonesRef = useRef<Map<string,{start:Vec2;end:Vec2}>>(new Map());
  const poseDragRef = useRef<{id:string;pivot:Vec2;initialPointerAngle:number;initialBoneAngle:number}|null>(null);
  const selectionHandleRef=useRef<{mode:SelectionHandle; start:Vec2; center:Vec2; original:SceneChunk['drawings']; indices:number[]; w:number; h:number; width:number; height:number}|null>(null);
  const strokeDragRef=useRef<{start:Vec2;indices:number[];original:SceneChunk['drawings']}|null>(null);
  const nodeDragRef=useRef<{strokeIndex:number;pointIndex:number;handle?:'in'|'out'}|null>(null);
  const selectedCustomBone = rig.bones.find(bone => bone.id === selectedBoneId && bone.start && bone.end);


  const sampleChannel = (frame: number, channel: 'target' | 'root'): Vec2 => {
    const ordered = [...keyframes].sort((a,b) => a.frame-b.frame);
    const left = [...ordered].reverse().find(k => k.frame <= frame) ?? ordered[0];
    const right = ordered.find(k => k.frame >= frame) ?? ordered[ordered.length-1];
    if (!left || !right) return channel === 'root' ? rig.root : rig.target;
    let t = clamp((frame-left.frame)/Math.max(1,right.frame-left.frame),0,1);
    t=applyMotionEasing(t,left.channelEasing?.[channel] ?? left.easing ?? 'linear',left.channelCurves?.[channel]);
    const from = left[channel] ?? (channel === 'root' ? rig.root : rig.target);
    const to = right[channel] ?? from;
    return { x:from.x+(to.x-from.x)*t, y:from.y+(to.y-from.y)*t };
  };

  const sampleTarget = (frame: number) => sampleChannel(frame, 'target');
  const sampleRoot = (frame: number) => sampleChannel(frame, 'root');
  const sampleBoneTransform = (frame:number,boneId:string) => {
    const bone=rig.bones.find(b=>b.id===boneId);
    const ordered=[...keyframes].sort((a,b)=>a.frame-b.frame);
    const left=[...ordered].reverse().find(k=>k.frame<=frame)??ordered[0];
    const right=ordered.find(k=>k.frame>=frame)??ordered[ordered.length-1];
    const fallback=bone?.poseOffset??{x:0,y:0},scale=bone?.stretch??1;
    if(!left||!right)return {poseOffset:fallback,stretch:scale};
    let t=clamp((frame-left.frame)/Math.max(1,right.frame-left.frame),0,1);
    t=applyMotionEasing(t,left.channelEasing?.[boneId]??left.easing??'linear',left.channelCurves?.[boneId]);
    const a=left.boneOffsets?.[boneId]??fallback,b=right.boneOffsets?.[boneId]??a;
    const s=left.boneScales?.[boneId]??scale,e=right.boneScales?.[boneId]??s;
    return {poseOffset:{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},stretch:s+(e-s)*t};
  };
  const sampleBoneAngle = (frame: number, boneId: string): number => {
    const ordered = [...keyframes].sort((a,b) => a.frame-b.frame);
    const left = [...ordered].reverse().find(k => k.frame <= frame) ?? ordered[0];
    const right = ordered.find(k => k.frame >= frame) ?? ordered[ordered.length-1];
    const fallback = rig.bones.find(b => b.id === boneId)?.angle ?? 0;
    if (!left || !right) return fallback;
    let t = clamp((frame-left.frame)/Math.max(1,right.frame-left.frame),0,1);
    t=applyMotionEasing(t,left.channelEasing?.[boneId] ?? left.easing ?? 'linear',left.channelCurves?.[boneId]);
    const from = left.boneAngles?.[boneId] ?? fallback;
    const to = right.boneAngles?.[boneId] ?? from;
    const delta = Math.atan2(Math.sin(to-from),Math.cos(to-from));
    return from + delta*t;
  };

  const angles = useMemo(
    () => rig.bones.length >= 2
      ? solveTwoBoneIK(rig.root, rig.target, rig.bones[0].length, rig.bones[1].length, rig.bend ?? 1)
      : { shoulder: 0, elbow: 0, relativeElbow: 0 },
    [rig]
  );

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = exporting?documentWidth:Math.max(1, Math.round(rect.width * dpr));
    canvas.height = exporting?documentHeight:Math.max(1, Math.round(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if(!exporting)ctx.scale(dpr, dpr);
    const w = exporting?documentWidth:rect.width;
    const h = exporting?documentHeight:rect.height;
    ctx.clearRect(0, 0, w, h);
    if(!(exporting&&pngExport&&transparentPng)&&!backgroundTransparent){ctx.fillStyle = backgroundColor;ctx.fillRect(0, 0, w, h);}
    if(cameraPreview||exporting){
      const camera=cameraAt(currentFrame);
      ctx.translate(w/2,h/2);ctx.rotate(camera.rotation*Math.PI/180);ctx.scale(camera.zoom,camera.zoom);ctx.translate(-camera.x*w,-camera.y*h);
    }
    // Pan and zoom are viewport-only transforms; document coordinates remain stable.
    const viewScale=exporting?1:zoom/100;
    ctx.translate((exporting?0:viewportPan.x)+w/2*(1-viewScale),(exporting?0:viewportPan.y)+h/2*(1-viewScale));
    ctx.scale(viewScale,viewScale);
    if(!exporting&&viewportRotation){ctx.translate(w/2,h/2);ctx.rotate(viewportRotation*Math.PI/180);ctx.translate(-w/2,-h/2);}

    if (backgroundImage && imageRef.current?.complete) {
      ctx.globalAlpha = 0.42;
      ctx.filter = scanCleanup ? 'grayscale(1) contrast(1.65) brightness(1.08)' : 'none';
      const imageWidth = imageRef.current.naturalWidth || imageRef.current.width;
      const imageHeight = imageRef.current.naturalHeight || imageRef.current.height;
      const imageScale = Math.min(w / imageWidth, h / imageHeight);
      const imageX = (w - imageWidth * imageScale) / 2;
      const imageY = (h - imageHeight * imageScale) / 2;
      ctx.drawImage(imageRef.current, imageX, imageY, imageWidth * imageScale, imageHeight * imageScale);
      ctx.filter = 'none';
      ctx.globalAlpha = 1;
    }

    // Apply the selected look to artwork as well as the starter character.
    // The same renderer is used for preview, stills and frame/video export.
    const renderEffect=sampleEffect(studioKeys,currentFrame,effectMode,effectAmount);
    const applyArtworkEffect=(layer?:SceneLayer)=>{
      const localEffect=layer?.layerEffect??renderEffect;
      ctx.filter=localEffect.mode==='soft'?`blur(${0.7*localEffect.amount}px)`:localEffect.mode==='mono'?`grayscale(${localEffect.amount}) contrast(${1+.15*localEffect.amount})`:localEffect.mode==='neon'?`saturate(${1+.8*localEffect.amount}) contrast(${1+.12*localEffect.amount})`:'none';
      ctx.shadowBlur=(localEffect.mode==='glow'||(!layer?.layerEffect&&glowEnabled)?16:localEffect.mode==='shadow'?7:localEffect.mode==='neon'?20:0)*localEffect.amount;
      ctx.shadowColor=localEffect.mode==='shadow'?'rgba(0,0,0,.75)':localEffect.mode==='neon'?'#ff4fd8':'#00e5ff';
    };

    // Render each layer in stack order, keeping raster and vector content together.
    const meshForLayerFrame=(layerId:string|undefined,frame:number):ArtworkMesh|undefined=>{
      const layer=animationDocument?.layers.find(item=>item.id===layerId);
      const exposure=layer?exposureAtFrame(layer,frame):null;
      const cel=layer&&exposure?layer.cels.find(item=>item.id===exposure.sourceCelId):null;
      return cel?.meshes[cel.meshes.length-1];
    };
    const applyLayerClip=(layer:SceneLayer)=>{
      const clip=layer.clipRect;if(!clip)return;
      ctx.beginPath();if(layer.maskShape==='ellipse')ctx.ellipse((clip.x+clip.width/2)*w,(clip.y+clip.height/2)*h,Math.max(0,clip.width)*w/2,Math.max(0,clip.height)*h/2,0,0,Math.PI*2);else ctx.rect(clip.x*w,clip.y*h,Math.max(0,clip.width)*w,Math.max(0,clip.height)*h);ctx.clip();
    };
    const drawRasterLayer=(layer:SceneLayer)=>{
      if(!layer.visible||!layer.imageDataUrl)return;
      const image=imageLayerCache.current.get(layer.imageDataUrl);if(!image)return;
      let opacity=layer.opacity,visible=true,blendMode=layer.blendMode??'normal',parentId=animationDocument?.layers.find(item=>item.id===layer.id)?.parentId??null;
      const visited=new Set<string>();
      while(parentId&&!visited.has(parentId)){visited.add(parentId);const parent=animationDocument?.layers.find(item=>item.id===parentId);if(!parent)break;visible=visible&&parent.visible;opacity*=clamp(parent.opacity,0,1);if(parent.blendMode!=='normal')blendMode=parent.blendMode;parentId=parent.parentId;}
      if(!visible)return;
      const transform=layer.imageTransform??{x:0.5,y:0.5,scale:1,rotation:0};
      const fit=Math.min(w/image.naturalWidth,h/image.naturalHeight)*transform.scale;
      const iw=image.naturalWidth*fit,ih=image.naturalHeight*fit;
      ctx.save();applyArtworkEffect(layer);ctx.globalAlpha=clamp(opacity,0,1);
      ctx.globalCompositeOperation=blendMode==='multiply'?'multiply':blendMode==='screen'?'screen':blendMode==='add'?'lighter':blendMode==='overlay'?'overlay':'source-over';
      const shiftX=0,shiftY=0; // Layer parallax is applied to the entire layer before clipping.
      const mesh=meshForLayerFrame(layer.id,currentFrame);
      const drawImageAtRest=()=>{ctx.translate((transform.x+shiftX)*w,(transform.y+shiftY)*h);ctx.rotate(transform.rotation*Math.PI/180);ctx.drawImage(image,-iw/2,-ih/2,iw,ih);};
      if(mesh&&animationDocument?.bones.length){
        const poses=new Map<string,{start:Vec2;end:Vec2}>();
        for(const bone of animationDocument.bones){const pose=resolveCustomPose(bone.id);if(pose)poses.set(bone.id,{start:{x:pose.start.x/w,y:pose.start.y/h},end:{x:pose.end.x/w,y:pose.end.y/h}});}
        const pixel=(p:Vec2)=>({x:p.x*w,y:p.y*h});
        for(const face of mesh.triangles){
          const src=face.map(i=>pixel(mesh.vertices[i].position)) as [Vec2,Vec2,Vec2];
          const dst=face.map(i=>pixel(deformPointWithArtworkMesh(mesh.vertices[i].position,mesh,animationDocument.bones,poses))) as [Vec2,Vec2,Vec2];
          const m=triangleAffine(src,dst);if(!m)continue;
          ctx.save();ctx.beginPath();ctx.moveTo(dst[0].x,dst[0].y);ctx.lineTo(dst[1].x,dst[1].y);ctx.lineTo(dst[2].x,dst[2].y);ctx.closePath();ctx.clip();
          ctx.transform(m.a,m.b,m.c,m.d,m.tx,m.ty);drawImageAtRest();ctx.restore();
        }
      }else drawImageAtRest();
      ctx.restore();
    };

    if (showGrid && !exporting && !cameraPreview) {
      ctx.strokeStyle = 'rgba(151, 169, 194, .075)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    }

    const createCustomPoseResolver = (customBones:CraftRig['bones']) => {

    const customPose = new Map<string,{start:Vec2;end:Vec2;angle:number}>();
    const customVisiting = new Set<string>();
    const resolveCustomPose = (boneId:string):{start:Vec2;end:Vec2;angle:number}|null => {
      const cached=customPose.get(boneId);if(cached)return cached;
      const bone=customBones.find(item=>item.id===boneId);if(!bone||!bone.start||!bone.end)return null;
      if(customVisiting.has(boneId))return null;
      customVisiting.add(boneId);
      const parent=bone.parentId?resolveCustomPose(bone.parentId):null;
      const bindStart={x:bone.start.x*w,y:bone.start.y*h};
      const bindEnd={x:bone.end.x*w,y:bone.end.y*h};
      const bindAngle=Math.atan2(bindEnd.y-bindStart.y,bindEnd.x-bindStart.x);
      let start={x:bindStart.x+(bone.poseOffset?.x??0)*w,y:bindStart.y+(bone.poseOffset?.y??0)*h};
      let worldAngle=bindAngle+bone.angle;
      if(parent&&bone.parentId){
        const parentBone=customBones.find(item=>item.id===bone.parentId);
        const parentBindAngle=parentBone?.start&&parentBone.end?Math.atan2((parentBone.end.y-parentBone.start.y)*h,(parentBone.end.x-parentBone.start.x)*w):parent.angle;
        const joint=bone.parentJoint==='start'?parent.start:parent.end;
        start={x:joint.x+(bone.poseOffset?.x??0)*w,y:joint.y+(bone.poseOffset?.y??0)*h};
        worldAngle=bone.inheritRotation===false?bindAngle+bone.angle:parent.angle+(bindAngle-parentBindAngle)+bone.angle;
      }
      const baseLength=Math.hypot(bindEnd.x-bindStart.x,bindEnd.y-bindStart.y);
      const normalizedLength=Math.hypot(bone.end.x-bone.start.x,bone.end.y-bone.start.y);
      let length=baseLength*(normalizedLength>0?bone.length/normalizedLength:1)*clamp(bone.stretch??1,0.1,3);
      if(bone.pinTarget){const target={x:bone.pinTarget.x*w,y:bone.pinTarget.y*h};worldAngle=Math.atan2(target.y-start.y,target.x-start.x);length=Math.hypot(target.x-start.x,target.y-start.y);}
      const end={x:start.x+Math.cos(worldAngle)*length,y:start.y+Math.sin(worldAngle)*length};
      const pose={start,end,angle:worldAngle};customPose.set(boneId,pose);customVisiting.delete(boneId);return pose;
    };
      return {customPose,resolveCustomPose};
    };
    const customBones = rig.bones.filter(bone => bone.start && bone.end);
    const {customPose,resolveCustomPose}=createCustomPoseResolver(customBones);
    if(customBones.length&&animationDocument&&onionSkin&&onionSettings.rig.enabled&&!exporting&&!cameraPreview){
      const frames=new Set<number>();
      for(let n=1;n<=onionSettings.rig.previous;n++)frames.add(currentFrame-n);
      for(let n=1;n<=onionSettings.rig.next;n++)frames.add(currentFrame+n);
      const template=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,renderEffect.mode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);
      for(const frame of frames){
        if(frame<0||frame>=animationDocument.durationFrames)continue;
        const ghost=animationDocumentFrameToScene(animationDocument,template,frame).rig.bones.filter(bone=>bone.start&&bone.end);
        const resolver=createCustomPoseResolver(ghost);
        ctx.save();ctx.globalAlpha=onionSettings.rig.opacity/Math.abs(frame-currentFrame);ctx.strokeStyle=onionSettings.rig.tint;ctx.lineWidth=5;
        for(const bone of ghost){if(bone.visible===false)continue;const pose=resolver.resolveCustomPose(bone.id);if(!pose)continue;ctx.beginPath();ctx.moveTo(pose.start.x,pose.start.y);ctx.lineTo(pose.end.x,pose.end.y);ctx.stroke();}
        ctx.restore();
      }
    }
    if (showCharacter) {
    const scale = Math.min(w, h);
    const root = { x: rig.root.x * w, y: rig.root.y * h };
    const target = { x: rig.target.x * w, y: rig.target.y * h };
    if (onionSkin&&onionSettings.rig.enabled&&!exporting&&!cameraPreview&&!customBones.length) {
      const ghostFrames = new Set<number>();
      for(let offset=1;offset<=onionSettings.rig.previous;offset++)ghostFrames.add(Math.max(0,currentFrame-offset));for(let offset=1;offset<=onionSettings.rig.next;offset++)ghostFrames.add(Math.min((animationDocument?.durationFrames??73)-1,currentFrame+offset));
      for (const ghostFrame of ghostFrames) {
        if (ghostFrame === currentFrame) continue;
        const ghostTarget = sampleTarget(ghostFrame);
        const ghostRoot = sampleRoot(ghostFrame);
        const ghostRootPx = {x:ghostRoot.x*w,y:ghostRoot.y*h};
        const ghostAngles = solveTwoBoneIK(ghostRoot, ghostTarget, rig.bones[0].length, rig.bones[1].length, rig.bend ?? 1);
        const gx = ghostTarget.x*w, gy = ghostTarget.y*h;
        const ge = {x:ghostRootPx.x+Math.cos(ghostAngles.shoulder)*rig.bones[0].length*scale,y:ghostRootPx.y+Math.sin(ghostAngles.shoulder)*rig.bones[0].length*scale};
        const alpha = onionSettings.rig.opacity / Math.max(1,Math.abs(ghostFrame-currentFrame));
        const opacity = onionSettings.rig.tint; ctx.globalAlpha=alpha;
        ctx.strokeStyle=opacity; ctx.lineWidth=8; ctx.beginPath(); ctx.moveTo(ghostRootPx.x,ghostRootPx.y); ctx.lineTo(ge.x,ge.y); ctx.lineTo(gx,gy); ctx.stroke(); ctx.globalAlpha=1;
      }
    }
    const elbow = {
      x: root.x + Math.cos(angles.shoulder) * rig.bones[0].length * scale,
      y: root.y + Math.sin(angles.shoulder) * rig.bones[0].length * scale
    };
    const end = {
      x: elbow.x + Math.cos(angles.elbow) * rig.bones[1].length * scale,
      y: elbow.y + Math.sin(angles.elbow) * rig.bones[1].length * scale
    };

    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = 'rgba(0,229,255,.25)';
    ctx.beginPath(); ctx.moveTo(root.x, root.y); ctx.lineTo(target.x, target.y); ctx.stroke();
    ctx.setLineDash([]);

    // Custom skeletons are evaluated parent-first so posing a parent carries its child joints.
    const paintStroke = (points: Array<Vec2 & {pressure?:number;handleIn?:Vec2;handleOut?:Vec2}>, color: string, width: number, fillColor?: string, weightedMesh?:ArtworkMesh, strokeOpacity=1,tip:'round'|'square'='round',texture=0) => {
      if (points.length < 2) return;
      ctx.save();ctx.globalAlpha*=clamp(strokeOpacity,0,1);
      const mapPaintPoint=(point:Vec2):Vec2=>{
        let source:Vec2=point;
        if(customRigBinding&&customBones.length){
          const px=point.x*w,py=point.y*h;
          const influences=customBones.map(bone=>{
            const pose=customPose.get(bone.id);if(!pose||!bone.start||!bone.end)return null;
            const ax=bone.start.x*w,ay=bone.start.y*h,bx=bone.end.x*w,by=bone.end.y*h;
            const dx=bx-ax,dy=by-ay,len2=dx*dx+dy*dy||1;
            const t=clamp(((px-ax)*dx+(py-ay)*dy)/len2,0,1);
            const qx=ax+t*dx,qy=ay+t*dy,dist2=(px-qx)**2+(py-qy)**2;
            const bindLength=Math.sqrt(len2),bindAngle=Math.atan2(dy,dx),poseLength=Math.hypot(pose.end.x-pose.start.x,pose.end.y-pose.start.y);
            const localX=(px-ax)*Math.cos(bindAngle)+(py-ay)*Math.sin(bindAngle);
            const localY=-(px-ax)*Math.sin(bindAngle)+(py-ay)*Math.cos(bindAngle);
            const scale=poseLength/(bindLength||1);
            const x=pose.start.x+Math.cos(pose.angle)*localX*scale-Math.sin(pose.angle)*localY;
            const y=pose.start.y+Math.sin(pose.angle)*localX*scale+Math.cos(pose.angle)*localY;
            return {x,y,dist2,weight:1/(dist2+400)};
          }).filter((item):item is {x:number;y:number;dist2:number;weight:number}=>!!item).sort((a,b)=>a.dist2-b.dist2).slice(0,4);
          const total=influences.reduce((sum,item)=>sum+item.weight,0);
          if(total>0)source={x:influences.reduce((sum,item)=>sum+item.x*item.weight,0)/total/w,y:influences.reduce((sum,item)=>sum+item.y*item.weight,0)/total/h};
        }
        if(weightedMesh&&animationDocument?.bones.length){
          const poses=new Map<string,{start:Vec2;end:Vec2}>();
          for(const bone of animationDocument.bones){const pose=resolveCustomPose(bone.id);if(pose)poses.set(bone.id,{start:pose.start,end:pose.end});}
          if(poses.size)source=deformPointWithArtworkMesh(source,weightedMesh,animationDocument.bones,poses);
        }
        return warpPoint(source);
      };
      const transformed=points.map(point=>({...mapPaintPoint(point),pressure:point.pressure??0.5,handleIn:point.handleIn?mapPaintPoint(point.handleIn):undefined,handleOut:point.handleOut?mapPaintPoint(point.handleOut):undefined}));
      const tracePath=(close=false)=>{
        if(!transformed.length)return;
        ctx.beginPath();ctx.moveTo(transformed[0].x*w,transformed[0].y*h);
        for(let index=1;index<transformed.length;index++){
          const previous=transformed[index-1],current=transformed[index];
          if(previous.handleOut||current.handleIn){const first=previous.handleOut??previous,second=current.handleIn??current;ctx.bezierCurveTo(first.x*w,first.y*h,second.x*w,second.y*h,current.x*w,current.y*h);}
          else ctx.lineTo(current.x*w,current.y*h);
        }
        if(close)ctx.closePath();
      };
      ctx.strokeStyle=color;ctx.lineCap=tip;ctx.lineJoin='round';ctx.setLineDash(texture>0?[Math.max(1,2+texture*5),Math.max(0.5,texture*3)]:[]);
      if(fillColor&&transformed.length>=3){tracePath(true);ctx.fillStyle=fillColor;ctx.fill();}
      for(let index=1;index<transformed.length;index++){
        const previous=transformed[index-1],current=transformed[index];
        ctx.beginPath();ctx.moveTo(previous.x*w,previous.y*h);
        if(previous.handleOut||current.handleIn){const first=previous.handleOut??previous,second=current.handleIn??current;ctx.bezierCurveTo(first.x*w,first.y*h,second.x*w,second.y*h,current.x*w,current.y*h);}
        else ctx.lineTo(current.x*w,current.y*h);
        const pressure=((previous.pressure??0.5)+(current.pressure??0.5))/2;
        ctx.lineWidth=pressureWidth(width,pressure);ctx.stroke();
      }
      ctx.restore();
    };
    // Onion-skin artwork from adjacent exposures without mutating the active frame.
    if(animationDocument&&onionSkin&&onionSettings.drawing.enabled&&!exporting&&!cameraPreview){
      const seen=new Set<string>();
      for(let offset=1;offset<=Math.max(onionSettings.drawing.previous,onionSettings.drawing.next);offset++){
        for(const ghostFrame of [ ...(offset<=onionSettings.drawing.previous?[currentFrame-offset]:[]), ...(offset<=onionSettings.drawing.next?[currentFrame+offset]:[]) ]){
          if(ghostFrame<0||ghostFrame>=animationDocument.durationFrames)continue;
          for(const layer of animationDocument.layers){
            if(!layer.visible)continue;
            const exposure=exposureAtFrame(layer,ghostFrame);
            const cel=exposure?layer.cels.find(item=>item.id===exposure.sourceCelId):undefined;
            if(!cel)continue;
            const activeExposure=exposureAtFrame(layer,currentFrame);
            if(activeExposure?.sourceCelId===cel.id)continue;
            const identity=layer.id+':'+cel.id;
            if(seen.has(identity))continue;
            seen.add(identity);
            ctx.save();ctx.globalAlpha=clamp(onionSettings.drawing.opacity,0,1)/offset;
            if(cel.rasterDataUrl){const raster=imageLayerCache.current.get(cel.rasterDataUrl);if(raster)ctx.drawImage(raster,0,0,w,h);}
            for(const stroke of cel.strokes)paintStroke(stroke.points,onionSettings.drawing.tint,stroke.width,stroke.fillColor?onionSettings.drawing.tint:undefined,meshForLayerFrame(layer.id,ghostFrame),stroke.opacity,stroke.tip,stroke.texture);
            ctx.restore();
          }
        }
      }
    }
    // Render v2 weighted artwork meshes and deform each vertex from its bind pose.
    if(animationDocument){
      for(const layer of animationDocument.layers){
        if(!layer.visible)continue;
        const exposure=exposureAtFrame(layer,currentFrame);
        const cel=exposure?layer.cels.find(item=>item.id===exposure.sourceCelId):undefined;
        for(const mesh of cel?.meshes??[]){
          const posed=mesh.vertices.map(vertex=>{
            let total=0,x=0,y=0;
            for(const influence of vertex.influences){
              const bone=animationDocument.bones.find(item=>item.id===influence.boneId);
              const pose=bone?resolveCustomPose(bone.id):null;
              if(!bone||!pose)continue;
              const ax=bone.bindStart.x*w,ay=bone.bindStart.y*h,bx=bone.bindEnd.x*w,by=bone.bindEnd.y*h;
              const bindAngle=Math.atan2(by-ay,bx-ax),bindLength=Math.hypot(bx-ax,by-ay)||1;
              const px=vertex.position.x*w,py=vertex.position.y*h;
              const localX=(px-ax)*Math.cos(bindAngle)+(py-ay)*Math.sin(bindAngle);
              const localY=-(px-ax)*Math.sin(bindAngle)+(py-ay)*Math.cos(bindAngle);
              const poseAngle=Math.atan2(pose.end.y-pose.start.y,pose.end.x-pose.start.x);
              const poseLength=Math.hypot(pose.end.x-pose.start.x,pose.end.y-pose.start.y);
              const scale=poseLength/bindLength;
              x+=(pose.start.x+Math.cos(poseAngle)*localX*scale-Math.sin(poseAngle)*localY)*influence.weight;
              y+=(pose.start.y+Math.sin(poseAngle)*localX*scale+Math.cos(poseAngle)*localY)*influence.weight;
              total+=influence.weight;
            }
            return total>0?{x:x/total,y:y/total}:{x:vertex.position.x*w,y:vertex.position.y*h};
          });
          ctx.save();ctx.globalAlpha=clamp(layer.opacity,0,1);
          for(const triangle of mesh.triangles){
            const a=posed[triangle[0]],b=posed[triangle[1]],c=posed[triangle[2]];
            ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();
            ctx.fillStyle=activeTool==='weight'?'rgba(0,229,255,.10)':'rgba(0,229,255,.035)';
            ctx.strokeStyle='rgba(0,229,255,.55)';ctx.lineWidth=1;ctx.fill();ctx.stroke();
          }
          posed.forEach((point,index)=>{
            const weight=mesh.vertices[index].influences.find(item=>item.boneId===selectedBoneId)?.weight??0;
            ctx.beginPath();ctx.arc(point.x,point.y,activeTool==='weight'?6:3.5,0,Math.PI*2);
            ctx.fillStyle=activeTool==='weight'?`rgba(255,82,112,${0.2+weight*.8})`:'rgba(0,229,255,.8)';ctx.fill();
            ctx.strokeStyle='#10141d';ctx.lineWidth=1;ctx.stroke();
          });
          ctx.restore();
        }
      }
    }
    layers.forEach(rawLayer=>{
      const stackLayer=sampleLayer(studioKeys,currentFrame,rawLayer);
      ctx.save();if(cameraPreview||exporting){const camera=cameraAt(currentFrame),depth=1-(stackLayer.parallax??1);ctx.translate((camera.x-.5)*depth*w,(camera.y-.5)*depth*h);}const tr=stackLayer.layerTransform??identityLayerTransform();ctx.translate(tr.x*w,tr.y*h);ctx.rotate(tr.rotation*Math.PI/180);ctx.scale(tr.scale,tr.scale);ctx.translate(-w/2,-h/2);applyLayerClip(stackLayer);
      drawRasterLayer(stackLayer);
      const timelineLayer=animationDocument?.layers.find(item=>item.id===stackLayer.id);
      const timelineExposure=timelineLayer?exposureAtFrame(timelineLayer,currentFrame):null;
      const timelineCel=timelineLayer&&timelineExposure?timelineLayer.cels.find(item=>item.id===timelineExposure.sourceCelId):undefined;
      if(timelineCel?.rasterDataUrl)drawRasterLayer({...stackLayer,imageDataUrl:timelineCel.rasterDataUrl,imageTransform:{x:.5,y:.5,scale:1,rotation:0}});
      strokes.filter(stroke=>(stroke.layerId??layers[0]?.id)===stackLayer.id).forEach(stroke => {
      const layerId=stroke.layerId??layers[0]?.id;
      const layer=stackLayer;
      let visible=layer?.visible!==false,opacity=clamp(layer?.opacity??1,0,1);
      let blendMode=layer?.blendMode??'normal';
      let parentId=animationDocument?.layers.find(item=>item.id===layerId)?.parentId??null;
      const visited=new Set<string>();
      while(parentId&&!visited.has(parentId)){
        visited.add(parentId);
        const parent=animationDocument?.layers.find(item=>item.id===parentId);
        if(!parent)break;
        visible=visible&&parent.visible;
        opacity*=clamp(parent.opacity,0,1);
        if(parent.blendMode!=='normal')blendMode=parent.blendMode;
        parentId=parent.parentId;
      }
      if(visible){ctx.save();applyArtworkEffect(layer);ctx.globalAlpha=opacity;ctx.globalCompositeOperation=blendMode==='multiply'?'multiply':blendMode==='screen'?'screen':blendMode==='add'?'lighter':blendMode==='overlay'?'overlay':'source-over';paintStroke(stroke.points,stroke.color,stroke.width,stroke.fillColor,meshForLayerFrame(layerId,currentFrame),stroke.opacity,stroke.tip,stroke.texture);ctx.restore();}
    });
    ctx.restore();
    });
    if(selectedNode&&!exporting&&!cameraPreview){
      const stroke=strokes[selectedNode.strokeIndex];
      if(stroke){ctx.save();stroke.points.forEach((point,index)=>{if(point.handleIn||point.handleOut){ctx.strokeStyle='rgba(0,229,255,.8)';ctx.lineWidth=1;for(const handle of [point.handleIn,point.handleOut])if(handle){ctx.beginPath();ctx.moveTo(point.x*w,point.y*h);ctx.lineTo(handle.x*w,handle.y*h);ctx.stroke();ctx.beginPath();ctx.arc(handle.x*w,handle.y*h,4,0,Math.PI*2);ctx.fillStyle='#00e5ff';ctx.fill();}}ctx.beginPath();ctx.arc(point.x*w,point.y*h,index===selectedNode.pointIndex?6:3.5,0,Math.PI*2);ctx.fillStyle=index===selectedNode.pointIndex?'#ffb800':'#e8f5ff';ctx.fill();ctx.strokeStyle='#121923';ctx.lineWidth=1;ctx.stroke();});ctx.restore();}
    }
    if(selectedStrokeIndices.length&&!exporting&&!cameraPreview){
      const selected=strokes.filter((_,index)=>selectedStrokeIndices.includes(index));
      const points=selected.flatMap(stroke=>stroke.points);
      if(points.length){const minX=Math.min(...points.map(point=>point.x))*w,minY=Math.min(...points.map(point=>point.y))*h,maxX=Math.max(...points.map(point=>point.x))*w,maxY=Math.max(...points.map(point=>point.y))*h;ctx.save();ctx.strokeStyle='#ffb800';ctx.lineWidth=1.5;ctx.setLineDash([5,4]);ctx.strokeRect(minX-5,minY-5,Math.max(10,maxX-minX+10),Math.max(10,maxY-minY+10));ctx.setLineDash([]);
        const bounds=strokeBounds(points);
        if(activeTool==='select'&&bounds&&!isLayerLocked(activeLayerId)){
          const handles=selectionHandles(bounds,w,h);
          ctx.strokeStyle='#ffb800';ctx.fillStyle='#10141d';
          ctx.beginPath();ctx.moveTo(handles.move.x*w,minY-5);ctx.lineTo(handles.rotate.x*w,handles.rotate.y*h);ctx.stroke();
          for(const [mode,p] of Object.entries(handles)){
            ctx.beginPath();if(mode==='rotate'||mode==='move')ctx.arc(p.x*w,p.y*h,5,0,Math.PI*2);
            else ctx.rect(p.x*w-5,p.y*h-5,10,10);
            ctx.fill();ctx.stroke();
          }
        }
        ctx.restore();}
    }
    if(activeStroke&&!exporting&&!cameraPreview) { const layer=layers.find(item=>item.id===activeLayerId); if(layer?.visible!==false) { ctx.save();applyArtworkEffect(layer);ctx.globalAlpha=clamp(layer?.opacity ?? 1,0,1); ctx.globalCompositeOperation=layer?.blendMode==='multiply'?'multiply':layer?.blendMode==='screen'?'screen':layer?.blendMode==='add'?'lighter':layer?.blendMode==='overlay'?'overlay':'source-over'; paintStroke(activeStroke,drawColor,drawWidth,undefined,meshForLayerFrame(activeLayerId,currentFrame),brushOpacity); ctx.restore(); } }
    if(!exporting&&!cameraPreview&&(activeTool==='mesh'||activeTool==='weight')){ctx.save();ctx.strokeStyle='rgba(0,229,255,.55)';ctx.lineWidth=1;for(let row=0;row<3;row++){ctx.beginPath();for(let col=0;col<3;col++){const p=displayMesh[row*3+col];if(col===0)ctx.moveTo(p.x*w,p.y*h);else ctx.lineTo(p.x*w,p.y*h);}ctx.stroke();}for(let col=0;col<3;col++){ctx.beginPath();for(let row=0;row<3;row++){const p=displayMesh[row*3+col];if(row===0)ctx.moveTo(p.x*w,p.y*h);else ctx.lineTo(p.x*w,p.y*h);}ctx.stroke();}displayMesh.forEach(p=>{ctx.beginPath();ctx.arc(p.x*w,p.y*h,7,0,Math.PI*2);ctx.fillStyle='#00e5ff';ctx.fill();ctx.strokeStyle='#10141d';ctx.stroke();});ctx.restore();}

    // Simple full-body character blockout around the editable IK arm.
    const unit = scale;
    const neck = { x: root.x, y: root.y - unit * 0.15 };
    const hip = { x: root.x, y: root.y + unit * 0.36 };
    const head = { x: root.x, y: root.y - unit * 0.29 };
    ctx.save();
    ctx.lineCap = 'round';
    ctx.filter = renderEffect.mode==='soft' ? `blur(${0.7*renderEffect.amount}px)` : renderEffect.mode==='mono' ? `grayscale(${renderEffect.amount}) contrast(${1+.15*renderEffect.amount})` : renderEffect.mode==='neon' ? `saturate(${1+.8*renderEffect.amount}) contrast(${1+.12*renderEffect.amount})` : 'none';
    ctx.shadowBlur = (renderEffect.mode==='glow' || glowEnabled ? 16 : renderEffect.mode==='shadow' ? 7 : renderEffect.mode==='neon' ? 20 : 0)*renderEffect.amount;
    ctx.shadowColor = renderEffect.mode==='shadow' ? 'rgba(0,0,0,.75)' : renderEffect.mode==='neon' ? '#ff4fd8' : '#00e5ff';
    ctx.strokeStyle = '#7f91a8'; ctx.lineWidth = 17;
    ctx.beginPath(); ctx.moveTo(neck.x, neck.y); ctx.lineTo(hip.x, hip.y); ctx.stroke();
    ctx.fillStyle = '#dce6f1'; ctx.beginPath(); ctx.arc(head.x, head.y, unit * 0.105, 0, Math.PI * 2); ctx.fill();
    const defaultRig=starterRig();
    const makePose=(id:string,start:{x:number;y:number},angle:number,length:number):SkinBoneTransform=>({id,start,angle,end:{x:start.x+Math.cos(angle)*length*unit,y:start.y+Math.sin(angle)*length*unit}});
    const bindPoses=new Map<string,SkinBoneTransform>(),currentPoses=new Map<string,SkinBoneTransform>();
    const addChain=(target:Map<string,SkinBoneTransform>,sourceRig:CraftRig,baseStart:{x:number;y:number},firstId:string,secondId:string,ik?:{shoulder:number;elbow:number})=>{
      const first=sourceRig.bones.find(b=>b.id===firstId)!,second=sourceRig.bones.find(b=>b.id===secondId)!;
      const firstAngle=ik?.shoulder??first.angle;
      const firstStart={x:baseStart.x+(first.pivot?.x??0)*unit,y:baseStart.y+(first.pivot?.y??0)*unit};
      const firstPose=makePose(firstId,firstStart,firstAngle,first.length);
      const secondStart={x:firstPose.end.x+(second.pivot?.x??0)*unit,y:firstPose.end.y+(second.pivot?.y??0)*unit};
      const secondAngle=ik?.elbow??firstAngle+second.angle;
      target.set(firstId,firstPose);target.set(secondId,makePose(secondId,secondStart,secondAngle,second.length));
    };
    const bindRoot={x:defaultRig.root.x*w,y:defaultRig.root.y*h},bindHip={x:bindRoot.x,y:bindRoot.y+unit*.36};
    const currentHip={x:root.x,y:root.y+unit*.36};
    const bindIK=solveTwoBoneIK(defaultRig.root,defaultRig.target,defaultRig.bones[0].length,defaultRig.bones[1].length,defaultRig.bend??1);
    addChain(bindPoses,defaultRig,{x:bindRoot.x-unit*.12,y:bindRoot.y-unit*.13},'left-upper','left-fore');
    addChain(bindPoses,defaultRig,bindHip,'left-thigh','left-shin');
    addChain(bindPoses,defaultRig,bindHip,'right-thigh','right-shin');
    addChain(bindPoses,defaultRig,bindRoot,'upper','fore',bindIK);
    addChain(currentPoses,rig,{x:root.x-unit*.12,y:root.y-unit*.13},'left-upper','left-fore');
    addChain(currentPoses,rig,currentHip,'left-thigh','left-shin');
    addChain(currentPoses,rig,currentHip,'right-thigh','right-shin');
    addChain(currentPoses,rig,root,'upper','fore',angles);
    const drawSkinnedChain=(firstId:string,secondId:string,color:string)=>{
      const first=bindPoses.get(firstId),second=bindPoses.get(secondId);if(!first||!second)return;
      const mesh=buildWeightedLimbMesh(first,second,unit*.009),points=deformSkinMesh(mesh,currentPoses);
      ctx.fillStyle=color;ctx.strokeStyle='rgba(10,16,25,.42)';ctx.lineWidth=1;
      for(const triangle of mesh.triangles){ctx.beginPath();ctx.moveTo(points[triangle[0]].x,points[triangle[0]].y);ctx.lineTo(points[triangle[1]].x,points[triangle[1]].y);ctx.lineTo(points[triangle[2]].x,points[triangle[2]].y);ctx.closePath();ctx.fill();ctx.stroke();}
    };
    drawSkinnedChain('left-upper','left-fore','#52647a');
    drawSkinnedChain('left-thigh','left-shin','#7f91a8');
    drawSkinnedChain('right-thigh','right-shin','#7f91a8');
    ctx.strokeStyle='#7f91a8';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(root.x+unit*.12,root.y-unit*.13);ctx.lineTo(root.x+unit*.29,root.y+unit*.03);ctx.stroke();
    drawSkinnedChain('upper','fore',renderEffect.mode==='neon'?'#ff4fd8':'#00e5ff');
    if(!exporting&&!cameraPreview){
      posedBonesRef.current=new Map();
      customBones.forEach(bone=>{
      if(bone.visible===false)return;
      const pose=resolveCustomPose(bone.id);if(!pose)return;
      posedBonesRef.current.set(bone.id,{start:{x:pose.start.x/w,y:pose.start.y/h},end:{x:pose.end.x/w,y:pose.end.y/h}});
      ctx.strokeStyle=bone.id===selectedBoneId||selectedBoneIds.includes(bone.id)?'#ffb800':(bone.color??'#00e5ff');
      ctx.lineWidth=bone.id===selectedBoneId?6:4;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(pose.start.x,pose.start.y);ctx.lineTo(pose.end.x,pose.end.y);ctx.stroke();
      for(const p of [pose.start,pose.end]){ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fillStyle='#f4f7fb';ctx.fill();}
      ctx.fillStyle='#dce6f1';ctx.font='10px ui-monospace, monospace';ctx.fillText(bone.name,pose.end.x+7,pose.end.y-7);
      if(bone.id===selectedBoneId){ctx.fillText('PIVOT / BASE',pose.start.x+7,pose.start.y+13);ctx.fillText('TIP',pose.end.x+7,pose.end.y+13);if(bone.parentId){ctx.fillText('JOINT',pose.start.x-36,pose.start.y-9);}}
      });
    }
    if (!exporting&&!cameraPreview&&activeTool === 'bone' && boneDraftStart && boneDraftEnd) {
      ctx.strokeStyle='#ffb800'; ctx.setLineDash([5,4]); ctx.lineWidth=3;
      ctx.beginPath(); ctx.moveTo(boneDraftStart.x*w,boneDraftStart.y*h); ctx.lineTo(boneDraftEnd.x*w,boneDraftEnd.y*h); ctx.stroke(); ctx.setLineDash([]);
    }



    ctx.restore();
    if(!exporting&&!cameraPreview)for (const [point, radius, fill] of [[root, 8, '#f4f7fb'], [elbow, 7, '#00e5ff'], [end, 6, '#ffb800']] as const) {
      ctx.beginPath(); ctx.arc(point.x, point.y, radius, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#10141d'; ctx.stroke();
    }

    if(!exporting&&!cameraPreview){
    ctx.beginPath(); ctx.arc(target.x, target.y, 13, 0, Math.PI * 2);
    ctx.strokeStyle = '#f4f7fb'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(target.x - 19, target.y); ctx.lineTo(target.x + 19, target.y);
    ctx.moveTo(target.x, target.y - 19); ctx.lineTo(target.x, target.y + 19); ctx.stroke();
    ctx.fillStyle = '#9ba9bd'; ctx.font = '11px ui-monospace, monospace';
    ctx.fillText('ROOT', root.x - 17, root.y + 27);
    ctx.fillText('ELBOW', elbow.x - 19, elbow.y - 16);
    ctx.fillText('DRAG TARGET', target.x + 17, target.y - 12);
    ctx.shadowBlur = 0;
    }
    }
    // A blank document has no visible starter rig, but its artwork must still render.
    if (!showCharacter) {
      const drawBlankStroke = (points: Array<Vec2 & {pressure?:number;handleIn?:Vec2;handleOut?:Vec2}>, color: string, width: number, fillColor?: string, strokeOpacity=1,tip:'round'|'square'='round',texture=0,mesh?:ArtworkMesh) => {
        if (points.length < 2) return;
        if(mesh&&animationDocument?.bones.length){
          const poses=new Map<string,{start:Vec2;end:Vec2}>();
          for(const bone of animationDocument.bones){const pose=resolveCustomPose(bone.id);if(pose)poses.set(bone.id,{start:{x:pose.start.x/w,y:pose.start.y/h},end:{x:pose.end.x/w,y:pose.end.y/h}});}
          const map=(p:Vec2)=>deformPointWithArtworkMesh(p,mesh,animationDocument.bones,poses);
          points=points.map(p=>({...p,...map(p),handleIn:p.handleIn?map(p.handleIn):undefined,handleOut:p.handleOut?map(p.handleOut):undefined}));
        }
        ctx.save();ctx.globalAlpha*=clamp(strokeOpacity,0,1);
        if(fillColor){ctx.beginPath();ctx.moveTo(points[0].x*w,points[0].y*h);for(let i=1;i<points.length;i++){const previous=points[i-1],current=points[i];if(previous.handleOut||current.handleIn){const a=previous.handleOut??previous,b=current.handleIn??current;ctx.bezierCurveTo(a.x*w,a.y*h,b.x*w,b.y*h,current.x*w,current.y*h);}else ctx.lineTo(current.x*w,current.y*h);}ctx.closePath();ctx.fillStyle=fillColor;ctx.fill();}
        ctx.strokeStyle=color;ctx.lineCap=tip;ctx.lineJoin='round';ctx.setLineDash(texture>0?[Math.max(1,2+texture*5),Math.max(0.5,texture*3)]:[]);
        for(let index=1;index<points.length;index++){const previous=points[index-1],current=points[index];ctx.beginPath();ctx.moveTo(previous.x*w,previous.y*h);if(previous.handleOut||current.handleIn){const a=previous.handleOut??previous,b=current.handleIn??current;ctx.bezierCurveTo(a.x*w,a.y*h,b.x*w,b.y*h,current.x*w,current.y*h);}else ctx.lineTo(current.x*w,current.y*h);const pressure=((previous.pressure??0.5)+(current.pressure??0.5))/2;ctx.lineWidth=pressureWidth(width,pressure);ctx.stroke();}
        ctx.restore();
      };
      layers.forEach(rawLayer=>{
        const stackLayer=sampleLayer(studioKeys,currentFrame,rawLayer);
        ctx.save();
        if(cameraPreview||exporting){const camera=cameraAt(currentFrame),depth=1-(stackLayer.parallax??1);ctx.translate((camera.x-.5)*depth*w,(camera.y-.5)*depth*h);}
        const tr=stackLayer.layerTransform??identityLayerTransform();
        ctx.translate(tr.x*w,tr.y*h);ctx.rotate(tr.rotation*Math.PI/180);ctx.scale(tr.scale,tr.scale);ctx.translate(-w/2,-h/2);
        applyLayerClip(stackLayer);
        drawRasterLayer(stackLayer);
        strokes.filter(stroke=>(stroke.layerId??layers[0]?.id)===stackLayer.id).forEach(stroke => {
        const layer=stackLayer;
        let visible=layer.visible,opacity=clamp(layer.opacity,0,1),blendMode=layer.blendMode??'normal';
        let parentId=animationDocument?.layers.find(item=>item.id===layer.id)?.parentId??null;
        const visited=new Set<string>();
        while(parentId&&!visited.has(parentId)){
          visited.add(parentId);const parent=animationDocument?.layers.find(item=>item.id===parentId);if(!parent)break;
          visible=visible&&parent.visible;opacity*=clamp(parent.opacity,0,1);
          if(parent.blendMode!=='normal')blendMode=parent.blendMode;
          parentId=parent.parentId;
        }
        if(!visible)return;
        ctx.save();applyArtworkEffect(layer);ctx.globalAlpha=opacity;
        ctx.globalCompositeOperation=blendMode==='multiply'?'multiply':blendMode==='screen'?'screen':blendMode==='add'?'lighter':blendMode==='overlay'?'overlay':'source-over';
        drawBlankStroke(stroke.points,stroke.color,stroke.width,stroke.fillColor,stroke.opacity,stroke.tip,stroke.texture,meshForLayerFrame(layer.id,currentFrame));
        ctx.restore();
      });
      });
      if(activeStroke&&!exporting&&!cameraPreview){
        const layer=layers.find(item=>item.id===activeLayerId);
        if(layer?.visible!==false){
          ctx.save();applyArtworkEffect(layer);ctx.globalAlpha=clamp(layer?.opacity ?? 1,0,1);
          ctx.globalCompositeOperation=layer?.blendMode==='multiply'?'multiply':layer?.blendMode==='screen'?'screen':layer?.blendMode==='add'?'lighter':layer?.blendMode==='overlay'?'overlay':'source-over';
          drawBlankStroke(activeStroke,drawColor,documentBrushWidth(drawWidth,zoom,brush.sizeSpace),undefined,brushOpacity,brush.tip,brush.texture);
          ctx.restore();
        }
      }
    }
  }, [angles, rig, showGrid, zoom, strokes, layers, activeLayerId, activeStroke, activeTool, meshPoints, studioKeys, effectAmount, onionSkin, currentFrame, keyframes, backgroundImage, scanCleanup, glowEnabled, onionRange, onionOpacity, onionSettings, effectMode, boneDraftStart, boneDraftEnd, selectedBoneId, selectedBoneIds, customRigBinding, viewportPan, viewportRotation, showCharacter, animationDocument, selectedNode, cameraKeys, studioKeys, effectAmount, cameraPreview, exporting, imageLayerVersion, documentWidth, documentHeight, backgroundColor, backgroundTransparent, pngExport, transparentPng, selectedStrokeIndices]);

  useEffect(() => {
    if (!backgroundImage) { imageRef.current = null; draw(); return; }
    const image = new Image();
    image.onload = () => { imageRef.current = image; draw(); };
    image.src = backgroundImage;
  }, [backgroundImage, draw]);

  useEffect(() => {
    draw();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [draw]);

  useEffect(() => {
    if(!playing){audioRef.current?.pause();audioStartedRef.current=false;return;}
    const fps=animationDocument?.fps??24,duration=animationDocument?.durationFrames??72;
    const loop=animationDocument?.loop;
    let baseFrame=currentFrame,baseTime=performance.now(),previous=currentFrame,handle=0;
    let statsStart=baseTime,statsFrames=0,late=0,lastTick=baseTime;
    const tick=(now:number)=>{
      statsFrames++;if(now-lastTick>1000/30)late++;lastTick=now;
      if(now-statsStart>=500){setPlaybackStats({fps:Math.round(statsFrames*1000/(now-statsStart)),late,frames:statsFrames});statsStart=now;statsFrames=0;late=0;}
      const {frame:next,finished}=playbackFrame(baseFrame,now-baseTime,fps,duration,loop);
      if(finished){if(previous!==next)seekFrame(next,false);setPlaying(false);return;}
      const audio=audioRef.current;
      if(audio){
        const time=(next-audioOffsetFrames)/fps;
        if(time>=0&&time<audio.duration){
          if(!audioStartedRef.current||next<previous||Math.abs(audio.currentTime-time)>0.15){
            audio.currentTime=time;audioStartedRef.current=true;
            void audio.play().catch(()=>{audioStartedRef.current=false;});
          }
        }else{audio.pause();audioStartedRef.current=false;}
      }
      if(next!==previous){seekFrame(next,false);previous=next;}
      handle=requestAnimationFrame(tick);
    };
    handle=requestAnimationFrame(tick);
    return()=>{cancelAnimationFrame(handle);audioRef.current?.pause();audioStartedRef.current=false;};
  },[playing,animationDocument?.fps,animationDocument?.durationFrames,animationDocument?.loop,audioOffsetFrames,audioDataUrl]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => { if(event.code==='Space' && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement) && !(event.target instanceof HTMLSelectElement)){event.preventDefault();spacePanRef.current=true;} };
    const up = (event: KeyboardEvent) => { if(event.code==='Space')spacePanRef.current=false; };
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);
    return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);spacePanRef.current=false;};
  }, []);

  // Keep local project navigation and reload/deep-link identity in sync.
  useEffect(() => {
    const parts=location.pathname.split('/').filter(Boolean);
    if(parts[0]==='motion' && parts[1]!==sceneId){
      const url=new URL(location.href);
      url.pathname='/motion/'+encodeURIComponent(sceneId);
      url.searchParams.delete('preset');
      history.replaceState(history.state,'',url);
    }
  },[sceneId]);

  useEffect(() => {
    if (cloudHydrationIdRef.current === sceneId) { cloudHydrationIdRef.current = null; return; }
    let active = true;
    setHydrated(false);
    Promise.all([loadScene(sceneId), loadAnimationDocument(sceneId)]).then(([legacyScene, animationDocument]) => {
      if (!active) return;
      const template=legacyScene??makeScene(starterRig());
      const scene=animationDocument?animationDocumentFrameToScene(animationDocument,template,animationDocument.activeFrame):legacyScene;
      if (scene?.rig) {
        setAnimationDocument(animationDocument??sceneToAnimationDocument(scene,0));
        setCurrentFrame(animationDocument?.activeFrame??0);
        setDocumentWidth(animationDocument?.width ?? scene.width ?? 1080);
        setDocumentHeight(animationDocument?.height ?? scene.height ?? 1920);
        setBackgroundColor(scene.backgroundColor??'#10141d');
        setBackgroundTransparent(scene.backgroundTransparent??false);
        setSceneName(scene.name);
        setShowCharacter(scene.showCharacter ?? true);
        setRig(normalizeRig(scene.rig));
        setCustomRigBinding(scene.customRigBinding ?? false);
        setStrokes(scene.drawings ?? []);
        const restoredLayers=scene.layers?.length?scene.layers:[{id:'layer-ink',name:'Ink',visible:true,opacity:1}]; setLayers(restoredLayers); setActiveLayerId(restoredLayers[0].id);
        setStrokeUndo([]); setStrokeRedo([]);
        setBackgroundImage(scene.backgroundImage);
        setScanCleanup(scene.scanCleanup ?? false);
        setGlowEnabled(scene.glowEnabled ?? false);
        setStudioKeys(scene.studioKeys??[]);setEffectAmount(scene.effectAmount??1);
        setEffectMode(scene.effectMode ?? (scene.glowEnabled ? 'glow' : 'none'));
        setMeshPoints(scene.meshPoints?.length===9?scene.meshPoints:defaultMeshPoints());
        setMaxBoneInfluences(scene.maxBoneInfluences??4);setSceneMarkers(scene.sceneMarkers??[]);
        setOnionSettings(scene.onionSettings??{
          drawing:{enabled:true,previous:scene.onionRange??1,next:scene.onionRange??1,opacity:scene.onionOpacity??0.32,tint:'#ff5ca8'},
          rig:{enabled:true,previous:scene.onionRange??1,next:scene.onionRange??1,opacity:scene.onionOpacity??0.32,tint:'#00e5ff'}
        });
        setOnionRange(scene.onionRange ?? 1);
        setOnionOpacity(scene.onionOpacity ?? 0.32);
        setAudioDataUrl(scene.audioDataUrl);
        setAudioName(scene.audioName);setAudioOffsetFrames(scene.audioOffsetFrames??0);setAudioMarkers(scene.audioMarkers??[]);setCameraKeys(scene.cameraKeys?.length?scene.cameraKeys:[{frame:0,x:0.5,y:0.5,zoom:1,rotation:0}]);
        setKeyframes(scene.keyframes?.length ? scene.keyframes.map(key => ({...key, root: key.root ?? scene.rig.root})) : [{frame:0,target:scene.rig.target,root:scene.rig.root,easing:'linear'}]);
      } else {
        setAnimationDocument(null);setCurrentFrame(0);
        setDocumentWidth(1080); setDocumentHeight(1920); setBackgroundColor('#10141d'); setBackgroundTransparent(false);
        const presetParam=new URLSearchParams(location.search).get('preset');
        const preset=presetParam==='hero'||presetParam==='chibi'||presetParam==='tall'?presetParam:'blank';
        const presetRig=preset==='blank'?createBlankRig(sceneId):createRigPreset(preset);
        setShowCharacter(preset!=='blank');
        setActiveTool(preset==='blank'?'draw':'select');
        setSceneName(preset==='blank'?'Blank animation':presetRig.name);
        setRig(presetRig);
        setStrokes([]); setStrokeUndo([]); setStrokeRedo([]); setLayers([{id:'layer-ink',name:preset==='blank'?'Drawing 1':'Ink',visible:true,opacity:1,blendMode:'normal',locked:false}]); setActiveLayerId('layer-ink');
        setKeyframes([{frame:0,target:presetRig.target,root:presetRig.root,boneAngles:Object.fromEntries(presetRig.bones.map(b=>[b.id,b.angle])),easing:'linear'}]);
        setBackgroundImage(undefined);
        setScanCleanup(false);
        setGlowEnabled(false);
        setStudioKeys([]);setEffectAmount(1);setEffectMode('none');
        setMeshPoints(defaultMeshPoints());
        setMaxBoneInfluences(4);setSceneMarkers([]);setViewportRotation(0);
        setOnionSettings({drawing:{enabled:true,previous:1,next:1,opacity:0.32,tint:'#ff5ca8'},rig:{enabled:true,previous:1,next:1,opacity:0.32,tint:'#00e5ff'}});
        setOnionRange(1);
        setOnionOpacity(0.32);
        setAudioDataUrl(undefined);
        setAudioName(undefined);setAudioOffsetFrames(0);setAudioMarkers([]);setCameraKeys([{frame:0,x:0.5,y:0.5,zoom:1,rotation:0}]);
        const initialScene=makeScene(presetRig,[],[{frame:0,target:presetRig.target,root:presetRig.root,boneAngles:{},easing:'linear'}],undefined,false,undefined,undefined,false,1,0.32,sceneId,preset==='blank'?'Blank animation':presetRig.name,[{id:'layer-ink',name:preset==='blank'?'Drawing 1':'Ink',visible:true,opacity:1,blendMode:'normal',locked:false}], 'none',defaultMeshPoints(),false,preset!=='blank',1080,1920);
        setAnimationDocument(sceneToAnimationDocument(initialScene,0));
      }
      if (active) setHydrated(true);
    }).catch(error => {
      if (active) {
        setSaved('error');
        setCloudError(error instanceof Error ? 'Project could not be opened: '+error.message : 'Project could not be opened. Autosave is paused.');
      }
    });
    return () => { active = false; };
  }, [sceneId,localReload]);

  useEffect(() => {
    if (!hydrated || cloudProjectId) return;
    const timer = window.setTimeout(() => {
      setSaved('saving');
      const scene=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);
      scene.durationFrames=animationDocument?.durationFrames??scene.durationFrames;scene.fps=animationDocument?.fps??scene.fps;
      try {
        const v2=mergeSceneIntoAnimationDocument(scene,animationDocument??undefined,currentFrame);
        void saveProject(scene,v2).then(async()=>{ await saveRecoverySnapshot(scene,v2);setSaved('saved'); }).catch(error=>{
          setSaved('error');setCloudError(error instanceof Error?error.message:'Local save failed');
        });
      } catch(error) {
        setSaved('error');setCloudError(error instanceof Error?error.message:'Could not prepare project for saving');
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [rig, strokes, keyframes, backgroundImage, scanCleanup, audioDataUrl, audioName, glowEnabled, onionRange, onionOpacity, sceneId, sceneName, layers, effectMode, meshPoints, hydrated, cloudProjectId, showCharacter, currentFrame, documentWidth, documentHeight, backgroundColor, backgroundTransparent, animationDocument, audioOffsetFrames, audioMarkers, cameraKeys, studioKeys, effectAmount, onionSettings, maxBoneInfluences, sceneMarkers]);

  const canvasPoint = (event: PointerEvent<HTMLCanvasElement>): Vec2 | null => { const canvas=canvasRef.current;if(!canvas)return null;return screenToDocument(event.clientX,event.clientY,canvas.getBoundingClientRect(),zoom,viewportPan,viewportRotation); };

  const fillAt = (point: Vec2) => {
    const layer = layers.find(item => item.id === activeLayerId);
    if (!layer || isLayerLocked(layer.id) || !layer.visible) return;
    const targetIndex = [...strokes].map((stroke, index) => ({ stroke, index })).reverse().find(({ stroke }) =>
      (stroke.layerId ?? layers[0]?.id) === activeLayerId && stroke.points.length >= 4 &&
      Math.hypot(stroke.points[0].x - stroke.points[stroke.points.length - 1].x, stroke.points[0].y - stroke.points[stroke.points.length - 1].y) < 0.02 &&
      isPointInPolygon(point, stroke.points)
    )?.index;
    if (targetIndex === undefined) return;
    setStrokeUndo(items => [...items, strokes]); setStrokeRedo([]);
    setStrokes(items => items.map((stroke, index) => index === targetIndex ? { ...stroke, fillColor: drawColor } : stroke));
  };

  const eraseAt = (point:Vec2, pressure=1) => {
    const canvas=canvasRef.current;if(!canvas)return;
    const next=strokes.flatMap(stroke=>{
      const layer=layers.find(item=>item.id===(stroke.layerId??layers[0]?.id));
      if(!layer||layer.id!==activeLayerId||layer.visible===false||isLayerLocked(layer.id))return [stroke];
      return eraseVectorStroke(stroke,point,canvas.clientWidth,canvas.clientHeight,{...eraserDetails,size:eraserSize},eraserMode,pressure);
    });
    if(JSON.stringify(next)!==JSON.stringify(strokes)){setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);setStrokes(next);setSelectedNode(null);setSelectedStrokeIndices([]);}
  };

  const warpPoint = (point:Vec2):Vec2 => { const gx=clamp(point.x*2,0,2), gy=clamp(point.y*2,0,2); const col=Math.min(1,Math.floor(gx)), row=Math.min(1,Math.floor(gy)); const u=gx-col, v=gy-row; const a=displayMesh[row*3+col], b=displayMesh[row*3+col+1], c=displayMesh[(row+1)*3+col], d=displayMesh[(row+1)*3+col+1]; return {x:(1-u)*(1-v)*a.x+u*(1-v)*b.x+(1-u)*v*c.x+u*v*d.x,y:(1-u)*(1-v)*a.y+u*(1-v)*b.y+(1-u)*v*c.y+u*v*d.y}; };

  const finishMultiShape = () => {
    const points=shapeDraftRef.current;
    if((activeTool!=='polyline'&&activeTool!=='polygon')||points.length<(activeTool==='polygon'?3:2)||isLayerLocked(activeLayerId))return;
    const finished=activeTool==='polygon'?[...points,{...points[0]}]:points;
    setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);
    setStrokes(items=>[...items,{points:finished,color:drawColor,width:documentBrushWidth(drawWidth,zoom,brush.sizeSpace),opacity:brushOpacity,tip:brush.tip,texture:brush.texture,layerId:activeLayerId}]);
    shapeDraftRef.current=[];setActiveStroke(null);
  };
  useEffect(()=>{shapeDraftRef.current=[];setActiveStroke(null);},[activeTool]);
  const updateTarget = (event: PointerEvent<HTMLCanvasElement>) => {
    if(activeTool==='polyline'||activeTool==='polygon')return;
    if(activeTool==='freeform'){const point=canvasPoint(event);if(point&&drawingStartRef.current)setActiveStroke(points=>points?[...points,point]:[point]);return;}
    if(pinchRef.current){pointersRef.current.set(event.pointerId,{x:event.clientX,y:event.clientY});const pair=[...pointersRef.current.values()].slice(0,2);if(pair.length===2){const distance=Math.max(1,Math.hypot(pair[1].x-pair[0].x,pair[1].y-pair[0].y));const center={x:(pair[0].x+pair[1].x)/2,y:(pair[0].y+pair[1].y)/2};const nextZoom=clamp(pinchRef.current.zoom*distance/pinchRef.current.distance,25,400);const rect=canvasRef.current?.getBoundingClientRect();if(rect){const anchored=zoomAtPoint(rect,pinchRef.current.center.x,pinchRef.current.center.y,pinchRef.current.zoom,nextZoom,pinchRef.current.pan);setViewportPan({x:anchored.x+center.x-pinchRef.current.center.x,y:anchored.y+center.y-pinchRef.current.center.y});}setZoom(nextZoom);}return;}
    if((activeTool==='hand' || spacePanRef.current) && panDragRef.current){const drag=panDragRef.current;setViewportPan({x:drag.panX+event.clientX-drag.startX,y:drag.panY+event.clientY-drag.startY});return;}
    if(poseDragRef.current){
      const point=canvasPoint(event),drag=poseDragRef.current,canvas=canvasRef.current;
      if(point&&canvas){
        const angle=Math.atan2((point.y-drag.pivot.y)*canvas.clientHeight,(point.x-drag.pivot.x)*canvas.clientWidth);
        const delta=Math.atan2(Math.sin(angle-drag.initialPointerAngle),Math.cos(angle-drag.initialPointerAngle));
        setRig(current=>({...current,bones:current.bones.map(bone=>{
          if(bone.id!==drag.id)return bone;
          const next=drag.initialBoneAngle+delta;
          return {...bone,angle:bone.constraint?clamp(next,bone.constraint.min,bone.constraint.max):Math.atan2(Math.sin(next),Math.cos(next))};
        })}));
      }
      return;
    }
    if(rigAffineRef.current){
      const point=canvasPoint(event),drag=rigAffineRef.current,canvas=canvasRef.current;
      if(point&&canvas){
        const ax=drag.start.x-drag.pivot.x,ay=drag.start.y-drag.pivot.y,bx=point.x-drag.pivot.x,by=point.y-drag.pivot.y;
        const rotation=drag.mode==='rotate'?Math.atan2(by,bx)-Math.atan2(ay,ax):0;
        const scale=drag.mode==='scale'?clamp(Math.hypot(bx,by)/Math.max(.0001,Math.hypot(ax,ay)),.01,100):1;
        setRig(current=>({...current,bones:transformRigBranches(drag.bones,drag.ids,drag.pivot,rotation,scale)}));
      }
      return;
    }
    if(rigTranslateRef.current){
      const point=canvasPoint(event),drag=rigTranslateRef.current;
      if(point)setRig(current=>({...current,bones:translateRigBranches(drag.bones,drag.ids,{x:point.x-drag.start.x,y:point.y-drag.start.y})}));
      return;
    }
    if(customBoneDragRef.current){const point=canvasPoint(event);const drag=customBoneDragRef.current;if(point){const next={x:clamp(point.x-drag.offset.x,0.01,0.99),y:clamp(point.y-drag.offset.y,0.01,0.99)};setRig(current=>({...current,bones:moveRigJoint(current.bones,drag.id,drag.part,next)}));}return;}
    if(activeTool==='node'&&nodeDragRef.current){const point=canvasPoint(event),drag=nodeDragRef.current;if(point)setStrokes(items=>items.map((stroke,index)=>index!==drag.strokeIndex?stroke:{...stroke,points:stroke.points.map((item,pointIndex)=>{if(pointIndex!==drag.pointIndex)return item;if(drag.handle==='in')return {...item,handleIn:point};if(drag.handle==='out')return {...item,handleOut:point};const dx=point.x-item.x,dy=point.y-item.y;return {...item,...point,...(item.handleIn?{handleIn:{x:item.handleIn.x+dx,y:item.handleIn.y+dy}}:{}),...(item.handleOut?{handleOut:{x:item.handleOut.x+dx,y:item.handleOut.y+dy}}:{})};})}));return;}
    if(activeTool==='bone'){if(boneDraftStart){const point=canvasPoint(event);if(point)setBoneDraftEnd(point);}return;}
    if(activeTool==='marquee'&&marqueeStart){const point=canvasPoint(event);if(point)setActiveStroke([marqueeStart,point]);return;}
    if(activeTool==='lasso'){const point=canvasPoint(event);if(point)setActiveStroke(points=>points?[...points,point]:[point]);return;}
    if(selectionHandleRef.current){
      const point=canvasPoint(event),d=selectionHandleRef.current;if(!point)return;
      const dx=point.x-d.start.x,dy=point.y-d.start.y;
      const ax=(d.start.x-d.center.x)*d.w,ay=(d.start.y-d.center.y)*d.h;
      const bx=(point.x-d.center.x)*d.w,by=(point.y-d.center.y)*d.h;
      const angle=Math.atan2(by,bx)-Math.atan2(ay,ax);
      const sx=Math.max(.02,1+dx/Math.max(.01,d.width)),sy=Math.max(.02,1+dy/Math.max(.01,d.height));
      const skew=-dx/Math.max(.01,d.height);
      setStrokes(d.original.map((stroke,index)=>!d.indices.includes(index)?stroke:{...stroke,points:transformStroke(stroke.points,p=>{
        const x=p.x-d.center.x,y=p.y-d.center.y;
        if(d.mode==='move')return {x:p.x+dx,y:p.y+dy};
        if(d.mode==='scale')return {x:d.center.x+x*sx,y:d.center.y+y*sy};
        if(d.mode==='skew')return {x:p.x+skew*y,y:p.y};
        return {x:d.center.x+(x*d.w*Math.cos(angle)-y*d.h*Math.sin(angle))/d.w,y:d.center.y+(x*d.w*Math.sin(angle)+y*d.h*Math.cos(angle))/d.h};
      })}));return;
    }
    if(strokeDragRef.current){const point=canvasPoint(event);const drag=strokeDragRef.current;if(point){const raw={x:point.x-drag.start.x,y:point.y-drag.start.y};const delta=snapSelection?{x:Math.round(raw.x*20)/20,y:Math.round(raw.y*20)/20}:raw;setStrokes(drag.original.map((stroke,index)=>drag.indices.includes(index)?{...stroke,points:translateStroke(stroke.points,delta)}:stroke));}return;}
    if(activeTool==='weight'){const point=canvasPoint(event);if(point)paintWeightAt(point);return;}
    if(activeTool==='mesh' && meshDragRef.current!==null){const point=canvasPoint(event);if(point){if(meshDragRef.current===-1)editMeshSelection(point);else {const next=displayMesh.map((item,index)=>index===meshDragRef.current?point:item);setMeshPoints(next);if(studioKeys.some(k=>k.mesh))setStudioKeys(keys=>putStudioKey(keys,currentFrame,{mesh:next}));}}return;}
    if(activeTool==='eraser'){const point=canvasPoint(event);if(point)eraseAt(point,pointerPressure(event.pointerType,event.pressure,1,true));return;}
    if(activeTool==='line'||activeTool==='rectangle'||activeTool==='ellipse'){const point=canvasPoint(event);if(point&&drawingStartRef.current)setActiveStroke(shapePoints(activeTool,drawingStartRef.current,point));return;}
    if(activeTool==='draw'||activeTool==='pencil'||activeTool==='sketch'){const point=canvasPoint(event);if(isLayerLocked(activeLayerId))return;if(point){const pressure=pointerPressure(event.pointerType,event.pressure,pressureGamma);const sample={...point,pressure};setActiveStroke(points=>points?[...points,stabilizedPoint(points[points.length-1],sample,brush.lag)]:[sample]);}return;}
    // Select is deliberately non-destructive: it may drag a custom bone handle,
    // but empty-space clicks must never fall through to moving the preset IK rig.
    if (activeTool === 'select' || activeTool === 'rig-select' || activeTool === 'pose') return;
    const canvas = canvasRef.current;
    if (!canvas || !dragRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const point: Vec2 = {
      x: clamp((event.clientX - rect.left) / rect.width, 0.04, 0.96),
      y: clamp((event.clientY - rect.top) / rect.height, 0.04, 0.96)
    };
    setRig(current => dragModeRef.current === 'root' ? ({ ...current, root: point }) : ({ ...current, target: point }));
  };

  const selectedBounds=strokeBounds(strokes.filter((_,i)=>selectedStrokeIndices.includes(i)).flatMap(st=>st.points));
  const editSelectionBounds=(field:'left'|'top'|'width'|'height',value:number)=>{
    if(!selectedBounds||!Number.isFinite(value))return;
    const b=selectedBounds, sx=field==='width'?Math.max(0.001,value)/Math.max(0.001,b.width):1,sy=field==='height'?Math.max(0.001,value)/Math.max(0.001,b.height):1;
    const dx=field==='left'?value-b.left:0,dy=field==='top'?value-b.top:0;
    setStrokeUndo(v=>[...v,strokes]);setStrokeRedo([]);
    setStrokes(v=>v.map((st,i)=>selectedStrokeIndices.includes(i)?{...st,points:transformStroke(st.points,p=>({x:b.left+(p.x-b.left)*sx+dx,y:b.top+(p.y-b.top)*sy+dy}))}:st));
  };
  const transformSelectedStrokes=(operation:'rotate-left'|'rotate-right'|'scale-up'|'scale-down')=>{
    if(!selectedStrokeIndices.length)return;
    const selected=strokes.filter((_,index)=>selectedStrokeIndices.includes(index));
    const points=selected.flatMap(stroke=>stroke.points);
    if(!points.length)return;
    const origin={x:points.reduce((sum,p)=>sum+p.x,0)/points.length,y:points.reduce((sum,p)=>sum+p.y,0)/points.length};
    setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);
    setStrokes(items=>items.map((stroke,index)=>!selectedStrokeIndices.includes(index)?stroke:{...stroke,points:operation.startsWith('rotate')?rotateStroke(stroke.points,operation==='rotate-left'?-Math.PI/12:Math.PI/12,origin):scaleStroke(stroke.points,operation==='scale-up'?1.1:.9,operation==='scale-up'?1.1:.9,origin)}));
  };
  const joinSelectedStrokes=()=>{
    if(selectedStrokeIndices.length!==2)return;
    const [a,b]=[...selectedStrokeIndices].sort((x,y)=>x-y),first=strokes[a],second=strokes[b];
    if(!first||!second||(first.layerId??activeLayerId)!==(second.layerId??activeLayerId))return;
    const joined=joinStrokes(first.points,second.points,0.03);
    if(!joined){setCloudError('Selected stroke endpoints are too far apart to join.');return;}
    setStrokeUndo(v=>[...v,strokes]);setStrokeRedo([]);
    setStrokes(v=>v.flatMap((st,i)=>i===a?[{...first,points:joined}]:i===b?[]:[st]));setSelectedStrokeIndices([a]);setSelectedNode(null);
  };
  const skewSelectedStrokes=()=>{
    const points=strokes.filter((_,i)=>selectedStrokeIndices.includes(i)).flatMap(st=>st.points),bounds=strokeBounds(points);if(!bounds)return;
    setStrokeUndo(v=>[...v,strokes]);setStrokeRedo([]);
    setStrokes(v=>v.map((st,i)=>selectedStrokeIndices.includes(i)?{...st,points:transformStroke(st.points,p=>({x:p.x+(p.y-bounds.top)*0.2,y:p.y}))}:st));
  };
  const alignSelectedStrokes=()=>{
    const selected=strokes.map((st,i)=>({i,b:strokeBounds(st.points)})).filter(item=>selectedStrokeIndices.includes(item.i)&&item.b);
    if(selected.length<2)return;const left=Math.min(...selected.map(item=>item.b!.left));
    setStrokeUndo(v=>[...v,strokes]);setStrokeRedo([]);
    setStrokes(v=>v.map((st,i)=>{const item=selected.find(item=>item.i===i);return item?{...st,points:translateStroke(st.points,{x:left-item.b!.left,y:0})}:st;}));
  };
  const trimSelectedStrokes=(end:'start'|'end')=>{
    if(!selectedStrokeIndices.length||isLayerLocked(activeLayerId))return;
    setStrokeUndo(v=>[...v,strokes]);setStrokeRedo([]);
    setStrokes(v=>v.map((st,i)=>{
      if(!selectedStrokeIndices.includes(i))return st;
      const length=strokeLength(st.points),amount=length*.1;
      if(length<=0)return st;
      return {...st,points:trimStroke(st.points,end==='start'?amount:0,end==='end'?length-amount:length)};
    }));
    setSelectedNode(null);
  };
  const deleteSelectedStrokes=()=>{if(!selectedStrokeIndices.length)return;setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);setStrokes(items=>items.filter((_,index)=>!selectedStrokeIndices.includes(index)));setSelectedStrokeIndices([]);};
  const isLayerLocked=(id:string|undefined):boolean=>{
    const seen=new Set<string>();
    let cursor=id;
    while(cursor&&!seen.has(cursor)){
      seen.add(cursor);
      const layer=animationDocument?.layers.find(item=>item.id===cursor)??layers.find(item=>item.id===cursor);
      if(!layer)break;
      if(layer.locked)return true;
      cursor='parentId' in layer?layer.parentId??undefined:undefined;
    }
    return false;
  };
  const createLayerGroup=()=>{
    const base=animationDocument??sceneToAnimationDocument(makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight),currentFrame);
    const id='group-'+crypto.randomUUID();
    setAnimationDocument({...base,layers:[...base.layers,{id,name:'Group '+(base.layers.filter(layer=>layer.type==='group').length+1),visible:true,locked:false,opacity:1,blendMode:'normal',type:'group',parentId:null,cels:[],exposures:[]}]});
  };
  const setLayerGroup=(layerId:string,parentId:string|null)=>{
    if(!animationDocument)return;
    try{setAnimationDocument({...animationDocument,layers:reparentLayer(animationDocument.layers,layerId,parentId)});}catch(error){setCloudError(error instanceof Error?error.message:'Could not change layer group');}
  };
  const saveLibraryEntry=(kind:'artwork'|'rig')=>{
    try {
      const name=libraryName.trim()||'Untitled asset',id=crypto.randomUUID();
      const entry:LibraryEntry=kind==='artwork'
        ?{id,name,kind,strokes:strokes.filter(stroke=>(stroke.layerId??layers[0]?.id)===activeLayerId).map(stroke=>({...stroke,points:stroke.points.map(p=>({...p}))}))}
        :{id,name,kind,bones:rig.bones.filter(b=>b.start&&b.end).map(b=>({...b}))};
      if(entry.kind==='artwork'&&!entry.strokes.length)throw new Error('Select a layer with artwork first.');
      if(entry.kind==='rig'&&!entry.bones.length)throw new Error('Create custom bones first.');
      const next=[...readLibrary(),entry];writeLibrary(next);setLibrary(next);setCloudError('Saved to local studio library.');
    }catch(error){setCloudError(error instanceof Error?error.message:'Library save failed');}
  };
  const insertLibraryEntry=(entry:LibraryEntry)=>{
    if(entry.kind==='rig'){
      const bones=instantiateLibraryRig(entry.bones,()=> 'bone-'+crypto.randomUUID());
      setRig(current=>({...current,bones:[...current.bones,...bones]}));setSelectedBoneId(bones[0]?.id??null);setActiveTool('bone');setRigMode('setup');
    }else{
      const id='layer-'+crypto.randomUUID();
      setLayers(items=>[...items,{id,name:entry.name,visible:true,opacity:1,locked:false,blendMode:'normal'}]);
      setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);
      setStrokes(items=>[...items,...entry.strokes.map(stroke=>({...stroke,layerId:id,points:stroke.points.map(p=>({...p}))}))]);
      setActiveLayerId(id);setSelectedStrokeIndices([]);
    }
  };
  const deleteLibraryEntry=(id:string)=>{
    try{const next=readLibrary().filter(item=>item.id!==id);writeLibrary(next);setLibrary(next);}catch(error){setCloudError(error instanceof Error?error.message:'Library delete failed');}
  };
  const deleteSelectedBone=()=>{
    if(!selectedCustomBone)return;
    const next=removeRigBone(rig.bones,selectedCustomBone.id,boneDeletePolicy);
    const remaining=new Set(next.map(b=>b.id));
    setRig(current=>({...current,bones:removeRigBone(current.bones,selectedCustomBone.id,boneDeletePolicy)}));
    setKeyframes(keys=>keys.map(key=>({...key,boneAngles:key.boneAngles?Object.fromEntries(Object.entries(key.boneAngles).filter(([id])=>remaining.has(id))):undefined})));
    setAnimationDocument(doc=>doc?{...doc,bones:doc.bones.filter(b=>remaining.has(b.id)).map(b=>({...b,parentId:next.find(n=>n.id===b.id)?.parentId??null})),poseKeyframes:doc.poseKeyframes.map(k=>({...k,poses:k.poses.filter(p=>remaining.has(p.boneId))})),layers:doc.layers.map(l=>({...l,cels:l.cels.map(c=>({...c,meshes:c.meshes.map(m=>({...m,vertices:m.vertices.map(v=>({...v,influences:v.influences.filter(i=>remaining.has(i.boneId))}))}))}))}))}:doc);
    setSelectedBoneId(null);setSelectedBoneIds([]);
  };
  const duplicateSelectedBone=()=>{
    if(!selectedCustomBone)return;
    const copies=duplicateRigBranch(rig.bones,selectedCustomBone.id,()=> 'bone-'+crypto.randomUUID());
    if(!copies.length)return;
    setRig(current=>({...current,bones:[...current.bones,...copies]}));setSelectedBoneId(copies[0].id);setSelectedBoneIds([copies[0].id]);
  };
  const mirrorSelectedBone=()=>{
    if(!selectedCustomBone)return;
    const copies=mirrorRigBranch(rig.bones,selectedCustomBone.id,()=> 'bone-'+crypto.randomUUID());
    if(!copies.length)return;
    setRig(current=>({...current,bones:[...current.bones,...copies]}));
    setSelectedBoneId(copies[0].id);
  };
  const setBoneConstraint=(boneId:string,constraint:{min:number;max:number}|undefined)=>{
    setRig(current=>({...current,bones:current.bones.map(b=>b.id===boneId?{...b,constraint}:b)}));
  };
  const solveSelectedBoneChain=()=>{
    if(!selectedCustomBone)return;
    const chain:NonNullable<typeof selectedCustomBone>[]=[];
    let cursor:typeof selectedCustomBone|null=selectedCustomBone;
    while(cursor){chain.unshift(cursor);const parentId:string|null=cursor.parentId;cursor=parentId?rig.bones.find(bone=>bone.id===parentId&&bone.start&&bone.end)??null:null;}
    if(!chain.length)return;
    const points:Vec2[]=[{...chain[0].start!},...chain.map(bone=>({...bone.end!}))];
    const solved=solveFabrikChain(points,rig.target,24,0.001,chain.slice(1).map(bone=>bone.constraint));
    setRig(current=>({...current,bones:current.bones.map(bone=>{const index=chain.findIndex(item=>item.id===bone.id);if(index<0)return bone;const start=solved[index],end=solved[index+1];return {...bone,start,end,length:Math.hypot(end.x-start.x,end.y-start.y),angle:Math.atan2(end.y-start.y,end.x-start.x)};})}));
  };
  const bindActiveLayerMesh=()=>{
    const scene=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);
    const base=mergeSceneIntoAnimationDocument(scene,animationDocument??undefined,currentFrame);
    const bones:Bone2[]=base.bones.length?base.bones:rig.bones.filter(bone=>bone.start&&bone.end).map(bone=>createBone(bone.id,bone.name,bone.start!,bone.end!,bone.parentId));
    if(!bones.length){setCloudError('Create at least one custom bone before binding weights.');return;}
    const ids=bindingLayers.length?bindingLayers:[activeLayerId];
    if(bindingMode==='rigid'&&!selectedBoneId){setCloudError('Select a bone for rigid binding.');return;}
    try{
      const targets=base.layers.filter(l=>ids.includes(l.id));
      if(!targets.length||targets.some(l=>l.locked))throw new Error('Select unlocked artwork layers.');
      const poses=captureRigPose(rig.bones,documentWidth,documentHeight);
      const next=base.layers.map(layer=>{
        if(!ids.includes(layer.id))return layer;
        const image=layer.imageDataUrl?imageLayerCache.current.get(layer.imageDataUrl):undefined;
        const aspect=image?.naturalWidth&&image.naturalHeight?image.naturalWidth/image.naturalHeight:1;
        const {positions,triangles}=artworkBoundsMesh(layer,currentFrame,meshResolution,aspect,documentWidth/documentHeight);
        let bound=bindLayerArtwork(layer,currentFrame,'mesh-'+crypto.randomUUID(),bones,positions,triangles,bindingMode==='rigid'?selectedBoneId??undefined:undefined);
        const exposure=exposureAtFrame(bound,currentFrame);
        bound={...bound,cels:bound.cels.map(c=>c.id!==exposure?.sourceCelId?c:{...c,meshes:c.meshes.map((m,i)=>i!==c.meshes.length-1?m:{...captureMeshBindPose(m,bones,poses),bindAngles:Object.fromEntries(rig.bones.map(b=>[b.id,b.angle])),bindRigBones:rig.bones.map(b=>({...b,start:b.start?{...b.start}:undefined,end:b.end?{...b.end}:undefined,pivot:b.pivot?{...b.pivot}:undefined,constraint:b.constraint?{...b.constraint}:undefined}))})})};
        return bound;
      });
      setAnimationDocument({...base,bones,layers:next});setSelectedMeshVertex(null);setMeshSelection([]);setActiveTool('weight');setCloudError('Mesh bound. Select a bone, then paint vertex weights on the canvas.');
    }catch(error){setCloudError(error instanceof Error?error.message:'Could not bind mesh');}
  };
  const captureActiveBindPose=()=>{
    const base=animationDocument;if(!base)return;
    const poses=captureRigPose(rig.bones,documentWidth,documentHeight);
    updateActiveMesh((mesh,bones)=>({...captureMeshBindPose(mesh,bones,poses),bindAngles:Object.fromEntries(rig.bones.map(b=>[b.id,b.angle])),bindRigBones:rig.bones.map(b=>({...b,start:b.start?{...b.start}:undefined,end:b.end?{...b.end}:undefined,pivot:b.pivot?{...b.pivot}:undefined,constraint:b.constraint?{...b.constraint}:undefined}))}));
  };
  const resetActiveBindPose=()=>{
    const mesh=activeWeightMesh,angles=mesh?.bindAngles;if(!angles)return;
    setRig(r=>({...r,bones:restoreRigBindBones(r.bones,mesh?.bindRigBones,angles)}));
  };
  const refineActiveMesh=()=>{
    const base=animationDocument;if(!base)return;
    const layer=base.layers.find(item=>item.id===activeLayerId);
    if(!layer||isLayerLocked(layer.id))return;
    const exposure=exposureAtFrame(layer,currentFrame);
    const cel=layer.cels.find(item=>item.id===exposure?.sourceCelId);
    const mesh=cel?.meshes[cel.meshes.length-1];if(!mesh)return;
    try {
      const refined=refineArtworkMesh(mesh,bonesFromDocument(base));
      setAnimationDocument({...base,layers:base.layers.map(item=>item.id!==layer.id?item:{...item,cels:item.cels.map(c=>c.id!==cel!.id?c:{...c,meshes:c.meshes.map(m=>m.id===mesh.id?refined:m)})})});
      setSelectedMeshVertex(null);
    } catch(error){setCloudError(error instanceof Error?error.message:'Mesh refinement failed');}
  };
  const updateActiveMesh=(operation:(mesh:ArtworkMesh,bones:Bone2[])=>ArtworkMesh)=>{
    const base=animationDocument;if(!base)return;
    const layer=base.layers.find(l=>l.id===activeLayerId);if(!layer||isLayerLocked(layer.id))return;
    const exposure=exposureAtFrame(layer,currentFrame),cel=layer.cels.find(c=>c.id===exposure?.sourceCelId),mesh=cel?.meshes[cel.meshes.length-1];if(!mesh||!cel)return;
    try{
      const next=operation(mesh,bonesFromDocument(base));
      if(meshTopologyErrors(next.vertices.map(v=>v.position),next.triangles).length)throw new Error('Invalid mesh topology');
      setAnimationDocument({...base,layers:base.layers.map(l=>l!==layer?l:{...l,cels:l.cels.map(c=>c!==cel?c:{...c,meshes:c.meshes.map(m=>m!==mesh?m:next)})})});
    }catch(error){setCloudError(error instanceof Error?error.message:'Mesh operation failed');}
  };
  const unbindActiveMesh=()=>{
    const base=animationDocument,mesh=activeWeightMesh;if(!base||!mesh)return;
    const layer=base.layers.find(l=>l.id===activeLayerId);if(!layer||isLayerLocked(layer.id))return;
    const next=removeArtworkMesh(layer,currentFrame,mesh.id);
    setAnimationDocument({...base,layers:base.layers.map(l=>l===layer?next:l)});setSelectedMeshVertex(null);setMeshSelection([]);
  };
  const editMeshSelection=(point:Vec2)=>{
    if(!meshSelection.length)return;
    updateActiveMesh(mesh=>{
      const anchor=mesh.vertices[meshSelection[0]];if(!anchor)return mesh;
      const dx=point.x-anchor.position.x,dy=point.y-anchor.position.y;
      return {...mesh,vertices:mesh.vertices.map((v,i)=>meshSelection.includes(i)?{...v,position:{x:v.position.x+dx,y:v.position.y+dy}}:v)};
    });
  };
  const selectMeshElement=(point:Vec2)=>{
    const mesh=activeWeightMesh;if(!mesh)return false;
    const canvas=canvasRef.current;if(!canvas)return false;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const dist=(p:Vec2)=>Math.hypot((p.x-point.x)*w,(p.y-point.y)*h);
    let indices:number[]=[];
    if(meshElement==='vertex'){
      const nearest=mesh.vertices.map((v,i)=>({i,d:dist(v.position)})).sort((a,b)=>a.d-b.d)[0];
      if(nearest&&nearest.d<25)indices=[nearest.i];
    }else if(meshElement==='edge'){
      let best=25;
      for(const face of mesh.triangles)for(let j=0;j<3;j++){
        const a=face[j],b=face[(j+1)%3],p=mesh.vertices[a].position,q=mesh.vertices[b].position;
        const dx=(q.x-p.x)*w,dy=(q.y-p.y)*h,px=(point.x-p.x)*w,py=(point.y-p.y)*h;
        const t=clamp((px*dx+py*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(px-t*dx,py-t*dy);
        if(d<best){best=d;indices=[a,b];}
      }
    }else{
      for(const face of mesh.triangles){
        const [a,b,c]=face.map(i=>mesh.vertices[i].position);
        const cross=(p:Vec2,q:Vec2)=>(q.x-p.x)*(point.y-p.y)-(q.y-p.y)*(point.x-p.x);
        const v=[cross(a,b),cross(b,c),cross(c,a)];if(v.every(x=>x>=0)||v.every(x=>x<=0)){indices=face;break;}
      }
    }
    if(!indices.length)return false;
    setMeshSelection(indices);setSelectedMeshVertex(indices[0]);return true;
  };
  const paintWeightAt=(point:Vec2)=>{
    const base=animationDocument;if(!base||!selectedBoneId)return;
    const layer=base.layers.find(item=>item.id===activeLayerId),exposure=layer?exposureAtFrame(layer,currentFrame):null,cel=layer&&exposure?layer.cels.find(item=>item.id===exposure.sourceCelId):null;
    const mesh=cel?.meshes[cel.meshes.length-1];if(!layer||!mesh||isLayerLocked(layer.id))return;
    const canvas=canvasRef.current;if(!canvas)return;
    const hits=mesh.vertices.map((vertex,index)=>({index,distance:Math.hypot((vertex.position.x-point.x)*canvas.clientWidth*(zoom/100),(vertex.position.y-point.y)*canvas.clientHeight*(zoom/100))})).filter(hit=>hit.distance<=weightRadius).sort((a,b)=>a.distance-b.distance);
    if(!hits.length)return;
    setSelectedMeshVertex(hits[0].index);
    try{
      let nextLayer=layer;
      const bones=bonesFromDocument(base);
      for(const hit of hits){
        const t=Math.max(0,Math.min(1,1-hit.distance/weightRadius));
        const strength=weightAmount*(weightFalloff==='constant'?1:weightFalloff==='smooth'?t*t*(3-2*t):Math.max(0.05,t));
        nextLayer=paintArtworkMeshVertex(nextLayer,currentFrame,mesh.id,hit.index,selectedBoneId,strength,bones,weightMode,maxBoneInfluences);
      }
      setAnimationDocument({...base,layers:base.layers.map(item=>item.id===layer.id?nextLayer:item)});
    }catch(error){setCloudError(error instanceof Error?error.message:'Weight paint failed');}
  };
  const editSelectedMeshVertex=(patch:Parameters<typeof editMeshVertex>[4])=>{
    const base=animationDocument;if(!base||selectedMeshVertex===null)return;
    const layer=base.layers.find(l=>l.id===activeLayerId),exposure=layer?exposureAtFrame(layer,currentFrame):null;
    const cel=layer?.cels.find(c=>c.id===exposure?.sourceCelId),mesh=cel?.meshes[cel.meshes.length-1];
    if(!layer||!mesh)return;
    try{const updated=editMeshVertex(layer,currentFrame,mesh.id,selectedMeshVertex,patch);setAnimationDocument({...base,layers:base.layers.map(l=>l.id===layer.id?updated:l)});}catch(error){setCloudError(error instanceof Error?error.message:'Vertex edit failed');}
  };
  const activeWeightMesh=(()=>{
    const layer=animationDocument?.layers.find(l=>l.id===activeLayerId);
    const exposure=layer?exposureAtFrame(layer,currentFrame):null;
    const cel=layer?.cels.find(c=>c.id===exposure?.sourceCelId);
    return cel?.meshes[cel.meshes.length-1];
  })();
  const applyCorrectiveShape=(name:string)=>{
    if(!selectedBoneId||!activeWeightMesh)return;
    const presets:Record<string,{x:number;y:number;angle:number}>={Shoulder:{x:0,y:-.03,angle:Math.PI/3},Elbow:{x:.02,y:0,angle:Math.PI/2},Wrist:{x:.01,y:0,angle:Math.PI/3},Hip:{x:0,y:.03,angle:Math.PI/3},Knee:{x:0,y:.02,angle:Math.PI/2},Face:{x:0,y:-.01,angle:Math.PI/4}};
    const preset=presets[name];if(!preset)return;
    const indices=meshSelection.length?meshSelection:selectedMeshVertex!==null?[selectedMeshVertex]:[];
    if(!indices.length)return;
    updateActiveMesh(mesh=>({...mesh,vertices:mesh.vertices.map((v,i)=>indices.includes(i)&&!v.pinned?{...v,corrective:{boneId:selectedBoneId,offset:{x:preset.x,y:preset.y},angle:preset.angle,name}}:v)}));
  };
  const selectedVertex=(()=>{
    const layer=animationDocument?.layers.find(l=>l.id===activeLayerId);
    const exposure=layer?exposureAtFrame(layer,currentFrame):null;
    const cel=layer?.cels.find(c=>c.id===exposure?.sourceCelId);
    return selectedMeshVertex===null?undefined:cel?.meshes[cel.meshes.length-1]?.vertices[selectedMeshVertex];
  })();
  const bonesFromDocument=(document:AnimationDocument):Bone2[]=>document.bones.length?document.bones:rig.bones.filter(bone=>bone.start&&bone.end).map(bone=>createBone(bone.id,bone.name,bone.start!,bone.end!,bone.parentId));

  const handleCanvasPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointersRef.current.size>=2){const pair=[...pointersRef.current.values()].slice(0,2);const center={x:(pair[0].x+pair[1].x)/2,y:(pair[0].y+pair[1].y)/2};pinchRef.current={distance:Math.max(1,Math.hypot(pair[1].x-pair[0].x,pair[1].y-pair[0].y)),zoom,center,pan:viewportPan};setActiveStroke(null);drawingStartRef.current=null;dragRef.current=false;panDragRef.current=null;return;}
    if(activeTool==='hand' || spacePanRef.current){panDragRef.current={startX:event.clientX,startY:event.clientY,panX:viewportPan.x,panY:viewportPan.y};return;}
    if(activeTool==='zoom'){const rect=event.currentTarget.getBoundingClientRect();const nextZoom=clamp(zoom*(event.button===2?0.8:1.25),25,400);const anchored=zoomAtPoint(rect,event.clientX,event.clientY,zoom,nextZoom,viewportPan);setViewportPan(anchored);setZoom(nextZoom);return;}
    const point=canvasPoint(event);
    if(activeTool==='polyline'||activeTool==='polygon'){if(point&&!isLayerLocked(activeLayerId)){shapeDraftRef.current=[...shapeDraftRef.current,point];setActiveStroke(shapeDraftRef.current);}return;}
    if(activeTool==='freeform'){if(point&&!isLayerLocked(activeLayerId)){drawingStartRef.current=point;setActiveStroke([point]);}return;}
    if(activeTool==='node'){
      if(!point||isLayerLocked(activeLayerId))return;const w=event.currentTarget.clientWidth,h=event.currentTarget.clientHeight;
      const candidates=strokes.flatMap((stroke,strokeIndex)=>(stroke.layerId??layers[0]?.id)!==activeLayerId?[]:stroke.points.map((item,pointIndex)=>({strokeIndex,pointIndex,distance:Math.hypot((item.x-point.x)*w,(item.y-point.y)*h)})));
      const handles=strokes.flatMap((stroke,strokeIndex)=>(stroke.layerId??layers[0]?.id)!==activeLayerId?[]:stroke.points.flatMap((item,pointIndex)=>[
        ...(item.handleIn?[{strokeIndex,pointIndex,handle:'in' as const,distance:Math.hypot((item.handleIn.x-point.x)*w,(item.handleIn.y-point.y)*h)}]:[]),
        ...(item.handleOut?[{strokeIndex,pointIndex,handle:'out' as const,distance:Math.hypot((item.handleOut.x-point.x)*w,(item.handleOut.y-point.y)*h)}]:[])
      ]));
      handles.sort((left,right)=>left.distance-right.distance);const nearestHandle=handles[0];
      candidates.sort((left,right)=>left.distance-right.distance);const nearest=candidates[0];
      if(nearestHandle&&nearestHandle.distance<18&&(!nearest||nearestHandle.distance<=nearest.distance)){setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);setSelectedNode({strokeIndex:nearestHandle.strokeIndex,pointIndex:nearestHandle.pointIndex});setSelectedStrokeIndices([nearestHandle.strokeIndex]);nodeDragRef.current={strokeIndex:nearestHandle.strokeIndex,pointIndex:nearestHandle.pointIndex,handle:nearestHandle.handle};}
      else if(nearest&&nearest.distance<18){setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);setSelectedNode({strokeIndex:nearest.strokeIndex,pointIndex:nearest.pointIndex});setSelectedStrokeIndices([nearest.strokeIndex]);nodeDragRef.current={strokeIndex:nearest.strokeIndex,pointIndex:nearest.pointIndex};}
      else{
        const segments=strokes.map((stroke,strokeIndex)=>({stroke,strokeIndex,result:(stroke.layerId??layers[0]?.id)===activeLayerId?insertPointOnStroke(stroke.points,point,12/Math.max(1,Math.min(w,h)*(zoom/100))):null})).filter(item=>item.result).sort((left,right)=>Math.hypot(left.result!.points[left.result!.index].x-point.x,left.result!.points[left.result!.index].y-point.y)-Math.hypot(right.result!.points[right.result!.index].x-point.x,right.result!.points[right.result!.index].y-point.y));
        const inserted=segments[0];if(inserted?.result){setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);setStrokes(items=>items.map((stroke,index)=>index===inserted.strokeIndex?{...stroke,points:inserted.result!.points}:stroke));setSelectedNode({strokeIndex:inserted.strokeIndex,pointIndex:inserted.result.index});setSelectedStrokeIndices([inserted.strokeIndex]);nodeDragRef.current={strokeIndex:inserted.strokeIndex,pointIndex:inserted.result.index};}else setSelectedNode(null);
      }return;
    }
    if(activeTool==='cut'){
      if(!point||isLayerLocked(activeLayerId))return;const w=event.currentTarget.clientWidth,h=event.currentTarget.clientHeight,tolerance=12/Math.max(1,Math.min(w,h)*(zoom/100));
      const index=[...strokes.keys()].reverse().find(candidate=>(strokes[candidate].layerId??layers[0]?.id)===activeLayerId&&!!splitStrokeAtPoint(strokes[candidate].points,point,tolerance));
      if(index===undefined)return;const stroke=strokes[index],parts=splitStrokeAtPoint(stroke.points,point,tolerance);if(!parts)return;
      setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);setStrokes(items=>[...items.slice(0,index),{...stroke,points:parts[0]},{...stroke,points:parts[1]},...items.slice(index+1)]);setSelectedStrokeIndices([]);setSelectedNode(null);return;
    }
    if(activeTool==='bone'){if(rigMode==='setup'&&point&&!boneDraftStart){setBoneDraftStart(point);setBoneDraftEnd(point);}return;}
    if(activeTool==='marquee'){if(point&&!isLayerLocked(activeLayerId)){setMarqueeStart(point);setActiveStroke([point,point]);}return;}
    if(activeTool==='lasso'){if(point&&!isLayerLocked(activeLayerId)){setSelectedStrokeIndices([]);setActiveStroke([point]);}return;}
    if(activeTool==='weight'){if(point)paintWeightAt(point);return;}
    if(activeTool==='mesh'){
      if(!point)return;
      if(activeWeightMesh&&selectMeshElement(point)){meshDragRef.current=-1;dragRef.current=true;return;}
      const w=event.currentTarget.clientWidth,h=event.currentTarget.clientHeight;
      const nearest=displayMesh.reduce((best,p,index)=>Math.hypot((p.x-point.x)*w,(p.y-point.y)*h)<Math.hypot((displayMesh[best].x-point.x)*w,(displayMesh[best].y-point.y)*h)?index:best,0);
      const distance=Math.hypot((displayMesh[nearest].x-point.x)*w,(displayMesh[nearest].y-point.y)*h);
      meshDragRef.current=distance<30?nearest:null;dragRef.current=meshDragRef.current!==null;updateTarget(event);return;
    }
    if(activeTool==='eraser'){if(point)eraseAt(point,pointerPressure(event.pointerType,event.pressure,1,true));return;}
    if(activeTool==='eyedropper'){
      if(!point)return;const canvas=event.currentTarget,w=canvas.clientWidth,h=canvas.clientHeight;
      const hit=[...strokes].reverse().find(stroke=>{const layer=layers.find(l=>l.id===(stroke.layerId??layers[0]?.id));return layer?.visible&&hitTestStroke(point,stroke.points,12/Math.max(1,Math.min(w,h)*(zoom/100)));});
      if(hit)updateBrush({color:hit.fillColor??hit.color,preset:'custom'});
      return;
    }
    if(activeTool==='fill'){if(point)fillAt(point);return;}
    if(activeTool==='line'||activeTool==='rectangle'||activeTool==='ellipse'){if(isLayerLocked(activeLayerId)||!point)return;drawingStartRef.current=point;setActiveStroke(shapePoints(activeTool,point,point));return;}
    if(activeTool==='draw'||activeTool==='pencil'||activeTool==='sketch'){if(isLayerLocked(activeLayerId))return;if(point){const pressure=pointerPressure(event.pointerType,event.pressure,pressureGamma);setActiveStroke([{...point,pressure}]);}return;}
    if((activeTool==='rig-select'||activeTool==='pose')&&point){
      const w=event.currentTarget.clientWidth,h=event.currentTarget.clientHeight;
      const distance=(a:Vec2,b:Vec2)=>Math.hypot((a.x-b.x)*w,(a.y-b.y)*h);
      const candidates=rig.bones.filter(b=>b.start&&b.end&&b.visible!==false).map(b=>{
        const posed=rigMode==='pose'?posedBonesRef.current.get(b.id):undefined;
        const start=posed?.start??b.start!,end=posed?.end??b.end!;
        return {bone:b,start:distance(point,start),end:distance(point,end),shaft:distanceToSegment({x:point.x*w,y:point.y*h},{x:start.x*w,y:start.y*h},{x:end.x*w,y:end.y*h})};
      });
      const jointRadius=pointerHitRadius(event.pointerType,'joint');
      const shaftRadius=pointerHitRadius(event.pointerType,'shaft');
      // Prefer explicit joint handles over nearby shafts, including overlapping bones.
      const jointHit=candidates.filter(c=>Math.min(c.start,c.end)<=jointRadius).sort((a,b)=>Math.min(a.start,a.end)-Math.min(b.start,b.end))[0];
      const shaftHit=candidates.filter(c=>c.shaft<=shaftRadius).sort((a,b)=>a.shaft-b.shaft)[0];
      const hit=jointHit??shaftHit;
      if(hit&&event.shiftKey&&activeTool==='rig-select'){const next=selectedBoneIds.includes(hit.bone.id)?selectedBoneIds.filter(id=>id!==hit.bone.id):[...selectedBoneIds,hit.bone.id];setSelectedBoneIds(next);setSelectedBoneId(next[next.length-1]??null);return;}
      if(hit)setSelectedBoneIds([hit.bone.id]);
      if(hit&&activeTool==='rig-select'&&rigTransform!=='select'&&!hit.bone.locked){
        setSelectedBoneId(hit.bone.id);
        const ids=selectedBoneIds.includes(hit.bone.id)?selectedBoneIds:[hit.bone.id];
        setSelectedBoneIds(ids);
        if(rigTransform==='translate'){rigTranslateRef.current={start:point,bones:rig.bones,ids};return;}
        const pivot=hit.bone.start!;
        if(distance(point,pivot)>1)rigAffineRef.current={pivot,start:point,bones:rig.bones,ids,mode:rigTransform==='scale'?'scale':'rotate'};
        return;
      }
      if(hit&&Math.min(hit.start,hit.end)<=jointRadius){
        setSelectedBoneId(hit.bone.id);
        if(hit.bone.locked)return;
        if(activeTool==='pose'){
          const pivot=posedBonesRef.current.get(hit.bone.id)?.start??hit.bone.start!;
          if(distance(point,pivot)>1)poseDragRef.current={id:hit.bone.id,pivot,initialPointerAngle:Math.atan2((point.y-pivot.y)*h,(point.x-pivot.x)*w),initialBoneAngle:hit.bone.angle};
          return;
        }
        const part=hit.start<hit.end?'start':'end',anchor=part==='start'?hit.bone.start!:hit.bone.end!;
        customBoneDragRef.current={id:hit.bone.id,part,offset:{x:point.x-anchor.x,y:point.y-anchor.y}};
        return;
      }
      if(hit&&hit.shaft<shaftRadius){
        setSelectedBoneId(hit.bone.id);
        if(activeTool==='pose'&&!hit.bone.locked){
          const pivot=posedBonesRef.current.get(hit.bone.id)?.start??hit.bone.start!;
          if(distance(point,pivot)>1)poseDragRef.current={id:hit.bone.id,pivot,initialPointerAngle:Math.atan2((point.y-pivot.y)*h,(point.x-pivot.x)*w),initialBoneAngle:hit.bone.angle};
        }
        return;
      }
      setSelectedBoneId(null);setSelectedBoneIds([]);customBoneDragRef.current=null;poseDragRef.current=null;return;
    }
    if(point){
      if(isLayerLocked(activeLayerId))return;
      const canvas=event.currentTarget,w=canvas.clientWidth,h=canvas.clientHeight;
      const tolerance=10/Math.max(1,Math.min(w,h)*(zoom/100));
      if(activeTool==='select'&&selectedStrokeIndices.length&&selectedBounds){
        const handles=selectionHandles(selectedBounds,w,h);
        const hit=(Object.entries(handles) as [SelectionHandle,Vec2][]).find(([,p])=>Math.hypot((p.x-point.x)*w,(p.y-point.y)*h)<pointerHitRadius(event.pointerType,'handle'));
        if(hit){
          setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);
          selectionHandleRef.current={mode:hit[0],start:point,center:handles.move,indices:[...selectedStrokeIndices],original:strokes,w,h,width:selectedBounds.width,height:selectedBounds.height};return;
        }
      }
      const hitIndex=[...strokes.keys()].reverse().find(index=>strokes[index].layerId===activeLayerId&&hitTestStroke(point,strokes[index].points,tolerance));
      if(hitIndex!==undefined){
        const nextSelection=event.shiftKey?(selectedStrokeIndices.includes(hitIndex)?selectedStrokeIndices.filter(index=>index!==hitIndex):[...selectedStrokeIndices,hitIndex]):selectedStrokeIndices.includes(hitIndex)?selectedStrokeIndices:[hitIndex];
        setSelectedStrokeIndices(nextSelection);
        if(nextSelection.includes(hitIndex)){setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);strokeDragRef.current={start:point,indices:nextSelection,original:strokes.map(stroke=>({...stroke,points:stroke.points.map(p=>({...p}))}))};}
        return;
      }
      if(!event.shiftKey)setSelectedStrokeIndices([]);
      strokeDragRef.current=null;
      return;
    }
  };

  const importAudio = async (file?: File) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { setCloudError('Audio files must be 8 MB or smaller for local storage.'); return; }
    try { const dataUrl=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);}); setAudioDataUrl(dataUrl); setAudioName(file.name); }
    catch { setSaved('error'); }
  };

  const snapshotCurrentDocument=()=>{
    const scene=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);
    scene.durationFrames=animationDocument?.durationFrames??scene.durationFrames;
    scene.fps=animationDocument?.fps??scene.fps;
    return mergeSceneIntoAnimationDocument(scene,animationDocument??undefined,currentFrame);
  };
  const togglePlayback = () => {
    if(!playing)setAnimationDocument(snapshotCurrentDocument());
    setPlaying(value=>!value);
  };

  useEffect(()=>{
    let active=true;
    setWaveform([]);setAudioDuration(0);
    if(!audioDataUrl)return;
    const context=new AudioContext();
    void (async()=>{
      try{
        const response=await fetch(audioDataUrl);
        const decoded=await context.decodeAudioData(await response.arrayBuffer());
        const samples=decoded.getChannelData(0),bins=256;
        const peaks=Array.from({length:bins},(_,i)=>{let peak=0;const start=Math.floor(i*samples.length/bins),end=Math.floor((i+1)*samples.length/bins);for(let j=start;j<end;j++)peak=Math.max(peak,Math.abs(samples[j]));return peak;});
        if(active){setWaveform(peaks);setAudioDuration(decoded.duration);}
      }catch{if(active)setCloudError('Audio waveform could not be decoded.');}
      finally{void context.close();}
    })();
    return()=>{active=false;};
  },[audioDataUrl]);

  const importScan = async (file?: File) => {
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const scanCanvas = document.createElement('canvas');
      scanCanvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      scanCanvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      const scanContext = scanCanvas.getContext('2d');
      if (!scanContext) throw new Error('Image processing is unavailable');
      scanContext.drawImage(bitmap, 0, 0, scanCanvas.width, scanCanvas.height);
      bitmap.close();
      setBackgroundImage(scanCanvas.toDataURL('image/jpeg', 0.78));
    } catch { setSaved('error'); }
  };

  const addLayer = () => {
    const id='layer-'+crypto.randomUUID(),name='Layer '+(layers.length+1);
    const base=snapshotCurrentDocument();
    setAnimationDocument({...base,layers:[...base.layers,{id,name,visible:true,opacity:1,blendMode:'normal',locked:false,type:'vector',parentId:null,cels:[],exposures:[]}]});
    setLayers(items=>[...items,{id,name,visible:true,opacity:1,blendMode:'normal',locked:false}]);setActiveLayerId(id);
  };
  const addRasterLayer=()=>{
    const canvas=document.createElement('canvas');canvas.width=documentWidth;canvas.height=documentHeight;
    const id='raster-'+crypto.randomUUID(),name='Paint '+(layers.length+1),imageDataUrl=canvas.toDataURL('image/png');
    const imageTransform={x:.5,y:.5,scale:1,rotation:0};
    const base=snapshotCurrentDocument();
    setAnimationDocument({...base,layers:[...base.layers,{id,name,visible:true,opacity:1,locked:false,blendMode:'normal',type:'raster',parentId:null,imageDataUrl,imageTransform,cels:[],exposures:[]}]});
    setLayers(items=>[...items,{id,name,visible:true,opacity:1,locked:false,blendMode:'normal',imageDataUrl,imageTransform}]);setActiveLayerId(id);
  };
  const paintRaster=(layer:SceneLayer,points:Vec2[],width:number,color:string,opacity:number)=>{
    const canvas=document.createElement('canvas');canvas.width=documentWidth;canvas.height=documentHeight;
    const ctx=canvas.getContext('2d');if(!ctx||!layer.imageDataUrl)return;
    const image=imageLayerCache.current.get(layer.imageDataUrl);if(!image)return;
    ctx.drawImage(image,0,0,canvas.width,canvas.height);ctx.globalAlpha=opacity;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap=brush.tip==='square'?'square':'round';ctx.lineJoin='round';
    ctx.beginPath();points.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x*canvas.width,p.y*canvas.height);else ctx.lineTo(p.x*canvas.width,p.y*canvas.height);});ctx.stroke();
    const imageDataUrl=canvas.toDataURL('image/png');
    setLayers(items=>items.map(l=>l.id===layer.id?{...l,imageDataUrl}:l));
    setAnimationDocument(doc=>doc?{...doc,layers:doc.layers.map(l=>l.id===layer.id?{...l,imageDataUrl}:l)}:doc);
  };
  const keyLayerStudio=(layer:SceneLayer)=>setStudioKeys(keys=>putStudioKey(keys,currentFrame,{layers:{[layer.id]:{transform:layer.layerTransform??identityLayerTransform(),opacity:layer.opacity}}}));
  const keyMeshStudio=()=>setStudioKeys(keys=>putStudioKey(keys,currentFrame,{mesh:displayMesh.map(p=>({...p}))}));
  const keyEffectStudio=()=>setStudioKeys(keys=>putStudioKey(keys,currentFrame,{effect:effectAt}));
  const editStudioEffect=(patch:Partial<typeof effectAt>)=>{const next={...effectAt,...patch};setEffectMode(next.mode);setEffectAmount(next.amount);if(studioKeys.some(k=>k.effect))setStudioKeys(keys=>putStudioKey(keys,currentFrame,{effect:next}));};
  const updateLayer = (id:string, patch:Partial<SceneLayer>) => {
    const raw=layers.find(l=>l.id===id);
    if(raw&&studioKeys.some(k=>k.layers?.[id])&&('opacity' in patch||'layerTransform' in patch)){
      const next={...sampleLayer(studioKeys,currentFrame,raw),...patch};
      setStudioKeys(keys=>putStudioKey(keys,currentFrame,{layers:{[id]:{transform:next.layerTransform??identityLayerTransform(),opacity:next.opacity}}}));
    }
    setLayers(items=>items.map(layer=>layer.id===id?{...layer,...patch}:layer));
  };
  const removeLayer = (id:string) => { if(layers.length<2)return; const fallback=layers.find(layer=>layer.id!==id)!; setLayers(items=>items.filter(layer=>layer.id!==id)); setStrokes(items=>items.filter(stroke=>stroke.layerId!==id)); if(activeLayerId===id)setActiveLayerId(fallback.id); setSelectedStrokeIndices([]); };
  const duplicateActiveLayer=()=>{
    const source=layers.find(layer=>layer.id===activeLayerId);if(!source)return;
    const id='layer-'+crypto.randomUUID();
    const scene=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);
    const base=mergeSceneIntoAnimationDocument(scene,animationDocument??undefined,currentFrame);
    const copiedLayers=duplicateAnimationLayer(base.layers,activeLayerId,id);
    setAnimationDocument({...base,layers:copiedLayers});
    setLayers(items=>{const index=items.findIndex(layer=>layer.id===activeLayerId);const copy={...source,id,name:source.name+' copy',locked:false};const next=[...items];next.splice(index+1,0,copy);return next;});
    setStrokes(items=>[...items.filter(stroke=>(stroke.layerId??layers[0]?.id)===activeLayerId).map(stroke=>({...stroke,layerId:id,points:stroke.points.map(point=>({...point}))})),...items]);
    setActiveLayerId(id);
  };
  const mergeActiveLayerDown=()=>{
    if(isLayerLocked(activeLayerId))return;
    try{
      const source=snapshotCurrentDocument();
      const index=source.layers.findIndex(layer=>layer.id===activeLayerId);
      const lower=source.layers[index-1];
      if(studioKeys.some(k=>k.layers?.[activeLayerId]||(lower&&k.layers?.[lower.id])))throw new Error('Remove animated layer keys before merging these layers');
      const next=mergeVectorLayerDown(source,activeLayerId);
      const template=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);
      const rendered=animationDocumentFrameToScene(next,template,currentFrame);
      setAnimationDocument(next);setLayers(rendered.layers??[]);setStrokes(rendered.drawings);
      setActiveLayerId(lower.id);setSelectedStrokeIndices([]);setStrokeUndo([]);setStrokeRedo([]);setCloudError('');
    }catch(error){setCloudError(error instanceof Error?error.message:'Could not merge layers');}
  };
  const moveLayer=(id:string,direction:-1|1)=>setLayers(items=>{const index=items.findIndex(layer=>layer.id===id),next=index+direction;if(index<0||next<0||next>=items.length)return items;const copy=[...items];[copy[index],copy[next]]=[copy[next],copy[index]];return copy;});
  const setSwapOption = (group:string, option:string) => { setLayers(items=>items.map(layer=>layer.swapGroup===group?{...layer,visible:layer.swapOption===option}:layer)); };
  // History captures the editor's persistent state, not just the active drawing.
  // Consecutive changes within a short interval form one undo step (e.g. a drag).
  const captureHistory=()=>({rig,strokes,layers,animationDocument,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,effectMode,studioKeys,effectAmount,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight,backgroundColor,backgroundTransparent,sceneName,sceneMarkers,maxBoneInfluences,onionSettings,onionRange,onionOpacity,audioOffsetFrames,audioMarkers,cameraKeys,currentFrame,activeLayerId});
  type HistorySnapshot=ReturnType<typeof captureHistory>;
  const historyRef=useRef<{scene:string;frame:number;baseline:HistorySnapshot|null;pending:HistorySnapshot|null;past:HistorySnapshot[];future:HistorySnapshot[];timer:number|null}>({scene:'',frame:0,baseline:null,pending:null,past:[],future:[],timer:null});
  const [historyCounts,setHistoryCounts]=useState({undo:0,redo:0});
  const publishHistory=()=>{const h=historyRef.current;const undo=h.past.length+(h.pending?1:0),redo=h.future.length;setHistoryCounts(old=>old.undo===undo&&old.redo===redo?old:{undo,redo});};
  const flushHistory=()=>{
    const h=historyRef.current;
    if(h.timer!==null){window.clearTimeout(h.timer);h.timer=null;}
    if(h.pending&&h.baseline){h.past.push(h.baseline);if(h.past.length>80)h.past.shift();h.baseline=h.pending;h.pending=null;h.future=[];publishHistory();}
  };
  const restoreHistory=(v:HistorySnapshot)=>{
    setRig(v.rig);setStrokes(v.strokes);setLayers(v.layers);setAnimationDocument(v.animationDocument);setKeyframes(v.keyframes);
    setBackgroundImage(v.backgroundImage);setScanCleanup(v.scanCleanup);setAudioDataUrl(v.audioDataUrl);setAudioName(v.audioName);
    setGlowEnabled(v.glowEnabled);setEffectMode(v.effectMode);setStudioKeys(v.studioKeys);setEffectAmount(v.effectAmount);setMeshPoints(v.meshPoints);
    setCustomRigBinding(v.customRigBinding);setShowCharacter(v.showCharacter);setDocumentWidth(v.documentWidth);setDocumentHeight(v.documentHeight);
    setBackgroundColor(v.backgroundColor);setBackgroundTransparent(v.backgroundTransparent);setSceneName(v.sceneName);setSceneMarkers(v.sceneMarkers);
    setMaxBoneInfluences(v.maxBoneInfluences);setOnionSettings(v.onionSettings);setOnionRange(v.onionRange);setOnionOpacity(v.onionOpacity);
    setAudioOffsetFrames(v.audioOffsetFrames);setAudioMarkers(v.audioMarkers);setCameraKeys(v.cameraKeys);setCurrentFrame(v.currentFrame);
    setActiveLayerId(v.activeLayerId);setSelectedStrokeIndices([]);setSelectedNode(null);setSelectedBoneId(null);setSelectedBoneIds([]);
    setSelectedMeshVertex(null);setMeshSelection([]);setStrokeUndo([]);setStrokeRedo([]);
  };
  useEffect(()=>{
    const h=historyRef.current;
    if(!hydrated||h.scene!==sceneId){
      if(h.timer!==null)window.clearTimeout(h.timer);
      h.scene=sceneId;h.frame=currentFrame;h.baseline=hydrated?captureHistory():null;h.pending=null;h.past=[];h.future=[];h.timer=null;
      publishHistory();return;
    }
    const next=captureHistory();
    if(!h.baseline){h.baseline=next;h.frame=currentFrame;return;}
    if(playing||exporting||h.frame!==currentFrame){
      flushHistory();h.baseline=next;h.frame=currentFrame;return;
    }
    const previous=h.pending??h.baseline;
    if(JSON.stringify(previous)===JSON.stringify(next))return;
    if(JSON.stringify(h.baseline)===JSON.stringify(next)){
      if(h.timer!==null)window.clearTimeout(h.timer);h.timer=null;h.pending=null;publishHistory();return;
    }
    h.pending=next;h.future=[];
    if(h.timer!==null)window.clearTimeout(h.timer);
    h.timer=window.setTimeout(flushHistory,350);publishHistory();
  });
  useEffect(()=>{
    // A new gesture is a new undo step, even when it follows the last one quickly.
    const beginGesture=(event:Event)=>{
      if(event instanceof KeyboardEvent){
        const target=event.target;
        if((event.ctrlKey||event.metaKey)&&['z','y'].includes(event.key.toLowerCase()))return;
        if(target instanceof HTMLElement&&(target.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target.tagName)))return;
      }
      flushHistory();
    };
    window.addEventListener('pointerdown',beginGesture,true);
    window.addEventListener('keydown',beginGesture,true);
    return()=>{window.removeEventListener('pointerdown',beginGesture,true);window.removeEventListener('keydown',beginGesture,true);const h=historyRef.current;if(h.timer!==null)window.clearTimeout(h.timer);};
  },[]);
  const undoDrawing=()=>{
    if(playing||exporting)return;
    flushHistory();const h=historyRef.current,previous=h.past.pop();if(!previous||!h.baseline)return;
    h.future.push(h.baseline);h.baseline=previous;h.frame=previous.currentFrame;restoreHistory(previous);publishHistory();
  };
  const redoDrawing=()=>{
    if(playing||exporting)return;
    flushHistory();const h=historyRef.current,next=h.future.pop();if(!next||!h.baseline)return;
    h.past.push(h.baseline);h.baseline=next;h.frame=next.currentFrame;restoreHistory(next);publishHistory();
  };
  const clearDrawings = () => { if(!strokes.length)return; setStrokeUndo(items=>[...items,strokes]); setStrokeRedo([]); setStrokes([]); };
  const clearSceneArtwork = () => {
    if(!window.confirm('Clear all drawings on every frame, reference images, audio and rig animation from this project?'))return;
    const blankRig=createRigPreset('hero');
    const blankKeys:MotionKeyframe[]=[{frame:0,target:blankRig.target,root:blankRig.root,easing:'linear'}];
    const blankLayers:SceneLayer[]=[{id:'layer-ink',name:'Drawing 1',visible:true,opacity:1,blendMode:'normal',locked:false}];
    const blankScene=makeScene(blankRig,[],blankKeys,undefined,false,undefined,undefined,false,1,0.32,sceneId,sceneName,blankLayers,'none',defaultMeshPoints(),false,false,documentWidth,documentHeight);
    blankScene.durationFrames=animationDocument?.durationFrames??blankScene.durationFrames;
    blankScene.fps=animationDocument?.fps??blankScene.fps;
    const blankDocument=sceneToAnimationDocument(blankScene,0);
    setAnimationDocument(blankDocument);setStrokes([]);setStrokeUndo([]);setStrokeRedo([]);setLayers(blankLayers);setActiveLayerId('layer-ink');
    setBackgroundImage(undefined);setScanCleanup(false);setAudioDataUrl(undefined);setAudioName(undefined);setAudioOffsetFrames(0);setAudioMarkers([]);
    setCameraKeys([{frame:0,x:0.5,y:0.5,zoom:1,rotation:0}]);setCustomRigBinding(false);setShowCharacter(false);setSelectedBoneId(null);
    setRig(blankRig);setKeyframes(blankKeys);setCurrentFrame(0);setPlaying(false);setActiveTool('draw');
    setStudioKeys([]);setEffectAmount(1);setEffectMode('none');setGlowEnabled(false);setMeshPoints(defaultMeshPoints());
  };
  const vectorizeScan = () => {
    const image=imageRef.current,canvas=canvasRef.current;
    if(!image||!canvas){setCloudError('Import a paper scan before vectorizing.');return;}
    const maxSide=900,ratio=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
    const width=Math.max(1,Math.round(image.naturalWidth*ratio)),height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const work=document.createElement('canvas');work.width=width;work.height=height;
    const context=work.getContext('2d',{willReadFrequently:true});if(!context)return;
    context.filter=scanCleanup?'grayscale(1) contrast(1.65) brightness(1.08)':'grayscale(1)';
    context.drawImage(image,0,0,width,height);
    const contours=traceScanContours(context.getImageData(0,0,width,height),vectorThreshold);
    const rect=canvas.getBoundingClientRect();
    const scale=Math.min(rect.width/image.naturalWidth,rect.height/image.naturalHeight);
    const offsetX=(rect.width-image.naturalWidth*scale)/2,offsetY=(rect.height-image.naturalHeight*scale)/2;
    const generated=contours.map(contour=>({
      points:contour.map(point=>({
        x:clamp((offsetX+(point.x/width)*image.naturalWidth*scale)/rect.width,0.01,0.99),
        y:clamp((offsetY+(point.y/height)*image.naturalHeight*scale)/rect.height,0.01,0.99)
      })),
      color:'#171d27',width:1.4
    }));
    if(!generated.length){setCloudError('No connected linework found. Raise the threshold and try again.');return;}
    setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);
    setStrokes(items=>[...items,...generated]);
    setCloudError('Traced '+generated.length+' connected outline paths. They are editable strokes; complex overlaps may need cleanup.');
  };

  const saveLocalProject = async () => {
    setSaved('saving');
    try {
      const scene=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);
      scene.durationFrames=animationDocument?.durationFrames??scene.durationFrames;
      const document=mergeSceneIntoAnimationDocument(scene,animationDocument??undefined,currentFrame);
      await saveProject(scene,document);
      await saveRecoverySnapshot(scene,document);
      setSaved('saved');
    } catch(error) { setSaved('error');setCloudError(error instanceof Error?error.message:'Could not save local project'); }
  };
  const saveLocalProjectAs = async () => {
    const name=window.prompt('Save project as',sceneName+' copy')?.trim();
    if(!name)return;
    try {
      const id='scene-'+crypto.randomUUID();
      const scene=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,id,name,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);
      scene.durationFrames=animationDocument?.durationFrames??scene.durationFrames;
      const document=mergeSceneIntoAnimationDocument(scene,animationDocument??undefined,currentFrame);
      await saveProject(scene,{...document,id,name});
      await refreshLocalProjects();
      setSaved('saved');
    } catch(error) { setSaved('error');setCloudError(error instanceof Error?error.message:'Could not save project copy'); }
  };
  const reopenLocalProject = () => {
    setCloudProjectId(null);setCloudRevision(null);setHydrated(false);setLocalReload(n=>n+1);
  };
  const showRecovery = async () => {
    try { setRecoverySnapshots(await listRecoverySnapshots(sceneId)); }
    catch(error) { setCloudError(error instanceof Error?error.message:'Recovery history unavailable'); }
  };
  const recoverSnapshot = async (snapshot:RecoverySnapshot) => {
    try {
      const id='scene-'+crypto.randomUUID(), name=snapshot.scene.name+' recovered';
      await saveProject({...snapshot.scene,id,name},{...snapshot.document,id,name});
      await refreshLocalProjects();
      setRecoverySnapshots(null);
      await openLocalProject(id);
    } catch(error) { setCloudError(error instanceof Error?error.message:'Recovery failed'); }
  };
  const refreshLocalProjects = async () => { try { setLocalProjects(await listScenes()); } catch { setSaved('error'); } };
  const openLocalProject = async (id:string) => { setLocalPanel(false); if(id===sceneId) return; setHydrated(false); setCloudProjectId(null); setCloudRevision(null); setSceneId(id); };
  const removeLocalProject = async (id:string) => { if(!window.confirm('Delete this local project permanently?'))return; await deleteProject(id); if(id===sceneId){newLocalProject();} await refreshLocalProjects(); };
  const newLocalProject = () => { setStudioKeys([]);setEffectAmount(1); const id=`scene-${crypto.randomUUID()}`; const blankRig=createBlankRig(id); setHydrated(false); setCloudProjectId(null); setCloudRevision(null); setCustomRigBinding(false); setSelectedBoneId(null); setBoneDraftStart(null); setBoneDraftEnd(null); setRig(blankRig); setSceneId(id); setSceneName('Untitled animation'); setDocumentWidth(1080); setDocumentHeight(1920); setBackgroundColor('#10141d'); setBackgroundTransparent(false); setLocalPanel(false); setShowCharacter(false); setActiveTool('draw'); setStrokes([]); setStrokeUndo([]); setStrokeRedo([]); setLayers([{id:'layer-ink',name:'Drawing 1',visible:true,opacity:1,blendMode:'normal',locked:false}]); setActiveLayerId('layer-ink'); setBackgroundImage(undefined); setAudioDataUrl(undefined); setAudioName(undefined);setAudioOffsetFrames(0);setAudioMarkers([]);setCameraKeys([{frame:0,x:0.5,y:0.5,zoom:1,rotation:0}]); setKeyframes([{frame:0,target:blankRig.target,root:blankRig.root,boneAngles:{},easing:'linear'}]); setAnimationDocument(null); setBindingLayers([]); setViewportPan({x:0,y:0}); setZoom(100); setCurrentFrame(0); };

    const duplicateLocalProject = async (id:string) => {
    try {
      const source=await loadScene(id);
      if(!source)throw new Error('Project could not be found');
      const copyId=`scene-${crypto.randomUUID()}`;
      const copy={...source,id:copyId,name:`${source.name} copy`,updatedAt:Date.now()};
      const artworkDocument=await loadAnimationDocument(id);
      await saveProject(copy,artworkDocument?{...artworkDocument,id:copyId,name:copy.name}:sceneToAnimationDocument(copy,0));
      await refreshLocalProjects();
    } catch(error) { setCloudError(error instanceof Error?error.message:'Could not duplicate local project'); }
  };
  const refreshCloudProjects = async () => { setCloudBusy(true); setCloudError(''); try { setCloudProjects(await listCloudProjects()); } catch (error) { setCloudError(error instanceof Error ? error.message : 'Could not load cloud projects'); } finally { setCloudBusy(false); } };
  const loadCloudProject = async (id:string) => { setCloudBusy(true); setCloudError(''); try { const project=await getCloudProject(id); const scene=project.document as SceneChunk & {animationDocument?:AnimationDocument}; if(!scene?.rig) throw new Error('This cloud project is not a Craft Motion scene'); if(scene.id!==sceneId){cloudHydrationIdRef.current=scene.id;setSceneId(scene.id);} setHydrated(true); const cloudAnimation=scene.animationDocument; const renderedScene=cloudAnimation?animationDocumentFrameToScene(cloudAnimation,scene,cloudAnimation.activeFrame):scene; setAnimationDocument(cloudAnimation??sceneToAnimationDocument(scene,0)); setCurrentFrame(cloudAnimation?.activeFrame??0); setSceneName(project.name); setDocumentWidth(scene.width ?? 1080); setDocumentHeight(scene.height ?? 1920); setShowCharacter(scene.showCharacter ?? true); setRig(normalizeRig(renderedScene.rig)); setCustomRigBinding(scene.customRigBinding ?? false); setStrokes(renderedScene.drawings ?? []); const restoredLayers=renderedScene.layers?.length?renderedScene.layers:[{id:'layer-ink',name:'Ink',visible:true,opacity:1}]; setLayers(restoredLayers); setActiveLayerId(restoredLayers[0].id); setStrokeUndo([]); setStrokeRedo([]); setKeyframes(scene.keyframes?.length ? scene.keyframes.map(key=>({...key,root:key.root ?? scene.rig.root})) : [{frame:0,target:scene.rig.target,root:scene.rig.root,easing:'linear'}]); setBackgroundImage(scene.backgroundImage); setScanCleanup(scene.scanCleanup ?? false); setGlowEnabled(scene.glowEnabled ?? false); setStudioKeys(scene.studioKeys??[]);setEffectAmount(scene.effectAmount??1);setEffectMode(scene.effectMode ?? (scene.glowEnabled ? 'glow' : 'none')); setMeshPoints(scene.meshPoints?.length===9?scene.meshPoints:defaultMeshPoints()); setOnionRange(scene.onionRange ?? 1); setOnionOpacity(scene.onionOpacity ?? 0.32); setAudioDataUrl(scene.audioDataUrl); setAudioName(scene.audioName); setAudioOffsetFrames(scene.audioOffsetFrames??0); setAudioMarkers(scene.audioMarkers??[]); setCameraKeys(scene.cameraKeys?.length?scene.cameraKeys:[{frame:0,x:0.5,y:0.5,zoom:1,rotation:0}]); audioRef.current?.pause(); setCloudProjectId(project.id); setCloudRevision(project.revision); setCloudPanel(false); setSaved('cloud'); } catch(error) { setCloudError(error instanceof Error ? error.message : 'Could not open cloud project'); } finally { setCloudBusy(false); } };
  const removeCloudProject = async (id:string) => { if(!window.confirm('Archive this cloud project?'))return; setCloudBusy(true); try{await archiveCloudProject(id);if(id===cloudProjectId){setCloudProjectId(null);setCloudRevision(null);}await refreshCloudProjects();}catch(error){setCloudError(error instanceof Error?error.message:'Could not archive cloud project');}finally{setCloudBusy(false);} };
  const cloudSave = async () => { setSaved('saving'); setCloudError('');setCloudConflict(false); try { const scene=makeScene(rig, strokes, keyframes, backgroundImage, scanCleanup, audioDataUrl, audioName, glowEnabled, onionRange, onionOpacity, sceneId, sceneName, layers, effectMode, meshPoints, customRigBinding, showCharacter, documentWidth, documentHeight); scene.durationFrames=animationDocument?.durationFrames??scene.durationFrames; const document={...scene,animationDocument:mergeSceneIntoAnimationDocument(scene,animationDocument??undefined,currentFrame)}; const project=cloudProjectId && cloudRevision ? await updateCloudProject(cloudProjectId,document,cloudRevision,sceneName.trim() || 'Untitled scene') : await createCloudProject(sceneName.trim() || 'Untitled scene',document); setCloudProjectId(project.id); setCloudRevision(project.revision ?? 1); setSaved('cloud'); } catch(error) { const message=error instanceof Error?error.message:'Cloud save failed';if(message.includes('project_conflict_or_not_found')){setCloudConflict(true);setCloudError('Cloud project changed or is unavailable. Your local edits are intact. Save a separate copy or reopen the cloud project.');}else setCloudError(message); setSaved('error'); } };
  const queueGpuRender = async () => {
    setGpuBusy(true);setCloudError('');
    try {
      const scene=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);scene.durationFrames=animationDocument?.durationFrames??scene.durationFrames;
      const document={...scene,animationDocument:mergeSceneIntoAnimationDocument(scene,animationDocument??undefined,currentFrame)};
      let projectId=cloudProjectId;
      if(projectId&&cloudRevision){const project=await updateCloudProject(projectId,document,cloudRevision,sceneName.trim()||'Untitled scene');setCloudRevision(project.revision??cloudRevision);}
      else{const project=await createCloudProject(sceneName.trim()||'Untitled scene',document);projectId=project.id;setCloudProjectId(project.id);setCloudRevision(project.revision??1);}
      const job=await createGpuRenderJob(projectId,'mp4');setGpuJobId(job.id);setGpuJob(job);setCloudError('Remote render queued. Job '+job.id);
    } catch(error) { setCloudError(error instanceof Error?error.message:'Could not queue remote render'); }
    finally { setGpuBusy(false); }
  };

  useEffect(()=>{if(!gpuJobId)return;let active=true;const poll=()=>{void getGpuRenderJob(gpuJobId).then(job=>{if(active)setGpuJob(job);}).catch(error=>{if(active)setCloudError(error instanceof Error?error.message:'Could not refresh render job');});};poll();const timer=window.setInterval(()=>{if(!gpuJob||!['succeeded','failed','cancelled'].includes(gpuJob.status))poll();},5000);return()=>{active=false;window.clearInterval(timer);};},[gpuJobId,gpuJob?.status]);

  const exportFrame = async () => {
    const canvas=canvasRef.current;if(!canvas)return;
    const originalFrame=currentFrame,originalStrokes=strokes,originalRig=rig,originalLayers=layers;
    const source=snapshotCurrentDocument();
    setPlaying(false);setPngExport(true);setExporting(true);setCloudError('');
    try{
      seekFrame(originalFrame,false,source);
      await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Could not export this frame.')),'image/png'));
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download=(sceneName||'craftos-scene').replace(/[^a-z0-9-_]+/gi,'-').toLowerCase()+'-frame-'+String(originalFrame).padStart(3,'0')+'.png';link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1500);
    }catch(error){setCloudError(error instanceof Error?error.message:'Could not export this frame.');}
    finally{setCurrentFrame(originalFrame);setStrokes(originalStrokes);setRig(originalRig);setLayers(originalLayers);setExporting(false);setPngExport(false);}
  };

  const exportBounds=(doc:AnimationDocument)=>exportRange==='work'?{start:Math.max(0,Math.min(doc.durationFrames-1,doc.loop.start)),end:Math.max(0,Math.min(doc.durationFrames-1,doc.loop.end))}:{start:0,end:doc.durationFrames-1};
  const exportSequence=async()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const exportSource=snapshotCurrentDocument();
    const bounds=exportBounds(exportSource),total=bounds.end-bounds.start+1;
    if(total>240){setCloudError('PNG ZIP export is limited to 240 frames per batch.');return;}
    const originalFrame=currentFrame,originalStrokes=strokes,originalRig=rig,originalLayers=layers;
    setPlaying(false);setPngExport(true);setExporting(true);setCloudError('');
    try{
      const {frameArchive}=await import('./frameArchive');
      const files:Array<{name:string;blob:Blob}>=[];
      let bytes=0;
      for(let frame=0;frame<total;frame++){
        seekFrame(frame+bounds.start,false,exportSource);
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
        const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Frame encoding failed')),'image/png'));
        bytes+=blob.size;if(bytes>256*1024*1024)throw new Error('Sequence exceeds 256 MB; reduce duration or resolution.');
        files.push({name:'frame-'+String(frame).padStart(5,'0')+'.png',blob});
      }
      const archive=await frameArchive(files),url=URL.createObjectURL(archive),link=document.createElement('a');
      link.href=url;link.download=(sceneName||'craft-motion').replace(/[^a-z0-9-_]+/gi,'-')+'-frames.zip';link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),2000);
    }catch(error){setCloudError(error instanceof Error?error.message:'Sequence export failed');}
    finally{setCurrentFrame(originalFrame);setStrokes(originalStrokes);setRig(originalRig);setLayers(originalLayers);setExporting(false);setPngExport(false);}
  };

  const exportGif=async()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const source=snapshotCurrentDocument(),bounds=exportBounds(source),total=bounds.end-bounds.start+1;
    if(total>120||canvas.width*canvas.height*total>24*1024*1024){setCloudError('GIF export exceeds the memory limit. Reduce duration or document size.');return;}
    const ctx=canvas.getContext('2d');if(!ctx){setCloudError('Canvas unavailable.');return;}
    const originalFrame=currentFrame,originalStrokes=strokes,originalRig=rig,originalLayers=layers;
    setPlaying(false);setPngExport(true);setExporting(true);setCloudError('');
    try{
      const {encodeGif}=await import('./gifExport');
      const frames:Uint8ClampedArray[]=[];
      for(let frame=0;frame<total;frame++){
        seekFrame(frame+bounds.start,false,source);
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
        frames.push(ctx.getImageData(0,0,canvas.width,canvas.height).data);
      }
      const blob=encodeGif(frames,canvas.width,canvas.height,source.fps);
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download=(sceneName||'craft-motion').replace(/[^a-z0-9-_]+/gi,'-')+'.gif';link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),2000);
    }catch(error){setCloudError(error instanceof Error?error.message:'GIF export failed');}
    finally{setCurrentFrame(originalFrame);setStrokes(originalStrokes);setRig(originalRig);setLayers(originalLayers);setExporting(false);setPngExport(false);}
  };

  const exportWebp=async()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const source=snapshotCurrentDocument(),bounds=exportBounds(source),total=bounds.end-bounds.start+1;
    if(total>120||canvas.width*canvas.height*total>24*1024*1024){setCloudError('WebP export exceeds the memory limit. Reduce duration or document size.');return;}
    const ctx=canvas.getContext('2d');if(!ctx){setCloudError('Canvas unavailable.');return;}
    const originalFrame=currentFrame,originalStrokes=strokes,originalRig=rig,originalLayers=layers;
    setPlaying(false);setPngExport(true);setExporting(true);setCloudError('');
    try{
      const {encodeAnimatedWebp,canvasWebp}=await import('./animatedWebp');
      const frames:Blob[]=[];
      for(let frame=0;frame<total;frame++){
        seekFrame(frame+bounds.start,false,source);
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
        frames.push(await canvasWebp(canvas));
      }
      const blob=await encodeAnimatedWebp(frames,canvas.width,canvas.height,source.fps);
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download=(sceneName||'craft-motion').replace(/[^a-z0-9-_]+/gi,'-')+'.webp';link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),2000);
    }catch(error){setCloudError(error instanceof Error?error.message:'WebP export failed');}
    finally{setCurrentFrame(originalFrame);setStrokes(originalStrokes);setRig(originalRig);setLayers(originalLayers);setExporting(false);setPngExport(false);}
  };

  const exportSpriteSheet=async()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const source=snapshotCurrentDocument(),bounds=exportBounds(source),total=bounds.end-bounds.start+1;
    const columns=Math.ceil(Math.sqrt(total)),rows=Math.ceil(total/columns);
    const width=documentWidth*columns,height=documentHeight*rows;
    if(total>240||width>16384||height>16384||width*height>64*1024*1024){
      setCloudError('Sprite sheet exceeds the browser size limit. Reduce duration or document dimensions.');return;
    }
    const sheet=document.createElement('canvas');sheet.width=width;sheet.height=height;
    const context=sheet.getContext('2d');if(!context){setCloudError('Could not create sprite sheet.');return;}
    const originalFrame=currentFrame,originalStrokes=strokes,originalRig=rig,originalLayers=layers;
    setPlaying(false);setPngExport(true);setExporting(true);setCloudError('');
    try{
      for(let frame=0;frame<total;frame++){
        seekFrame(frame+bounds.start,false,source);
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
        context.drawImage(canvas,(frame%columns)*documentWidth,Math.floor(frame/columns)*documentHeight);
      }
      const blob=await new Promise<Blob>((resolve,reject)=>sheet.toBlob(value=>value?resolve(value):reject(new Error('Sprite sheet encoding failed')),'image/png'));
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download=(sceneName||'craft-motion').replace(/[^a-z0-9-_]+/gi,'-')+'-sprites.png';link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),2000);
    }catch(error){setCloudError(error instanceof Error?error.message:'Sprite sheet export failed');}
    finally{sheet.width=0;sheet.height=0;setCurrentFrame(originalFrame);setStrokes(originalStrokes);setRig(originalRig);setLayers(originalLayers);setExporting(false);setPngExport(false);}
  };

  const exportMp4 = async () => {
    const canvas=canvasRef.current;if(!canvas)return;
    const exportSource=snapshotCurrentDocument();
    const originalRig=rig,originalFrame=currentFrame,originalStrokes=strokes,originalLayers=layers,bounds=exportBounds(exportSource),totalFrames=bounds.end-bounds.start+1,exportFps=exportSource.fps;
    setExporting(true);setCloudError('');
    try{
      const picker=(window as unknown as {showSaveFilePicker?: (options:unknown)=>Promise<{createWritable:()=>Promise<WritableStream<unknown>>}>}).showSaveFilePicker;
      if(!picker&&(totalFrames>240||totalFrames/exportFps>30))throw new Error('MP4 in-memory export is limited to 240 frames or 30 seconds. Use a browser with direct file saving or shorten the work area.');
      const fileName=(sceneName||'craftos-scene').replace(/[^a-z0-9-_]+/gi,'-').toLowerCase()+'.mp4';
      const fileHandlePromise=picker?picker({suggestedName:fileName,types:[{description:'MP4 video',accept:{'video/mp4':['.mp4']}}]}):Promise.resolve(null);
      const [media,fileHandle]=await Promise.all([import('mediabunny'),fileHandlePromise]);
      const {Output,Mp4OutputFormat,BufferTarget,StreamTarget,CanvasSource,AudioBufferSource,Quality,getFirstEncodableVideoCodec,getFirstEncodableAudioCodec}=media;
      const format=new Mp4OutputFormat({fastStart:'in-memory'});
      const codec=await getFirstEncodableVideoCodec(format.getSupportedVideoCodecs(),{width:canvas.width,height:canvas.height});
      if(!codec)throw new Error('This browser does not expose a compatible MP4 video encoder.');
      const target=fileHandle?new StreamTarget(await fileHandle.createWritable() as never,{chunked:true,chunkSize:4*1024*1024}):new BufferTarget();
      const output=new Output({format,target});
      const videoSource=new CanvasSource(canvas,{codec,quality:new Quality('high'),transform:{frameRate:exportFps}});
      output.addVideoTrack(videoSource);
      let audioSource:InstanceType<typeof AudioBufferSource>|undefined;
      let decodedAudio:AudioBuffer|undefined;
      if(exportAudio&&audioDataUrl){
        const audioCodec=await getFirstEncodableAudioCodec(format.getSupportedAudioCodecs());
        if(audioCodec){
          const context=audioContextRef.current??new AudioContext();audioContextRef.current=context;
          const response=await fetch(audioDataUrl);decodedAudio=await context.decodeAudioData(await response.arrayBuffer());
          const frames=Math.max(1,Math.floor(decodedAudio.sampleRate*totalFrames/exportFps)),looped=context.createBuffer(decodedAudio.numberOfChannels,frames,decodedAudio.sampleRate);
          for(let channel=0;channel<decodedAudio.numberOfChannels;channel++){const source=decodedAudio.getChannelData(channel),destination=looped.getChannelData(channel);for(let index=0;index<frames;index++){const sourceIndex=index+Math.round((bounds.start-audioOffsetFrames)*decodedAudio.sampleRate/exportFps);destination[index]=sourceIndex>=0&&sourceIndex<source.length?source[sourceIndex]:0;}}
          audioSource=new AudioBufferSource({codec:audioCodec,quality:new Quality('high')});output.addAudioTrack(audioSource);
          decodedAudio=looped;
        }
      }
      await output.start();
      for(let frame=0;frame<totalFrames;frame++){
        seekFrame(frame+bounds.start,false,exportSource);
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
        await videoSource.add(frame/exportFps,1/exportFps);
      }
      if(audioSource&&decodedAudio)await audioSource.add(decodedAudio);
      videoSource.close();audioSource?.close();
      await output.finalize();
      if(fileHandle){setCloudError('MP4 exported directly to the selected file.');setSaved('saved');}
      else{
        const buffer=(target as InstanceType<typeof BufferTarget>).buffer;if(!buffer)throw new Error('MP4 output was empty.');
        const blob=new Blob([buffer],{type:'video/mp4'}),url=URL.createObjectURL(blob),link=document.createElement('a');
        link.href=url;link.download=fileName;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1500);
        setSaved('saved');
      }
    }catch(error){setCloudError(error instanceof Error?'MP4 export unavailable: '+error.message:'MP4 export failed. Use WebM preview on this browser.');}
    finally{setCurrentFrame(originalFrame);setStrokes(originalStrokes);setRig(originalRig);setLayers(originalLayers);setExporting(false);}
  };

  const exportVideo = async () => {
    const canvas=canvasRef.current;
    if(!canvas||!('MediaRecorder' in window)||!canvas.captureStream){setCloudError('WebM recording is unavailable in this browser.');return;}
    const mimeType=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
    if(!mimeType){setCloudError('This browser cannot record WebM.');return;}
    const source=snapshotCurrentDocument(),originalFrame=currentFrame,originalStrokes=strokes,originalRig=rig,originalLayers=layers;
    const videoBounds=exportBounds(source);
    if((videoBounds.end-videoBounds.start+1)/source.fps>60){setCloudError('WebM export is limited to 60 seconds per batch. Shorten the work area.');return;}
    // Keep the canvas capture track producing frames even for held or static artwork.
    const canvasStream=canvas.captureStream(Math.max(1,source.fps));
    const captureTrack=canvasStream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
    let capturePump:number|undefined;
    const pumpCapture=()=>{const ctx=canvas.getContext('2d');if(ctx){ctx.drawImage(canvas,0,0);captureTrack.requestFrame?.();} };
    let destination:MediaStreamAudioDestinationNode|null=null,stream:MediaStream|null=null,timer:number|undefined;
    setPlaying(false);setCloudError('');setExporting(true);setPngExport(false);
    try{
      if(exportAudio&&audioRef.current&&audioDataUrl){
        audioContextRef.current??=new AudioContext();
        audioSourceRef.current??=audioContextRef.current.createMediaElementSource(audioRef.current);
        destination=audioContextRef.current.createMediaStreamDestination();
        if(!audioOutputConnectedRef.current){audioSourceRef.current.connect(audioContextRef.current.destination);audioOutputConnectedRef.current=true;}
        audioSourceRef.current.connect(destination);await audioContextRef.current.resume();
      }
      const bounds=exportBounds(source);setAnimationDocument({...source,loop:{...source.loop,enabled:false}});seekFrame(bounds.start,false,source);
      await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
      stream=new MediaStream([...canvasStream.getVideoTracks(),...(destination?.stream.getAudioTracks()??[])]);
      const recorder=new MediaRecorder(stream,{mimeType}),chunks:BlobPart[]=[];let recordedBytes=0,overflow=false;
      const finished=new Promise<void>((resolve,reject)=>{
        recorder.ondataavailable=event=>{if(!event.data.size)return;recordedBytes+=event.data.size;if(recordedBytes>128*1024*1024){overflow=true;if(recorder.state!=='inactive')recorder.stop();}else chunks.push(event.data);};
        recorder.onerror=()=>reject(new Error('WebM recording failed.'));
        recorder.onstop=()=>resolve();
      });
      recorder.start(200);pumpCapture();capturePump=window.setInterval(pumpCapture,Math.max(16,1000/source.fps));setPlaying(true);
      timer=window.setTimeout(()=>{if(recorder.state!=='inactive')recorder.stop();},(bounds.end-bounds.start+1)/source.fps*1000);
      await finished;
      if(overflow)throw new Error('WebM export exceeded the 128 MB memory limit. Shorten the work area.');
      if(!chunks.length)throw new Error('The browser produced no WebM data. Try a longer work area or MP4 export.');
      const url=URL.createObjectURL(new Blob(chunks,{type:mimeType})),link=document.createElement('a');
      link.href=url;link.download=(sceneName||'craft-motion').replace(/[^a-z0-9-_]+/gi,'-')+'.webm';link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1500);
    }catch(error){setCloudError(error instanceof Error?error.message:'WebM export failed.');}
    finally{
      if(timer!==undefined)window.clearTimeout(timer);
      if(capturePump!==undefined)window.clearInterval(capturePump);
      setPlaying(false);audioRef.current?.pause();
      if(destination&&audioSourceRef.current)audioSourceRef.current.disconnect(destination);
      (stream??canvasStream).getTracks().forEach(track=>track.stop());
      setAnimationDocument(source);setCurrentFrame(originalFrame);setStrokes(originalStrokes);setRig(originalRig);setLayers(originalLayers);setExporting(false);
    }
  };

  const exportJson = () => {
    const scene=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);scene.durationFrames=animationDocument?.durationFrames??scene.durationFrames;scene.fps=animationDocument?.fps??scene.fps;const animationExport=mergeSceneIntoAnimationDocument(scene,animationDocument??undefined,currentFrame);try{assertValidAnimationDocument(animationExport);}catch(error){setCloudError(error instanceof Error?error.message:'Invalid project');return;}const blob=new Blob([JSON.stringify({format:'craft-motion-project',version:1,scene,document:animationExport},null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'craft-motion-project.json'; link.click();
    URL.revokeObjectURL(url);
  };

  const importProjectBackup = async (file?: File) => {
    if(!file)return;
    try {
      if(file.size>256*1024*1024)throw new Error('Project backup exceeds the 256 MB import limit');
      const restored=restoreProjectBackup(JSON.parse(await file.text()),'scene-'+crypto.randomUUID());
      await saveProject(restored.scene,restored.document);
      setHydrated(false);setCloudProjectId(null);setCloudRevision(null);
      setSceneId(restored.scene.id);setCloudError('');setLocalPanel(false);
    } catch(error) { setCloudError(error instanceof Error?error.message:'Could not import project backup'); }
  };

  const reset = () => { const resetRig=rig.bones.length?starterRig():createBlankRig(sceneId); setRig(resetRig); setShowCharacter(resetRig.bones.length>0); setCurrentFrame(0); setKeyframes([{ frame: 0, target: resetRig.target, root: resetRig.root, boneAngles:Object.fromEntries(resetRig.bones.map(b=>[b.id,b.angle])), easing: 'linear' as const }]); };
  const addKeyframe = () => setKeyframes(items => [...items.filter(item => item.frame !== currentFrame), { frame: currentFrame, target: rig.target, root: rig.root, boneAngles: Object.fromEntries(rig.bones.map(bone=>[bone.id,bone.angle])), boneOffsets:Object.fromEntries(rig.bones.map(b=>[b.id,{...(b.poseOffset??{x:0,y:0})}])), boneScales:Object.fromEntries(rig.bones.map(b=>[b.id,b.stretch??1])), easing: 'ease-in-out' as const }].sort((a,b) => a.frame-b.frame));
  const deleteKeyframe = () => setKeyframes(items => items.length > 1 ? items.filter(item => item.frame !== currentFrame) : items);
  const seekFrame = (frame: number,stopPlayback=true,exportSource?:AnimationDocument) => {
    const duration=exportSource?.durationFrames??animationDocument?.durationFrames??73;
    const nextFrame=Math.max(0,Math.min(duration-1,Math.floor(frame)));
    if(stopPlayback){setPlaying(false);const audio=audioRef.current;if(audio){audio.pause();audioStartedRef.current=false;const time=Math.max(0,(nextFrame-audioOffsetFrames)/(animationDocument?.fps??24));if(Number.isFinite(audio.duration))audio.currentTime=Math.min(audio.duration,time);}}setCurrentFrame(nextFrame);
    if(animationDocument){
      const template=makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight);
      const source=exportSource??(stopPlayback?snapshotCurrentDocument():animationDocument);
      if(stopPlayback)setAnimationDocument(source);
      const scene=animationDocumentFrameToScene(source,template,nextFrame);
      setStrokes(scene.drawings);setLayers(scene.layers??layers);setSelectedStrokeIndices([]);
      setRig(current=>({...current,bones:current.bones.map(bone=>({...bone,angle:scene.rig.bones.find(item=>item.id===bone.id)?.angle??bone.angle}))}));
    }
    setRig(current => ({...current,target:sampleTarget(nextFrame),root:sampleRoot(nextFrame),bones:current.bones.map(bone=>({...bone,angle:sampleBoneAngle(nextFrame,bone.id),...sampleBoneTransform(nextFrame,bone.id)}))}));
  };
  useEffect(()=>{
    const onKey=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){setShowHelp(false);setMobileInspector(false);return;}
      if(event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)))return;
      if(event.ctrlKey||event.metaKey){
        if(event.key.toLowerCase()==='z'){event.preventDefault();if(event.shiftKey)redoDrawing();else undoDrawing();}
        else if(event.key.toLowerCase()==='y'){event.preventDefault();redoDrawing();}
        return;
      }
      if(event.altKey || (event.target instanceof HTMLElement && event.target.tagName==='BUTTON'))return;
      if(event.key.toLowerCase()==='k'&&!event.repeat){event.preventDefault();togglePlayback();}
      else if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();seekFrame(currentFrame+(event.key==='ArrowLeft'?-1:1));}
      else if(event.key.toLowerCase()==='v')setActiveTool('select');
      else if(event.key.toLowerCase()==='b')setActiveTool('draw');
      else if(event.key.toLowerCase()==='h')setActiveTool('hand');
    };
    window.addEventListener('keydown',onKey);
    return()=>window.removeEventListener('keydown',onKey);
  });
  const [poseClipboard,setPoseClipboard]=useState<MotionKeyframe|null>(null);
  const copyPoseKey=()=>{
    const key=keyframes.find(item=>item.frame===currentFrame);
    if(key)setPoseClipboard({...key,target:{...key.target},root:key.root?{...key.root}:undefined,boneAngles:key.boneAngles?{...key.boneAngles}:undefined,channelEasing:key.channelEasing?{...key.channelEasing}:undefined,channelCurves:key.channelCurves?{...key.channelCurves}:undefined});
  };
  const pastePoseKey=()=>{
    if(!poseClipboard)return;
    const key={...poseClipboard,frame:currentFrame,target:{...poseClipboard.target},root:poseClipboard.root?{...poseClipboard.root}:undefined,boneAngles:poseClipboard.boneAngles?{...poseClipboard.boneAngles}:undefined,channelEasing:poseClipboard.channelEasing?{...poseClipboard.channelEasing}:undefined,channelCurves:poseClipboard.channelCurves?{...poseClipboard.channelCurves}:undefined};
    setKeyframes(items=>[...items.filter(item=>item.frame!==currentFrame),key].sort((a,b)=>a.frame-b.frame));
    setRig(current=>({...current,target:{...key.target},root:{...(key.root??current.root)},bones:current.bones.map(bone=>({...bone,angle:key.boneAngles?.[bone.id]??bone.angle,poseOffset:key.boneOffsets?.[bone.id]??bone.poseOffset,stretch:key.boneScales?.[bone.id]??bone.stretch}))}));
  };
  const [rangeStart,setRangeStart]=useState(0),[rangeEnd,setRangeEnd]=useState(12),[rangeDestination,setRangeDestination]=useState(24),[rangeScale,setRangeScale]=useState(1);
  const [rangeClipboard,setRangeClipboard]=useState<MotionKeyframe[]>([]);
  const rangeOperation=(mode:'copy'|'paste'|'move'|'scale'|'reverse'|'repeat')=>{
    const start=Math.min(rangeStart,rangeEnd),end=Math.max(rangeStart,rangeEnd),duration=animationDocument?.durationFrames??72;
    const selected=keyframes.filter(k=>k.frame>=start&&k.frame<=end);
    if(mode==='copy'){setRangeClipboard(selected.map(k=>({...k,frame:k.frame-start})));return;}
    const source=mode==='paste'?rangeClipboard:mode==='repeat'?selected.map(k=>({...k,frame:k.frame-start})):selected;
    if(!source.length)return;
    const dest=Math.max(0,Math.min(duration-1,rangeDestination));
    const moved=source.map(k=>({...k,frame:mode==='move'?dest+k.frame-start:mode==='scale'?start+Math.round((k.frame-start)*rangeScale):mode==='reverse'?start+end-k.frame:mode==='repeat'?end+1+k.frame:dest+k.frame}));
    if(moved.some(k=>k.frame<0||k.frame>=duration)||new Set(moved.map(k=>k.frame)).size!==moved.length){setCloudError('Range exceeds the timeline or produces overlapping keys.');return;}
    const remaining=keyframes.filter(k=>!((mode==='move'||mode==='scale'||mode==='reverse')&&k.frame>=start&&k.frame<=end));
    if(moved.some(k=>remaining.some(other=>other.frame===k.frame))){setCloudError('Destination contains pose keys.');return;}
    const next=[...remaining,...moved].sort((a,b)=>a.frame-b.frame);
    const doc=snapshotCurrentDocument();
    const poseKeyframes=next.map(k=>({id:'pose-'+sceneId+'-'+k.frame,frame:k.frame,poses:Object.entries(k.boneAngles??{}).map(([boneId,angle])=>({boneId,angle,position:k.boneOffsets?.[boneId],scale:k.boneScales?.[boneId]})),easing:k.easing,channelEasing:k.channelEasing,channelCurves:k.channelCurves}));
    setKeyframes(next);setAnimationDocument({...doc,poseKeyframes});
  };
  const [graphChannel,setGraphChannel]=useState('root-x');
  const graphKey=keyframes.find(key=>key.frame===currentFrame);
  const graphBonePart=graphChannel.startsWith('bone-transform:')?graphChannel.split(':'):null;
  const graphValue=(frame:number)=>graphBonePart?(()=>{const t=sampleBoneTransform(frame,graphBonePart[1]);return graphBonePart[2]==='x'?t.poseOffset.x:graphBonePart[2]==='y'?t.poseOffset.y:t.stretch;})():graphChannel==='root-x'?sampleRoot(frame).x:graphChannel==='root-y'?sampleRoot(frame).y:graphChannel==='target-x'?sampleTarget(frame).x:graphChannel==='target-y'?sampleTarget(frame).y:sampleBoneAngle(frame,graphChannel);
  const graphEasingChannel=graphBonePart?graphBonePart[1]:graphChannel.startsWith('root-')?'root':graphChannel.startsWith('target-')?'target':graphChannel;
  const graphDuration=animationDocument?.durationFrames??72;
  const graphSamples=Array.from({length:101},(_,i)=>({x:i*3,y:graphValue(i*(graphDuration-1)/100)}));
  const graphMin=Math.min(...graphSamples.map(p=>p.y)),graphMax=Math.max(...graphSamples.map(p=>p.y));
  const graphPoints=graphSamples.map(p=>p.x+','+(70-60*(p.y-graphMin)/Math.max(0.0001,graphMax-graphMin))).join(' ');
  const setGraphValue=(value:number)=>{
    if(!graphKey||!Number.isFinite(value))return;
    const bounded=graphChannel.includes('-')&&(graphChannel.startsWith('root-')||graphChannel.startsWith('target-'))?clamp(value,0,1):value;
    setKeyframes(items=>items.map(key=>{
      if(key.frame!==currentFrame)return key;
      if(graphChannel==='root-x'||graphChannel==='root-y'||graphChannel==='target-x'||graphChannel==='target-y'){
        const channel=graphChannel.startsWith('root-')?'root':'target';
        const axis=graphChannel.endsWith('-x')?'x':'y';
        return {...key,[channel]:{...(key[channel]??rig[channel]),[axis]:bounded}};
      }
      if(graphBonePart){
        const id=graphBonePart[1],axis=graphBonePart[2],bone=rig.bones.find(b=>b.id===id);
        if(axis==='scale')return {...key,boneScales:{...key.boneScales,[id]:clamp(bounded,0.01,10)}};
        return {...key,boneOffsets:{...key.boneOffsets,[id]:{...(key.boneOffsets?.[id]??bone?.poseOffset??{x:0,y:0}),[axis]:bounded}}};
      }
      const bone=rig.bones.find(item=>item.id===graphChannel);const angle=clamp(bounded,bone?.constraint?.min??-Math.PI,bone?.constraint?.max??Math.PI);return {...key,boneAngles:{...key.boneAngles,[graphChannel]:angle}};
    }));
    setRig(current=>{
      if(graphChannel==='root-x'||graphChannel==='root-y'||graphChannel==='target-x'||graphChannel==='target-y'){
        const channel=graphChannel.startsWith('root-')?'root':'target';
        const axis=graphChannel.endsWith('-x')?'x':'y';
        return {...current,[channel]:{...current[channel],[axis]:bounded}};
      }
      if(graphBonePart){const id=graphBonePart[1],axis=graphBonePart[2];return {...current,bones:current.bones.map(bone=>bone.id!==id?bone:axis==='scale'?{...bone,stretch:clamp(bounded,0.01,10)}:{...bone,poseOffset:{...(bone.poseOffset??{x:0,y:0}),[axis]:bounded}})};}
      return {...current,bones:current.bones.map(bone=>bone.id===graphChannel?{...bone,angle:clamp(bounded,bone.constraint?.min??-Math.PI,bone.constraint?.max??Math.PI)}:bone)};
    });
  };
  const setGraphEasing=(easing:MotionKeyframe['easing'])=>{
    setKeyframes(items=>items.map(key=>key.frame===currentFrame?{...key,channelEasing:{...key.channelEasing,[graphEasingChannel]:easing}}:key));
  };
  const graphCurve=graphKey?.channelCurves?.[graphEasingChannel]??[0.25,0.1,0.25,1];
  const setGraphCurve=(index:number,value:number)=>{
    if(!Number.isFinite(value))return;
    setKeyframes(items=>items.map(key=>{
      if(key.frame!==currentFrame)return key;
      const curve:[number,number,number,number]=[...(key.channelCurves?.[graphEasingChannel]??[0.25,0.1,0.25,1])];
      curve[index]=clamp(value,0,1);
      return {...key,channelCurves:{...key.channelCurves,[graphEasingChannel]:curve},channelEasing:{...key.channelEasing,[graphEasingChannel]:'custom'}};
    }));
  };
  const retimePoseKey=(destination:number)=>{
    if(!graphKey||!Number.isFinite(destination))return;
    const frame=Math.max(0,Math.min(graphDuration-1,Math.round(destination)));
    if(frame===currentFrame||keyframes.some(key=>key.frame===frame))return;
    setKeyframes(items=>items.map(key=>key.frame===currentFrame?{...key,frame}:key).sort((a,b)=>a.frame-b.frame));
    const source=snapshotCurrentDocument();
    const updated={...source,poseKeyframes:source.poseKeyframes.map(key=>key.frame===currentFrame?{...key,frame}:key).sort((a,b)=>a.frame-b.frame)};
    setAnimationDocument(updated);
    seekFrame(frame,true,updated);
  };
  const changeDuration=(requested:number)=>{
    const duration=Math.max(1,Math.min(9999,Math.floor(requested)||1));
    setAnimationDocument(doc=>doc?{...doc,durationFrames:duration,activeFrame:Math.min(doc.activeFrame,duration-1),loop:{...doc.loop,start:Math.min(doc.loop.start,duration-1),end:Math.min(doc.loop.end,duration-1)},poseKeyframes:doc.poseKeyframes.filter(key=>key.frame<duration),layers:doc.layers.map(layer=>({...layer,exposures:layer.exposures.filter(e=>e.frame<duration).map(e=>({...e,hold:Math.min(e.hold,duration-e.frame)}))}))}:doc);
    setKeyframes(keys=>keys.filter(key=>key.frame<duration));
    setStudioKeys(keys=>keys.filter(key=>key.frame<duration));
    setCameraKeys(keys=>{const kept=keys.filter(key=>key.frame<duration);return kept.length?kept:[{frame:0,x:0.5,y:0.5,zoom:1,rotation:0}];});
    setAudioMarkers(markers=>markers.filter(marker=>marker.frame<duration));setSceneMarkers(markers=>markers.filter(marker=>marker.frame<duration));
    if(currentFrame>=duration)seekFrame(duration-1);
  };
  const rippleTimeline=(insert:boolean)=>{
    const doc=snapshotCurrentDocument();
    const duration=Math.max(1,Math.min(9999,doc.durationFrames+(insert?1:-1)));
    if(duration===doc.durationFrames)return;
    const frame=currentFrame;
    const nextLayers=doc.layers.map(layer=>{
      if(layer.type==='group')return layer;
      let next=layer;
      if(insert){
        next=shiftExposures(layer,frame,1);
        next={...next,exposures:next.exposures.map(e=>e.frame<frame&&e.frame+e.hold>frame?{...e,hold:e.hold+1}:e)};
      }else{
        next={...layer,exposures:layer.exposures.flatMap(e=>{
          if(e.frame===frame)return e.hold>1?[{...e,hold:e.hold-1}]:[];
          if(e.frame<frame&&e.frame+e.hold>frame)return [{...e,hold:e.hold-1}];
          return [e];
        })};
        next=shiftExposures(next,frame+1,-1);
      }
      return {...next,exposures:next.exposures.filter(e=>e.frame<duration).map(e=>({...e,hold:Math.min(e.hold,duration-e.frame)}))};
    });
    const shiftFrame=(f:number)=>f<frame?f:f+(insert?1:-1);
    const nextKeys=keyframes.filter(k=>insert||k.frame!==frame).map(k=>({...k,frame:shiftFrame(k.frame)})).filter(k=>k.frame>=0&&k.frame<duration);
    const nextPose=doc.poseKeyframes.filter(k=>insert||k.frame!==frame).map(k=>({...k,frame:shiftFrame(k.frame)})).filter(k=>k.frame>=0&&k.frame<duration);
    const nextCamera=cameraKeys.filter(k=>insert||k.frame!==frame).map(k=>({...k,frame:shiftFrame(k.frame)})).filter(k=>k.frame>=0&&k.frame<duration);
    const updated={...doc,durationFrames:duration,layers:nextLayers,poseKeyframes:nextPose,loop:{...doc.loop,start:Math.min(doc.loop.start,duration-1),end:Math.min(duration-1,Math.max(0,doc.loop.end+(insert?1:-1)))}};
    setAnimationDocument(updated);
    setKeyframes(nextKeys.length?nextKeys:[{frame:0,target:{...rig.target},root:{...rig.root},boneAngles:Object.fromEntries(rig.bones.map(bone=>[bone.id,bone.angle])),easing:'linear'}]);
    setStudioKeys(keys=>keys.filter(k=>insert||k.frame!==frame).map(k=>({...k,frame:shiftFrame(k.frame)})).filter(k=>k.frame>=0&&k.frame<duration));
    setCameraKeys(nextCamera.length?nextCamera:[{frame:0,x:0.5,y:0.5,zoom:1,rotation:0}]);
    setSceneMarkers(items=>items.filter(m=>insert||m.frame!==frame).map(m=>({...m,frame:shiftFrame(m.frame)})).filter(m=>m.frame>=0&&m.frame<duration));
    setAudioMarkers(items=>items.filter(m=>insert||m.frame!==frame).map(m=>({...m,frame:shiftFrame(m.frame)})).filter(m=>m.frame>=0&&m.frame<duration));
    const target=Math.min(frame,duration-1);
    setCurrentFrame(target);
    setStrokes(nextLayers.flatMap(layer=>{
      const exposure=exposureAtFrame(layer,target),cel=layer.cels.find(c=>c.id===exposure?.sourceCelId);
      return (cel?.strokes??[]).map(stroke=>({points:stroke.points,color:stroke.color,width:stroke.width,fillColor:stroke.fillColor,opacity:stroke.opacity,tip:stroke.tip,texture:stroke.texture,layerId:layer.id}));
    }));
  };
  const createTimelineCel=()=>{
    if(!animationDocument)return;
    const source=snapshotCurrentDocument();
    const layer=source.layers.find(item=>item.id===activeLayerId);if(!layer||layer.type==='group')return;
    if(isLayerLocked(layer.id)){setCloudError('Unlock this layer before creating a cel.');return;}
    try{
      const nextLayer=createBlankCel(layer,currentFrame,1);
      const next={...source,layers:source.layers.map(item=>item.id===layer.id?nextLayer:item),activeFrame:currentFrame};
      setAnimationDocument(next);setStrokes(items=>items.filter(stroke=>(stroke.layerId??layers[0]?.id)!==layer.id));
    }catch(error){setCloudError(error instanceof Error?error.message:'Could not create cel');}
  };
  const duplicateTimelineCel=()=>{
    if(!animationDocument)return;
    const source=snapshotCurrentDocument();
    const layer=source.layers.find(item=>item.id===activeLayerId);const exposure=layer?exposureAtFrame(layer,currentFrame):null;
    if(!layer||!exposure)return;
    if(layer.locked){setCloudError('Unlock this layer before duplicating a cel.');return;}
    const destinationFrame=currentFrame+1;
    try{
    const nextLayer=duplicateCel(layer,exposure.sourceCelId,destinationFrame);
    const next={...source,durationFrames:Math.max(source.durationFrames,destinationFrame+1),loop:{...source.loop,end:Math.max(source.loop.end,destinationFrame)},layers:source.layers.map(item=>item.id===layer.id?nextLayer:item),activeFrame:destinationFrame};
    const rendered=animationDocumentFrameToScene(next,makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight),destinationFrame);
    setAnimationDocument(next);setCurrentFrame(destinationFrame);setSelectedStrokeIndices([]);setStrokes(rendered.drawings);
    }catch(error){setCloudError(error instanceof Error?error.message:'Could not duplicate cel');}
  };
  const setCelHold=(hold:number)=>{
    if(!animationDocument)return;
    const source=snapshotCurrentDocument();
    const layer=source.layers.find(item=>item.id===activeLayerId);const exposure=layer?exposureAtFrame(layer,currentFrame):null;
    if(!layer||!exposure||isLayerLocked(layer.id))return;
    const nextFrame=layer.exposures.filter(item=>item.frame>exposure.frame).reduce((next,item)=>Math.min(next,item.frame),source.durationFrames);
    const maximum=Math.max(1,nextFrame-exposure.frame);
    const nextLayer={...layer,exposures:layer.exposures.map(item=>item.id===exposure.id?{...item,hold:Math.min(maximum,Math.max(1,Math.floor(hold)))}:item)};
    setAnimationDocument({...source,layers:source.layers.map(item=>item.id===layer.id?nextLayer:item)});
  };
  const shiftTimelineExposure=(delta:number)=>{
    if(!animationDocument)return;
    const source=snapshotCurrentDocument();
    const layer=source.layers.find(item=>item.id===activeLayerId);
    const exposure=layer?exposureAtFrame(layer,currentFrame):null;
    if(!layer||!exposure)return;
    try{
      const moved=moveExposure(layer,exposure.id,exposure.frame+delta,source.durationFrames);
      const frame=exposure.frame+delta;
      const next={...source,layers:source.layers.map(item=>item.id===layer.id?moved:item)};
      const scene=animationDocumentFrameToScene(next,makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight),frame);
      setAnimationDocument(next);setCurrentFrame(frame);setStrokes(scene.drawings);setPlaying(false);
    }catch(error){setCloudError(error instanceof Error?error.message:'Could not move exposure');}
  };
  const removeTimelineExposure=()=>{
    if(!animationDocument)return;
    const source=snapshotCurrentDocument();
    const layer=source.layers.find(item=>item.id===activeLayerId);if(!layer||isLayerLocked(layer.id))return;
    const nextLayer=removeExposure(layer,currentFrame);
    setAnimationDocument({...source,layers:source.layers.map(item=>item.id===layer.id?nextLayer:item)});
    setStrokes(items=>items.filter(stroke=>(stroke.layerId??layers[0]?.id)!==layer.id));
  };

  const applyAiProjectPatch=(patch:unknown,sourceOverride?:AnimationDocument)=>{
    const source=sourceOverride??animationDocument;
    if(!source||cloudRevision===null){setCloudError('Save this project to the cloud before applying an AI result.');return;}
    try{
      const next=applyAIProjectPatch(source,patch,cloudRevision);
      // Keep the entire AI import as one dedicated undo step, separate from the artist's previous gesture.
      flushHistory();
      const scene=animationDocumentFrameToScene(next,makeScene(rig,strokes,keyframes,backgroundImage,scanCleanup,audioDataUrl,audioName,glowEnabled,onionRange,onionOpacity,sceneId,sceneName,layers,effectMode,meshPoints,customRigBinding,showCharacter,documentWidth,documentHeight),currentFrame);
      setAnimationDocument(next);setLayers(scene.layers??layers);setStrokes(scene.drawings);
      const added=(patch as {addCels?:Array<{layerId:string}>;addLayers?:Array<{id:string}>});
      const target=added.addCels?.[0]?.layerId??added.addLayers?.[0]?.id;
      if(target)setActiveLayerId(target);
      setCloudError('AI result applied as editable project content. Review it, then use Cloud save to persist the revision.');
      setSaved('local');
    }catch(error){setCloudError(error instanceof Error?error.message:'Could not apply the AI project patch.');throw error;}
  };

  const addGeneratedAudio=async(blob:Blob,filename:string,markerLabel:string,sentenceMarkers:Array<{timeSeconds:number;label:string}>,durationSeconds:number):Promise<void>=>{
    const dataUrl=await new Promise<string>((resolve,reject)=>{
      const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
    });
    flushHistory();
    audioRef.current?.pause();audioStartedRef.current=false;
    const fps=animationDocument?.fps??24;
    const previousDuration=animationDocument?.durationFrames??73;
    const nextDuration=Math.max(previousDuration,currentFrame+Math.ceil(durationSeconds*fps)+1);
    setAnimationDocument(previous=>previous?{...previous,durationFrames:Math.max(previous.durationFrames,nextDuration)}:previous);
    const markers=sentenceMarkers.map(marker=>({
      frame:Math.max(0,Math.min(nextDuration-1,currentFrame+Math.round(marker.timeSeconds*fps))),
      label:marker.label.slice(0,64)
    }));
    setAudioDataUrl(dataUrl);setAudioName(filename);setAudioOffsetFrames(currentFrame);
    setAudioMarkers(markers.length?markers:[{frame:currentFrame,label:markerLabel.slice(0,64)}]);
    setSaved('local');
    setCloudError('Generated dialogue and sentence sync markers were added to the scene. Timeline duration was extended to fit the audio. Use Cloud save to persist it.');
  };

  const interpolateTimelineFrame=async(frame:number):Promise<{backend:'webgpu'|'wasm';modelWidth:number;modelHeight:number}>=>{
    if(!animationDocument||cloudRevision===null)throw new Error('Save this project to the cloud before applying an interpolated frame.');
    if(!Number.isInteger(frame)||frame<=0||frame>=animationDocument.durationFrames-1)throw new Error('Choose a frame with a previous and next frame in the timeline.');
    const canvas=canvasRef.current;if(!canvas)throw new Error('Animation canvas is unavailable.');
    const revision=cloudRevision,source=snapshotCurrentDocument(),originalFrame=currentFrame,originalSelection=[...selectedStrokeIndices];
    const waitForPaint=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    const capture=async(targetFrame:number):Promise<Blob>=>{
      seekFrame(targetFrame,false,source);
      await waitForPaint();
      return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not capture a source frame.')),'image/png'));
    };
    let restored=false;
    setPlaying(false);setPngExport(true);setExporting(true);
    try{
      await waitForPaint();
      const first=await capture(frame-1);
      const second=await capture(frame+1);
      seekFrame(originalFrame,false,source);
      setSelectedStrokeIndices(originalSelection);
      await waitForPaint();
      setPngExport(false);setExporting(false);restored=true;
      const result=await interpolateRifeFrames(first,second,documentWidth,documentHeight);
      const dataUrl=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(result.blob);
      });
      if(dataUrl.length>11*1024*1024)throw new Error('Interpolated frame exceeds the 11 MB project-patch limit. Reduce the document dimensions and retry.');
      const layerId='ai-rife-layer-'+crypto.randomUUID();
      const patch=buildRifeInterpolationPatch({
        frame,durationFrames:source.durationFrames,baseRevision:revision,rasterDataUrl:dataUrl,layerId,
        celId:'ai-rife-cel-'+crypto.randomUUID(),exposureId:'ai-rife-exposure-'+crypto.randomUUID(),patchId:'ai-rife-'+crypto.randomUUID()
      });
      applyAiProjectPatch(patch,source);
      return {backend:result.backend,modelWidth:result.modelWidth,modelHeight:result.modelHeight};
    }finally{
      if(!restored){
        try{seekFrame(originalFrame,false,source);setSelectedStrokeIndices(originalSelection);}catch{/* Preserve the original error. */}
      }
      setPngExport(false);setExporting(false);
    }
  };

  return (
    <main className={"app-shell"+(compactWorkspace?" compact-workspace":"")+(layout.focus?" layout-focus":"")+(layout.inspector?"":" layout-no-inspector")+(layout.timeline?"":" layout-no-timeline")+(layout.tools?"":" layout-no-tools")} style={{"--inspector-width":layout.inspectorWidth+"px","--timeline-height":layout.timelineHeight+"px"} as CSSProperties}>
      <div className="rotate-studio" role="region" aria-label="Landscape workspace">
        <div className="rotate-studio-card"><div className="rotate-symbol" aria-hidden="true">↻</div>
          <h2>Rotate to landscape</h2><p>Craft Motion uses a horizontal workspace for drawing, tools and the timeline. Turn your device sideways to continue.</p>
          <button className="small-action" onClick={()=>void enterLandscape()}>Enter fullscreen &amp; lock landscape</button>
          <a href="/create">Back to Create</a>
        </div>
      </div>
      <audio ref={audioRef} src={audioDataUrl} preload="auto" />
      <header className="topbar">
        <div className="brand"><div className="brand-mark">C</div><div><strong>CRAFT<span>OS</span></strong><small>CREATIVE OPERATING SYSTEM</small></div></div>
        <div className="project-name"><span className="live-dot" /> Craft Motion <span className="muted">/</span> <input className="scene-name-input" aria-label="Scene name" maxLength={80} value={sceneName} onChange={event=>setSceneName(event.target.value)} /> <span className="chevron">⌄</span></div>
        <div className="top-actions"><button className="small-action landscape-action" onClick={()=>void enterLandscape()}>Fullscreen</button><div className="layout-control"><button className="small-action" aria-expanded={layoutMenu} onClick={()=>setLayoutMenu(v=>!v)}>Workspace</button>{layoutMenu&&<div className="layout-menu"><strong>Workspace layout</strong><button onClick={()=>setLayout(v=>({...v,focus:!v.focus}))}>{layout.focus?'Exit focus mode':'Focus on canvas'}</button>{(['tools','inspector','timeline'] as const).map(key=><label key={key}><input type="checkbox" checked={layout[key]} onChange={e=>setLayout(v=>({...v,focus:false,[key]:e.target.checked}))}/>{key==='tools'?'Tool rail':key==='inspector'?'Inspector':'Timeline'}</label>)}<label>Inspector width<input type="range" min="220" max="480" value={layout.inspectorWidth} onChange={e=>setLayout(v=>({...v,inspectorWidth:Number(e.target.value)}))}/></label><label>Timeline height<input type="range" min="120" max="480" value={layout.timelineHeight} onChange={e=>setLayout(v=>({...v,timelineHeight:Number(e.target.value)}))}/></label><button onClick={()=>setLayout(defaultLayout)}>Reset layout</button><button onClick={()=>setLayoutMenu(false)}>Done</button></div>}</div>{(layout.focus||!layout.tools||!layout.inspector||!layout.timeline)&&<button className="small-action" onClick={()=>setLayout(v=>({...v,focus:false,tools:true,inspector:true,timeline:true}))}>Restore panels</button>}<button className="mobile-inspector-toggle small-action" aria-controls="studio-inspector" aria-expanded={mobileInspector} onClick={()=>{setLayout(v=>({...v,focus:false,inspector:true}));setMobileInspector(value=>!value);}}>Inspector</button><span className={`save-state ${saved}`}><span />{saved === 'saving' ? 'Saving' : saved === 'saved' ? 'Saved locally' : saved === 'cloud' ? 'Cloud saved' : saved === 'error' ? 'Save issue' : 'Local draft'}</span><button className="small-action ai-open-button" aria-expanded={aiPanelOpen} onClick={()=>setAiPanelOpen(value=>!value)}><Sparkles size={15}/> AI Studio</button><button className="icon-button" aria-label="Help" aria-expanded={showHelp} onClick={()=>setShowHelp(v=>!v)}><CircleHelp size={18}/></button><div className="avatar">S</div></div>
      </header>

      {showHelp&&<section className="studio-help" aria-label="Studio help"><strong>Studio controls</strong><label>Workspace density <select aria-label="Workspace density" value={compactWorkspace?"compact":"comfortable"} onChange={e=>changeWorkspaceDensity(e.target.value==="compact")}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label><button className="small-action" onClick={()=>setShowHelp(false)}>Close</button><p>Draw with the brush tools. Object Select moves artwork; Rig Select selects bones; Nodes edit vector points; Pose manipulates the selected rig. Setup creates bones. Use the exposure sheet to change drawings and timing.</p><p>Keyboard: V select · B brush · H pan · Space-drag pan · K play/pause · Left/Right step frames · Ctrl/Cmd+Z undo · Ctrl/Cmd+Shift+Z redo · Escape close help.</p><p>Use Backup project to save a portable copy. Cloud features require a configured backend.</p></section>}
      {cloudError&&<div className="studio-status-error" role="alert" style={{position:"fixed",bottom:12,left:12,zIndex:1200,background:"#351d26",color:"#ffe2e8",padding:"10px 14px",borderRadius:8,maxWidth:"min(560px,90vw)"}}>{cloudError} <button className="small-action" onClick={()=>setCloudError("")}>Dismiss</button></div>}
      <AIStudioPanel open={aiPanelOpen} projectId={cloudProjectId} projectRevision={cloudRevision} documentWidth={documentWidth} documentHeight={documentHeight} durationFrames={animationDocument?.durationFrames??73} selectionContext={{layerId:activeLayerId,frame:currentFrame,strokeIndices:selectedStrokeIndices}} onPatch={applyAiProjectPatch} onInterpolateFrames={interpolateTimelineFrame} onGeneratedAudio={addGeneratedAudio} hasExistingAudio={!!audioDataUrl} onClose={()=>setAiPanelOpen(false)}/><section className="workspace">
        <aside className="left-rail" aria-label="Animation tools">
<details className="rail-family" onToggle={event=>{const current=event.currentTarget;if(current.open) current.parentElement?.querySelectorAll<HTMLDetailsElement>("details.rail-family[open]").forEach(other=>{if(other!==current) other.open=false;});}} onKeyDown={event=>{if(event.key==="Escape"){event.currentTarget.open=false;event.currentTarget.querySelector("summary")?.focus();}}}><summary title="Selection tools" aria-label="Selection tools"><Hand size={19}/></summary><div className="rail-flyout" onClick={event=>{if((event.target as HTMLElement).closest('button')) event.currentTarget.closest('details')?.removeAttribute('open');}}><strong>Selection</strong>
          <button className={activeTool === 'select' ? 'rail-button active' : 'rail-button'} onClick={() => setActiveTool('select')} title="Select tool (V)" aria-label="Select tool"><MousePointer2 size={19}/><small>Object</small></button>
          <button className={activeTool === 'rig-select' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('rig-select');setPlaying(false);}} title="Rig select tool" aria-label="Rig select tool"><Bone size={19}/><small>Rig select</small></button>
          <button className={activeTool === 'marquee' ? 'rail-button active' : 'rail-button'} onClick={()=>{setActiveTool('marquee');setPlaying(false);}} title="Marquee selection" aria-label="Marquee selection"><Scan size={19}/><small>Marquee</small></button>
          <button className={activeTool === 'lasso' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('lasso');setPlaying(false);}} title="Lasso selection tool" aria-label="Lasso selection tool"><Lasso size={19}/><small>Lasso</small></button>
          </div></details>
<details className="rail-family"><summary title="Vector editing tools" aria-label="Vector editing tools"><Settings2 size={19}/></summary><div className="rail-flyout" onClick={event=>{if((event.target as HTMLElement).closest('button')) event.currentTarget.closest('details')?.removeAttribute('open');}}><strong>Vector editing</strong><button className={activeTool === 'node' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('node');setPlaying(false);}} title="Point Edit · select and drag vector nodes" aria-label="Edit vector points"><Crosshair size={19}/><small>Point Edit</small></button>
          <button className={activeTool === 'cut' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('cut');setPlaying(false);}} title="Cut vector stroke" aria-label="Cut vector stroke"><Scissors size={19}/><small>Cut</small></button>
          </div></details>
<details className="rail-family"><summary title="View and drawing tools" aria-label="View and drawing tools"><Pencil size={19}/></summary><div className="rail-flyout" onClick={event=>{if((event.target as HTMLElement).closest('button')) event.currentTarget.closest('details')?.removeAttribute('open');}}><strong>View and drawing</strong><button className={activeTool === 'hand' ? 'rail-button active' : 'rail-button'} onClick={() => setActiveTool('hand')} title="Pan tool (H)" aria-label="Pan tool"><Move size={19}/><small>View</small></button>
          <button className={activeTool === 'zoom' ? 'rail-button active' : 'rail-button'} onClick={() => setActiveTool('zoom')} title="Zoom tool · click to zoom in, right-click to zoom out" aria-label="Zoom tool"><ZoomIn size={19}/><small>Zoom</small></button>
          <button className={activeTool === 'draw' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('draw');setPlaying(false);}} title="Brush tool (B)" aria-label="Brush tool"><Brush size={19}/><small>Brush</small></button>
          <button className={activeTool === 'pencil' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('pencil');setPlaying(false);}} title="Pencil tool" aria-label="Pencil tool"><PencilLine size={19}/><small>Pencil</small></button>
          <button className={activeTool === 'sketch' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('sketch');setPlaying(false);}} title="Sketch tool" aria-label="Sketch tool"><Waves size={19}/><small>Sketch</small></button>
          </div></details>
<details className="rail-family"><summary title="Shapes tools" aria-label="Shapes tools"><Square size={19}/></summary><div className="rail-flyout" onClick={event=>{if((event.target as HTMLElement).closest('button')) event.currentTarget.closest('details')?.removeAttribute('open');}}><strong>Shapes</strong><button className={activeTool === 'line' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('line');setPlaying(false);}} title="Line tool" aria-label="Line tool"><SlidersHorizontal size={19}/><small>Line</small></button>
          <button className={activeTool === 'rectangle' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('rectangle');setPlaying(false);}} title="Rectangle tool" aria-label="Rectangle tool"><Square size={19}/><small>Rect</small></button>
          <button className={activeTool === 'ellipse' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('ellipse');setPlaying(false);}} title="Ellipse tool" aria-label="Ellipse tool"><Circle size={19}/><small>Ellipse</small></button>
          {(['polyline','polygon','freeform'] as const).map(tool=><button key={tool} className={activeTool===tool?'rail-button active':'rail-button'} onClick={()=>{setActiveTool(tool);setPlaying(false);}} aria-label={tool+' tool'} title={tool+' tool'}><Spline size={19}/><small>{tool}</small></button>)}
          </div></details>
<details className="rail-family"><summary title="Paint tools" aria-label="Paint tools"><PaintBucket size={19}/></summary><div className="rail-flyout" onClick={event=>{if((event.target as HTMLElement).closest('button')) event.currentTarget.closest('details')?.removeAttribute('open');}}><strong>Paint</strong><button className={activeTool === 'eraser' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('eraser');setPlaying(false);}} title="Stroke eraser tool" aria-label="Stroke eraser tool"><Eraser size={19}/><small>Eraser</small></button>
          <button className={activeTool === 'eyedropper' ? 'rail-button active' : 'rail-button'} onClick={()=>{setActiveTool('eyedropper');setPlaying(false);}} title="Sample artwork colour" aria-label="Eyedropper tool"><Pipette size={19}/><small>Sample</small></button>
          <button className={activeTool === 'fill' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('fill');setPlaying(false);}} title="Fill closed shape tool" aria-label="Fill closed shape tool"><PaintBucket size={19}/><small>Fill</small></button>
          </div></details>
<details className="rail-family"><summary title="Rigging tools" aria-label="Rigging tools"><Grid3X3 size={19}/></summary><div className="rail-flyout" onClick={event=>{if((event.target as HTMLElement).closest('button')) event.currentTarget.closest('details')?.removeAttribute('open');}}><strong>Rigging</strong><button className={activeTool === 'mesh' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('mesh');setPlaying(false);}} title="Mesh deformation tool" aria-label="Mesh deformation tool"><Grid3X3 size={19}/><small>Mesh</small></button>
          <button className={activeTool === 'weight' ? 'rail-button active' : 'rail-button'} onClick={() => {setActiveTool('weight');setPlaying(false);}} title="Weight paint tool" aria-label="Weight paint tool"><Dumbbell size={19}/><small>Weights</small></button>
          <button className={activeTool === 'bone' ? 'rail-button active' : 'rail-button'} onClick={() => {setRigMode('setup');setActiveTool('bone');setBoneDraftStart(null);setBoneDraftEnd(null);setPlaying(false);}} title="Add custom bone tool" aria-label="Add custom bone tool"><Bone size={19}/><small>Bone</small></button>
          
          <button className="rail-button" onClick={reset} title="Reset rig pose"><RotateCcw size={18}/><small>Reset</small></button>
        </div></details>
<details className="rail-family"><summary title="Additional professional tools and availability" aria-label="Additional tools catalogue"><Sparkles size={19}/></summary><div className="rail-flyout tool-catalogue"><strong>Additional tools</strong><small>Available elsewhere in the workspace</small><span>Transform · Object selection handles</span><span>Camera · Camera preview and camera keys</span><span>Mesh deformation · Rigging family</span><span>Weight paint · Rigging family</span><strong>Planned tools</strong><small>Not yet implemented — shown here so they are not mistaken for shipped features</small><span>Text · Airbrush · Stencil brush</span><span>Contour / Centerline / Pencil editors</span><span>Smooth · Perspective · Envelope</span><span>Gradient / Texture editor</span><span>Paint / Ink / Repaint / Unpaint</span><span>Close Gap · Drawing Pivot</span><span>Layer transform / Reposition All Drawings</span><span>Advanced deformers · IK target / pin tools</span></div></details>
</aside>

        <section className="studio">
          <div className="studio-toolbar">
            <div className="phase-tabs"><button className={rigMode==='setup'?'phase active':'phase'} onClick={()=>{setRigMode('setup');setPlaying(false);setActiveTool('bone');}}>01 Setup</button><button className={rigMode==='pose'?'phase active':'phase'} onClick={()=>{setRigMode('pose');setBoneDraftStart(null);setBoneDraftEnd(null);setPlaying(false);setActiveTool('pose');}}>02 Pose</button><button className={cameraPreview?"phase active":"phase"} onClick={()=>{setPlaying(false);setCameraPreview(value=>!value);}}>Camera preview</button></div>
            <div className="toolbar-right">
              <span className="fps-pill">{animationDocument?.fps??24} FPS</span>
              <button className="small-action" onClick={()=>setShowProjectSettings(value=>!value)}><Settings2 size={13}/> Project settings</button><span className="fps-pill" aria-label={`Zoom ${Math.round(zoom)} percent`}>{Math.round(zoom)}%</span><button className="small-action" aria-label="Zoom out" onClick={()=>setZoom(v=>clamp(v/1.2,25,400))}>−</button><button className="small-action" aria-label="Zoom in" onClick={()=>setZoom(v=>clamp(v*1.2,25,400))}>+</button><button className="small-action" onClick={()=>{setZoom(100);setViewportPan({x:0,y:0});setViewportRotation(0);}}>Fit stage</button>

              <button className="small-action" onClick={()=>setShowGrid(v=>!v)}>{showGrid?'Hide grid':'Show grid'}</button>
              <button className="small-action" onClick={()=>setOnionSkin(v=>!v)}>{onionSkin?'Onion on':'Onion off'}</button>
              <details style={{position:'relative',zIndex:1100}}><summary>Onion settings</summary><div style={{position:'fixed',top:110,right:20,zIndex:1100,background:'#202734',color:'#fff',padding:12,maxHeight:'65vh',overflowY:'auto'}}>{(['drawing','rig'] as const).map(kind=><fieldset key={kind}><legend>{kind==='drawing'?'Drawing':'Rig'} onion</legend>
                <label><input type="checkbox" aria-label={kind+' onion enabled'} checked={onionSettings[kind].enabled} onChange={e=>setOnionSettings(s=>({...s,[kind]:{...s[kind],enabled:e.target.checked}}))}/> Enabled</label>
                {(['previous','next'] as const).map(side=><label key={side}>{side} <input aria-label={kind+' onion '+side} type="number" min="0" max="8" value={onionSettings[kind][side]} onChange={e=>setOnionSettings(s=>({...s,[kind]:{...s[kind],[side]:clamp(Math.round(Number(e.target.value)||0),0,8)}}))}/></label>)}
                <label>Opacity <input aria-label={kind+' onion opacity'} type="range" min="0" max="1" step="0.01" value={onionSettings[kind].opacity} onChange={e=>setOnionSettings(s=>({...s,[kind]:{...s[kind],opacity:Number(e.target.value)}}))}/></label>
                <label>Tint <input aria-label={kind+' onion tint'} type="color" value={onionSettings[kind].tint} onChange={e=>setOnionSettings(s=>({...s,[kind]:{...s[kind],tint:e.target.value}}))}/></label>
              </fieldset>)}</div></details>
              {showProjectSettings&&<div className="project-settings" style={{position:"fixed",top:90,left:24,zIndex:1000}}><label>Width <input aria-label="Document width" type="number" min="64" max="8192" value={documentWidth} onChange={event=>setDocumentWidth(clamp(Math.round(Number(event.target.value)||64),64,8192))}/></label><label>Height <input aria-label="Document height" type="number" min="64" max="8192" value={documentHeight} onChange={event=>setDocumentHeight(clamp(Math.round(Number(event.target.value)||64),64,8192))}/></label><label>Background <input aria-label="Document background color" type="color" value={backgroundColor} onChange={event=>setBackgroundColor(event.target.value)}/></label><label><input aria-label="Transparent document background" type="checkbox" checked={backgroundTransparent} onChange={event=>setBackgroundTransparent(event.target.checked)}/> Transparent stage</label><span>Aspect {documentWidth}:{documentHeight} · pixels · FPS, duration and work area are in the timeline.</span></div>}
              <details className="studio-menu import-options"><summary>Import</summary><div className="studio-menu-content">
              <button className="small-action" onClick={()=>scanInputRef.current?.click()}><Camera size={14}/> Scan paper</button>
              <button className="small-action" onClick={()=>audioInputRef.current?.click()}><Music2 size={14}/> Add audio</button>
              <input ref={audioInputRef} type="file" accept="audio/*" hidden onChange={event=>{void importAudio(event.target.files?.[0]);event.target.value='';}}/>
              <input ref={imageLayerInput} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={event=>{void importImageLayer(event.target.files?.[0]);event.target.value='';}}/>
              <button className="small-action" onClick={()=>imageLayerInput.current?.click()}>Import artwork</button>
              <input ref={scanInputRef} type="file" accept="image/*" capture="environment" hidden onChange={event=>{void importScan(event.target.files?.[0]);event.target.value='';}}/>

              </div></details>
              <button className="small-action" onClick={undoDrawing} disabled={!historyCounts.undo||playing||exporting}>Undo</button>
              <button className="small-action" onClick={redoDrawing} disabled={!historyCounts.redo||playing||exporting}>Redo</button>
              <details className="studio-menu scene-options"><summary>Scene</summary><div className="studio-menu-content">
              <button className="small-action" onClick={clearDrawings} disabled={!strokes.length}>Clear ink</button>
              <button className="small-action" onClick={clearSceneArtwork}>Clear scene</button>
              {backgroundImage&&<><label className="mini-range-label">Threshold <input type="range" min="40" max="220" step="5" value={vectorThreshold} onChange={event=>setVectorThreshold(Number(event.target.value))}/></label><button className="small-action" onClick={vectorizeScan}>Vectorize</button><button className="small-action" onClick={()=>{setBackgroundImage(undefined);setScanCleanup(false);}}>Clear scan</button></>}
              <button className="small-action" onClick={queueGpuRender} disabled={gpuBusy}>{gpuBusy?'Queueing…':'GPU render'}</button>
              {gpuJob&&<span className="fps-pill">GPU {gpuJob.status} {gpuJob.progress}%</span>}
              {gpuJob?.output_url&&<a className="small-action" href={gpuJob.output_url} target="_blank" rel="noreferrer">Open rendered video</a>}
              <button className="small-action" onClick={exportVideo} disabled={exporting}>{exporting?'Recording…':'Export video'}</button>
              </div></details>
              <details className="studio-menu tool-options"><summary>Tool properties</summary><div className="studio-menu-content">
              <label className="draw-setting">View rotation <input aria-label="Viewport rotation" type="range" min="-180" max="180" step="1" value={viewportRotation} onChange={e=>setViewportRotation(Number(e.target.value))}/></label>
              {activeTool==='eraser'&&<><label className="draw-setting">Erase mode <select aria-label="Eraser mode" value={eraserMode} onChange={event=>setEraserMode(event.target.value as 'stroke'|'segment')}><option value="stroke">Whole stroke</option><option value="segment">Segment</option></select></label><label className="draw-setting">Eraser preset <select aria-label="Eraser preset" value={eraserSize===8?'fine':eraserSize===20?'normal':eraserSize===48?'wide':'custom'} onChange={event=>{const sizes:Record<string,number>={fine:8,normal:20,wide:48};if(sizes[event.target.value])setEraserSize(sizes[event.target.value]);}}><option value="fine">Fine</option><option value="normal">Normal</option><option value="wide">Wide</option><option value="custom">Custom</option></select></label><label className="draw-setting">Eraser size · {eraserSize}px <input aria-label="Eraser size" type="range" min="1" max="100" value={eraserSize} onChange={event=>setEraserSize(Number(event.target.value))}/></label><label className="draw-setting">Shape <select aria-label="Eraser shape" value={eraserDetails.tip} onChange={e=>setEraserDetails(d=>({...d,tip:e.target.value as 'round'|'square'}))}><option value="round">Round</option><option value="square">Square</option></select></label>
              <label className="draw-setting">Hardness <input aria-label="Eraser hardness" type="range" min="0" max="1" step="0.05" value={eraserDetails.hardness} onChange={e=>setEraserDetails(d=>({...d,hardness:Number(e.target.value)}))}/></label>
              <label className="draw-setting">Opacity <input aria-label="Eraser opacity" type="range" min="0" max="1" step="0.05" value={eraserDetails.opacity} onChange={e=>setEraserDetails(d=>({...d,opacity:Number(e.target.value)}))}/></label>
              <label className="draw-setting"><input aria-label="Eraser pressure" type="checkbox" checked={eraserDetails.pressure} onChange={e=>setEraserDetails(d=>({...d,pressure:e.target.checked}))}/> Pressure size</label>
              <button className="small-action" onClick={()=>{setEraserSize(20);setEraserDetails({hardness:1,opacity:1,tip:'round',pressure:false});}}>Reset eraser</button></>}
              {activeTool!=='eraser'&&<><label className="draw-setting">Preset <select aria-label="Brush preset" value={brushPreset} onChange={event=>{const preset=event.target.value as typeof brushPreset;setBrushPreset(preset);if(preset==='ink'){setDrawColor('#ff5ca8');setDrawWidth(3);setDrawSmoothing(25);}else if(preset==='marker'){setDrawColor('#e6e8ef');setDrawWidth(12);setDrawSmoothing(10);}else if(preset==='fine'){setDrawColor('#1f2937');setDrawWidth(1);setDrawSmoothing(45);}}}><option value="ink">Ink</option><option value="marker">Marker</option><option value="fine">Fine line</option><option value="custom">Custom</option></select></label>
              <label className="draw-setting">Ink <input type="color" value={drawColor} onChange={event=>{setDrawColor(event.target.value);setBrushPreset('custom');}}/></label>
              <label className="draw-setting">Size <input type="range" min="1" max="24" value={drawWidth} onChange={event=>{setDrawWidth(Number(event.target.value));setBrushPreset('custom');}}/></label>
              <label className="draw-setting">Smooth <input type="range" min="0" max="100" step="5" value={drawSmoothing} onChange={event=>{setDrawSmoothing(Number(event.target.value));setBrushPreset('custom');}}/></label>
              <label className="draw-setting">Opacity · {Math.round(brushOpacity*100)}% <input aria-label="Brush opacity" type="range" min="0.05" max="1" step="0.05" value={brushOpacity} onChange={event=>setBrushOpacity(Number(event.target.value))}/></label>
              <label className="draw-setting">Pressure curve · {pressureGamma.toFixed(2)} <input aria-label="Pressure curve" type="range" min="0.25" max="3" step="0.25" value={pressureGamma} onChange={event=>setPressureGamma(Number(event.target.value))}/></label>
              <label className="draw-setting">Start taper <input aria-label="Start taper" type="range" min="0" max="1" step="0.05" value={taperStart} onChange={event=>setTaperStart(Number(event.target.value))}/></label>
              <label className="draw-setting">End taper <input aria-label="End taper" type="range" min="0" max="1" step="0.05" value={taperEnd} onChange={event=>setTaperEnd(Number(event.target.value))}/></label>
              <label className="draw-setting">Spacing <input aria-label="Brush spacing" type="range" min="0" max="1" step="0.05" value={brush.spacing} onChange={event=>updateBrush({spacing:Number(event.target.value)})}/></label>
              <label className="draw-setting">Tip <select aria-label="Brush tip" value={brush.tip} onChange={event=>updateBrush({tip:event.target.value as 'round'|'square'})}><option value="round">Round</option><option value="square">Square</option></select></label>
              <label className="draw-setting">Texture <input aria-label="Brush texture" type="range" min="0" max="1" step="0.05" value={brush.texture} onChange={event=>updateBrush({texture:Number(event.target.value)})}/></label>
              <label className="draw-setting">Live stabilization · {Math.round(brush.lag*100)}% lag <input aria-label="Live stabilization lag" type="range" min="0" max="0.9" step="0.05" value={brush.lag} onChange={event=>updateBrush({lag:Number(event.target.value)})}/></label>
              <label className="draw-setting">Brush sizing <select aria-label="Brush sizing space" value={brush.sizeSpace} onChange={event=>updateBrush({sizeSpace:event.target.value as BrushSettings['sizeSpace']})}><option value="document">Document space</option><option value="screen">Screen space</option></select></label>
              <button className="small-action" onClick={exportBrushPreset}>Export brush preset</button><button className="small-action" onClick={()=>brushPresetInput.current?.click()}>Import brush preset</button><input ref={brushPresetInput} hidden type="file" accept=".json,application/json" onChange={event=>{void importBrushPreset(event.target.files?.[0]);event.target.value='';}}/>
              <button className="small-action" onClick={saveProjectBrushes}>Save project brushes</button><button className="small-action" onClick={loadProjectBrushes}>Load project brushes</button>
              <div className="draw-setting" aria-label="Brush preview"><svg viewBox="0 0 100 28" width="100" height="28" aria-hidden="true"><path d="M 5 20 Q 30 0 50 14 T 95 8" fill="none" stroke={drawColor} strokeWidth={drawWidth} strokeOpacity={brushOpacity} strokeLinecap="round"/></svg><button className="small-action" onClick={()=>{updateBrush({...defaultBrush});}}>Reset brush</button></div></>}
              </div></details>
              <details className="studio-menu export-options"><summary>Export</summary><div className="studio-menu-content">
              <label className="draw-setting">Export range <select aria-label="Export range" value={exportRange} onChange={event=>setExportRange(event.target.value as 'scene'|'work')}><option value="scene">Full scene</option><option value="work">Work area</option></select></label><label className="draw-setting"><input type="checkbox" checked={exportAudio} onChange={event=>setExportAudio(event.target.checked)}/> Include audio in video</label>
              <button className="small-action" onClick={exportFrame} disabled={exporting}><Download size={14}/> PNG</button>
              <button className="small-action" onClick={exportGif} disabled={exporting}>Animated GIF</button><button className="small-action" onClick={exportWebp} disabled={exporting}>Animated WebP</button><button className="small-action" onClick={exportSequence} disabled={exporting}>PNG sequence ZIP</button><button className="small-action" onClick={exportSpriteSheet} disabled={exporting}>Sprite sheet PNG</button><label className="draw-setting"><input type="checkbox" checked={transparentPng} onChange={event=>setTransparentPng(event.target.checked)}/> Transparent PNG</label>
              <button className="small-action" onClick={exportMp4} disabled={exporting}>{exporting?'Rendering…':'Export MP4'}</button>
              </div></details>
              <details className="studio-menu backup-options"><summary>Backup</summary><div className="studio-menu-content">
              <button className="small-action" onClick={exportJson}>Backup project</button><button className="small-action" onClick={()=>backupInputRef.current?.click()}>Restore backup</button><input ref={backupInputRef} type="file" accept=".json,application/json" hidden onChange={event=>{void importProjectBackup(event.target.files?.[0]);event.target.value='';}}/>              </div></details>
            </div>
          </div>
          <div ref={brushCursor} aria-hidden="true" style={{display:'none',position:'fixed',pointerEvents:'none',zIndex:20,border:'1px solid #fff',boxShadow:'0 0 0 1px #111',borderRadius:'50%',transform:'translate(-50%,-50%)'}}/><div className="canvas-wrap">
            <div className="canvas-label"><span>{cameraPreview?"CAMERA PREVIEW · ":""}VIEWPORT · {({select:"Object Select","rig-select":"Rig Select",pose:"Pose",lasso:"Lasso",marquee:"Marquee",eyedropper:"Sample Colour",node:"Point Edit",cut:"Cut",hand:"Pan",draw:"Brush",pencil:"Pencil",sketch:"Sketch",line:"Line",rectangle:"Rectangle",ellipse:"Ellipse",polyline:"Polyline",polygon:"Polygon",freeform:"Freeform",fill:"Fill",eraser:"Eraser",mesh:"Mesh",weight:"Weight Paint",bone:"Add Bone",zoom:"Zoom"} as const)[activeTool]}</span><span>{documentWidth} × {documentHeight}</span></div>
            <canvas ref={canvasRef} className={activeTool==='select'?'rig-canvas':'rig-canvas pan-mode'} style={{cursor:activeTool==='hand'||activeTool==='pose'?'grab':activeTool==='zoom'?'zoom-in':activeTool==='select'||activeTool==='rig-select'?'default':activeTool==='node'?'move':activeTool==='eyedropper'?'copy':activeTool==='cut'?'crosshair':activeTool==='eraser'?'cell':'crosshair'}}
              onContextMenu={event=>{if(activeTool==='zoom')event.preventDefault();}} onPointerDown={event=>{if(!cameraPreview)handleCanvasPointerDown(event);}}
              onPointerMove={event=>{if(!cameraPreview&&(activeTool==='draw'||activeTool==='pencil'||activeTool==='sketch'))updateBrushCursor(event);else if(brushCursor.current)brushCursor.current.style.display='none';updateTarget(event);}} onPointerLeave={()=>{if(brushCursor.current)brushCursor.current.style.display='none';}}
              onPointerUp={event=>{
                pointersRef.current.delete(event.pointerId);if(pointersRef.current.size<2)pinchRef.current=null;
                dragRef.current=false;meshDragRef.current=null;panDragRef.current=null;strokeDragRef.current=null;selectionHandleRef.current=null;nodeDragRef.current=null;
                if(rigAffineRef.current){rigAffineRef.current=null;return;}
                if(rigTranslateRef.current){rigTranslateRef.current=null;return;}
                if(poseDragRef.current){poseDragRef.current=null;return;}
                if(customBoneDragRef.current){customBoneDragRef.current=null;return;}
                if(activeTool==='bone'){
                  if(boneDraftStart&&boneDraftEnd){
                    const canvas=canvasRef.current;
                    if(canvas){
                      const dx=(boneDraftEnd.x-boneDraftStart.x)*canvas.clientWidth,dy=(boneDraftEnd.y-boneDraftStart.y)*canvas.clientHeight;
                      if(Math.hypot(dx,dy)>8){
                        const parent=rig.bones.filter(item=>item.start&&item.end&&item.visible!==false).flatMap(bone=>(['start','end'] as const).map(joint=>({bone,joint,point:bone[joint]!,distance:Math.hypot((bone[joint]!.x-boneDraftStart.x)*canvas.clientWidth,(bone[joint]!.y-boneDraftStart.y)*canvas.clientHeight)}))).sort((x,y)=>x.distance-y.distance)[0];
                        const snapped=parent&&parent.distance<22;
                        const parentId=snapped?parent.bone.id:null;
                        const start=snapped?parent.point:boneDraftStart;
                        const id='custom-'+crypto.randomUUID();
                        setRig(current=>({...current,bones:[...current.bones,{id,name:'Bone '+(current.bones.filter(item=>item.start&&item.end).length+1),parentId,parentJoint:snapped?parent.joint:undefined,length:Math.hypot(boneDraftEnd.x-start.x,boneDraftEnd.y-start.y),angle:0,start,end:boneDraftEnd}]}));
                        setSelectedBoneId(id);setSelectedBoneIds([id]);
                      }
                    }
                  }
                  setBoneDraftStart(null);setBoneDraftEnd(null);return;
                }
                if(activeTool==='polyline'||activeTool==='polygon')return;
                const completed=activeTool==='freeform'&&activeStroke&&activeStroke.length>=3?[...activeStroke,{...activeStroke[0]}]:activeStroke;
                if(activeTool==='marquee'&&marqueeStart&&completed&&completed.length>=2){
                  const end=completed[1],rect={left:Math.min(marqueeStart.x,end.x),right:Math.max(marqueeStart.x,end.x),top:Math.min(marqueeStart.y,end.y),bottom:Math.max(marqueeStart.y,end.y)};
                  setSelectedStrokeIndices(strokes.map((stroke,index)=>({stroke,index})).filter(({stroke})=>(stroke.layerId??layers[0]?.id)===activeLayerId&&strokeIntersectsRect(stroke.points,rect)).map(({index})=>index));
                  setMarqueeStart(null);setActiveStroke(null);return;
                }
                if(activeTool==='lasso'&&completed&&completed.length>=3){const candidates=strokes.map((stroke,index)=>({stroke,index})).filter(({stroke})=>(stroke.layerId??layers[0]?.id)===activeLayerId);setSelectedStrokeIndices(lassoStrokeIndices(candidates.map(({stroke})=>stroke.points),completed).map(index=>candidates[index].index));setActiveStroke(null);drawingStartRef.current=null;return;}
                if(completed&&completed.length>1){const points=taperStroke((activeTool==='draw'||activeTool==='pencil'||activeTool==='sketch')?smoothStroke(completed,drawSmoothing):completed,taperStart,taperEnd);const baseWidth=documentBrushWidth(drawWidth,zoom,brush.sizeSpace);const width=activeTool==='pencil'?Math.max(1,baseWidth*0.65):activeTool==='sketch'?Math.max(1,baseWidth*0.8):baseWidth;const rasterLayer=layers.find(l=>l.id===activeLayerId&&l.id.startsWith('raster-'));if(rasterLayer){paintRaster(rasterLayer,points,width,drawColor,brushOpacity);}else{setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);setStrokes(items=>[...items,{points:brush.spacing>0?resampleStroke(points,Math.max(0.0005,brush.spacing*0.015)):points,color:drawColor,width,opacity:brushOpacity,tip:brush.tip,texture:brush.texture,layerId:activeLayerId}]);}}
                drawingStartRef.current=null;
                setActiveStroke(null);
              }}
              onPointerCancel={event=>{selectionHandleRef.current=null;strokeDragRef.current=null;nodeDragRef.current=null;setMarqueeStart(null);pointersRef.current.delete(event.pointerId);pinchRef.current=null;dragRef.current=false;meshDragRef.current=null;panDragRef.current=null;customBoneDragRef.current=null;poseDragRef.current=null;rigTranslateRef.current=null;rigAffineRef.current=null;drawingStartRef.current=null;setActiveStroke(null);}} onLostPointerCapture={event=>{if(!pointersRef.current.has(event.pointerId))return;selectionHandleRef.current=null;strokeDragRef.current=null;nodeDragRef.current=null;setMarqueeStart(null);pointersRef.current.delete(event.pointerId);pinchRef.current=null;dragRef.current=false;meshDragRef.current=null;panDragRef.current=null;customBoneDragRef.current=null;poseDragRef.current=null;rigTranslateRef.current=null;rigAffineRef.current=null;drawingStartRef.current=null;setActiveStroke(null);}}
              onWheel={event=>{event.preventDefault();const next=clamp(zoom*Math.exp(-event.deltaY*0.001),25,400);setViewportPan(zoomAtPoint(event.currentTarget.getBoundingClientRect(),event.clientX,event.clientY,zoom,next,viewportPan));setZoom(next);}}
              aria-label="Interactive rig canvas. Select and drag custom bone joints, drag the root pivot or target crosshair, or create bones with the Bone tool."
            />
            {(activeTool==='polyline'||activeTool==='polygon')&&<div><button onClick={finishMultiShape} aria-label="Finish shape">Finish shape</button><button onClick={()=>{shapeDraftRef.current=[];setActiveStroke(null);}} aria-label="Cancel shape">Cancel shape</button></div>}
            <div className="canvas-hint"><span className="hint-key">{activeTool==='rig-select'?'RIG SELECT':activeTool==='pose'?'POSE':activeTool==='node'?'POINT EDIT':activeTool==='cut'?'CUT':activeTool==='lasso'?'LASSO':activeTool==='mesh'?'MESH':activeTool==='weight'?'WEIGHTS':activeTool==='draw'?'BRUSH':activeTool==='pencil'?'PENCIL':activeTool==='sketch'?'SKETCH':activeTool==='line'?'LINE':activeTool==='rectangle'?'RECTANGLE':activeTool==='ellipse'?'ELLIPSE':activeTool==='polyline'?'POLYLINE':activeTool==='polygon'?'POLYGON':activeTool==='freeform'?'FREEFORM':activeTool==='eyedropper'?'SAMPLE':activeTool==='marquee'?'MARQUEE':activeTool==='fill'?'FILL':activeTool==='bone'?'BONE':activeTool==='hand'?'VIEW':activeTool==='eraser'?'ERASER':'SELECT'}</span> {activeTool==='hand'?'Drag to pan the workspace; use the zoom controls to change magnification':(activeTool==='draw'||activeTool==='pencil'||activeTool==='sketch')?'Draw directly on the canvas':(activeTool==='line'||activeTool==='rectangle'||activeTool==='ellipse')?'Drag to define the shape':activeTool==='polyline'||activeTool==='polygon'?'Tap to add vertices, then finish the shape':activeTool==='freeform'?'Drag to draw a closed freeform shape':activeTool==='eraser'?(eraserMode==='segment'?'Drag across a stroke to erase the touched segment':'Drag across a stroke to erase the whole vector stroke'):activeTool==='eyedropper'?'Tap a vector stroke to sample its colour':activeTool==='marquee'?'Drag a rectangle to select intersecting strokes':activeTool==='fill'?'Tap inside a closed shape on the active layer to fill it':activeTool==='bone'?(boneDraftStart?'Drag to the end joint, then release to create the bone':'Drag from a start joint to an end joint'):activeTool==='select'?'Select or drag artwork · empty space clears selection':activeTool==='rig-select'?'Select a bone shaft or drag a joint':activeTool==='pose'?'Drag a bone to rotate its pose':activeTool==='node'?'Select, insert or drag vector points':activeTool==='lasso'?'Draw around artwork to select it':activeTool==='mesh'?'Drag mesh vertices to reshape the selected artwork':activeTool==='weight'?'Paint weights on the mesh for the selected bone':'Use the active tool on the stage'}</div>
            {cameraPreview&&safeZones&&!exporting&&<div aria-hidden="true" style={{position:'absolute',inset:'10%',border:'1px dashed rgba(255,255,255,.55)',pointerEvents:'none'}}/>}
            <div className="zoom-control"><button onClick={()=>setZoom(v=>clamp(v-10,25,400))}>−</button><span>{zoom}%</span><button onClick={()=>setZoom(v=>clamp(v+10,25,400))}>+</button></div>
          </div>

          <div className="timeline"><div className="panel-resize timeline-resize" role="separator" aria-label="Resize timeline" aria-orientation="horizontal" onPointerDown={e=>resizePanel(e,"timeline")}/>
            <div className="timeline-head">
              <div><strong>{sceneName}</strong><span>{audioName ? ` · ♪ ${audioName}` : ' · Exposure sheet'} · {animationDocument?.fps??24} fps · {animationDocument?.durationFrames??72} frames</span></div>
              <div className="timeline-actions"><output aria-label="Playback performance diagnostics" title="Animation callback rate and slow callbacks in the last sample">{playing?`${playbackStats.fps} Hz · ${playbackStats.late} slow`:'Playback idle'}</output>
                <button className="play-button" onClick={togglePlayback} aria-label={playing ? "Pause" : "Play"}><Play size={13} fill="currentColor"/></button>
                <span>F{String(currentFrame).padStart(3,"0")}</span>
                <button className="small-action" aria-label="Previous frame" onClick={()=>seekFrame(Math.max(0,currentFrame-1))}>−1f</button>
                <button className="small-action" aria-label="Next frame" onClick={()=>seekFrame(Math.min((animationDocument?.durationFrames??72)-1,currentFrame+1))}>+1f</button>
                <label className="mini-range-label">Timeline zoom <select aria-label="Timeline zoom" value={timelineZoom} onChange={e=>setTimelineZoom(Number(e.target.value))}><option value={1}>100%</option><option value={2}>200%</option><option value={4}>400%</option></select></label>
                <button className="small-action" onClick={()=>rippleTimeline(true)} disabled={!animationDocument}>Insert frame (all tracks)</button><button className="small-action" onClick={()=>rippleTimeline(false)} disabled={!animationDocument||animationDocument.durationFrames<=1}>Delete frame (all tracks)</button>
                <button className="small-action" onClick={createTimelineCel} disabled={!animationDocument}>+ Blank cel</button>
                <button className="small-action" onClick={duplicateTimelineCel} disabled={!animationDocument||!animationDocument.layers.some(layer=>layer.id===activeLayerId&&!!exposureAtFrame(layer,currentFrame))}>Duplicate cel</button>
                <button className="small-action" onClick={removeTimelineExposure} disabled={!animationDocument?.layers.some(layer=>layer.id===activeLayerId&&!!exposureAtFrame(layer,currentFrame))}>Clear exposure</button>
                <button className="small-action" onClick={()=>shiftTimelineExposure(-1)} disabled={!animationDocument?.layers.some(layer=>layer.id===activeLayerId&&!!exposureAtFrame(layer,currentFrame))}>Cel −1f</button><button className="small-action" onClick={()=>shiftTimelineExposure(1)} disabled={!animationDocument?.layers.some(layer=>layer.id===activeLayerId&&!!exposureAtFrame(layer,currentFrame))}>Cel +1f</button><label className="mini-range-label">Hold <input className="mini-range" aria-label="Cel exposure hold frames" type="number" min="1" max="999" value={animationDocument?.layers.find(layer=>layer.id===activeLayerId)?exposureAtFrame(animationDocument.layers.find(layer=>layer.id===activeLayerId)!,currentFrame)?.hold??1:1} onChange={event=>setCelHold(Number(event.target.value)||1)}/></label>
                <button className="small-action" onClick={addKeyframe}>+ Pose key</button><button className="small-action" disabled={!keyframes.some(key=>key.frame===currentFrame)} onClick={copyPoseKey}>Copy key</button><button className="small-action" disabled={!poseClipboard} onClick={pastePoseKey}>Paste key here</button><button className="small-action" onClick={deleteKeyframe} disabled={!keyframes.some(key=>key.frame===currentFrame)||keyframes.length<=1}>Delete key</button>
              </div>
            </div>
            <div className="timeline-scroll" aria-label="Timeline tracks"><div style={{width:(timelineZoom*100)+"%"}}><div className="ruler">{Array.from({length:Math.ceil((animationDocument?.durationFrames??72)/12)},(_,index)=>index*12).map(frame=><button key={frame} onClick={()=>seekFrame(frame)}>{frame}</button>)}</div>
            <div className="track"><span className="track-name">Rig · Pose</span><div className="track-lane" onClick={event=>{const rect=event.currentTarget.getBoundingClientRect();seekFrame(timelineFrameAt(event.clientX,rect.left,rect.width,animationDocument?.durationFrames??72));}}>{keyframes.map(key=><i key={key.frame} title={"Pose key "+key.frame} style={{position:"absolute",left:(key.frame/Math.max(1,(animationDocument?.durationFrames??72)-1)*100)+"%"}}/>)}<span className="playhead" style={{left:(currentFrame/Math.max(1,(animationDocument?.durationFrames??72)-1)*100)+"%"}}/></div></div>
            <div className="track"><span className="track-name">Camera</span><div className="track-lane" onClick={event=>{const rect=event.currentTarget.getBoundingClientRect();seekFrame(timelineFrameAt(event.clientX,rect.left,rect.width,animationDocument?.durationFrames??72));}}>{cameraKeys.map(key=><i key={key.frame} title={'Camera '+key.frame} style={{position:'absolute',left:key.frame/Math.max(1,(animationDocument?.durationFrames??72)-1)*100+'%'}}/>)}</div></div>
            {animationDocument?.layers.filter(layer=>layer.type!=='group').map(layer=><div className="track" key={layer.id}><button className="track-name exposure-layer-name" onClick={()=>{setActiveLayerId(layer.id);setPropertyTab('Frame');}}>{layer.name}</button><div className="track-lane exposure-lane" onClick={event=>{const rect=event.currentTarget.getBoundingClientRect();setActiveLayerId(layer.id);setPropertyTab('Frame');seekFrame(timelineFrameAt(event.clientX,rect.left,rect.width,animationDocument.durationFrames));}}>{layer.exposures.map(exposure=><button key={exposure.id} className={'exposure-block '+(exposureAtFrame(layer,currentFrame)?.id===exposure.id?'active':'')} title={`Frame ${exposure.frame} · hold ${exposure.hold}`} style={{left:(exposure.frame/Math.max(1,animationDocument.durationFrames-1)*100)+'%',width:(Math.max(1,exposure.hold)/Math.max(1,animationDocument.durationFrames)*100)+'%'}} onClick={event=>{event.stopPropagation();setActiveLayerId(layer.id);setPropertyTab('Frame');seekFrame(exposure.frame);}}/>)}<span className="playhead" style={{left:(currentFrame/Math.max(1,animationDocument.durationFrames-1)*100)+'%'}}/></div></div>)}
            </div></div><div className="audio-track" aria-label="Pose curve editor">
              <div className="selection-actions"><strong>Pose curve</strong>
                <select aria-label="Curve channel" value={graphChannel} onChange={event=>setGraphChannel(event.target.value)}>
                  <option value="root-x">Root X</option><option value="root-y">Root Y</option><option value="target-x">IK target X</option><option value="target-y">IK target Y</option>
                  {rig.bones.map(bone=><optgroup key={bone.id} label={bone.name}><option value={bone.id}>Rotation</option>{(['x','y','scale'] as const).map(axis=><option key={axis} value={'bone-transform:'+bone.id+':'+axis}>{axis==='scale'?'Scale':'Position '+axis.toUpperCase()}</option>)}</optgroup>)}
                </select>
                <select aria-label="Outgoing channel easing" disabled={!graphKey} value={graphKey?.channelEasing?.[graphEasingChannel]??graphKey?.easing??'linear'} onChange={event=>setGraphEasing(event.target.value as MotionKeyframe['easing'])}>
                  <option value="hold">Hold / stepped</option><option value="linear">Linear</option><option value="ease-in">Ease in</option><option value="ease-out">Ease out</option><option value="ease-in-out">Ease in/out</option><option value="custom">Custom Bezier</option>
                </select>
                <label>Key value {graphChannel.startsWith('root-')||graphChannel.startsWith('target-')?'(0–1)':graphBonePart?'(local transform)':'(radians)'} <input aria-label="Selected pose channel key value" type="number" step="0.01" key={graphChannel+':'+currentFrame+':'+(graphKey?graphValue(currentFrame):'none')} defaultValue={graphKey?Number(graphValue(currentFrame).toFixed(4)):''} disabled={!graphKey} onBlur={event=>setGraphValue(Number(event.target.value))} onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur();}}/></label>
                <label>Move pose key to <input aria-label="Move pose key to frame" type="number" min="0" max={graphDuration-1} key={currentFrame} defaultValue={currentFrame} disabled={!graphKey} onBlur={event=>{retimePoseKey(Number(event.target.value));event.target.value=String(currentFrame);}} onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur();}}/></label>
              </div>
              {graphKey?.channelEasing?.[graphEasingChannel]==='custom'&&<div className="selection-actions" aria-label="Bezier handles">{['Handle 1 X','Handle 1 Y','Handle 2 X','Handle 2 Y'].map((label,index)=><label key={label}>{label}<input aria-label={label} type="range" min="0" max="1" step="0.01" value={graphCurve[index]} onChange={e=>setGraphCurve(index,Number(e.target.value))}/></label>)}</div>}
              <svg viewBox="0 0 300 80" preserveAspectRatio="none" width="100%" height="80" role="img" aria-label="Selected channel value over time">
                <polyline points={graphPoints} fill="none" stroke="currentColor" strokeWidth="1.5"/>
                <line x1={currentFrame/Math.max(1,graphDuration-1)*300} x2={currentFrame/Math.max(1,graphDuration-1)*300} y1="0" y2="80" stroke="currentColor" strokeDasharray="3 3"/>
              </svg>
              <details><summary>Pose key range tools</summary><div className="selection-actions">{[['Range start',rangeStart,setRangeStart],['Range end',rangeEnd,setRangeEnd],['Range destination',rangeDestination,setRangeDestination]].map(([label,value,set])=><label key={String(label)}>{String(label)}<input aria-label={String(label)} type="number" min="0" max={graphDuration-1} value={Number(value)} onChange={e=>(set as (v:number)=>void)(clamp(Math.round(Number(e.target.value)),0,graphDuration-1))}/></label>)}<label>Scale factor<input aria-label="Range scale factor" type="number" min="0.1" max="10" step="0.1" value={rangeScale} onChange={e=>setRangeScale(clamp(Number(e.target.value)||1,0.1,10))}/></label>{(['copy','paste','move','scale','reverse','repeat'] as const).map(mode=><button key={mode} className="small-action" disabled={mode==='paste'&&!rangeClipboard.length} onClick={()=>rangeOperation(mode)}>{'Range '+mode}</button>)}</div></details>
              <small>Seek to a pose key to change its outgoing easing or move it to an unoccupied frame. Root and target axes share their channel easing.</small>
            </div>
            {audioDataUrl&&<div className="audio-track"><div className="selection-actions"><strong>Audio · {audioName}</strong><label>Offset (frames) <input aria-label="Audio offset frames" type="number" value={audioOffsetFrames} onChange={event=>setAudioOffsetFrames(Math.max(-9999,Math.min(9999,Math.round(Number(event.target.value)||0))))}/></label><button className="small-action" onClick={()=>setAudioMarkers(items=>[...items.filter(m=>m.frame!==currentFrame),{frame:currentFrame,label:'Sync '+currentFrame}].sort((a,b)=>a.frame-b.frame))}>+ Sync marker</button><button className="small-action" onClick={()=>{setAudioDataUrl(undefined);setAudioName(undefined);setAudioMarkers([]);setAudioOffsetFrames(0);}}>Remove audio</button></div>
              <div role="group" aria-label="Audio waveform and sync markers" style={{position:'relative',height:48,background:'#18202c',cursor:'crosshair'}} onClick={event=>{const rect=event.currentTarget.getBoundingClientRect();seekFrame(timelineFrameAt(event.clientX,rect.left,rect.width,animationDocument?.durationFrames??72));}}>
                <svg viewBox="0 0 256 40" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">{waveform.map((peak,i)=><line key={i} x1={i} x2={i} y1={20-peak*18} y2={20+peak*18} stroke="#00c9df" strokeWidth="0.8"/>)}</svg>
                {audioMarkers.map(marker=><span key={marker.frame} title={marker.label} style={{position:'absolute',left:(marker.frame/Math.max(1,(animationDocument?.durationFrames??72)-1)*100)+'%',top:0,color:'#ffb800'}}>▼</span>)}
              </div><div className="selection-actions">{audioMarkers.map(marker=><button key={marker.frame} className="small-action" onClick={()=>seekFrame(marker.frame)}>{marker.label}</button>)}<small>{audioDuration.toFixed(2)}s</small></div></div>}
            <div className="timeline-foot"><label>Marker name <input aria-label="Scene marker name" value={markerLabel} onChange={e=>setMarkerLabel(e.target.value)}/></label><button className="small-action" onClick={()=>setSceneMarkers(items=>[...items.filter(m=>m.frame!==currentFrame),{frame:currentFrame,label:markerLabel.trim()||'Marker'}].sort((a,b)=>a.frame-b.frame))}>Add scene marker</button>{sceneMarkers.map(m=><span key={m.frame}><button className="small-action" onClick={()=>seekFrame(m.frame)}>{m.label} · {m.frame}</button><button aria-label={'Remove marker '+m.label} onClick={()=>setSceneMarkers(items=>items.filter(x=>x.frame!==m.frame))}>×</button></span>)}{animationDocument&&<><label><input type="checkbox" checked={animationDocument.loop.enabled} onChange={event=>{const enabled=event.target.checked;setAnimationDocument(doc=>doc?{...doc,loop:{...doc.loop,enabled}}:doc);}}/> Loop</label><button className="small-action" onClick={()=>setAnimationDocument(doc=>doc?{...doc,loop:{...doc.loop,start:Math.min(currentFrame,doc.loop.end)}}:doc)}>Set work start</button><button className="small-action" onClick={()=>setAnimationDocument(doc=>doc?{...doc,loop:{...doc.loop,end:Math.max(currentFrame,doc.loop.start)}}:doc)}>Set work end</button><span>Work area {animationDocument.loop.start}–{animationDocument.loop.end}</span></>}<label>Duration <input type="number" min="1" max="9999" value={animationDocument?.durationFrames??72} onChange={event=>changeDuration(Number(event.target.value))}/> frames</label><label>FPS <input type="number" min="1" max="120" value={animationDocument?.fps??24} onChange={event=>setAnimationDocument(current=>current?{...current,fps:Math.max(1,Math.min(120,Math.floor(Number(event.target.value)||24)))}:current)}/></label></div>
          </div>
        </section>

        <aside id="studio-inspector" className={mobileInspector?"inspector mobile-open":"inspector"}>
          <div className="panel-resize inspector-resize" role="separator" aria-label="Resize inspector" aria-orientation="vertical" onPointerDown={e=>resizePanel(e,"inspector")}/><div className="panel-heading"><div><span className="eyebrow">CRAFT MOTION</span><h2>Properties</h2></div><button className="mobile-inspector-close small-action" onClick={()=>setMobileInspector(false)} aria-label="Close inspector">Close</button><Activity size={18}/></div>
          <div className="selection-actions" role="tablist" aria-label="Properties context">{(['Tool','Object','Frame','Document'] as const).map(tab=><button key={tab} role="tab" aria-selected={propertyTab===tab} className={propertyTab===tab?'small-action active':'small-action'} onClick={()=>setPropertyTab(tab)}>{tab}</button>)}</div>
          {propertyTab==='Document'&&<>          <div className="inspector-section"><div className="section-title">STUDIO CHANNELS</div><label>Effect <select aria-label="Artwork effect" value={effectAt.mode} onChange={e=>editStudioEffect({mode:e.target.value as NonNullable<SceneChunk['effectMode']>})}>{(['none','glow','shadow','soft','mono','neon'] as const).map(mode=><option key={mode} value={mode}>{mode}</option>)}</select></label><label>Effect strength <input aria-label="Effect strength" type="range" min="0" max="1" step="0.05" value={effectAt.amount} onChange={e=>editStudioEffect({amount:Number(e.target.value)})}/></label><div className="selection-actions"><button className="small-action" onClick={keyEffectStudio}>Key effect</button><button className="small-action" onClick={keyMeshStudio}>Key mesh handles</button><button className="small-action" onClick={()=>setStudioKeys(keys=>keys.filter(k=>k.frame!==currentFrame))}>Delete studio keys at frame</button></div><small>{studioKeys.length} studio key frames</small></div><div className="inspector-section"><div className="section-title">SCENE CAMERA</div>
            <p className="panel-note">Camera keys frame the scene independently of viewport zoom. Preview to see the camera move.</p>
            {([['x','Centre X',0,1,0.01],['y','Centre Y',0,1,0.01],['zoom','Zoom',0.25,4,0.05],['rotation','Rotation °',-180,180,1]] as const).map(([field,label,min,max,step])=><label className="pivot-control" key={field}>{label} <input aria-label={'Camera '+label} type="range" min={min} max={max} step={step} value={cameraAt(currentFrame)[field]} onChange={event=>editCamera({[field]:Number(event.target.value)})}/></label>)}
            <div className="selection-actions"><button className="small-action" onClick={()=>editCamera({})}>Key camera</button><button className="small-action" disabled={cameraKeys.length<2||!cameraKeys.some(k=>k.frame===currentFrame)} onClick={()=>setCameraKeys(keys=>keys.filter(k=>k.frame!==currentFrame))}>Delete key</button><button className="small-action" onClick={()=>setSafeZones(v=>!v)}>{safeZones?'Hide':'Show'} guides</button></div>
            <small>{cameraKeys.length} camera keys</small></div>          {rig.bones.length===0&&<div className="inspector-section"><div className="section-title">DOCUMENT PROPERTIES</div><p className="panel-note">This is a blank artwork-first document. No rig is attached; drawing and timeline work without one.</p><div className="property"><span>Stage</span><strong>{documentWidth} × {documentHeight} px</strong></div><div className="property"><span>Frame</span><strong>{currentFrame+1} / {animationDocument?.durationFrames??72}</strong></div><button className="small-action" onClick={()=>{setActiveTool('bone');setRigMode('setup');}}>＋ Add a rig when needed</button></div>}</>}
          {propertyTab==='Tool'&&<>{(['select','node','rig-select','pose'] as const).some(t=>t===activeTool)&&!selectedStrokeIndices.length&&!selectedNode&&(activeTool!=='rig-select'&&activeTool!=='pose'||!selectedCustomBone)&&<div className="inspector-section"><div className="section-title">DOCUMENT PROPERTIES</div><p className="panel-note">Nothing selected. Select artwork or a bone with the corresponding tool.</p><div className="property"><span>Stage</span><strong>{documentWidth} × {documentHeight} px</strong></div><div className="property"><span>Frame</span><strong>{currentFrame+1} / {animationDocument?.durationFrames??72}</strong></div><button className="small-action" onClick={()=>setPropertyTab('Document')}>Document settings</button></div>}{(['rig-select','pose','bone','mesh','weight'] as const).some(tool=>tool===activeTool)&&(activeTool!=='rig-select'||!!selectedCustomBone)&&<>          {rig.bones.length>0&&<div className="inspector-section"><div className="section-title">SELECTED RIG <span className="status-tag">ACTIVE</span></div><div className="rig-card"><div className="rig-thumb"><span/><span/></div><div><strong>{rig.name}</strong><small>{rig.bones.length} bones · full-body IK + FK</small></div></div></div>}
          {rig.bones.length>0&&<div className="inspector-section"><div className="section-title">BONE HIERARCHY <span>{rig.bones.length} BONES</span></div>
          <div className="selection-actions" aria-label="Rig transform tools">{(['select','translate','rotate','scale'] as const).map(mode=><button key={mode} title={{select:'Select bones; drag base or tip to edit joints',translate:'Move selected bones and their descendants',rotate:'Rotate selected branches around the active bone base',scale:'Scale selected branches around the active bone base'}[mode]} className={rigTransform===mode?'small-action active':'small-action'} aria-pressed={rigTransform===mode} onClick={()=>{setRigTransform(mode);setActiveTool('rig-select');setPlaying(false);}}>{mode[0].toUpperCase()+mode.slice(1)} bones</button>)}</div><div className="bone-row"><span className="bone-icon cyan"/> <span>Upper arm</span><small>IK ROOT</small></div><div className="bone-row child"><span className="bone-icon amber"/> <span>Forearm</span><small>IK CHILD</small></div><div className="bone-row"><span className="bone-icon cyan"/> <span>Left arm</span><small>FK CHAIN</small></div><div className="bone-row"><span className="bone-icon cyan"/> <span>Left / right legs</span><small>FK CHAINS</small></div>{rig.bones.filter(bone=>bone.start&&bone.end).map(bone=><div className="bone-row" key={bone.id}><button className="layer-select" onClick={e=>{const next=e.shiftKey?(selectedBoneIds.includes(bone.id)?selectedBoneIds.filter(id=>id!==bone.id):[...selectedBoneIds,bone.id]):[bone.id];setSelectedBoneIds(next);setSelectedBoneId(next[next.length-1]??null);}}>{bone.name}</button><small>{bone.parentId?'CHILD':'ROOT'}</small></div>)}<button className="small-action" onClick={()=>{setActiveTool('bone');setBoneDraftStart(null);setBoneDraftEnd(null);}}>＋ Add custom bone</button></div>}
          {rig.bones.length>0&&<div className="inspector-section"><div className="section-title">ARTWORK BINDING <span>{customRigBinding?'BOUND':'UNBOUND'}</span></div><p className="panel-note">Automatically weight drawing strokes to the nearest four custom bones. You can pose the skeleton to deform your artwork.</p><button className="small-action" disabled={!rig.bones.some(bone=>bone.start&&bone.end)} onClick={()=>setCustomRigBinding(true)}>Bind drawings to custom rig</button>{customRigBinding&&<button className="small-action" onClick={()=>setCustomRigBinding(false)}>Unbind drawings</button>}</div>}
          {selectedCustomBone&&<div className="inspector-section custom-bone-editor"><div className="selection-actions"><button className="small-action" onClick={mirrorSelectedBone}>Mirror branch</button><button className="small-action" onClick={()=>setBoneConstraint(selectedCustomBone.id,selectedCustomBone.constraint?undefined:{min:-Math.PI/2,max:Math.PI/2})}>{selectedCustomBone.constraint?'Disable limits':'Enable limits'}</button></div>{selectedCustomBone.constraint&&<div className="selection-actions"><label>Min ° <input type="number" min="-180" max={Math.round(selectedCustomBone.constraint.max*180/Math.PI)} value={Math.round(selectedCustomBone.constraint.min*180/Math.PI)} onChange={event=>setBoneConstraint(selectedCustomBone.id,{min:Math.max(-Math.PI,Math.min(selectedCustomBone.constraint!.max,Number(event.target.value)*Math.PI/180)),max:selectedCustomBone.constraint!.max})}/></label><label>Max ° <input type="number" min={Math.round(selectedCustomBone.constraint.min*180/Math.PI)} max="180" value={Math.round(selectedCustomBone.constraint.max*180/Math.PI)} onChange={event=>setBoneConstraint(selectedCustomBone.id,{min:selectedCustomBone.constraint!.min,max:Math.min(Math.PI,Math.max(selectedCustomBone.constraint!.min,Number(event.target.value)*Math.PI/180))})}/></label></div>}<label><input aria-label="Inherit parent rotation" type="checkbox" checked={selectedCustomBone.inheritRotation!==false} onChange={e=>setRig(r=>({...r,bones:r.bones.map(b=>b.id===selectedCustomBone.id?{...b,inheritRotation:e.target.checked}:b)}))}/> Inherit parent rotation</label><label>Stretch <input aria-label="Bone stretch" type="number" min=".1" max="3" step=".1" value={selectedCustomBone.stretch??1} onChange={e=>setRig(r=>({...r,bones:r.bones.map(b=>b.id===selectedCustomBone.id?{...b,stretch:clamp(Number(e.target.value),.1,3)}:b)}))}/></label><button className="small-action" onClick={()=>setRig(r=>({...r,bones:r.bones.map(b=>b.id===selectedCustomBone.id?{...b,pinTarget:b.pinTarget?undefined:{...(b.end??{x:.5,y:.5})}}:b)}))}>{selectedCustomBone.pinTarget?'Unpin bone target':'Pin bone target'}</button>{selectedCustomBone.pinTarget&&<div className="selection-actions">{(['x','y'] as const).map(axis=><label key={axis}>Target {axis} <input aria-label={'Bone target '+axis} type="number" min="0" max="1" step=".01" value={selectedCustomBone.pinTarget![axis]} onChange={e=>setRig(r=>({...r,bones:r.bones.map(b=>b.id===selectedCustomBone.id?{...b,pinTarget:{...b.pinTarget!,[axis]:clamp(Number(e.target.value),0,1)}}:b)}))}/></label>)}</div>}<div className="section-title">SELECTED BONE <span>{Math.max(1,selectedBoneIds.length)} SELECTED</span></div><label className="pivot-control">Bone colour <input aria-label="Bone colour" type="color" value={selectedCustomBone.color??"#00e5ff"} onChange={e=>setRig(r=>({...r,bones:r.bones.map(b=>b.id===selectedCustomBone.id?{...b,color:e.target.value}:b)}))}/></label><div className="selection-actions"><button className="small-action" onClick={duplicateSelectedBone}>Duplicate branch</button><select aria-label="Bone delete policy" value={boneDeletePolicy} onChange={e=>setBoneDeletePolicy(e.target.value as typeof boneDeletePolicy)}><option value="detach">Detach children</option><option value="reparent">Reparent children</option><option value="descendants">Delete descendants</option></select><button className="small-action delete-project" onClick={deleteSelectedBone}>Delete bone</button></div>
          <div className="selection-actions">{(['locked','visible'] as const).map(flag=><label key={flag}><input type="checkbox" checked={flag==='locked'?!!selectedCustomBone.locked:selectedCustomBone.visible!==false} onChange={e=>setRig(r=>({...r,bones:r.bones.map(b=>b.id===selectedCustomBone.id?{...b,[flag]:e.target.checked}:b)}))}/> {flag==='locked'?'Lock bone':'Show bone'}</label>)}</div>
          {selectedCustomBone.end&&<div className="selection-actions">{(['x','y'] as const).map(axis=><label key={axis}>Tip {axis} <input aria-label={'Bone tip '+axis} type="number" min="0" max="1" step="0.01" disabled={selectedCustomBone.locked} value={selectedCustomBone.end![axis]} onChange={e=>{const value=clamp(Number(e.target.value),0,1);setRig(r=>({...r,bones:moveRigJoint(r.bones,selectedCustomBone.id,'end',{...selectedCustomBone.end!,[axis]:value})}));}}/></label>)}</div>}{selectedCustomBone.start&&<div className="selection-actions">{(['x','y'] as const).map(axis=><label key={axis}>Pivot {axis} <input aria-label={'Bone pivot '+axis} type="number" min="0" max="1" step="0.01" disabled={selectedCustomBone.locked} value={selectedCustomBone.start![axis]} onChange={e=>{const value=clamp(Number(e.target.value),0,1);setRig(r=>({...r,bones:translateRigBranches(r.bones,[selectedCustomBone.id],{x:axis==='x'?value-selectedCustomBone.start!.x:0,y:axis==='y'?value-selectedCustomBone.start!.y:0})}));}}/></label>)}</div>}<button className="small-action" onClick={solveSelectedBoneChain}>Solve chain to IK target</button><label className="pivot-control">Name <input aria-label="Custom bone name" value={selectedCustomBone.name} onChange={event=>setRig(current=>({...current,bones:current.bones.map(bone=>bone.id===selectedCustomBone.id?{...bone,name:event.target.value}:bone)}))}/></label><label className="pivot-control">Rotation · {Math.round(selectedCustomBone.angle*180/Math.PI)}° <input className="bone-slider" aria-label="Custom bone rotation" type="range" min="-3.14159" max="3.14159" step="0.02" value={selectedCustomBone.angle} onChange={event=>setRig(current=>({...current,bones:current.bones.map(bone=>bone.id===selectedCustomBone.id?{...bone,angle:clamp(Number(event.target.value),bone.constraint?.min??-Math.PI,bone.constraint?.max??Math.PI)}:bone)}))}/></label><div className="selection-actions">{(['x','y'] as const).map(axis=><label key={axis}>Pose offset {axis} <input aria-label={'Bone pose offset '+axis} type="number" step=".01" disabled={selectedCustomBone.locked} value={selectedCustomBone.poseOffset?.[axis]??0} onChange={e=>{const value=Number(e.target.value);if(Number.isFinite(value))setRig(r=>({...r,bones:r.bones.map(b=>b.id===selectedCustomBone.id?{...b,poseOffset:{...(b.poseOffset??{x:0,y:0}),[axis]:value}}:b)}));}}/></label>)}</div><label className="pivot-control">Binding strength <input aria-label="Bone binding strength" type="range" min="0.01" max="2" step="0.01" value={selectedCustomBone.strength??1} onChange={e=>setRig(r=>({...r,bones:r.bones.map(b=>b.id===selectedCustomBone.id?{...b,strength:Number(e.target.value)}:b)}))}/></label><label className="pivot-control">Length <input className="bone-slider" aria-label="Custom bone length" type="range" min="0.02" max="0.8" step="0.005" value={selectedCustomBone.length} onChange={event=>setRig(current=>({...current,bones:current.bones.map(bone=>bone.id===selectedCustomBone.id?{...bone,length:Number(event.target.value)}:bone)}))}/></label><label className="pivot-control">Parent <select aria-label="Custom bone parent" value={selectedCustomBone.parentId??''} onChange={event=>setRig(current=>({...current,bones:current.bones.map(bone=>bone.id===selectedCustomBone.id?{...bone,parentId:event.target.value||null,parentJoint:'end'}:bone)}))}><option value="">Root bone</option>{rig.bones.filter(bone=>bone.start&&bone.end&&bone.id!==selectedCustomBone.id&&!isCustomDescendant(rig.bones,bone.id,selectedCustomBone.id)).map(bone=><option key={bone.id} value={bone.id}>{bone.name}</option>)}</select></label>{selectedCustomBone.parentId&&<label className="pivot-control">Attach to <select aria-label="Custom bone parent joint" value={selectedCustomBone.parentJoint??'end'} onChange={event=>setRig(current=>({...current,bones:current.bones.map(bone=>bone.id===selectedCustomBone.id?{...bone,parentJoint:event.target.value as 'start'|'end'}:bone)}))}><option value="start">Parent base</option><option value="end">Parent tip</option></select></label>}</div>}
          </>}{(['select','marquee','lasso','node','cut','fill','eyedropper'] as const).some(tool=>tool===activeTool)&&(selectedStrokeIndices.length>0||!!selectedNode||activeTool==='fill'||activeTool==='eyedropper')&&<div className="inspector-section selection-tools"><div className="section-title">VECTOR SELECTION <span>{selectedStrokeIndices.length} SELECTED</span></div>
          <label className="pivot-control"><input type="checkbox" checked={snapSelection} onChange={e=>setSnapSelection(e.target.checked)}/> Snap movement to 5% grid</label>
          {selectedBounds&&<div className="selection-actions">{(['left','top','width','height'] as const).map(field=><label key={field}>{field} <input aria-label={'Selection '+field} type="number" step="0.01" key={field+':'+selectedBounds[field]} defaultValue={Number(selectedBounds[field].toFixed(3))} onBlur={e=>editSelectionBounds(field,Number(e.target.value))}/></label>)}</div>}<div className="selection-actions"><button className="small-action" disabled={!selectedStrokeIndices.length} onClick={()=>transformSelectedStrokes('rotate-left')}>↶ 15°</button><button className="small-action" disabled={!selectedStrokeIndices.length} onClick={()=>transformSelectedStrokes('rotate-right')}>↷ 15°</button><button className="small-action" disabled={!selectedStrokeIndices.length} onClick={()=>transformSelectedStrokes('scale-down')}>− Scale</button><button className="small-action" disabled={!selectedStrokeIndices.length} onClick={()=>transformSelectedStrokes('scale-up')}>+ Scale</button><button className="small-action" disabled={!selectedStrokeIndices.length} onClick={skewSelectedStrokes}>Skew</button><button className="small-action" disabled={selectedStrokeIndices.length<2} onClick={alignSelectedStrokes}>Align left</button><button className="small-action" disabled={!selectedStrokeIndices.length} onClick={()=>trimSelectedStrokes('start')}>Trim start 10%</button><button className="small-action" disabled={!selectedStrokeIndices.length} onClick={()=>trimSelectedStrokes('end')}>Trim end 10%</button><button className="small-action" disabled={selectedStrokeIndices.length!==2} onClick={joinSelectedStrokes}>Join endpoints</button><button className="small-action delete-project" disabled={!selectedStrokeIndices.length} onClick={deleteSelectedStrokes}>Delete</button></div></div>}
          {activeTool==='node'&&selectedNode&&<div className="inspector-section"><div className="section-title">BEZIER NODE <span>CURVE HANDLES</span></div><div className="selection-actions"><button className="small-action" onClick={()=>{const selected=selectedNode;setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);setStrokes(items=>items.map((stroke,index)=>index===selected.strokeIndex?{...stroke,points:setSmoothNodeHandles(stroke.points,selected.pointIndex)}:stroke));}}>Smooth handles</button><button className="small-action" onClick={()=>{const selected=selectedNode;setStrokeUndo(items=>[...items,strokes]);setStrokeRedo([]);setStrokes(items=>items.map((stroke,index)=>index===selected.strokeIndex?{...stroke,points:clearNodeHandles(stroke.points,selected.pointIndex)}:stroke));}}>Clear handles</button></div><div className="selection-actions">
              {(['x','y'] as const).map(axis=><label key={axis}>Node {axis}<input type="number" step="0.001" key={selectedNode.strokeIndex+':'+selectedNode.pointIndex+':'+strokes[selectedNode.strokeIndex]?.points[selectedNode.pointIndex]?.[axis]} defaultValue={strokes[selectedNode.strokeIndex]?.points[selectedNode.pointIndex]?.[axis]??0} onBlur={event=>{const n=Number(event.target.value),sel=selectedNode;if(!Number.isFinite(n))return;setStrokeUndo(v=>[...v,strokes]);setStrokeRedo([]);setStrokes(v=>v.map((st,i)=>i===sel.strokeIndex?{...st,points:moveStrokeNode(st.points,sel.pointIndex,{...st.points[sel.pointIndex],[axis]:n})}:st));}}/></label>)}
              <button className="small-action" onClick={()=>{const sel=selectedNode;const st=strokes[sel.strokeIndex];if(!st||st.points.length<=2)return;setStrokeUndo(v=>[...v,strokes]);setStrokeRedo([]);setStrokes(v=>v.map((item,i)=>i===sel.strokeIndex?{...item,points:deleteStrokeNode(item.points,sel.pointIndex)}:item));setSelectedNode(null);}}>Delete node</button>
              </div><span className="mini-range-label">Drag the cyan control points to reshape the curve.</span></div>}
          {(activeTool==='mesh'||activeTool==='weight')&&<div className="inspector-section weight-tools"><div className="section-title">SKIN WEIGHTS</div><label>Deformation mode <select aria-label="Deformation mode" value={activeWeightMesh?.deformation?.mode??'bone'} disabled={!activeWeightMesh} onChange={e=>updateActiveMesh(mesh=>({...mesh,deformation:{mode:e.target.value as 'bone'|'curve'|'envelope'|'freeform',amount:mesh.deformation?.amount??1,radius:mesh.deformation?.radius??0.2}}))}>{['bone','curve','envelope','freeform'].map(mode=><option key={mode} value={mode}>{mode}</option>)}</select></label>
              {activeWeightMesh?.deformation&&activeWeightMesh.deformation.mode!=='bone'&&<><label>Strength <input aria-label="Deformation strength" type="number" min="-2" max="2" step=".1" value={activeWeightMesh.deformation.amount} onChange={e=>updateActiveMesh(mesh=>({...mesh,deformation:{...mesh.deformation!,amount:clamp(Number(e.target.value),-2,2)}}))}/></label>{activeWeightMesh.deformation.mode!=='freeform'&&<label>Influence radius <input aria-label="Deformation radius" type="number" min=".001" max="2" step=".01" value={activeWeightMesh.deformation.radius} onChange={e=>updateActiveMesh(mesh=>({...mesh,deformation:{...mesh.deformation!,radius:clamp(Number(e.target.value),.001,2)}}))}/></label>}</>}
              <label>Joint falloff <select aria-label="Joint falloff" value={weightFalloff} onChange={e=>setWeightFalloff(e.target.value as typeof weightFalloff)}><option value="linear">Linear</option><option value="smooth">Smooth</option><option value="constant">Constant</option></select></label><div className="selection-actions"><label>Binding mode <select aria-label="Binding mode" value={bindingMode} onChange={e=>setBindingMode(e.target.value as 'mesh'|'rigid')}><option value="mesh">Weighted mesh</option><option value="rigid">Rigid layer</option></select></label><button className="small-action" disabled={!activeWeightMesh} onClick={captureActiveBindPose}>Capture bind pose</button><button className="small-action" disabled={!activeWeightMesh?.bindAngles} onClick={resetActiveBindPose}>Reset to bind pose</button><label>Resolution <input aria-label="Mesh resolution" type="number" min="2" max="16" value={meshResolution} onChange={e=>setMeshResolution(clamp(Number(e.target.value)||3,2,16))}/></label><select aria-label="Mesh element mode" value={meshElement} onChange={e=>setMeshElement(e.target.value as typeof meshElement)}><option value="vertex">Vertex</option><option value="edge">Edge</option><option value="face">Face</option></select><button className="small-action" disabled={!activeWeightMesh} onClick={unbindActiveMesh}>Unbind mesh</button><button className="small-action" onClick={bindActiveLayerMesh}>Bind artwork mesh</button><button className="small-action" onClick={refineActiveMesh} disabled={!animationDocument?.layers.some(layer=>layer.id===activeLayerId&&!isLayerLocked(layer.id)&&!!layer.cels.find(cel=>cel.id===exposureAtFrame(layer,currentFrame)?.sourceCelId)?.meshes.length)}>Refine mesh</button><select aria-label="Weight paint bone" value={selectedBoneId??''} onChange={event=>setSelectedBoneId(event.target.value||null)}><option value="">Select bone</option>{rig.bones.filter(bone=>bone.start&&bone.end).map(bone=><option key={bone.id} value={bone.id}>{bone.name}</option>)}</select></div><div className="selection-actions"><label className="mini-range-label">Brush radius · {weightRadius}px <input aria-label="Weight brush radius" className="mini-range" type="range" min="8" max="160" step="2" value={weightRadius} onChange={event=>setWeightRadius(Number(event.target.value))}/></label><label className="mini-range-label">Amount <input className="mini-range" type="range" min="0.05" max="1" step="0.05" value={weightAmount} onChange={event=>setWeightAmount(Number(event.target.value))}/></label><select aria-label="Weight paint mode" value={weightMode} onChange={event=>setWeightMode(event.target.value as 'add'|'subtract')}><option value="add">Add weight</option><option value="subtract">Subtract</option></select><label>Vertex <select aria-label="Inspect mesh vertex" value={selectedMeshVertex??''} onChange={e=>setSelectedMeshVertex(e.target.value===''?null:Number(e.target.value))}><option value="">Select vertex</option>{activeWeightMesh?.vertices.map((_,i)=><option key={i} value={i}>Vertex {i}</option>)}</select></label><label>Max influences <input aria-label="Maximum bone influences" type="number" min="1" max="16" value={maxBoneInfluences} onChange={e=>setMaxBoneInfluences(clamp(Math.round(Number(e.target.value)||1),1,16))}/></label><span className="mini-range-label">{selectedMeshVertex===null?'No vertex':'Vertex '+selectedMeshVertex}</span>{selectedVertex&&activeWeightMesh?.deformation?.mode==='freeform'&&<>{(['x','y'] as const).map(axis=><label key={axis}>Freeform {axis} <input aria-label={'Freeform '+axis} type="number" step=".01" value={selectedVertex.freeOffset?.[axis]??0} onChange={e=>updateActiveMesh(mesh=>({...mesh,vertices:mesh.vertices.map((v,i)=>i===selectedMeshVertex&&!v.pinned?{...v,freeOffset:{x:v.freeOffset?.x??0,y:v.freeOffset?.y??0,[axis]:Number(e.target.value)}}:v)}))}/></label>)}</>}
              {selectedVertex&&<><button className="small-action" onClick={()=>updateActiveMesh((mesh,bones)=>smoothMeshVertex(mesh,selectedMeshVertex!,bones,maxBoneInfluences))}>Smooth weights</button>{selectedBoneId&&<><button className="small-action" onClick={()=>editSelectedMeshVertex({lockedInfluences:selectedVertex.lockedInfluences?.includes(selectedBoneId)?selectedVertex.lockedInfluences.filter(id=>id!==selectedBoneId):[...(selectedVertex.lockedInfluences??[]),selectedBoneId]})}>{selectedVertex.lockedInfluences?.includes(selectedBoneId)?'Unlock influence':'Lock influence'}</button><button className="small-action" onClick={()=>updateActiveMesh((mesh,bones)=>({...mesh,vertices:mesh.vertices.map((v,i)=>i!==selectedMeshVertex?v:mirrorVertexInfluences(v,Object.fromEntries(bones.flatMap(b=>{const opposite=b.name.startsWith('Left ')?b.name.replace('Left ','Right '):b.name.startsWith('Right ')?b.name.replace('Right ','Left '):'';const match=bones.find(x=>x.name===opposite);return match?[[b.id,match.id]]:[];})),bones))}))}>Mirror weights</button></>}<div aria-label="Selected vertex influences">{selectedVertex.influences.map(influence=><div key={influence.boneId}>{bonesFromDocument(animationDocument!).find(b=>b.id===influence.boneId)?.name??influence.boneId}: {(influence.weight*100).toFixed(1)}%</div>)}<small>Total: {(selectedVertex.influences.reduce((sum,i)=>sum+i.weight,0)*100).toFixed(1)}%</small></div><button className="small-action" onClick={()=>editSelectedMeshVertex({pinned:!selectedVertex.pinned})}>{selectedVertex.pinned?'Unpin vertex':'Pin vertex'}</button>{selectedBoneId&&<><button className="small-action" onClick={()=>editSelectedMeshVertex({corrective:{boneId:selectedBoneId,offset:{x:0,y:-0.02},angle:Math.PI/2}})}>Add corrective</button><label>Corrective shape <select aria-label="Corrective shape" value="" onChange={e=>applyCorrectiveShape(e.target.value)}><option value="">Choose preset</option>{['Shoulder','Elbow','Wrist','Hip','Knee','Face'].map(name=><option key={name} value={name}>{name}</option>)}</select></label></>}{selectedVertex.corrective&&<><label>Corrective X <input aria-label="Corrective X" type="number" step="0.01" value={selectedVertex.corrective.offset.x} onChange={e=>editSelectedMeshVertex({corrective:{...selectedVertex.corrective!,offset:{...selectedVertex.corrective!.offset,x:Number(e.target.value)}}})}/></label><label>Corrective Y <input aria-label="Corrective Y" type="number" step="0.01" value={selectedVertex.corrective.offset.y} onChange={e=>editSelectedMeshVertex({corrective:{...selectedVertex.corrective!,offset:{...selectedVertex.corrective!.offset,y:Number(e.target.value)}}})}/></label><label>Driver angle ° <input aria-label="Corrective driver angle" type="number" min="-180" max="180" value={Math.round(selectedVertex.corrective.angle*180/Math.PI)} onChange={e=>{const degrees=Number(e.target.value);if(degrees&&Math.abs(degrees)<=180)editSelectedMeshVertex({corrective:{...selectedVertex.corrective!,angle:degrees*Math.PI/180}});}}/></label><button className="small-action" onClick={()=>editSelectedMeshVertex({corrective:undefined})}>Remove corrective</button></>}</>}</div></div>}
          {(activeTool==='pose'||activeTool==='rig-select')&&rig.bones.length>0&&<div className="inspector-section"><div className="section-title">FK LIMB POSE <span>{rig.bones.length} BONES</span></div>{[['left-upper','Left upper arm'],['left-fore','Left forearm'],['left-thigh','Left thigh'],['left-shin','Left shin'],['right-thigh','Right thigh'],['right-shin','Right shin']].map(([id,label])=>{const bone=rig.bones.find(item=>item.id===id);return bone?<div className="property fk-property" key={id}><span>{label} · {Math.round(bone.angle*180/Math.PI)}° · {bone.length.toFixed(2)}L</span><input className="bone-slider" aria-label={`${label} angle`} type="range" min="-3.14" max="3.14" step="0.03" value={bone.angle} onChange={event=>setRig(current=>({...current,bones:current.bones.map(item=>item.id===id?{...item,angle:Number(event.target.value)}:item)}))}/><input className="bone-slider length-slider" aria-label={`${label} length`} type="range" min="0.06" max="0.42" step="0.01" value={bone.length} onChange={event=>setRig(current=>({...current,bones:current.bones.map(item=>item.id===id?{...item,length:Number(event.target.value)}:item)}))}/><label className="pivot-control">Pivot X <input aria-label={`${label} pivot x`} type="range" min="-0.15" max="0.15" step="0.01" value={bone.pivot?.x??0} onChange={event=>setRig(current=>({...current,bones:current.bones.map(item=>item.id===id?{...item,pivot:{...(item.pivot??{x:0,y:0}),x:Number(event.target.value)}}:item)}))}/></label><label className="pivot-control">Y <input aria-label={`${label} pivot y`} type="range" min="-0.15" max="0.15" step="0.01" value={bone.pivot?.y??0} onChange={event=>setRig(current=>({...current,bones:current.bones.map(item=>item.id===id?{...item,pivot:{...(item.pivot??{x:0,y:0}),y:Number(event.target.value)}}:item)}))}/></label><label className="channel-ease">Curve <select aria-label={`${label} easing`} value={keyframes.find(key=>key.frame===currentFrame)?.channelEasing?.[id]??keyframes.find(key=>key.frame===currentFrame)?.easing??'linear'} onChange={event=>setKeyframes(items=>items.map(key=>key.frame===currentFrame?{...key,channelEasing:{...key.channelEasing,[id]:event.target.value as MotionKeyframe['easing']}}:key))}><option value="hold">Hold / stepped</option><option value="linear">Linear</option><option value="ease-in">Ease in</option><option value="ease-out">Ease out</option><option value="ease-in-out">Ease in/out</option></select></label></div>:null})}</div>}{(activeTool==='pose'||activeTool==='rig-select')&&rig.bones.length>=2&&<div className="inspector-section"><div className="section-title">INVERSE KINEMATICS <span className="status-tag">ON</span></div><div className="property"><span>Solver</span><strong>Analytical · 2 Bone</strong></div><div className="property"><span>Upper length</span><strong>{rig.bones[0].length.toFixed(2)}</strong></div><input className="bone-slider" aria-label="Upper arm length" type="range" min="0.08" max="0.36" step="0.01" value={rig.bones[0].length} onChange={event=>setRig(current=>({...current,bones:current.bones.map((bone,index)=>index===0?{...bone,length:Number(event.target.value)}:bone)}))}/><div className="property"><span>Forearm length</span><strong>{rig.bones[1].length.toFixed(2)}</strong></div><input className="bone-slider" aria-label="Forearm length" type="range" min="0.08" max="0.36" step="0.01" value={rig.bones[1].length} onChange={event=>setRig(current=>({...current,bones:current.bones.map((bone,index)=>index===1?{...bone,length:Number(event.target.value)}:bone)}))}/><div className="property"><span>Bend direction</span><button className="small-action" onClick={()=>setRig(current=>({...current,bend:current.bend===-1?1:-1}))}>{rig.bend===-1?'Reverse':'Forward'}</button></div><div className="property"><span>Root pivot X / Y</span><strong>{rig.root.x.toFixed(2)} / {rig.root.y.toFixed(2)}</strong></div><div className="property"><span>Target X / Y</span><strong>{rig.target.x.toFixed(2)} / {rig.target.y.toFixed(2)}</strong></div></div>}<div className="inspector-section ai-card"><div className="ai-icon"><Sparkles size={16}/></div><div><strong>Craft AI</strong><p>AI tools will unlock after local studio foundations.</p><span>COMING IN PHASE 2</span></div></div></>}
          {propertyTab==='Object'&&<><div className="inspector-section"><button className="small-action" onClick={()=>setShowConnections(v=>!v)}>{showConnections?'Hide':'Show'} connection graph</button>{showConnections&&<div aria-label="Layer and rig connection graph" style={{display:'grid',gap:8}}>{(()=>{
  const layerNodes=(animationDocument?.layers??[]).map((l,i)=>({id:'layer:'+l.id,label:l.name,detail:l.type+' · '+(layers.find(x=>x.id===l.id)?.blendMode??l.blendMode),parent:l.parentId?'layer:'+l.parentId:null,x:12,y:12+i*54}));
  const boneNodes=rig.bones.filter(b=>b.start&&b.end).map((b,i)=>({id:'bone:'+b.id,label:b.name,detail:'Bone',parent:b.parentId?'bone:'+b.parentId:null,x:220,y:12+i*54}));
  const bindingEdges=(animationDocument?.layers??[]).flatMap(l=>{
    const ids=new Set(l.cels.flatMap(c=>c.meshes.flatMap(m=>[...(m.rigidBoneId?[m.rigidBoneId]:[]),...m.vertices.flatMap(v=>v.influences.filter(i=>i.weight>0).map(i=>i.boneId))])));
    const from=layerNodes.find(n=>n.id==='layer:'+l.id);
    return from?[...ids].flatMap(id=>{const to=boneNodes.find(n=>n.id==='bone:'+id);return to?[{from,to}]:[];}):[];
  });
  const nodes=[...layerNodes,...boneNodes];
  return <div aria-label="Compositing and rig topology" style={{overflowX:'auto'}}><svg role="img" aria-label="Layer, bone and artwork binding connections; editable controls follow" viewBox={'0 0 420 '+Math.max(54,layerNodes.length*54+12,boneNodes.length*54+12)} style={{width:'100%',minWidth:300,maxHeight:420}}>{nodes.map(n=>{const p=nodes.find(x=>x.id===n.parent);return p?<path key={'edge:'+n.id} d={'M '+(p.x+184)+' '+(p.y+20)+' H '+(p.x+196)+' V '+(n.y+20)+' H '+(n.x+184)} fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth="1.5"/>:null;})}{bindingEdges.map(({from,to})=><path key={'binding:'+from.id+':'+to.id} d={'M '+(from.x+184)+' '+(from.y+20)+' C 212 '+(from.y+20)+' 212 '+(to.y+20)+' '+to.x+' '+(to.y+20)} fill="none" stroke="currentColor" strokeDasharray="3 3" strokeOpacity=".65"/>)}{nodes.map(n=><g key={n.id}><rect x={n.x} y={n.y} width="184" height="40" rx="5" fill="none" stroke="currentColor"/><text x={n.x+7} y={n.y+15} fontSize="11" fill="currentColor">{n.label.slice(0,25)}</text><text x={n.x+7} y={n.y+30} fontSize="10" fill="currentColor">{n.detail}</text></g>)}</svg></div>;
})()}<strong>Layer connections</strong>{animationDocument?.layers.map(layer=><div key={layer.id} style={{border:'1px solid currentColor',padding:6,borderRadius:6}}><button className="small-action" onClick={()=>setActiveLayerId(layer.id)}>{layer.name}</button><label>Parent group <select aria-label={'Parent of '+layer.name} value={layer.parentId??''} onChange={e=>setLayerGroup(layer.id,e.target.value||null)}><option value="">Scene root</option>{animationDocument.layers.filter(l=>l.type==='group'&&l.id!==layer.id).map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label><label>Composite blend <select aria-label={'Graph blend of '+layer.name} value={layers.find(l=>l.id===layer.id)?.blendMode??'normal'} onChange={e=>updateLayer(layer.id,{blendMode:e.target.value as NonNullable<SceneLayer['blendMode']>})}>{['normal','multiply','screen','add','overlay'].map(mode=><option key={mode} value={mode}>{mode}</option>)}</select></label><label>Composite opacity <input aria-label={'Graph opacity of '+layer.name} type="range" min="0" max="1" step=".05" value={layers.find(l=>l.id===layer.id)?.opacity??layer.opacity} onChange={e=>updateLayer(layer.id,{opacity:Number(e.target.value)})}/></label><label>Layer effect <select aria-label={'Graph effect of '+layer.name} value={layers.find(l=>l.id===layer.id)?.layerEffect?.mode??'inherit'} onChange={e=>updateLayer(layer.id,{layerEffect:e.target.value==='inherit'?undefined:{mode:e.target.value as NonNullable<SceneLayer['layerEffect']>['mode'],amount:layers.find(l=>l.id===layer.id)?.layerEffect?.amount??1}})}><option value="inherit">Inherit scene</option>{(['none','glow','shadow','soft','mono','neon'] as const).map(mode=><option key={mode} value={mode}>{mode}</option>)}</select></label><label>Clip mask <input aria-label={'Graph mask of '+layer.name} type="checkbox" checked={!!layers.find(l=>l.id===layer.id)?.clipRect} onChange={e=>updateLayer(layer.id,{clipRect:e.target.checked?{x:.1,y:.1,width:.8,height:.8}:undefined})}/></label><small>{layer.cels.flatMap(c=>c.meshes).length} bound meshes</small></div>)}<strong>Rig connections</strong>{rig.bones.filter(b=>b.start&&b.end).map(b=><div key={b.id}><button className="small-action" onClick={()=>setSelectedBoneId(b.id)}>{b.name}</button> <label>Parent bone <select aria-label={'Parent of bone '+b.name} disabled={b.locked} value={b.parentId??''} onChange={e=>{const parentId=e.target.value||null;if(parentId===b.id||(parentId&&isCustomDescendant(rig.bones,parentId,b.id)))return;setRig(current=>({...current,bones:current.bones.map(bone=>bone.id===b.id?{...bone,parentId,parentJoint:parentId?(bone.parentJoint??'end'):undefined}:bone)}));}}><option value="">Rig root</option>{rig.bones.filter(p=>p.start&&p.end&&p.id!==b.id&&!isCustomDescendant(rig.bones,p.id,b.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{b.parentId&&<label>Parent joint <select aria-label={'Parent joint of '+b.name} disabled={b.locked} value={b.parentJoint??'end'} onChange={e=>{const parentJoint=e.target.value as 'start'|'end';setRig(current=>({...current,bones:current.bones.map(bone=>bone.id===b.id?{...bone,parentJoint}:bone)}));}}><option value="start">Base</option><option value="end">Tip</option></select></label>}</div>)}</div>}</div>          <div className="inspector-section layer-stack"><div className="section-title">LAYER STACK <span><button className="small-action" onClick={addLayer}>＋ Add</button><button className="small-action" onClick={addRasterLayer}>Paint layer</button><button className="small-action" onClick={duplicateActiveLayer} title="Duplicate active layer">Copy</button><button className="small-action" onClick={mergeActiveLayerDown} title="Merge adjacent plain vector layers across the timeline">Merge down</button><button className="small-action" onClick={createLayerGroup} title="Create layer group">Group</button></span></div>
            {layers.map(rawLayer=>{const layer=sampleLayer(studioKeys,currentFrame,rawLayer);return <div className={'layer-card '+(activeLayerId===layer.id?'selected':'')} key={layer.id}>
              <div className="layer-head"><label title="Include in multi-layer binding"><input aria-label={layer.name+' select for binding'} type="checkbox" checked={bindingLayers.includes(layer.id)} onChange={e=>setBindingLayers(ids=>e.target.checked?[...ids,layer.id]:ids.filter(id=>id!==layer.id))}/></label><button className="layer-select" onClick={()=>setActiveLayerId(layer.id)}>{layer.name}</button><label className="layer-visible"><input type="checkbox" checked={layer.visible} onChange={event=>updateLayer(layer.id,{visible:event.target.checked})}/> Show</label><button className="small-action" title="Move layer up" aria-label="Move layer up" onClick={()=>moveLayer(layer.id,-1)}>↑</button><button className="small-action" title="Move layer down" aria-label="Move layer down" onClick={()=>moveLayer(layer.id,1)}>↓</button><button className="small-action" aria-label={layer.locked?'Unlock layer':'Lock layer'} title={layer.locked?'Unlock layer':'Lock layer'} onClick={()=>updateLayer(layer.id,{locked:!layer.locked})}>{layer.locked?<Lock size={13}/>:<Unlock size={13}/>}</button><button className="small-action" disabled={layers.length<2} onClick={()=>removeLayer(layer.id)}>×</button></div>
              <div className="layer-edit"><input aria-label="Layer name" value={layer.name} onChange={event=>updateLayer(layer.id,{name:event.target.value})}/><label>Opacity <input aria-label={layer.name+' opacity'} type="range" min="0" max="1" step="0.05" value={layer.opacity} onChange={event=>updateLayer(layer.id,{opacity:Number(event.target.value)})}/></label><label>Blend <select aria-label={layer.name+' blend mode'} value={layer.blendMode??'normal'} onChange={event=>updateLayer(layer.id,{blendMode:event.target.value as NonNullable<SceneLayer['blendMode']>})}><option value="normal">Normal</option><option value="multiply">Multiply</option><option value="screen">Screen</option><option value="add">Add</option><option value="overlay">Overlay</option></select></label></div>
              <div className="layer-edit"><label>Layer effect <select aria-label={layer.name+' effect'} value={layer.layerEffect?.mode??'inherit'} onChange={e=>updateLayer(layer.id,{layerEffect:e.target.value==='inherit'?undefined:{mode:e.target.value as NonNullable<SceneLayer['layerEffect']>['mode'],amount:layer.layerEffect?.amount??1}})}><option value="inherit">Inherit scene</option>{(['none','glow','shadow','soft','mono','neon'] as const).map(mode=><option key={mode} value={mode}>{mode}</option>)}</select></label>{layer.layerEffect&&<label>Strength <input aria-label={layer.name+' effect strength'} type="range" min="0" max="1" step=".05" value={layer.layerEffect.amount} onChange={e=>updateLayer(layer.id,{layerEffect:{...layer.layerEffect!,amount:Number(e.target.value)}})}/></label>}</div><div className="layer-edit"><button className="small-action" onClick={()=>keyLayerStudio(layer)}>Key transform / opacity</button>{(['x','y','scale','rotation'] as const).map(field=><label key={field}>Layer {field} <input aria-label={layer.name+' layer '+field} type="number" step={field==='rotation'?1:0.05} min={field==='scale'?0.01:undefined} value={(layer.layerTransform??identityLayerTransform())[field]} onChange={e=>updateLayer(layer.id,{layerTransform:{...(layer.layerTransform??identityLayerTransform()),[field]:field==='scale'?Math.max(.01,Number(e.target.value)):Number(e.target.value)}})}/></label>)}<button className="small-action" onClick={()=>updateLayer(layer.id,{layerTransform:undefined})}>Reset transform</button></div>
              <div className="layer-edit"><label><input aria-label={layer.name+' rectangular clip'} type="checkbox" checked={!!layer.clipRect} onChange={e=>updateLayer(layer.id,{clipRect:e.target.checked?{x:0.1,y:0.1,width:0.8,height:0.8}:undefined})}/> Clip mask</label>{layer.clipRect&&<select aria-label={layer.name+' mask shape'} value={layer.maskShape??'rect'} onChange={e=>updateLayer(layer.id,{maskShape:e.target.value as 'rect'|'ellipse'})}><option value="rect">Rectangle</option><option value="ellipse">Ellipse</option></select>}{layer.clipRect&&(['x','y','width','height'] as const).map(field=><label key={field}>{field} <input aria-label={layer.name+' clip '+field} type="number" min="0" max="1" step=".01" value={layer.clipRect![field]} onChange={e=>updateLayer(layer.id,{clipRect:{...layer.clipRect!,[field]:clamp(Number(e.target.value),0,1)}})}/></label>)}</div>
              {<div className="layer-edit"><label>Parallax <input aria-label={layer.name+' parallax'} type="number" min="0" max="2" step="0.1" value={layer.parallax??1} onChange={event=>updateLayer(layer.id,{parallax:Math.max(0,Math.min(2,Number(event.target.value)))})}/></label></div>}
              {layer.imageDataUrl&&<div className="layer-edit">{(['x','y','scale','rotation'] as const).map(field=><label key={field}>{field} <input aria-label={layer.name+' image '+field} type="number" step={field==='rotation'?1:0.05} value={(layer.imageTransform??{x:0.5,y:0.5,scale:1,rotation:0})[field]} onChange={event=>updateLayer(layer.id,{imageTransform:{...(layer.imageTransform??{x:0.5,y:0.5,scale:1,rotation:0}),[field]:Number(event.target.value)}})}/></label>)}</div>}
              <div className="layer-edit swap-edit"><input aria-label={layer.name+' swap group'} placeholder="Swap group (optional)" value={layer.swapGroup??''} onChange={event=>updateLayer(layer.id,{swapGroup:event.target.value||undefined})}/><input aria-label={layer.name+' swap option'} placeholder="Option name" value={layer.swapOption??''} onChange={event=>updateLayer(layer.id,{swapOption:event.target.value||undefined})}/><select aria-label={layer.name+' parent group'} value={animationDocument?.layers.find(item=>item.id===layer.id)?.parentId??''} onChange={event=>setLayerGroup(layer.id,event.target.value||null)}><option value="">Root</option>{animationDocument?.layers.filter(item=>item.type==='group').map(group=><option key={group.id} value={group.id}>{group.name}</option>)}</select></div>
            </div>;})}
            {animationDocument?.layers.filter(layer=>layer.type==='group').map(group=><div className="layer-card group-card" key={group.id}><div className="layer-head"><input aria-label="Group name" className="layer-select" value={group.name} onChange={event=>setAnimationDocument(current=>current?{...current,layers:current.layers.map(layer=>layer.id===group.id?{...layer,name:event.target.value}:layer)}:current)}/><span className="layer-visible">{animationDocument.layers.filter(layer=>layer.parentId===group.id).length} children</span><button className="small-action" onClick={()=>setAnimationDocument(current=>current?{...current,layers:current.layers.map(layer=>layer.id===group.id?{...layer,visible:!layer.visible}:layer)}:current)}>{group.visible?"Hide":"Show"}</button><button className="small-action" onClick={()=>setAnimationDocument(current=>current?{...current,layers:current.layers.filter(layer=>layer.id!==group.id).map(layer=>layer.parentId===group.id?{...layer,parentId:group.parentId??null}:layer)}:current)} title="Remove group">×</button></div><button className="small-action" onClick={()=>setAnimationDocument(current=>current?{...current,layers:current.layers.map(layer=>layer.id===group.id?{...layer,locked:!layer.locked}:layer)}:current)}>{group.locked?"Unlock group":"Lock group"}</button><label className="pivot-control">Parent group <select aria-label={group.name+" parent group"} value={group.parentId??""} onChange={event=>setLayerGroup(group.id,event.target.value||null)}><option value="">Root</option>{animationDocument.layers.filter(item=>item.type==="group"&&item.id!==group.id).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="pivot-control">Group opacity <input aria-label={group.name+" opacity"} type="range" min="0" max="1" step="0.05" value={group.opacity} onChange={event=>setAnimationDocument(current=>current?{...current,layers:current.layers.map(layer=>layer.id===group.id?{...layer,opacity:Number(event.target.value)}:layer)}:current)}/></label></div>)}
            {Array.from(new Set(layers.map(layer=>layer.swapGroup).filter((value):value is string=>!!value))).map(group=>{const options=layers.filter(layer=>layer.swapGroup===group).map(layer=>layer.swapOption).filter((value):value is string=>!!value);return <div className="property" key={group}><span>Swap · {group}</span><select aria-label={'Swap '+group} value={layers.find(layer=>layer.swapGroup===group&&layer.visible)?.swapOption??options[0]??''} onChange={event=>setSwapOption(group,event.target.value)}>{Array.from(new Set(options)).map(option=><option key={option} value={option}>{option}</option>)}</select></div>;})}
          </div></>}
          {propertyTab==='Frame'&&<div className="inspector-section"><div className="section-title">FRAME PROPERTIES</div>
          <div className="property"><span>Cel</span><strong>{(()=>{const layer=animationDocument?.layers.find(l=>l.id===activeLayerId);const exposure=layer?exposureAtFrame(layer,currentFrame):null;return exposure?'Cel '+exposure.sourceCelId:'None';})()}</strong></div><div className="property"><span>Exposure</span><strong>{(()=>{const layer=animationDocument?.layers.find(l=>l.id===activeLayerId);const exposure=layer?exposureAtFrame(layer,currentFrame):null;return exposure?'Frame '+(exposure.frame+1)+' · '+exposure.hold+' frames':'Blank';})()}</strong></div>
          <label className="pivot-control">Pose key interpolation <select aria-label="Frame pose interpolation" disabled={!keyframes.some(k=>k.frame===currentFrame)} value={keyframes.find(k=>k.frame===currentFrame)?.easing??'linear'} onChange={e=>setKeyframes(keys=>keys.map(k=>k.frame===currentFrame?{...k,easing:e.target.value as MotionKeyframe['easing']}:k))}><option value="hold">Hold</option><option value="linear">Linear</option><option value="ease-in">Ease in</option><option value="ease-out">Ease out</option><option value="ease-in-out">Ease in/out</option></select></label>
          <div className="selection-actions"><button className="small-action" onClick={addKeyframe}>Add pose key</button><button className="small-action" onClick={copyPoseKey} disabled={!keyframes.some(k=>k.frame===currentFrame)}>Copy pose key</button><button className="small-action" onClick={pastePoseKey} disabled={!poseClipboard}>Paste pose key</button><button className="small-action" onClick={deleteKeyframe} disabled={keyframes.length<=1||!keyframes.some(k=>k.frame===currentFrame)}>Delete pose key</button></div><div className="property"><span>Frame</span><strong>{currentFrame+1} / {animationDocument?.durationFrames??72}</strong></div><div className="property"><span>Layer</span><strong>{layers.find(layer=>layer.id===activeLayerId)?.name??'None'}</strong></div><div className="selection-actions"><button className="small-action" onClick={createTimelineCel}>Blank cel</button><button className="small-action" onClick={duplicateTimelineCel}>Duplicate cel</button><button className="small-action" onClick={removeTimelineExposure}>Remove exposure</button></div><label className="pivot-control">Hold frames <input type="number" min="1" value={animationDocument?(()=>{const layer=animationDocument.layers.find(item=>item.id===activeLayerId);return layer?exposureAtFrame(layer,currentFrame)?.hold??1:1;})():1} onChange={event=>setCelHold(Number(event.target.value))}/></label><div className="selection-actions"><button className="small-action" onClick={()=>shiftTimelineExposure(-1)}>Move earlier</button><button className="small-action" onClick={()=>shiftTimelineExposure(1)}>Move later</button></div></div>}
          <div className="inspector-section"><div className="section-title">STUDIO LIBRARY</div><input aria-label="Library asset name" value={libraryName} onChange={event=>setLibraryName(event.target.value)}/><div className="selection-actions"><button className="small-action" onClick={()=>saveLibraryEntry('artwork')}>Save layer artwork</button><button className="small-action" onClick={()=>saveLibraryEntry('rig')}>Save custom rig</button><button className="small-action" onClick={()=>{try{setLibrary(readLibrary());}catch(error){setCloudError(error instanceof Error?error.message:'Library unavailable');}}}>Refresh library</button></div>{library.map(entry=><div key={entry.id} className="selection-actions"><span>{entry.name} · {entry.kind}</span><button className="small-action" onClick={()=>insertLibraryEntry(entry)}>Insert</button><button className="small-action" onClick={()=>deleteLibraryEntry(entry.id)}>Remove</button></div>)}</div>
          <div className="inspector-footer"><div className="selection-actions"><button className="small-action" onClick={()=>{setLocalPanel(v=>!v);void refreshLocalProjects();}}>Local projects</button><button className="small-action" onClick={()=>void saveLocalProject()}>Save local project</button><button className="small-action" onClick={()=>void saveLocalProjectAs()}>Save project as</button></div>{localPanel && <div className="cloud-panel"><div className="section-title">LOCAL PROJECTS <button className="small-action" onClick={()=>void refreshLocalProjects()}>Refresh</button></div><button className="small-action" onClick={newLocalProject}>＋ New local project</button><button className="small-action" onClick={()=>void showRecovery()}>Recovery history</button>{recoverySnapshots&&<div className="selection-actions"><small>Recovery snapshots for current project (opens as a copy)</small>{recoverySnapshots.length===0&&<small>No snapshots yet.</small>}{recoverySnapshots.map(snapshot=><button key={snapshot.id} className="small-action" onClick={()=>void recoverSnapshot(snapshot)}>Recover {new Date(snapshot.createdAt).toLocaleString()}</button>)}<button className="small-action" onClick={()=>setRecoverySnapshots(null)}>Close history</button></div>}{localProjects.map(project=><div className="local-project-row" key={project.id}><button className="cloud-project-row" onClick={()=>void openLocalProject(project.id)}><strong>{project.name}</strong><small>{new Date(project.updatedAt).toLocaleString()}</small></button><button className="small-action" aria-label={'Duplicate '+project.name} onClick={()=>void duplicateLocalProject(project.id)}>Copy</button><button className="small-action delete-project" aria-label={'Delete '+project.name} onClick={()=>void removeLocalProject(project.id)}>Delete</button></div>)}{!localProjects.length && <small>No saved local projects found.</small>}</div>}{cloudPanel && <div className="cloud-panel"><div className="section-title">CLOUD PROJECTS <button className="small-action" onClick={()=>void refreshCloudProjects()} disabled={cloudBusy}>Refresh</button></div><button className="small-action" onClick={()=>{setCloudProjectId(null);setCloudRevision(null);setCloudPanel(false);setCloudError('');}}>＋ Save as new cloud project</button>{cloudBusy && <small>Loading cloud files…</small>}{cloudProjects.map(project=><div className="local-project-row" key={project.id}><button className="cloud-project-row" onClick={()=>void loadCloudProject(project.id)} disabled={cloudBusy}><strong>{project.name}</strong><small>{new Date(project.updated_at).toLocaleString()} · rev {project.revision}</small></button><button className="small-action delete-project" aria-label={'Archive '+project.name} disabled={cloudBusy} onClick={()=>void removeCloudProject(project.id)}>Archive</button></div>)}{!cloudBusy && !cloudProjects.length && !cloudError && <small>No cloud projects yet.</small>}</div>}{cloudError && <small className="cloud-error">{cloudError}</small>}{cloudConflict&&<button className="small-action" onClick={()=>{setCloudProjectId(null);setCloudRevision(null);setCloudConflict(false);setCloudError('Cloud link cleared. Use Cloud save to create a separate copy.');}}>Save as separate cloud copy</button>}<button className="folder-button" onClick={() => {const next=!localPanel;setLocalPanel(next);if(next)void refreshLocalProjects();setCloudPanel(false);}}><FolderOpen size={15}/> {localPanel ? 'Close local' : 'Local projects'}</button><button className="save-button" onClick={()=>void saveLocalProject()}><Save size={15}/> Save project</button><button className="folder-button" onClick={cloudSave}><Save size={15}/> {cloudProjectId ? 'Sync cloud' : 'Cloud save'}</button><button className="folder-button" onClick={() => {const next=!cloudPanel;setCloudPanel(next);if(next)void refreshCloudProjects();}}><FolderOpen size={15}/> {cloudPanel ? 'Close cloud' : 'Cloud projects'}</button><button className="folder-button" onClick={reopenLocalProject}><FolderOpen size={15}/> Reopen local</button></div>
        </aside>
      </section>
      <footer className="statusbar"><span><i/> LOCAL-FIRST MODE</span><span>CRAFT MOTION ENGINE · V0.1</span><span>IndexedDB autosave · {saved === 'error' ? 'Storage unavailable' : 'Ready'}</span></footer>
    </main>
  );
}