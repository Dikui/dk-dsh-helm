import path from 'node:path';

export const usage = [
  'Usage: /boost [--single-pass | --rounds <1|2>] <task>',
  '[@file relative/source.js]   (optional, 0–8 workspace-relative files to sample)',
  '[@check <foreground command>] (optional, foreground acceptance command)',
  '',
  'Supports both implementation (DeepCoder) and root-cause investigation (DeepInvestigator).',
  'When @check fails or the blind reviewer marks VERDICT: REVISE, Boost automatically runs one',
  'improvement worker pass and re-verifies (use --single-pass to disable the improvement round).',
  '',
  'Examples:',
  '/boost Investigate why reconnect leaks sockets under retry pressure',
  '/boost Fix clamp for negative values\n@file src/clamp.js\n@check node --test',
].join('\n');

export function parseRequest(input) {
  const files = [], taskLines = [];
  let command = '';
  let maxRounds = 2;
  let roundsSet = false;
  if (typeof input !== 'string' || input.length > 12000 || input.includes('\0')) throw new Error(usage);
  for (const raw of input.trim().split(/\r?\n/u)) {
    const line = raw.trim();
    if (/^@file(?:\s|$)/u.test(line)) {
      const file = line.slice(5).trim();
      if (!file || file.length > 512 || files.length >= 8 || files.includes(file) || path.posix.isAbsolute(file) || path.win32.isAbsolute(file) || file.split(/[\\/]/u).includes('..')) throw new Error(usage);
      files.push(file);
    } else if (/^@check(?:\s|$)/u.test(line)) {
      if (command || !(command = line.slice(6).trim()) || command.length > 2000) throw new Error(usage);
    } else {
      taskLines.push(raw);
    }
  }

  const firstIdx = taskLines.findIndex(line => line.trim() !== '');
  if (firstIdx >= 0) {
    const tokens = taskLines[firstIdx].trim().split(/\s+/u);
    const kept = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      if (token === '--single-pass' || token === '--no-fix') {
        if (roundsSet) throw new Error(usage);
        maxRounds = 1;
        roundsSet = true;
      } else if (token === '--rounds') {
        const val = Number(tokens[i + 1]);
        if (roundsSet || !Number.isInteger(val) || val < 1 || val > 2) throw new Error(usage);
        maxRounds = val;
        roundsSet = true;
        i += 1;
      } else if (token.startsWith('--rounds=')) {
        const val = Number(token.slice('--rounds='.length));
        if (roundsSet || !Number.isInteger(val) || val < 1 || val > 2) throw new Error(usage);
        maxRounds = val;
        roundsSet = true;
      } else {
        kept.push(token);
      }
    }
    taskLines[firstIdx] = kept.join(' ');
  }

  const task = taskLines.join('\n').trim();
  if (!task) throw new Error(usage);
  return { task, files, command, maxRounds };
}
