/// <reference lib="webworker" />
import { strToU8, zipSync } from "fflate";

self.onmessage = (event: MessageEvent) => {
  const message = event.data as {
    id: number;
    files: { name: string; content: string }[];
  };
  const entries: Record<string, Uint8Array> = {};
  for (const file of message.files) {
    entries[file.name] = strToU8(file.content);
  }
  const zipped = zipSync(entries, { level: 6 });
  const buffer = zipped.buffer as ArrayBuffer;
  self.postMessage({ id: message.id, data: buffer }, [buffer]);
};
