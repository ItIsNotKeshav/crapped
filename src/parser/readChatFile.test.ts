import { describe, expect, it } from 'vitest';
import {
  TextReader,
  Uint8ArrayReader,
  Uint8ArrayWriter,
  ZipReader,
  ZipWriter,
  configure,
  type FileEntry,
} from '@zip.js/zip.js';
import { ParseError, parseChatText, readChatFile } from './index';
import { BOM } from './__fixtures__/chars';
import { ANDROID_24H_DMY } from './__fixtures__/android';
import { IOS_24H_MDY } from './__fixtures__/iphone';

configure({ useWebWorkers: false });

interface ZipItem {
  name: string;
  text?: string;
  bytes?: Uint8Array;
  level?: number;
}

async function makeZip(items: ZipItem[]): Promise<Uint8Array> {
  const writer = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });
  for (const item of items) {
    const reader = item.text !== undefined ? new TextReader(item.text) : new Uint8ArrayReader(item.bytes ?? new Uint8Array());
    await writer.add(item.name, reader, { level: item.level ?? 6 });
  }
  return writer.close();
}

/** Deterministic, incompressible-ish bytes standing in for a photo. */
function fakeMedia(size: number): Uint8Array {
  const out = new Uint8Array(size);
  let seed = 7;
  for (let i = 0; i < size; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    out[i] = seed >>> 16;
  }
  return out;
}

const blobOf = (bytes: Uint8Array) => new Blob([bytes.slice().buffer]);

/** Byte range [start, end) holding an entry's compressed data. */
function dataRange(bytes: Uint8Array, entry: FileEntry): [number, number] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nameLen = view.getUint16(entry.offset + 26, true);
  const extraLen = view.getUint16(entry.offset + 28, true);
  const start = entry.offset + 30 + nameLen + extraLen;
  return [start, start + entry.compressedSize];
}

async function entriesOf(bytes: Uint8Array): Promise<FileEntry[]> {
  const reader = new ZipReader(new Uint8ArrayReader(bytes), { useWebWorkers: false });
  const entries = await reader.getEntries();
  await reader.close();
  return entries.filter((e): e is FileEntry => !e.directory);
}

/** A Blob that records every byte range zip.js asks for. */
class TrackingBlob extends Blob {
  readonly reads: [number, number][];
  constructor(parts: BlobPart[], reads: [number, number][] = []) {
    super(parts);
    this.reads = reads;
  }
  override slice(start?: number, end?: number, contentType?: string): Blob {
    const s = start ?? 0;
    const e = end ?? this.size;
    this.reads.push([s < 0 ? this.size + s : s, e < 0 ? this.size + e : e]);
    return super.slice(start, end, contentType);
  }
}

describe('readChatFile: .txt', () => {
  it('decodes UTF-8 and strips the BOM', async () => {
    const file = new Blob([`${BOM}${ANDROID_24H_DMY}`]);
    const out = await readChatFile(file, 'WhatsApp Chat with Goa Gang.txt');
    expect(out.text.charCodeAt(0)).not.toBe(0xfeff);
    expect(out.text).toBe(ANDROID_24H_DMY);
    expect(out.fileName).toBe('WhatsApp Chat with Goa Gang.txt');
  });

  it('uses File.name when no file name is passed', async () => {
    const file = new File([ANDROID_24H_DMY], 'WhatsApp Chat with Goa Gang.txt', { type: 'text/plain' });
    expect((await readChatFile(file)).fileName).toBe('WhatsApp Chat with Goa Gang.txt');
  });

  it('decodes UTF-16 when it carries a BOM', async () => {
    const text = '\u{928}\u{92E}\u{938}\u{94D}\u{924}\u{947} 12/03/26';
    const bytes = new Uint8Array(2 + text.length * 2);
    bytes[0] = 0xff;
    bytes[1] = 0xfe;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      bytes[2 + i * 2] = c & 0xff;
      bytes[3 + i * 2] = c >> 8;
    }
    expect((await readChatFile(new Blob([bytes]), 'chat.txt')).text).toBe(text);
  });

  it('rejects empty files', async () => {
    await expect(readChatFile(new Blob([]), 'chat.txt')).rejects.toMatchObject({ code: 'empty' });
    await expect(readChatFile(new Blob(['  \n ']), 'chat.txt')).rejects.toMatchObject({ code: 'empty' });
  });

  it('rejects binary files and fake zips', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
    await expect(readChatFile(new Blob([png]), 'photo.png')).rejects.toMatchObject({ code: 'unsupported-file' });
    await expect(readChatFile(new Blob(['not a zip']), 'chat.zip')).rejects.toBeInstanceOf(ParseError);
    await expect(readChatFile(new Blob(['not a zip']), 'chat.zip')).rejects.toMatchObject({ code: 'unsupported-file' });
  });
});

describe('readChatFile: .zip', () => {
  it('reads _chat.txt from an iPhone zip and keeps the outer name for the title', async () => {
    const zip = await makeZip([
      { name: '__MACOSX/._chat.txt', bytes: new Uint8Array([0, 5, 22, 7, 0, 2, 0, 0]) },
      { name: '00000012-PHOTO-2026-03-14-21-15-02.jpg', bytes: fakeMedia(2048) },
      { name: '_chat.txt', text: IOS_24H_MDY },
    ]);
    const out = await readChatFile(blobOf(zip), 'WhatsApp Chat - Goa Gang.zip');
    expect(out).toEqual({ text: IOS_24H_MDY, fileName: 'WhatsApp Chat - Goa Gang.zip' });
    expect(parseChatText(out.text, { fileName: out.fileName }).title).toBe('Goa Gang');
  });

  it('prefers "WhatsApp Chat*.txt" in an Android zip, even over a larger .txt', async () => {
    const zip = await makeZip([
      { name: 'notes.txt', text: 'x'.repeat(50_000) },
      { name: 'WhatsApp Chat with Goa Gang.txt', text: ANDROID_24H_DMY },
      { name: 'IMG-20260312-WA0001.jpg', bytes: fakeMedia(1024) },
    ]);
    const out = await readChatFile(blobOf(zip), 'WhatsApp Chat with Goa Gang.zip');
    expect(out).toEqual({ text: ANDROID_24H_DMY, fileName: 'WhatsApp Chat with Goa Gang.txt' });
  });

  it('falls back to the largest .txt', async () => {
    const zip = await makeZip([
      { name: 'readme.txt', text: 'tiny' },
      { name: 'export/chat-export.txt', text: ANDROID_24H_DMY },
    ]);
    const out = await readChatFile(blobOf(zip), 'export.zip');
    expect(out.text).toBe(ANDROID_24H_DMY);
  });

  it('detects a zip by magic bytes regardless of name', async () => {
    const zip = await makeZip([{ name: '_chat.txt', text: IOS_24H_MDY }]);
    expect((await readChatFile(blobOf(zip), 'upload.txt')).text).toBe(IOS_24H_MDY);
    expect((await readChatFile(blobOf(zip))).text).toBe(IOS_24H_MDY);
  });

  it('throws no-chat-file when the zip has no .txt', async () => {
    const zip = await makeZip([{ name: 'IMG-20260312-WA0001.jpg', bytes: fakeMedia(512) }]);
    await expect(readChatFile(blobOf(zip), 'media.zip')).rejects.toMatchObject({ code: 'no-chat-file' });
  });

  it('never decompresses media entries', async () => {
    const zip = await makeZip([
      { name: 'IMG-20260312-WA0001.jpg', bytes: fakeMedia(300_000) },
      { name: 'WhatsApp Chat with Goa Gang.txt', text: ANDROID_24H_DMY },
      { name: 'VID-20260312-WA0002.mp4', bytes: fakeMedia(300_000) },
    ]);
    const entries = await entriesOf(zip);
    const media = entries.filter((e) => !e.filename.endsWith('.txt'));
    expect(media).toHaveLength(2);

    // Corrupt every media entry: garbage deflate data (0xFF = reserved block type).
    const ranges = media.map((e) => dataRange(zip, e));
    for (const [start, end] of ranges) zip.fill(0xff, start, end);

    // Sanity check: reading a corrupted media entry really does throw.
    const check = new ZipReader(new Uint8ArrayReader(zip), { useWebWorkers: false });
    const corrupted = (await check.getEntries()).find((e): e is FileEntry => e.filename === 'IMG-20260312-WA0001.jpg');
    await expect(corrupted!.getData(new Uint8ArrayWriter())).rejects.toThrow();
    await check.close();

    // readChatFile still succeeds, and never even reads the media bytes.
    const file = new TrackingBlob([zip.slice().buffer]);
    const out = await readChatFile(file, 'WhatsApp Chat with Goa Gang.zip');
    expect(out.text).toBe(ANDROID_24H_DMY);
    expect(file.reads.length).toBeGreaterThan(0);
    for (const [readStart, readEnd] of file.reads) {
      for (const [start, end] of ranges) {
        const overlaps = readStart < end && readEnd > start;
        expect(overlaps, `read [${readStart}, ${readEnd}) overlaps media data [${start}, ${end})`).toBe(false);
      }
    }
  });
});
