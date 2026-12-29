import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateModelCandidate } from '../training/evaluation-gate.mjs';

const report = (metrics={}) => ({
  schemaVersion:1,modelId:'craft-motion-frame-model-candidate',baseModel:'provider-model-v1',
  datasetManifestSha256:'a'.repeat(64),codeRevision:'b'.repeat(40),sampleCount:500,
  metrics:{identityRetention:.95,styleConsistency:.93,temporalStability:.91,keyframePreservation:.99,editableImportRate:.98,artistAcceptanceRate:.82,p95LatencyMs:12000,costPerTask:.15,...metrics}
});
const thresholds={identityRetention:.9,styleConsistency:.9,temporalStability:.9,keyframePreservation:.98,editableImportRate:.95,artistAcceptanceRate:.8,p95LatencyMs:15000,costPerTask:.2};

test('passes a fully documented candidate that clears all quality, latency and cost gates',()=>{
  assert.deepEqual(evaluateModelCandidate(report(),thresholds),{passed:true,blockers:[]});
});

test('blocks a candidate that fails temporal stability or keyframe preservation',()=>{
  const result=evaluateModelCandidate(report({temporalStability:.72,keyframePreservation:.94}),thresholds);
  assert.equal(result.passed,false);
  assert.ok(result.blockers.some(reason=>reason.includes('temporalStability below minimum')));
  assert.ok(result.blockers.some(reason=>reason.includes('keyframePreservation below minimum')));
});

test('blocks reports without dataset provenance and a source-code revision',()=>{
  const candidate=report();candidate.datasetManifestSha256='unknown';candidate.codeRevision='main';
  const result=evaluateModelCandidate(candidate,thresholds);
  assert.ok(result.blockers.some(reason=>reason.includes('datasetManifestSha256')));
  assert.ok(result.blockers.some(reason=>reason.includes('codeRevision')));
});

test('blocks model candidates exceeding latency or cost ceilings',()=>{
  const result=evaluateModelCandidate(report({p95LatencyMs:30000,costPerTask:1}),thresholds);
  assert.ok(result.blockers.some(reason=>reason.includes('p95LatencyMs above maximum')));
  assert.ok(result.blockers.some(reason=>reason.includes('costPerTask above maximum')));
});
