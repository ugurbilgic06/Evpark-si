// Decode one optional shard off the UI thread.
self.onmessage = async function({data:hash}){
  try {
    const file = hash.toString(16).padStart(2, '0') + '.gz';
    const res = await fetch('poi/tr-20261216/' + file);
    if (res.status === 404 || res.status === 204) return self.postMessage([]);
    if (!res.ok) return self.postMessage(null);
    const bytes = await res.arrayBuffer();
    // Some hosts already unwrap Content-Encoding: gzip.
    const body = new Blob([bytes]);
    const decoded = new Uint8Array(bytes)[0] === 31
      ? new Response(body.stream().pipeThrough(new DecompressionStream('gzip'))) : body;
    self.postMessage(JSON.parse(await decoded.text()));
  } catch {
    self.postMessage(null);
  }
};
