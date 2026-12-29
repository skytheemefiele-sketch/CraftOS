import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clapperboard, LoaderCircle, Sparkles, X } from 'lucide-react';
import { cancelAIJob, createAIJob, getAICapabilities, getAIJob, type AICapabilities } from './client';
import { listAssets, type CraftAsset } from '../api';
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
    select_a_layer_before_component_edit: 'Select a drawing layer before requesting a component edit.'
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

export default function AIStudioPanel({ open, projectId, projectRevision, selectionContext, onPatch, onClose }: { open: boolean; projectId: string | null; projectRevision: number | null; selectionContext: { layerId: string | null; frame: number; strokeIndices: number[] }; onPatch: (patch: unknown) => void; onClose: () => void }) {
  const [capabilities, setCapabilities] = useState<AICapabilities | null>(null);
  const [taskType, setTaskType] = useState<AITaskType>('scene_animation');
  const [prompt, setPrompt] = useState('');
  const [job, setJob] = useState<AIJob | null>(null);
  const [referenceAssets, setReferenceAssets] = useState<CraftAsset[]>([]);
  const [referenceAssetIds, setReferenceAssetIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    listAssets().then(items=>{if(active)setReferenceAssets(items.filter(item=>item.upload_status==='ready'&&item.mime_type.startsWith('image/')));}).catch(()=>{if(active)setReferenceAssets([]);});
    getAICapabilities().then(value => { if (active) setCapabilities(value); }).catch(() => {
      if (active) setCapabilities({ enabled: false, providerConfigured: false, supportedTasks: [], message: 'AI service status is unavailable.' });
    });
    return () => { active = false; };
  }, [open]);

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
  const selected = taskOptions.find(item => item.value === taskType)!;
  const taskCost = capabilities?.taskCosts?.[taskType] ?? 0;
  const editablePatch = !!job?.projectPatch && job.projectPatch.representation !== 'reference-only' && (job.projectPatch.addLayers.length + job.projectPatch.addCels.length > 0);
  const submit = async () => {
    if (!projectId || projectRevision === null) { setError('Save this project to your cloud workspace before starting an AI job.'); return; }
    if (prompt.trim().length < 10) { setError('Describe the artwork or action in at least 10 characters.'); return; }
    setBusy(true); setError(''); setNotice(''); setJob(null);
    try { setJob(await createAIJob({ projectId, baseRevision: projectRevision, taskType, prompt: prompt.trim(), characterReferenceIds: referenceAssetIds, selection: selectionContext })); }
    catch (reason) { setError(friendlyAIError(reason)); }
    finally { setBusy(false); }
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
        {taskOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <p className="ai-task-hint">{selected.hint}</p>
      <label className="ai-field-label" htmlFor="ai-references">Character and style references</label>
      <select id="ai-references" multiple size={Math.min(5,Math.max(2,referenceAssets.length))} value={referenceAssetIds} onChange={event=>setReferenceAssetIds(Array.from(event.target.selectedOptions).map(option=>option.value).slice(0,12))}>
        {referenceAssets.map(asset=><option key={asset.id} value={asset.id}>{asset.mime_type} · {asset.id.slice(0,8)}</option>)}
      </select>
      <p className="ai-task-hint">Select up to 12 uploaded image references. Leave empty to create new characters from the brief. Reference images are sent to the provider using short-lived signed URLs.</p>
      {taskType==='component_edit' && <p className="ai-panel-note"><Sparkles size={15}/><span>Target: frame {selectionContext.frame+1}, layer {selectionContext.layerId||'none'}, {selectionContext.strokeIndices.length} selected strokes. The provider must return a separate editable result; the original stays intact.</span></p>}
      <label className="ai-field-label" htmlFor="ai-prompt">Creative brief</label>
      <textarea id="ai-prompt" rows={6} maxLength={4000} value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Describe the characters, action, setting, art style, camera and timing. For animation, ask for individual editable drawings rather than a flattened video."/>
      <div className="ai-panel-note"><Clapperboard size={16}/><span>Frame-by-frame output is the target. Character rigs are optional; generated frames must remain reviewable and manually editable.</span></div>
      {capabilities?.enabled && taskCost<=0 && <p className="ai-panel-warning"><AlertCircle size={15}/> An administrator must configure the credit cost for this task before generation can be enabled.</p>}
      {taskCost>0 && <p className="ai-task-hint">Credit hold for this task: <strong>{taskCost} credits</strong>. Failed or cancelled jobs are refunded.</p>}
      {!projectId && <p className="ai-panel-warning"><AlertCircle size={15}/> Save this project to the cloud to submit an AI job.</p>}
      {capabilities && (!capabilities.enabled || !capabilities.providerConfigured) && <p className="ai-panel-warning"><AlertCircle size={15}/>{capabilities.message || (!capabilities.enabled ? 'AI jobs are disabled by the administrator.' : 'No AI generation provider is connected yet.')}</p>}
      {error && <p className="ai-panel-error" role="alert">{error}</p>}{notice && <p className="ai-job-success" role="status">{notice}</p>}
      <button type="button" className="ai-generate-button" disabled={busy || !capabilities?.enabled || !capabilities.providerConfigured || !projectId || projectRevision===null || taskCost<=0} onClick={() => void submit()}>
        {busy ? <LoaderCircle className="ai-spin" size={16}/> : <Sparkles size={16}/>} Start AI task
      </button>
      {job && <section className="ai-job-card" aria-live="polite">
        <div className="ai-job-title"><strong>{taskOptions.find(item=>item.value===job.taskType)?.label || 'AI task'}</strong><span>{job.status}</span></div>
        <div className="ai-job-progress"><span style={{ width: Math.max(0,Math.min(100,job.progress))+'%' }}/></div>
        <small>{job.progress}% complete{job.creditsRequired ? ' · '+job.creditsRequired+' credits held' : ''}</small>
        {job.outputUrl && <img className="ai-job-preview" src={job.outputUrl} alt="AI generation preview"/>}
        {job.errorMessage && <p className="ai-panel-error">{job.errorMessage}</p>}
        {job.status==='succeeded' && (editablePatch ? <><p className="ai-job-success"><CheckCircle2 size={15}/> Editable project patch is ready for review. It will add new layers or cels without replacing existing drawings.</p><button type="button" className="ai-generate-button" onClick={()=>{try{onPatch(job.projectPatch);setNotice('Editable result staged. Review it on the canvas, then use Cloud save to persist the updated project.');}catch(reason){setError(friendlyAIError(reason));}}}>Apply editable result</button></> : <p className="ai-panel-warning"><AlertCircle size={15}/> The provider completed without a non-empty editable Craft Motion project patch. The result is not imported as editable artwork.{job.outputUrl && <> <a href={job.outputUrl} target="_blank" rel="noreferrer">Open preview</a></>}</p>)}
        {job.status==='queued' && <button type="button" className="ai-secondary-button" onClick={() => void cancel()}>Cancel task</button>}
      </section>}
    </div>
  </aside>;
}
