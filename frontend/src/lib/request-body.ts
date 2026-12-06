export const FORM_BODY_LIMIT = 16_384;

export class BodyTooLargeError extends Error {}

/** Bound retained bytes before decoding; Content-Length is only an early rejection hint. */
export async function readFormBody(request: Request): Promise<string> {
  const length = request.headers.get('content-length');
  if (length && /^\d+$/.test(length) && Number(length) > FORM_BODY_LIMIT) {
    throw new BodyTooLargeError();
  }
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > FORM_BODY_LIMIT) {
        // Do not wait for the sender to finish an oversized or unending upload.
        void reader.cancel().catch(() => {});
        throw new BodyTooLargeError();
      }
      chunks.push(value);
    }
  } catch (error) {
    // The pinned Node adapter enforces the same bound before yielding a chunk.
    if (error instanceof Error && error.message === `Body size limit exceeded: received more than ${FORM_BODY_LIMIT} bytes`) {
      throw new BodyTooLargeError();
    }
    throw error;
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}
