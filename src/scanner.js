export async function fetchScan(fetcher = fetch, scannerUrl = process.env.SCANNER_URL || 'http://127.0.0.1:4173') {
  const root = scannerUrl.replace(/\/+$/, '');
  async function read(path) {
    const response = await fetcher(root + '/' + path, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('Scanner returned HTTP ' + response.status + ' for ' + path);
    return response;
  }
  const [handoff, demo] = await Promise.all([
    read('assets/phone-demo/handoff.json').then(r => r.json()),
    read('assets/phone-demo/demo.json').then(r => r.json())
  ]);
  if (!/^Products_models\/[a-f0-9]{32}\.glb$/.test(handoff.viewerUrl)) throw new Error('Invalid scanner model path');
  const annotations = demo.job.annotations.map(({ label, observation, position }) => {
    if (typeof label !== 'string' || typeof observation !== 'string' || !Array.isArray(position) || position.length !== 3 || !position.every(Number.isFinite)) {
      throw new Error('Invalid scanner annotation');
    }
    return { label, observation, position };
  });
  const modelBytes = new Uint8Array(await (await read(handoff.viewerUrl)).arrayBuffer());
  if (!modelBytes.length) throw new Error('Empty scanner model');
  return { complaint: handoff.complaint, photos: handoff.photos, defects: handoff.defects, model: { annotations }, modelBytes };
}
