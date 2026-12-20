export const WRITING_FORMATS = Object.freeze(['script', 'essay', 'novel', 'article', 'poem', 'email', 'speech']);
export const WRITING_LENGTHS = Object.freeze({ concise: 512, standard: 1024, long: 2048 });
export const WRITING_MODES = Object.freeze(['draft', 'outline']);

export function validateWritingInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Provide writing settings.' };
  const format = typeof body.format === 'string' ? body.format : '';
  const mode = typeof body.mode === 'string' ? body.mode : '';
  const length = typeof body.length === 'string' ? body.length : '';
  const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
  const audience = typeof body.audience === 'string' ? body.audience.trim() : '';
  const tone = typeof body.tone === 'string' ? body.tone.trim() : '';
  if (!WRITING_FORMATS.includes(format)) return { error: 'Choose a supported writing format.' };
  if (!WRITING_MODES.includes(mode)) return { error: 'Choose draft or outline.' };
  if (!Object.hasOwn(WRITING_LENGTHS, length)) return { error: 'Choose a supported length.' };
  if (topic.length < 3 || topic.length > 1200) return { error: 'Topic or brief must be between 3 and 1,200 characters.' };
  if (audience.length > 120 || tone.length > 120) return { error: 'Audience and tone must each be 120 characters or fewer.' };
  return { value: { format, mode, length, maxTokens: WRITING_LENGTHS[length], topic, audience, tone } };
}

export function makeWritingMessages(input) {
  const { format, mode, length, topic, audience, tone } = input;
  const task = mode === 'outline' ? 'Create a useful, well-structured outline' : 'Write an original first draft';
  const details = [audience && `Audience: ${audience}`, tone && `Tone: ${tone}`].filter(Boolean).join('\n');
  return [
    { role: 'system', content: 'You are a careful writing assistant. Follow the requested format and produce only the requested writing, without claiming factual certainty or inventing citations. Keep the response within the requested length.' },
    { role: 'user', content: `${task} for a ${format}. Requested length: ${length}.${details ? `\n${details}` : ''}\nTopic or brief:\n${topic}` }
  ];
}
