import assert from 'node:assert/strict';
import { test } from 'node:test';
import { uploadHighlightFile } from '../src/lib/highlightUpload.js';

test('confirmation uploads the selected file, reports progress and surfaces errors', async () => {
  const previous = globalThis.XMLHttpRequest;
  let status = 201;
  let body: unknown = { url: '/uploads/test.png', mimeType: 'image/png', sizeBytes: 3 };
  let sent: FormData | undefined;
  class FakeXHR {
    static latest: FakeXHR;
    status = status;
    responseText = JSON.stringify(body);
    withCredentials = false;
    timeout = 0;
    upload: { onprogress?: (event: {lengthComputable: boolean; loaded: number; total: number}) => void } = {};
    onload?: () => void;
    onerror?: () => void;
    ontimeout?: () => void;
    onabort?: () => void;
    constructor() { FakeXHR.latest = this; }
    open(method: string, url: string) { assert.equal(method, 'POST'); assert.equal(url, '/api/upload'); }
    setRequestHeader() {}
    send(data: FormData) { sent = data; }
    abort() { this.onabort?.(); }
  }
  globalThis.XMLHttpRequest = FakeXHR as unknown as typeof XMLHttpRequest;
  try {
    const file = new File(['abc'], 'local.png', { type: 'image/png' });
    const progress: number[] = [];
    const pending = uploadHighlightFile(file, value => progress.push(value), new AbortController().signal);
    assert.equal(sent?.get('file') instanceof File, true);
    assert.equal((sent?.get('file') as File).name, 'local.png');
    assert.equal(FakeXHR.latest.withCredentials, true);
    FakeXHR.latest.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 });
    FakeXHR.latest.onload?.();
    assert.deepEqual(await pending, body);
    assert.deepEqual(progress, [50, 100]);

    status = 415;
    body = { error: 'Format refusé' };
    const refused = uploadHighlightFile(file, () => {}, new AbortController().signal);
    FakeXHR.latest.onload?.();
    await assert.rejects(refused, /Format refusé/);

    const controller = new AbortController();
    const aborted = uploadHighlightFile(file, () => {}, controller.signal);
    controller.abort();
    await assert.rejects(aborted, /annulé/);
  } finally {
    globalThis.XMLHttpRequest = previous;
  }
});
