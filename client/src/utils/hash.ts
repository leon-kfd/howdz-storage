import SparkMD5 from 'spark-md5';

/**
 * Calculate file hash directly (no Web Worker for reliability)
 * Uses setTimeout to yield control to the browser for UI updates
 */
export function calculateFileHash(
  file: File,
  onProgress?: (progress: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const CHUNK_SIZE = 2 * 1024 * 1024; // 2MB chunks
    const spark = new SparkMD5.ArrayBuffer();
    const chunks: Blob[] = [];

    // Split file into chunks
    for (let i = 0; i < file.size; i += CHUNK_SIZE) {
      chunks.push(file.slice(i, i + CHUNK_SIZE));
    }

    let loaded = 0;
    const total = chunks.length;

    // Send initial progress
    onProgress?.(0);

    function loadNext() {
      if (loaded >= total) {
        resolve(spark.end());
        return;
      }

      const reader = new FileReader();
      reader.onload = function (event) {
        const result = event.target?.result;
        if (result instanceof ArrayBuffer) {
          spark.append(result);
        }
        loaded++;
        const progress = Math.round((loaded / total) * 100);
        onProgress?.(progress);

        // Yield to browser for UI update, then continue
        setTimeout(loadNext, 0);
      };

      reader.onerror = function () {
        reject(new Error('Failed to read file chunk'));
      };

      reader.readAsArrayBuffer(chunks[loaded]);
    }

    loadNext();
  });
}

/**
 * Split file into chunks for upload
 */
export function splitFileIntoChunks(file: File, chunkSize: number = 2 * 1024 * 1024): Blob[] {
  const chunks: Blob[] = [];
  for (let i = 0; i < file.size; i += chunkSize) {
    chunks.push(file.slice(i, i + chunkSize));
  }
  return chunks;
}
