import { readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';

console.log = (...args) => console.error(...args);
const { env, pipeline } = await import('@huggingface/transformers');
env.allowRemoteModels = false;
env.localModelPath = dirname(process.argv[2]);
const stories = JSON.parse(readFileSync(0, 'utf8'));
const generator = await pipeline('summarization', basename(process.argv[2]), {
  dtype: 'q8', device: 'cpu', local_files_only: true,
  session_options: {
    intraOpNumThreads: 4, interOpNumThreads: 1,
    enableCpuMemArena: false, enableMemPattern: false, graphOptimizationLevel: 'basic',
  },
});
const summaries = [];
try {
  for (const story of stories) {
    if (!story.description || story.description.length < 45) {
      summaries.push(null);
      continue;
    }
    const result = await generator(`${story.headline}. ${story.description}`, {
      min_length: 8, max_new_tokens: 55, do_sample: false, num_beams: 2, no_repeat_ngram_size: 3,
    });
    summaries.push(result[0]?.summary_text?.trim() ?? null);
  }
} finally {
  await generator.dispose();
}
process.stdout.write(JSON.stringify(summaries));
