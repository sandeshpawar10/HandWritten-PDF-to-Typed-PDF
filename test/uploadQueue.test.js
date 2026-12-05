import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as settle } from 'node:timers/promises';
import { UploadQueue } from '../src/services/uploadQueue.js';

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { resolve, promise };
}

test('overlapping selections share one queue; removed files never start', async () => {
  const first = deferred();
  const calls = [];
  const queue = new UploadQueue(file => {
    calls.push(file);
    return file === 1 ? first.promise : { text: String(file) };
  }, () => {}, () => {});
  queue.add([1, 2]);
  queue.add([3]);
  queue.remove([...queue.jobs.keys()][1]);
  assert.deepEqual(calls, [1]);
  first.resolve({ text: 'first' });
  await settle();
  assert.deepEqual(calls, [1, 3]);
  assert.ok([...queue.jobs.values()].every(job => job.status === 'completed'));
});

test('pending saves stay visible; retry saves the same ID without repeating OCR', async () => {
  const first = deferred();
  let conversions = 0;
  const saves = [];
  const queue = new UploadQueue(() => {
    conversions++;
    return { text: 'हिंदी', formattedPdf: 'lossy' };
  }, job => {
    saves.push(job.id);
    if (saves.length === 1) return first.promise;
    if (saves.length === 2) throw new Error('offline');
  }, () => {});
  queue.add([1, 2]);
  await settle();
  const [a, b] = queue.jobs.values();
  queue.remove(a.id);
  assert.equal(queue.jobs.get(a.id).status, 'saving');
  assert.equal(b.status, 'failed');
  assert.equal(b.formattedPdf, null);
  queue.retry(b.id);
  queue.retry(b.id);
  first.resolve();
  await settle();
  assert.equal(conversions, 2);
  assert.deepEqual(saves, [a.id, b.id, b.id]);
  assert.equal(b.status, 'completed');
});

test('sign-out discards late results and queued files', async () => {
  const result = deferred();
  let saves = 0;
  const queue = new UploadQueue(() => result.promise, () => saves++, () => {});
  queue.add([1, 2]);
  queue.dispose();
  result.resolve({ text: 'private' });
  await settle();
  assert.equal(saves, 0);
  assert.equal(queue.jobs.size, 0);
});

test('repeated progress expires, but scheduled rate-limit waits are respected', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let report;
  const queue = new UploadQueue((file, progress) => {
    report = progress;
    return file === 1 ? new Promise(() => {}) : { text: 'next' };
  }, () => {}, () => {});
  queue.add([1, 2]);
  const [first, second] = queue.jobs.values();
  report({ waitMs: 300000 });
  t.mock.timers.tick(300000);
  assert.equal(first.status, 'converting');
  report({ percent: 10 });
  t.mock.timers.tick(170000);
  report({ percent: 10 });
  t.mock.timers.tick(10000);
  await settle();
  assert.equal(first.status, 'failed');
  assert.equal(second.status, 'completed');
});
