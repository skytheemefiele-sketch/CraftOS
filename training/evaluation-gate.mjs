import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const HIGHER_IS_BETTER = ['identityRetention','styleConsistency','temporalStability','keyframePreservation','editableImportRate','artistAcceptanceRate'];
const LOWER_IS_BETTER = ['p95LatencyMs','costPerTask'];

export function evaluateModelCandidate(report, thresholds) {
  const blockers = [];
  if (!report || typeof report !== 'object' || Array.isArray(report)) return { passed:false, blockers:['evaluation report must be an object'] };
  if (report.schemaVersion !== 1) blockers.push('schemaVersion must be 1');
  if (typeof report.modelId !== 'string' || !report.modelId.trim()) blockers.push('modelId is required');
  if (typeof report.baseModel !== 'string' || !report.baseModel.trim()) blockers.push('baseModel is required');
  if (typeof report.datasetManifestSha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(report.datasetManifestSha256)) blockers.push('datasetManifestSha256 must be a SHA-256 hash');
  if (typeof report.codeRevision !== 'string' || !/^[a-f0-9]{40,64}$/i.test(report.codeRevision)) blockers.push('codeRevision must be a Git commit SHA');
  if (!Number.isSafeInteger(report.sampleCount) || report.sampleCount < 1) blockers.push('sampleCount must be positive');
  if (!report.metrics || typeof report.metrics !== 'object' || Array.isArray(report.metrics)) blockers.push('metrics are required');
  if (!thresholds || typeof thresholds !== 'object' || Array.isArray(thresholds)) blockers.push('thresholds are required');
  if (blockers.length) return { passed:false, blockers };

  for (const metric of HIGHER_IS_BETTER) {
    const actual = report.metrics[metric], minimum = thresholds[metric];
    if (!Number.isFinite(actual) || actual < 0 || actual > 1) blockers.push(metric+' must be between 0 and 1');
    else if (!Number.isFinite(minimum) || minimum < 0 || minimum > 1) blockers.push('threshold for '+metric+' must be between 0 and 1');
    else if (actual < minimum) blockers.push(metric+' below minimum: '+actual+' < '+minimum);
  }
  for (const metric of LOWER_IS_BETTER) {
    const actual = report.metrics[metric], maximum = thresholds[metric];
    if (!Number.isFinite(actual) || actual < 0) blockers.push(metric+' must be a non-negative number');
    else if (!Number.isFinite(maximum) || maximum < 0) blockers.push('threshold for '+metric+' must be non-negative');
    else if (actual > maximum) blockers.push(metric+' above maximum: '+actual+' > '+maximum);
  }
  return { passed:blockers.length===0, blockers };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [reportPath,thresholdPath] = process.argv.slice(2);
  if (!reportPath || !thresholdPath) {
    process.stderr.write('Usage: node training/evaluation-gate.mjs <evaluation-report.json> <thresholds.json>\n');
    process.exitCode = 2;
  } else {
    try {
      const report = JSON.parse(await readFile(reportPath,'utf8'));
      const thresholds = JSON.parse(await readFile(thresholdPath,'utf8'));
      const result = evaluateModelCandidate(report,thresholds);
      if (!result.passed) {
        process.stderr.write('Model candidate blocked:\n- '+result.blockers.join('\n- ')+'\n');
        process.exitCode = 1;
      } else process.stdout.write('Model candidate passed all configured promotion gates.\n');
    } catch (error) {
      process.stderr.write('Could not evaluate model candidate: '+(error instanceof Error?error.message:'unknown error')+'\n');
      process.exitCode = 1;
    }
  }
}
