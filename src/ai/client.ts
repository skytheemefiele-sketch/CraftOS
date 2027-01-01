import { apiRequest } from '../api';
import type { AIJob, AITaskType } from './contracts';

export type AICapabilities = {
  enabled: boolean;
  providerConfigured: boolean;
  providerMode?: 'free' | 'metered' | 'pollinations';
  freeInference?: boolean;
  creditsRequired?: boolean;
  supportedTasks: AITaskType[];
  taskCosts?: Partial<Record<AITaskType, number>>;
  message?: string;
};

export async function getAICapabilities(): Promise<AICapabilities> {
  return apiRequest<AICapabilities>('/api/ai/capabilities');
}

export async function createAIJob(input: {
  projectId: string;
  baseRevision: number;
  taskType: AITaskType;
  prompt: string;
  requestKey?: string;
  characterReferenceIds?: string[];
  sceneSettings?: { fps?: number; durationFrames?: number; width?: number; height?: number };
  selection?: { layerId: string | null; frame: number; strokeIndices: number[] };
}): Promise<AIJob> {
  return apiRequest<{ job: AIJob }>('/api/ai/jobs', {
    method: 'POST',
    body: JSON.stringify({ ...input, requestKey: input.requestKey ?? crypto.randomUUID() })
  }).then(result => result.job);
}

export async function getAIJob(id: string): Promise<AIJob> {
  return apiRequest<{ job: AIJob }>(`/api/ai/jobs/${encodeURIComponent(id)}`).then(result => result.job);
}

export async function cancelAIJob(id: string): Promise<void> {
  await apiRequest<void>(`/api/ai/jobs/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
}
