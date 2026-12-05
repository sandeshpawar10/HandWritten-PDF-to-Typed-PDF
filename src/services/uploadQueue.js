import { needsBrowserPdf } from '../lib/pdfText.js';

// Conversion is serial. Firestore acknowledgements can wait offline, so saves
// remain visible independently and never occupy the conversion slot.
export class UploadQueue {
  constructor(convert, save, publish, notify) {
    this.convert = convert;
    this.save = save;
    this.publish = () => publish(Array.from(this.jobs.values(), item => ({ ...item })));
    this.notify = notify;
    this.jobs = new Map();
  }

  update(job, changes) {
    if (!this.jobs.has(job.id)) return;
    Object.assign(job, changes);
    if (changes.status === 'failed' || changes.status === 'completed') this.notify?.(job);
    this.publish();
  }

  add(files) {
    for (const file of files) {
      const job = { id: crypto.randomUUID(), file, status: 'pending' };
      this.jobs.set(job.id, job);
    }
    this.publish();
    this.next();
  }

  remove(id) {
    const job = this.jobs.get(id);
    if (!job || job.status === 'saving') return;
    this.jobs.delete(id);
    this.publish();
    if (this.active?.job === job) {
      this.active.controller.abort();
      this.active = null;
      this.next();
    }
  }

  retry(id) {
    const job = this.jobs.get(id);
    if (job?.status !== 'failed') return;
    this.jobs.delete(id);
    this.jobs.set(id, job);
    this.update(job, { status: 'pending', error: null, progress: null });
    this.next();
  }

  dispose() {
    this.jobs.clear();
    this.active?.controller.abort();
    this.active = null;
  }

  async persist(job) {
    this.update(job, { status: 'saving', progress: null });
    try {
      await this.save(job);
      this.update(job, { status: 'completed' });
    } catch (error) {
      this.update(job, { status: 'failed', error: 'Save failed. Retry to save the converted text. ' + error.message });
    }
  }

  async next() {
    if (this.active) return;
    const job = [...this.jobs.values()].find(item => item.status === 'pending');
    if (!job) return;
    const controller = new AbortController();
    this.active = { job, controller };
    let timer;
    const watchProgress = (wait = 0) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        controller.abort();
        this.update(job, { status: 'failed', error: 'No progress for 3 minutes. Retry to resume saved pages.' });
        this.active = null;
        this.next();
      }, 180000 + wait);
    };
    controller.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    try {
      if (!job.content) {
        this.update(job, { status: 'converting' });
        watchProgress();
        let highestPage = 0;
        let highestPercent = 0;
        const result = await this.convert(job.file, progress => {
          if (controller.signal.aborted) return;
          if (progress.waitMs || progress.current > highestPage || progress.percent > highestPercent) {
            watchProgress(progress.waitMs);
            highestPage = Math.max(highestPage, progress.current || 0);
            highestPercent = Math.max(highestPercent, progress.percent || 0);
          }
          if (progress.percent !== 100) this.update(job, { progress });
        }, controller.signal);
        if (controller.signal.aborted) return;
        if (!result.text?.trim()) throw new Error('No text extracted.');
        Object.assign(job, result, { content: result.text });
        if (needsBrowserPdf(result.text)) job.formattedPdf = null;
      }
      void this.persist(job);
    } catch (error) {
      if (controller.signal.aborted) return;
      this.update(job, { status: 'failed', error: error.message || 'Conversion failed.' });
    } finally {
      clearTimeout(timer);
      if (this.active?.controller === controller) {
        this.active = null;
        this.next();
      }
    }
  }
}
