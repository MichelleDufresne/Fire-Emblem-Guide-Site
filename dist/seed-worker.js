let core;

self.onmessage = async ({ data }) => {
  try {
    if (data.kind === 'init') {
      core = (await WebAssembly.instantiate(data.module)).exports;
      const pointer = core.fefw_growth_prepare(data.observations.byteLength);
      new Uint8Array(core.memory.buffer, pointer, data.observations.byteLength).set(new Uint8Array(data.observations));
      if (core.fefw_growth_seed_search_prepare()) throw Error('Invalid level observations.');
      self.postMessage({ kind: 'ready', blockSize: 1048576 });
      return;
    }
    const found = [];
    const blockSize = core.fefw_growth_seed_block_size();
    for (let cursor = data.start; cursor < data.start + data.count; cursor += blockSize) {
      if (core.fefw_growth_seed_scan(cursor, Math.min(blockSize, data.start + data.count - cursor))) throw Error('The seed scan failed.');
      const view = new DataView(core.memory.buffer, core.fefw_growth_output_ptr(), core.fefw_growth_output_len());
      for (let index = 4; index < view.byteLength; index += 4) found.push(view.getUint32(index, true));
    }
    const seeds = new Uint32Array(found);
    self.postMessage({ kind: 'block', seeds }, [seeds.buffer]);
  } catch (error) {
    self.postMessage({ kind: 'error', message: error.message });
  }
};
