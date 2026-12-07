/**
 * Main-thread client for the pipeline worker. Promise-based, typed, cancellable:
 *
 *   const client = new PipelineClient();
 *   const summary = await client.load(file, setStage);      // Setup screen data
 *   const again   = await client.reparse('MDY', setStage);  // only after the DD/MM prompt
 *   const result  = await client.build(senderMap, summary.preview.year, setStage);
 *   client.terminate();                                     // "Start over"
 *
 * Rejections are always PipelineClientError with a stable `code` and a user-safe message.
 */
import type { DateOrder, SenderMap } from '../types';
import type {
  BuildResult,
  MainToPipeline,
  ParseSummary,
  PipelineErrorCode,
  PipelineStage,
  PipelineToMain,
} from './protocol';

export class PipelineClientError extends Error {
  readonly code: PipelineErrorCode;
  constructor(code: PipelineErrorCode, message: string) {
    super(message);
    this.name = 'PipelineClientError';
    this.code = code;
  }
}

/** The subset of Worker used here (lets tests pass a fake). */
export interface PipelineWorkerLike {
  postMessage(message: MainToPipeline): void;
  terminate(): void;
  onmessage: ((ev: MessageEvent<PipelineToMain>) => unknown) | null;
  onerror: ((ev: ErrorEvent) => unknown) | null;
  onmessageerror: ((ev: MessageEvent) => unknown) | null;
}

type ProgressFn = (stage: PipelineStage) => void;

interface Pending {
  kind: 'parsed' | 'built';
  resolve: (value: ParseSummary | BuildResult) => void;
  reject: (err: PipelineClientError) => void;
  onProgress: ProgressFn | undefined;
}

function defaultWorker(): PipelineWorkerLike {
  return new Worker(new URL('./pipeline.worker.ts', import.meta.url), {
    type: 'module',
    name: 'pipeline',
  }) as unknown as PipelineWorkerLike;
}

export class PipelineClient {
  private worker: PipelineWorkerLike | null;
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();

  constructor(createWorker: () => PipelineWorkerLike = defaultWorker) {
    this.worker = createWorker();
    this.worker.onmessage = (ev) => this.onMessage(ev.data);
    this.worker.onerror = (ev) => {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      this.failAll('internal', 'The processing worker stopped unexpectedly. Please try again.');
    };
    this.worker.onmessageerror = () => this.failAll('internal', 'The processing worker sent an unreadable reply.');
  }

  get alive(): boolean {
    return this.worker !== null;
  }

  /** Reads and parses the upload inside the worker (the File is posted, never read here). */
  load(file: Blob, onProgress?: ProgressFn): Promise<ParseSummary> {
    const name = (file as { name?: unknown }).name;
    return this.request<ParseSummary>(
      'parsed',
      (id) => ({ type: 'load', id, file, ...(typeof name === 'string' && name ? { fileName: name } : {}) }),
      onProgress,
    );
  }

  /** Re-parses the kept text with the date order the user picked. */
  reparse(dateOrder: DateOrder, onProgress?: ProgressFn): Promise<ParseSummary> {
    return this.request<ParseSummary>('parsed', (id) => ({ type: 'reparse', id, dateOrder }), onProgress);
  }

  /** Applies merges/renames, filters the year and computes stats + AI input. */
  build(senderMap: SenderMap, year: number, onProgress?: ProgressFn): Promise<BuildResult> {
    return this.request<BuildResult>('built', (id) => ({ type: 'build', id, senderMap, year }), onProgress);
  }

  /** Stops the worker and rejects anything pending with code 'terminated'. Safe to call twice. */
  terminate(): void {
    const w = this.worker;
    this.worker = null;
    if (w) {
      w.onmessage = null;
      w.onerror = null;
      w.onmessageerror = null;
      try {
        w.terminate();
      } catch {
        /* ignore */
      }
    }
    this.failAll('terminated', 'Processing was cancelled.');
  }

  private request<T extends ParseSummary | BuildResult>(
    kind: Pending['kind'],
    make: (id: number) => MainToPipeline,
    onProgress: ProgressFn | undefined,
  ): Promise<T> {
    const worker = this.worker;
    if (!worker) return Promise.reject(new PipelineClientError('terminated', 'Processing was cancelled.'));
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        kind,
        resolve: resolve as (v: ParseSummary | BuildResult) => void,
        reject,
        onProgress,
      });
      try {
        worker.postMessage(make(id));
      } catch {
        this.pending.delete(id);
        reject(new PipelineClientError('internal', 'Could not hand the file to the processing worker.'));
      }
    });
  }

  private onMessage(msg: PipelineToMain): void {
    const p = this.pending.get(msg?.id);
    if (!p) return;
    switch (msg.type) {
      case 'progress':
        try {
          p.onProgress?.(msg.stage);
        } catch {
          /* a UI callback error must not break the pipeline */
        }
        return;
      case 'parsed':
        this.pending.delete(msg.id);
        if (p.kind === 'parsed') p.resolve(msg.summary);
        else p.reject(new PipelineClientError('internal', 'Unexpected reply from the processing worker.'));
        return;
      case 'built':
        this.pending.delete(msg.id);
        if (p.kind === 'built') p.resolve(msg.result);
        else p.reject(new PipelineClientError('internal', 'Unexpected reply from the processing worker.'));
        return;
      case 'error':
        this.pending.delete(msg.id);
        p.reject(new PipelineClientError(msg.code, msg.message));
        return;
      default:
        return;
    }
  }

  private failAll(code: PipelineErrorCode, message: string): void {
    const all = [...this.pending.values()];
    this.pending.clear();
    for (const p of all) p.reject(new PipelineClientError(code, message));
  }
}

/** Normalises anything thrown by the client into { code, message }. */
export function asPipelineError(err: unknown): PipelineClientError {
  if (err instanceof PipelineClientError) return err;
  return new PipelineClientError('internal', 'Something went wrong while reading this chat.');
}
