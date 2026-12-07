/** Messages between the main thread (client.ts) and the AI worker (worker.ts). */
import type { AiInput, AiResults } from '../types';
import type { AiContent } from './content';

export interface RunRequest {
  type: 'run';
  input: AiInput;
  content: AiContent;
}

export type MainToWorker = RunRequest;

export type WorkerToMain =
  /** Worker script loaded and accepted the job. */
  | { type: 'started' }
  | { type: 'download'; progress: number; loadedBytes?: number; totalBytes?: number }
  | { type: 'running'; progress: number }
  | { type: 'done'; results: AiResults }
  /** Error text never contains chat text (only library/network messages). */
  | { type: 'error'; error: string };
