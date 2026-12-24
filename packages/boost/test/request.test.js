import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRequest } from '../src/request.js';

test('parseRequest supports natural /boost <task> as well as optional @file, @check, and --rounds flags', () => {
  const plain = parseRequest('Investigate why reconnect leaks sockets under retry pressure');
  assert.deepEqual(plain, {
    task: 'Investigate why reconnect leaks sockets under retry pressure',
    files: [],
    command: '',
    maxRounds: 2,
  });

  const single = parseRequest('--single-pass Fix clamp(-1)\nPreserve positive values.\n@file src/clamp.js\n@check node --test');
  assert.deepEqual(single, {
    task: 'Fix clamp(-1)\nPreserve positive values.',
    files: ['src/clamp.js'],
    command: 'node --test',
    maxRounds: 1,
  });

  const roundsEq = parseRequest('--rounds=2 Fix clamp(-1)\n@file src/clamp.js');
  assert.equal(roundsEq.maxRounds, 2);
  assert.deepEqual(roundsEq.files, ['src/clamp.js']);
  assert.equal(roundsEq.command, '');

  for (const bad of [
    '',
    '   ',
    'fix\n@file ../key\n@check ls',
    'fix\n@file /etc/passwd',
    'fix\n@check ls\n@check ls',
    '@check ls',
    '--rounds 3 fix it',
    '--single-pass --rounds 1 fix it',
  ]) {
    assert.throws(() => parseRequest(bad), bad);
  }
});
