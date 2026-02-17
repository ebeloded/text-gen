import { readFile as nodeReadFile, writeFile as nodeWriteFile } from "node:fs/promises";

export async function readTextFile(path: string): Promise<string> {
  return nodeReadFile(path, "utf8");
}

export async function readBinaryFile(path: string): Promise<Uint8Array<ArrayBuffer>> {
  const buffer = await nodeReadFile(path);
  const ab = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
  return new Uint8Array(ab);
}

export async function writeTextFile(path: string, content: string): Promise<void> {
  await nodeWriteFile(path, content, "utf8");
}

export async function readStdinText(): Promise<string> {
  if (process.stdin.isTTY) {
    return "";
  }

  let data = "";
  for await (const chunk of process.stdin) {
    data += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
  }

  return data;
}
