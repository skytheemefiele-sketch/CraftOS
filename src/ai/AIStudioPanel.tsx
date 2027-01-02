import { useEffect, useState, type MouseEvent } from 'react';
import { AlertCircle, CheckCircle2, Clapperboard, Download, LoaderCircle, Sparkles, Volume2, X } from 'lucide-react';
import { cancelAIJob, createAIJob, getAICapabilities, getAIJob, type AICapabilities } from './client';
import { getAssetUrl, listAssets, type CraftAsset } from '../api';
import { createLocalPoseGuidePatch } from './localPoseGuide';
import { createLocalPersonCutoutPatch } from './localPersonCutout';
import { createLocalObjectCutoutPatch, type ObjectPrompt } from './localObjectCutout';
import { characterProfilePrompt, parseCharacterIdentityProfiles, serializeCharacterIdentityProfiles, type CharacterIdentityProfile } from './characterIdentityProfiles';
import { generateKokoroSpeech, KOKORO_VOICES, type KokoroVoice } from './kokoroTTS';
import { downloadKittenVoicePack, generateKittenSpeech, loadKittenVoiceCatalog, type KittenVoiceEntry } from './kittenTTSBridge';
import type { AIJob, AITaskType } from './contracts';
import './aiStudioPanel.css';

function friendlyAIError(reason: unknown): string {
  const code = reason instanceof Error ? reason.message : 'ai_request_failed';
  const messages: Record<string,string> = {
    insufficient_ai_credits: 'You do not have enough credits for this task. Add credits or choose a lower-cost task.',
    ai_task_credit_cost_not_configured: 'An administrator has not configured a credit cost for this task yet.',
    ai_credit_migration_required: 'AI billing setup is not complete. An administrator must apply database migration 012.',
    ai_provider_not_configured: 'The AI provider is not connected yet.',
    ai_jobs_disabled: 'AI jobs are currently disabled by the administrator.',
    project_revision_conflict: 'This project changed after the request was prepared. Save the latest version and try again.',
    character_reference_asset_not_found: 'One of the selected reference images is no longer available.',
    character_reference_storage_not_configured: 'Reference image storage is not configured for provider access.',
    select_a_layer_before_component_edit: 'Select a drawing layer before requesting a component edit.',
    pollinations_only_supports_illustration: 'The no-fee remote image provider currently supports illustration only; creator credits still apply.',
    pollinations_free_limit_retry_after_45: 'The free image service is rate-limited. Please wait at least 45 seconds before trying another image.',
    rife_model_download_failed: 'The RIFE model could not be downloaded. Check your connection and try again.',
    rife_model_integrity_failed: 'The downloaded RIFE model failed its integrity check and was rejected.',
    onnx_runtime_download_failed: 'The local inference runtime could not be downloaded. Check your connection and try again.',
    onnx_runtime_unavailable: 'The browser could not start the local inference runtime.',
    interpolation_frame_dimensions_mismatch: 'The two source frames have different dimensions.',
    interpolation_export_failed: 'The interpolated frame could not be exported.',
    interpolation_output_too_large: 'This document is too large for local interpolation. Reduce its dimensions to 4.5 megapixels or less and try again.',
    kokoro_runtime_download_failed: 'The local voice runtime could not be downloaded. Check your connection and try again.',
    kokoro_model_load_failed: 'The local voice model could not be loaded. Check available memory and try again.',
    kokoro_synthesis_failed: 'The local voice model could not generate this dialogue. Try a shorter line or another voice.',
    kokoro_text_too_short: 'Add a little more dialogue. The voice model is less natural on very short lines.',
    kokoro_text_too_long: 'Keep each generated dialogue block under 1,200 characters.',
    kokoro_voice_not_supported: 'Choose one of the available English voice presets.',
    kokoro_audio_output_invalid: 'The local voice model returned an invalid audio result.',
    invalid_kokoro_audio: 'The local voice model returned an unsupported audio format.',
    kokoro_audio_too_long: 'The generated dialogue exceeds the three-minute safety limit.',
    kitten_bridge_unavailable: 'Start the CraftOS KittenTTS local helper on this computer, then connect again.',
    kitten_bridge_invalid_response: 'The local KittenTTS helper returned an invalid response.',
    kitten_voice_catalog_failed: 'The local KittenTTS voice catalogue could not be loaded.',
    kitten_model_load_failed: 'KittenTTS could not load its local model. Check the helper terminal and available memory.',
    kitten_synthesis_failed: 'KittenTTS could not generate this dialogue. Check the helper terminal and try a shorter line.',
    voice_not_available_for_language: 'That voice is not available for the selected language.',
    kitten_voice_pack_download_failed: 'The selected KittenTTS language voice pack could not be downloaded.'
  };
  return messages[code] || code.replaceAll('_',' ');
}

const taskOptions: Array<{ value: AITaskType; label: string; hint: string }> = [
  { value: 'illustration', label: 'Illustration', hint: 'Create editable artwork from a brief and references.' },
  { value: 'component_edit', label: 'Edit selection', hint: 'Request a scoped change to selected artwork.' },
  { value: 'frame_sequence', label: 'Frame sequence', hint: 'Generate individual drawings for a traditional animation sequence.' },
  { value: 'scene_animation', label: 'Full scene', hint: 'Plan and generate a multi-shot animated scene without requiring rigs.' },
  { value: 'continuation', label: 'Continue frames', hint: 'Continue from approved drawings while preserving source frames.' },
  { value: 'storyboard', label: 'Storyboard', hint: 'Break a scene brief into editable shots and action beats.' }
];

export default function AIStudioPanel({ open, projectId, projectRevision, documentWidth, documentHeight, durationFrames, selectionContext, onPatch, onInterpolateFrames, onGeneratedAudio, hasExistingAudio, onClose }: { open: boolean; projectId: string | null; projectRevision: number | null; documentWidth: number; documentHeight: number; durationFrames: number; hasExistingAudio: boolean; selectionContext: { layerId: string | null; frame: number; strokeIndices: number[] }; onPatch: (patch: unknown) => void; onInterpolateFrames: (frame: number) => Promise<{ backend: 'webgpu' | 'wasm'; modelWidth: number; modelHeight: number }>; onGeneratedAudio: (blob: Blob, filename: string, markerLabel: string, markers: Array<{timeSeconds:number;label:string}>, durationSeconds:number) => Promise<void>; onClose: () => void }) {
  const [capabilities, setCapabilities] = useState<AICapabilities | null>(null);
  const [taskType, setTaskType] = useState<AITaskType>('scene_animation');
  const [prompt, setPrompt] = useState('');
  const [job, setJob] = useState<AIJob | null>(null);
  const [referenceAssets, setReferenceAssets] = useState<CraftAsset[]>([]);
  const [referenceAssetUrls, setReferenceAssetUrls] = useState<Record<string,string>>({});
  const [selectedReferenceAssetIds, setReferenceAssetIds] = useState<string[]>([]);
  const [characterProfiles, setCharacterProfiles] = useState<CharacterIdentityProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState('');
  const [profileName, setProfileName] = useState('');
  const [profileVisualDescription, setProfileVisualDescription] = useState('');
  const [profilePalette, setProfilePalette] = useState('');
  const [profileProportions, setProfileProportions] = useState('');
  const [profileOutfit, setProfileOutfit] = useState('');
  const [profileFeatures, setProfileFeatures] = useState('');
  const [poseReferenceId, setPoseReferenceId] = useState('');
  const [poseBusy, setPoseBusy] = useState(false);
  const [cutoutBusy, setCutoutBusy] = useState(false);
  const [objectCutoutBusy, setObjectCutoutBusy] = useState(false);
  const [frameInterpolationBusy, setFrameInterpolationBusy] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [voiceId, setVoiceId] = useState<KokoroVoice>('af_heart');
  const [voiceEngine, setVoiceEngine] = useState<'kokoro'|'kitten-mini'>('kokoro');
  const [voiceSpeed, setVoiceSpeed] = useState(1);
  const [kittenLanguage, setKittenLanguage] = useState('en');
  const [kittenVoices, setKittenVoices] = useState<KittenVoiceEntry[]>([]);
  const [kittenVoice, setKittenVoice] = useState('Eleanor');
  const [kittenConnected, setKittenConnected] = useState(false);
  const [kittenConnectBusy, setKittenConnectBusy] = useState(false);
  const [kittenDownloadBusy, setKittenDownloadBusy] = useState(false);
  const [voicePreviewBlob, setVoicePreviewBlob] = useState<Blob|null>(null);
  const [voicePreviewUrl, setVoicePreviewUrl] = useState('');
  const [voicePreviewBusy, setVoicePreviewBusy] = useState(false);
  useEffect(()=>{
    if(!voicePreviewBlob){setVoicePreviewUrl('');return;}
    const url=URL.createObjectURL(voicePreviewBlob);setVoicePreviewUrl(url);
    return ()=>URL.revokeObjectURL(url);
  },[voicePreviewBlob]);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const [replaceExistingAudio, setReplaceExistingAudio] = useState(false);
  useEffect(()=>{if(!hasExistingAudio)setReplaceExistingAudio(false)},[hasExistingAudio]);
  const [objectPromptMode, setObjectPromptMode] = useState<'positive'|'negative'>('positive');
  const [objectPrompts, setObjectPrompts] = useState<ObjectPrompt[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [appliedJobId, setAppliedJobId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    try { if (active) setCharacterProfiles(parseCharacterIdentityProfiles(window.localStorage.getItem('craftos.character-identity-profiles.v1'))); } catch { if (active) setCharacterProfiles([]); }
    listAssets().then(async items=>{
      const images=items.filter(item=>item.upload_status==='ready'&&item.mime_type.startsWith('image/')).slice(0,24);
      const urls=await Promise.all(images.map(async item=>{try{return [item.id,await getAssetUrl(item.id)] as const;}catch{return [item.id,''] as const;}}));
      if(active){setReferenceAssets(images);setReferenceAssetUrls(Object.fromEntries(urls.filter(([,url])=>!!url)));setPoseReferenceId(current=>current||images[0]?.id||'');}
    }).catch(()=>{if(active){setReferenceAssets([]);setReferenceAssetUrls({});}});
    getAICapabilities().then(value => { if (active) setCapabilities(value); }).catch(() => {
      if (active) setCapabilities({ enabled: false, providerConfigured: false, supportedTasks: [], message: 'AI service status is unavailable.' });
    });
    return () => { active = false; };
  }, [open]);

  useEffect(() => {
    if (capabilities?.supportedTasks.length && !capabilities.supportedTasks.includes(taskType)) setTaskType(capabilities.supportedTasks[0]);
  }, [capabilities, taskType]);

  useEffect(() => {
    if (!open || !job || !['queued','submitted','running'].includes(job.status)) return;
    let active = true;
    const timer = window.setInterval(() => {
      getAIJob(job.id).then(value => { if (active) setJob(value); }).catch(reason => {
        if (active) setError(friendlyAIError(reason));
      });
    }, 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [open, job?.id, job?.status]);

  if (!open) return null;
  const availableTaskOptions = taskOptions.filter(item => !capabilities?.supportedTasks?.length || capabilities.supportedTasks.includes(item.value));
  const selected = availableTaskOptions.find(item => item.value === taskType) || taskOptions[0];
  const taskCost = capabilities?.taskCosts?.[taskType] ?? 0;
  const projectPatch = job?.projectPatch;
  const projectPreview = projectPatch?.addCels.find(item => typeof item.cel.rasterDataUrl === 'string')?.cel.rasterDataUrl as string | undefined;
  const previewUrl = job?.outputUrl || projectPreview;
  const editablePatch = !!projectPatch && ['native-vector','native-raster','hybrid'].includes(projectPatch.representation) && projectPatch.addCels.length > 0;
  const submit = async () => {
    if (!projectId || projectRevision === null) { setError('Save this project to your cloud workspace before starting an AI job.'); return; }
    if (prompt.trim().length < 10) { setError('Describe the artwork or action in at least 10 characters.'); return; }
    setBusy(true); setError(''); setNotice(''); setJob(null); setAppliedJobId(null);
    try {
      const profile = characterProfiles.find(item => item.id === activeProfileId);
      const profileRefs = profile?.referenceAssetIds || [];
      const referenceAssetIds = [...new Set([...profileRefs, ...selectedReferenceAssetIds])].slice(0, 12);
      const anchoredPrompt = [profile ? characterProfilePrompt(profile) : '', prompt.trim()].filter(Boolean).join('\n\n');
      setJob(await createAIJob({ projectId, baseRevision: projectRevision, taskType, prompt: anchoredPrompt, characterReferenceIds: referenceAssetIds, selection: selectionContext }));
    }
    catch (reason) { setError(friendlyAIError(reason)); }
    finally { setBusy(false); }
  };
  const createPoseGuide = async () => {
    if (!projectId || projectRevision === null) { setError('Save this project to the cloud before applying a pose guide.'); return; }
    const imageUrl = referenceAssetUrls[poseReferenceId];
    if (!imageUrl) { setError('Choose an uploaded image with a person visible.'); return; }
    setPoseBusy(true); setError(''); setNotice('Loading the pose model and analysing the selected image on this device…');
    try {
      const patch = await createLocalPoseGuidePatch(imageUrl, documentWidth, documentHeight, projectRevision, selectionContext.frame);
      onPatch(patch);
      setNotice('Editable pose guide added on a new layer. The source image and existing artwork were not changed.');
    } catch (reason) { setError(friendlyAIError(reason)); setNotice(''); }
    finally { setPoseBusy(false); }
  };

  const loadCharacterProfile = (id: string) => {
    const profile = characterProfiles.find(item => item.id === id);
    setActiveProfileId(profile?.id || '');
    setProfileName(profile?.name || '');
    setProfileVisualDescription(profile?.visualDescription || '');
    setProfilePalette(profile?.palette || '');
    setProfileProportions(profile?.proportions || '');
    setProfileOutfit(profile?.outfit || '');
    setProfileFeatures(profile?.distinguishingFeatures || '');
    if (profile) setReferenceAssetIds(current => [...new Set([...profile.referenceAssetIds, ...current])].slice(0, 12));
  };
  const saveCharacterProfile = () => {
    try {
      const existing = characterProfiles.find(item => item.id === activeProfileId);
      const profile: CharacterIdentityProfile = {
        id: existing?.id || (globalThis.crypto?.randomUUID?.() || 'character-' + Date.now().toString(36)),
        name: profileName.trim(),
        visualDescription: profileVisualDescription,
        palette: profilePalette,
        proportions: profileProportions,
        outfit: profileOutfit,
        distinguishingFeatures: profileFeatures,
        referenceAssetIds: selectedReferenceAssetIds.slice(0, 12),
        updatedAt: Date.now()
      };
      const next = [...characterProfiles.filter(item => item.id !== profile.id), profile].sort((a,b) => a.name.localeCompare(b.name));
      window.localStorage.setItem('craftos.character-identity-profiles.v1', serializeCharacterIdentityProfiles(next));
      setCharacterProfiles(next);
      setActiveProfileId(profile.id);
      setNotice('Character profile saved on this device. Its visual rules and selected references will be included in future AI briefs.');
      setError('');
    } catch (reason) { setError(friendlyAIError(reason)); }
  };
  const connectKittenBridge = async () => {
    setKittenConnectBusy(true); setError(''); setVoiceStatus('Connecting to the local KittenTTS helper and loading its 118-voice catalogue…');
    try {
      const catalog = await loadKittenVoiceCatalog();
      setKittenVoices(catalog.voices);
      const first = catalog.voices.find(item => item.language === kittenLanguage);
      setKittenVoice(first?.name || '');
      setKittenConnected(true);
      setVoiceStatus(`Connected · ${catalog.voice_count} preset voices · ${catalog.languages.length} languages · ${catalog.sample_rate / 1000} kHz`);
    } catch (reason) { setKittenConnected(false); setError(friendlyAIError(reason)); setVoiceStatus(''); }
    finally { setKittenConnectBusy(false); }
  };
  const previewVoice = async () => {
    if (voiceEngine === 'kitten-mini' && (!kittenConnected || !kittenVoice)) { setError('Connect the local KittenTTS helper and choose a voice first.'); return; }
    setVoicePreviewBusy(true); setError(''); setNotice('');
    try {
      const sample = 'Hello! This is a preview of the selected character voice.';
      const result = voiceEngine === 'kokoro'
        ? await generateKokoroSpeech(sample, voiceId, voiceSpeed)
        : await generateKittenSpeech(sample, kittenVoice, kittenLanguage, voiceSpeed);
      setVoicePreviewBlob(result.blob);
      setNotice('Voice preview is ready. Press play to listen; it has not been added to your scene.');
    } catch (reason) { setError(friendlyAIError(reason)); }
    finally { setVoicePreviewBusy(false); }
  };
  const downloadVoicePack = async () => {
    if (!kittenConnected) { setError('Connect the local KittenTTS helper before downloading a voice pack.'); return; }
    setKittenDownloadBusy(true); setError('');
    try {
      await downloadKittenVoicePack(kittenLanguage);
      setNotice(`Downloaded the KittenTTS ${kittenLanguage.toUpperCase()} language voice pack.`);
    } catch (reason) { setError(friendlyAIError(reason)); }
    finally { setKittenDownloadBusy(false); }
  };
  const generateVoice = async () => {
    if (hasExistingAudio && !replaceExistingAudio) { setError('This scene already has an audio track. Confirm replacement before generating a new voice track.'); return; }
    if (voiceText.trim().length < 10) { setError('Add at least 10 characters of dialogue.'); return; }
    if (voiceEngine === 'kitten-mini' && (!kittenConnected || !kittenVoice)) { setError('Connect the local KittenTTS helper and choose a voice first.'); return; }
    setVoiceBusy(true); setError(''); setNotice('');
    setVoiceStatus(voiceEngine === 'kokoro' ? 'Loading the browser-local Kokoro runtime and model…' : 'Generating speech on this computer with KittenTTS 2 Mini…');
    try {
      const result = voiceEngine === 'kokoro'
        ? await generateKokoroSpeech(voiceText, voiceId, voiceSpeed)
        : await generateKittenSpeech(voiceText, kittenVoice, kittenLanguage, voiceSpeed);
      const speaker = voiceEngine === 'kokoro' ? voiceId : kittenVoice;
      await onGeneratedAudio(result.blob, `CraftOS-${speaker}.wav`, `Voice · ${speaker}`, result.markers, result.durationSeconds);
      setNotice(`Generated ${result.durationSeconds.toFixed(1)} seconds locally using ${voiceEngine === 'kokoro' ? 'Kokoro CPU/WASM' : 'KittenTTS 2 Mini ONNX CPU'} and added ${result.markers.length} sentence sync markers at frame ${selectionContext.frame+1}. The timeline was extended to fit. Use Cloud save to persist the audio.`);
      setVoiceStatus(''); setReplaceExistingAudio(false);
    } catch (reason) { setError(friendlyAIError(reason)); setVoiceStatus(''); }
    finally { setVoiceBusy(false); }
  };

  const interpolateSelectedFrame = async () => {
    const frame = selectionContext.frame;
    if (frame <= 0 || frame >= durationFrames - 1) { setError('Choose a frame with a previous and next frame in the timeline.'); return; }
    if (!projectId || projectRevision === null) { setError('Save this project to the cloud before applying an interpolated frame.'); return; }
    setFrameInterpolationBusy(true); setError(''); setNotice('Preparing the previous and next composite frames locally…');
    try {
      const result = await onInterpolateFrames(frame);
      setNotice(`Inbetween added on a new raster layer using ${result.backend === 'webgpu' ? 'WebGPU' : 'CPU/WASM'} at ${result.modelWidth}×${result.modelHeight}. Source frames were preserved.`);
    } catch (reason) { setError(friendlyAIError(reason)); setNotice(''); }
    finally { setFrameInterpolationBusy(false); }
  };

  const deleteCharacterProfile = () => {
    if (!activeProfileId) return;
    const next = characterProfiles.filter(item => item.id !== activeProfileId);
    try {
      window.localStorage.setItem('craftos.character-identity-profiles.v1', serializeCharacterIdentityProfiles(next));
      setCharacterProfiles(next);
      loadCharacterProfile('');
      setNotice('Character profile deleted from this device.');
    } catch (reason) { setError(friendlyAIError(reason)); }
  };

  const addObjectPrompt = (event: MouseEvent<HTMLImageElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    setObjectPrompts(current => current.length < 64 ? [...current, { x, y, mode: objectPromptMode }] : current);
    setError('');
  };
  const createObjectCutout = async () => {
    if (!projectId || projectRevision === null) { setError('Save this project to the cloud before applying an object cutout.'); return; }
    const imageUrl = referenceAssetUrls[poseReferenceId];
    if (!imageUrl) { setError('Choose an uploaded reference image.'); return; }
    if (!objectPrompts.some(point => point.mode === 'positive')) { setError('Add at least one positive point inside the object you want to select.'); return; }
    setObjectCutoutBusy(true); setError(''); setNotice('Loading MagicTouch and segmenting the selected object on this device…');
    try {
      const patch = await createLocalObjectCutoutPatch(imageUrl, objectPrompts, documentWidth, documentHeight, projectRevision, selectionContext.frame);
      onPatch(patch);
      setNotice('Selected object added as a separate editable raster layer. The original image remains unchanged.');
    } catch (reason) { setError(friendlyAIError(reason)); setNotice(''); }
    finally { setObjectCutoutBusy(false); }
  };
  const createPersonCutout = async () => {
    if (!projectId || projectRevision === null) { setError('Save this project to the cloud before applying a person cutout.'); return; }
    const imageUrl = referenceAssetUrls[poseReferenceId];
    if (!imageUrl) { setError('Choose an uploaded image with a person visible.'); return; }
    setCutoutBusy(true); setError(''); setNotice('Loading the segmentation model and separating the foreground person on this device…');
    try {
      const patch = await createLocalPersonCutoutPatch(imageUrl, documentWidth, documentHeight, projectRevision, selectionContext.frame);
      onPatch(patch);
      setNotice('Person cutout added as a separate editable raster layer. The source image remains unchanged.');
    } catch (reason) { setError(friendlyAIError(reason)); setNotice(''); }
    finally { setCutoutBusy(false); }
  };
  const cancel = async () => {
    if (!job) return;
    try { await cancelAIJob(job.id); setJob({ ...job, status: 'cancelled' }); }
    catch (reason) { setError(friendlyAIError(reason)); }
  };

  return <aside className="ai-studio-panel" aria-label="Craft Motion AI Studio">
    <header className="ai-panel-header"><div><span className="ai-panel-kicker"><Sparkles size={13}/> CRAFT MOTION AI</span><h2>Creative assistant</h2></div><button type="button" className="ai-close" aria-label="Close AI Studio" onClick={onClose}><X size={18}/></button></header>
    <div className="ai-panel-body">
      <label className="ai-field-label" htmlFor="ai-task-type">What are you creating?</label>
      <select id="ai-task-type" value={taskType} onChange={event => setTaskType(event.target.value as AITaskType)}>
        {availableTaskOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <p className="ai-task-hint">{selected.hint}</p>
      <section className="ai-job-card ai-kokoro-voice">
        <div className="ai-job-title"><strong>Character Voice Studio</strong><span>Local inference</span></div>
        <label className="ai-field-label" htmlFor="ai-voice-engine">Voice engine</label>
        <select id="ai-voice-engine" value={voiceEngine} onChange={event=>{setVoiceEngine(event.target.value as 'kokoro'|'kitten-mini');setError('');setVoiceStatus('');}}>
          <option value="kokoro">Kokoro-82M · 7 English presets · browser</option>
          <option value="kitten-mini">KittenTTS 2 Mini · 118 voices · 16 languages · local helper</option>
        </select>
        {voiceEngine === 'kokoro' ? <>
          <label className="ai-field-label" htmlFor="ai-kokoro-voice">English voice preset</label>
          <select id="ai-kokoro-voice" value={voiceId} onChange={event=>setVoiceId(event.target.value as KokoroVoice)}>
            {KOKORO_VOICES.map(voice=><option key={voice.id} value={voice.id}>{voice.label}</option>)}
          </select>
          <p className="ai-task-hint">Browser-local WASM inference. American and British English presets; no voice cloning.</p>
        </> : <>
          <p className="ai-task-hint">Start the optional local helper from <code>voice-bridge</code> with <code>python server.py</code>. It binds only to this computer and keeps dialogue off hosted inference services.</p>
          <button type="button" className="ai-secondary-button" disabled={kittenConnectBusy} onClick={()=>void connectKittenBridge()}>
            {kittenConnectBusy ? <LoaderCircle className="ai-spin" size={15}/> : <Sparkles size={15}/>} {kittenConnected ? 'Refresh 118-voice catalogue' : 'Connect and load voices'}
          </button>
          <label className="ai-field-label" htmlFor="ai-kitten-language">Language</label>
          <select id="ai-kitten-language" value={kittenLanguage} onChange={event=>{const lang=event.target.value;setKittenLanguage(lang);setKittenVoice(kittenVoices.find(item=>item.language===lang)?.name||'');}}>
            <option value="en">English</option><option value="de">German</option><option value="es">Spanish</option><option value="it">Italian</option><option value="pt">Portuguese</option><option value="ru">Russian</option><option value="hi">Hindi</option><option value="da">Danish</option><option value="fi">Finnish</option><option value="fr">French</option><option value="ja">Japanese</option><option value="ko">Korean</option><option value="nl">Dutch</option><option value="sv">Swedish</option><option value="sw">Swahili</option><option value="tr">Turkish</option>
          </select>
          <label className="ai-field-label" htmlFor="ai-kitten-voice">Character voice · {kittenVoices.filter(item=>item.language===kittenLanguage).length} available</label>
          <select id="ai-kitten-voice" value={kittenVoice} disabled={!kittenConnected} onChange={event=>setKittenVoice(event.target.value)}>
            {kittenVoices.filter(item=>item.language===kittenLanguage).map(voice=><option key={voice.key} value={voice.name}>{voice.name} · {voice.description}</option>)}
          </select>
          <button type="button" className="ai-secondary-button" disabled={!kittenConnected || kittenDownloadBusy} onClick={()=>void downloadVoicePack()}>
            {kittenDownloadBusy ? <LoaderCircle className="ai-spin" size={15}/> : <Download size={15}/>} Download {kittenLanguage.toUpperCase()} voice pack
          </button>
          <p className="ai-task-hint">82.7 MB int8 ONNX model, with language voice packs downloaded on demand. Swahili is included; Yoruba and Igbo are not. This is a preset library, not a named character or actor clone.</p>
        </>}
        <label className="ai-field-label" htmlFor="ai-voice-speed">Speaking speed · {voiceSpeed.toFixed(2)}×</label>
        <input id="ai-voice-speed" type="range" min="0.6" max="1.5" step="0.05" value={voiceSpeed} onChange={event=>setVoiceSpeed(Number(event.target.value))}/>
        <button type="button" className="ai-secondary-button" disabled={voicePreviewBusy || voiceBusy || (voiceEngine==='kitten-mini' && (!kittenConnected || !kittenVoice))} onClick={()=>void previewVoice()}>
          {voicePreviewBusy ? <LoaderCircle className="ai-spin" size={15}/> : <Volume2 size={15}/>} Preview selected voice
        </button>
        {voicePreviewUrl && <audio controls aria-label="Character voice preview" src={voicePreviewUrl}/>}
        <label className="ai-field-label" htmlFor="ai-kokoro-dialogue">Character dialogue</label>
        <textarea id="ai-kokoro-dialogue" rows={4} maxLength={1200} value={voiceText} onChange={event=>setVoiceText(event.target.value)} placeholder="Write the line you want the character to speak…"/>
        {hasExistingAudio && <label className="ai-task-hint ai-voice-replace"><input type="checkbox" checked={replaceExistingAudio} onChange={event=>setReplaceExistingAudio(event.target.checked)}/> Replace the existing audio track and its sync markers. Current audio and markers will be overwritten.</label>}
        {voiceStatus && <p className="ai-task-hint" role="status">{voiceStatus}</p>}
        <button type="button" className="ai-secondary-button" disabled={voiceBusy || voiceText.trim().length<10 || (hasExistingAudio && !replaceExistingAudio) || (voiceEngine==='kitten-mini' && (!kittenConnected || !kittenVoice))} onClick={()=>void generateVoice()}>
          {voiceBusy ? <LoaderCircle className="ai-spin" size={15}/> : <Sparkles size={15}/>} Generate and add to audio track
        </button>
      </section>
      <section className="ai-job-card ai-frame-interpolation">
        <strong>Local AI frame interpolation</strong>
        <p className="ai-task-hint">Create the missing drawing at the selected timeline frame from the fully composited previous and next frames. RIFE runs on this device; source artwork is not uploaded. The model is about 21.5 MB and downloads on first use.</p>
        <p className="ai-task-hint">Prefers WebGPU and falls back to CPU/WASM. Output is an opaque raster cel on a separate layer; transparency is not preserved. The original drawings remain untouched.</p>
        <button type="button" className="ai-secondary-button" disabled={frameInterpolationBusy || !projectId || projectRevision===null || selectionContext.frame<=0 || selectionContext.frame>=durationFrames-1} onClick={()=>void interpolateSelectedFrame()}>
          {frameInterpolationBusy ? <LoaderCircle className="ai-spin" size={15}/> : <Sparkles size={15}/>} Interpolate frame {selectionContext.frame+1}
        </button>
      </section>
      {referenceAssets.length > 0 && <section className="ai-job-card"><strong>Local pose guide</strong><p className="ai-task-hint">Extract a rough 2D body landmark skeleton from an uploaded reference. Processing runs in your browser; the image is not sent to the image-generation provider.</p><label className="ai-field-label" htmlFor="ai-pose-reference">Person reference image</label><select id="ai-pose-reference" value={poseReferenceId} onChange={event=>setPoseReferenceId(event.target.value)}>{referenceAssets.map((asset,index)=><option key={asset.id} value={asset.id}>Reference {index+1}</option>)}</select><button type="button" className="ai-secondary-button" disabled={poseBusy || !projectId || projectRevision===null || !referenceAssetUrls[poseReferenceId]} onClick={()=>void createPoseGuide()}>{poseBusy ? <LoaderCircle className="ai-spin" size={15}/> : <Sparkles size={15}/>} Create editable pose guide</button><p className="ai-task-hint">Requires a saved cloud project. Adds a separate vector layer on the current frame; it does not create or deform a character rig.</p><button type="button" className="ai-secondary-button" disabled={cutoutBusy || !projectId || projectRevision===null || !referenceAssetUrls[poseReferenceId]} onClick={()=>void createPersonCutout()}>{cutoutBusy ? <LoaderCircle className="ai-spin" size={15}/> : <Sparkles size={15}/>} Create transparent person cutout</button><p className="ai-task-hint">Uses local person/background segmentation. Output is a separate raster layer with transparency; review hair and edge details manually.</p><div className="ai-object-segmenter"><strong>Interactive object cutout</strong><p className="ai-task-hint">Choose a point mode, then click the object in the preview. Add positive points inside the object and negative points on areas to exclude.</p><div className="ai-object-modes"><button type="button" className={objectPromptMode==='positive'?'selected':''} aria-pressed={objectPromptMode==='positive'} onClick={()=>setObjectPromptMode('positive')}>+ Select</button><button type="button" className={objectPromptMode==='negative'?'selected':''} aria-pressed={objectPromptMode==='negative'} onClick={()=>setObjectPromptMode('negative')}>− Exclude</button></div>{referenceAssetUrls[poseReferenceId] && <img className="ai-object-prompt-image" src={referenceAssetUrls[poseReferenceId]} alt="Click to mark the object to segment" onClick={addObjectPrompt}/>}<p className="ai-task-hint">{objectPrompts.length} prompt point(s) · {objectPrompts.filter(point=>point.mode==='positive').length} select · {objectPrompts.filter(point=>point.mode==='negative').length} exclude</p><div className="ai-object-actions"><button type="button" className="ai-secondary-button" onClick={()=>setObjectPrompts([])} disabled={!objectPrompts.length || objectCutoutBusy}>Clear points</button><button type="button" className="ai-secondary-button" disabled={objectCutoutBusy || !projectId || projectRevision===null || !referenceAssetUrls[poseReferenceId] || !objectPrompts.some(point=>point.mode==='positive')} onClick={()=>void createObjectCutout()}>{objectCutoutBusy ? <LoaderCircle className="ai-spin" size={15}/> : <Sparkles size={15}/>} Create object cutout</button></div><p className="ai-task-hint">MagicTouch interactive segmentation runs locally in your browser. The model is about 30.5 MB and is downloaded on first use.</p></div></section>}
      {capabilities?.providerMode === 'pollinations' ? <p className="ai-task-hint">The no-fee hosted image provider is configured. Remote illustration still consumes CraftOS credits; this endpoint does not support uploaded references or image editing and adds a watermark.</p> : <>
      <div className="ai-reference-heading"><label className="ai-field-label">Character and style references</label><span>{selectedReferenceAssetIds.length}/12 selected</span></div>
      {referenceAssets.length ? <div className="ai-reference-grid" aria-label="Uploaded image references">
        {referenceAssets.map((asset,index)=><button key={asset.id} type="button" className={'ai-reference-tile'+(selectedReferenceAssetIds.includes(asset.id)?' selected':'')} aria-pressed={selectedReferenceAssetIds.includes(asset.id)} aria-label={'Reference image '+(index+1)} onClick={()=>setReferenceAssetIds(current=>current.includes(asset.id)?current.filter(id=>id!==asset.id):current.length<12?[...current,asset.id]:current)}>
          {referenceAssetUrls[asset.id] ? <img src={referenceAssetUrls[asset.id]} alt=""/> : <span className="ai-reference-placeholder">Image</span>}
          <span className="ai-reference-check">{selectedReferenceAssetIds.includes(asset.id)?'Selected':'Add'}</span>
        </button>)}
      </div> : <p className="ai-task-hint">No uploaded image references are available yet. You can still ask AI to create new characters from your brief.</p>}
      <p className="ai-task-hint">Choose up to 12 images. The provider receives short-lived secure links; your original assets remain unchanged.</p>
      </>}

      <section className="ai-job-card ai-character-profile">
        <div className="ai-job-title"><strong>Character identity profiles</strong><span>{characterProfiles.length} saved</span></div>
        <p className="ai-task-hint">Save a character's defining appearance and reference images, then reuse the same identity rules in later AI tasks. Profiles are stored locally in this browser; they are not synced to other devices yet.</p>
        <label className="ai-field-label" htmlFor="ai-character-profile-select">Load a saved character</label>
        <select id="ai-character-profile-select" value={activeProfileId} onChange={event=>loadCharacterProfile(event.target.value)}>
          <option value="">New character profile</option>
          {characterProfiles.map(profile=><option key={profile.id} value={profile.id}>{profile.name}</option>)}
        </select>
        <label className="ai-field-label" htmlFor="ai-character-profile-name">Character name</label>
        <input id="ai-character-profile-name" maxLength={80} value={profileName} onChange={event=>setProfileName(event.target.value)} placeholder="e.g. Amara"/>
        <label className="ai-field-label" htmlFor="ai-character-profile-visual">Face, hair and overall appearance</label>
        <textarea id="ai-character-profile-visual" rows={2} maxLength={1200} value={profileVisualDescription} onChange={event=>setProfileVisualDescription(event.target.value)} placeholder="Describe face shape, skin/fur tone, hair, eyes and silhouette."/>
        <label className="ai-field-label" htmlFor="ai-character-profile-palette">Fixed colour palette</label>
        <input id="ai-character-profile-palette" maxLength={1200} value={profilePalette} onChange={event=>setProfilePalette(event.target.value)} placeholder="Main colours and accent colours"/>
        <label className="ai-field-label" htmlFor="ai-character-profile-proportions">Body proportions and silhouette</label>
        <textarea id="ai-character-profile-proportions" rows={2} maxLength={1200} value={profileProportions} onChange={event=>setProfileProportions(event.target.value)} placeholder="Height, build, head-to-body ratio and distinctive silhouette."/>
        <label className="ai-field-label" htmlFor="ai-character-profile-outfit">Clothing and accessories</label>
        <textarea id="ai-character-profile-outfit" rows={2} maxLength={1200} value={profileOutfit} onChange={event=>setProfileOutfit(event.target.value)} placeholder="Clothing, footwear, jewellery and recurring accessories."/>
        <label className="ai-field-label" htmlFor="ai-character-profile-features">Distinctive identifying details</label>
        <textarea id="ai-character-profile-features" rows={2} maxLength={1200} value={profileFeatures} onChange={event=>setProfileFeatures(event.target.value)} placeholder="Scars, markings, patterns, birthmarks or signature details."/>
        <div className="ai-object-actions">
          <button type="button" className="ai-secondary-button" disabled={!profileName.trim()} onClick={saveCharacterProfile}>Save character profile</button>
          <button type="button" className="ai-secondary-button" disabled={!activeProfileId} onClick={deleteCharacterProfile}>Delete</button>
        </div>
        {activeProfileId && <p className="ai-task-hint">Active profile is included in the next AI brief with its selected reference images. This is a prompt-based consistency aid, not a trained identity model.</p>}
      </section>
      {taskType==='component_edit' && <p className="ai-panel-note"><Sparkles size={15}/><span>Target: frame {selectionContext.frame+1}, layer {selectionContext.layerId||'none'}, {selectionContext.strokeIndices.length} selected strokes. The provider must return a separate editable result; the original stays intact.</span></p>}
      <label className="ai-field-label" htmlFor="ai-prompt">Creative brief</label>
      <textarea id="ai-prompt" rows={6} maxLength={4000} value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Describe the characters, action, setting, art style, camera and timing. For animation, ask for individual editable drawings rather than a flattened video."/>
      <div className="ai-panel-note"><Clapperboard size={16}/><span>Frame-by-frame output is the target. Character rigs are optional; generated frames must remain reviewable and manually editable.</span></div>
      {capabilities?.enabled && capabilities.creditsRequired !== false && taskCost<=0 && <p className="ai-panel-warning"><AlertCircle size={15}/> An administrator must configure the credit cost for this task before generation can be enabled.</p>}
      {capabilities?.creditsRequired !== false && taskCost>0 && <p className="ai-task-hint">Credit hold for this task: <strong>{taskCost} credits</strong>. Failed or cancelled jobs are refunded.</p>}
      {capabilities?.freeInference === true && <p className="ai-task-hint">The provider has no API fee for CraftOS, but this remote AI task still consumes CraftOS credits.</p>}
      {!projectId && <p className="ai-panel-warning"><AlertCircle size={15}/> Save this project to the cloud to submit an AI job.</p>}
      {capabilities && (!capabilities.enabled || !capabilities.providerConfigured) && <p className="ai-panel-warning"><AlertCircle size={15}/>{capabilities.message || (!capabilities.enabled ? 'AI jobs are disabled by the administrator.' : 'No AI generation provider is connected yet.')}</p>}
      {error && <p className="ai-panel-error" role="alert">{error}</p>}{notice && <p className="ai-job-success" role="status">{notice}</p>}
      <button type="button" className="ai-generate-button" disabled={busy || !capabilities?.enabled || !capabilities.providerConfigured || !projectId || projectRevision===null || (capabilities?.creditsRequired !== false && taskCost<=0)} onClick={() => void submit()}>
        {busy ? <LoaderCircle className="ai-spin" size={16}/> : <Sparkles size={16}/>} Start AI task
      </button>
      {job && <section className="ai-job-card" aria-live="polite">
        <div className="ai-job-title"><strong>{taskOptions.find(item=>item.value===job.taskType)?.label || 'AI task'}</strong><span>{job.status}</span></div>
        <div className="ai-job-progress"><span style={{ width: Math.max(0,Math.min(100,job.progress))+'%' }}/></div>
        <small>{job.progress}% complete{job.creditsRequired ? ' · '+job.creditsRequired+' credits held' : ''}</small>
        {previewUrl && <img className="ai-job-preview" src={previewUrl} alt="AI generation preview"/>}
        {job.errorMessage && <p className="ai-panel-error">{job.errorMessage}</p>}
        {job.status==='succeeded' && (editablePatch && projectPatch ? <><p className="ai-job-success"><CheckCircle2 size={15}/> Editable project patch is ready. Your existing drawings remain unchanged.</p><p className="ai-task-hint">{projectPatch.addCels.length} new editable cels · {projectPatch.addLayers.length} new layers. Applying creates one undo step; use Ctrl/Cmd+Z to reverse it.</p>{projectPatch.warnings?.map((warning,index)=><p className="ai-task-hint" key={index}>Note: {warning}</p>)}<button type="button" className="ai-generate-button" disabled={appliedJobId===job.id} onClick={()=>{try{onPatch(projectPatch);setAppliedJobId(job.id);setNotice('Editable result applied as a separate undo step. Review it on the canvas, then use Cloud save to persist the updated project.');}catch(reason){setError(friendlyAIError(reason));}}}>{appliedJobId===job.id?'Applied · Undo available':'Apply editable result'}</button></> : <p className="ai-panel-warning"><AlertCircle size={15}/> The provider completed without a non-empty editable Craft Motion project patch. The result is not imported as editable artwork.{job.outputUrl && <> <a href={job.outputUrl} target="_blank" rel="noreferrer">Open preview</a></>}</p>)}
        {job.status==='queued' && <button type="button" className="ai-secondary-button" onClick={() => void cancel()}>Cancel task</button>}
      </section>}
    </div>
  </aside>;
}
