/** Sends a file to an upload route (or removes it when null). Returns the error, if any. */
export async function uploadFile(
  url: string,
  file: File | null,
): Promise<{ code?: string } | null> {
  const body = new FormData();
  if (file) body.append('file', file);
  try {
    const response = await fetch(url, file ? { method: 'POST', body } : { method: 'DELETE' });
    if (response.ok) return null;
    if (response.status === 413) return { code: 'FILE_TOO_LARGE' };
    const error = (await response.json().catch(() => null)) as { details?: { code?: string } };
    return { code: error?.details?.code };
  } catch {
    return {};
  }
}
