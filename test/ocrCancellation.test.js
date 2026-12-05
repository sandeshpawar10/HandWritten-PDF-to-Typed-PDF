import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { runGeminiOCR } from '../server/services/geminiOcrService.js';
import { handleClearCache } from '../server/controllers/apiController.js';

test('cancelling a PDF aborts the provider request and stops queued pages', async t => {
  process.env.GEMINI_API_KEY = 'offline-test';
  const pdf = await PDFDocument.create();
  pdf.addPage();
  pdf.addPage();
  const document_url = 'data:application/pdf;base64,' + Buffer.from(await pdf.save()).toString('base64');
  const controller = new AbortController();
  let calls = 0;
  let aborted = false;
  t.mock.method(globalThis, 'fetch', async (url, { signal }) => {
    calls++;
    controller.abort();
    aborted = signal.aborted;
    signal.throwIfAborted();
    throw new Error('Cancellation failed');
  });
  await assert.rejects(runGeminiOCR({ document: { document_url } }, undefined, controller.signal));
  assert.equal(aborted, true);
  assert.equal(calls, 1);
});

test('an ordinary signed-in user cannot clear the shared cache', async () => {
  let status;
  await handleClearCache({ user: { uid: 'sample' } }, {
    status(code) { status = code; return this; },
    json() {}
  });
  assert.equal(status, 403);
});
