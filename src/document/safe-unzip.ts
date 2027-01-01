import { unzipSync } from "fflate";

const MAX_ENTRIES = 1000;
/** A job file holds a file for each page and photo: a 1,000-device walk has more than 1,000. Its size keeps the limit below. */
const JOB_FILE_ENTRIES = 10_000;
const MAX_UNCOMPRESSED_BYTES = 150 * 1024 * 1024;

export class ArchiveLimitError extends Error {}

/** unzipSync, with its library errors ("invalid zip data") put in plain words. */
const unzip: typeof unzipSync = (bytes, options) => {
  try {
    return unzipSync(bytes, options);
  } catch (error) {
    if (typeof (error as { code?: unknown }).code !== "number") throw error;
    throw new Error("Plot can't read that file. It is damaged, or it is not the kind its name says.");
  }
};

/** A job file (.kvjob), opened with room for a photo on every device. */
export function unzipJobFile(bytes: Uint8Array, include?: (name: string) => boolean): Record<string, Uint8Array> {
  return safeUnzip(bytes, include, MAX_UNCOMPRESSED_BYTES, JOB_FILE_ENTRIES);
}

/** Check the whole ZIP directory before allocating any entry output. */
export function safeUnzip(
  bytes: Uint8Array,
  include: (name: string) => boolean = () => true,
  maxBytes = MAX_UNCOMPRESSED_BYTES,
  maxEntries = MAX_ENTRIES,
): Record<string, Uint8Array> {
  const sizeError = () => new ArchiveLimitError(
    `This ZIP expands to more than ${maxBytes === MAX_UNCOMPRESSED_BYTES ? "150 MiB" : `${maxBytes} bytes`}.`,
  );
  let count = 0;
  let declaredBytes = 0;
  const names = new Set<string>();
  unzip(bytes, {
    filter(file) {
      if (++count > maxEntries) throw new ArchiveLimitError(`This ZIP has more than ${maxEntries.toLocaleString("en-US")} files.`);
      // Stored entries are copied using the compressed size.
      declaredBytes += Math.max(file.originalSize, file.compression === 0 ? file.size : 0);
      if (declaredBytes > maxBytes) throw sizeError();
      if (names.has(file.name)) throw new Error("This ZIP contains duplicate file names.");
      names.add(file.name);
      return false;
    },
  });
  const files = unzip(bytes, { filter: (file) => include(file.name) });
  let actualBytes = 0;
  for (const file of Object.values(files)) actualBytes += file.byteLength;
  if (actualBytes > maxBytes) throw sizeError();
  return files;
}
