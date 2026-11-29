/* Python runs in a browser Web Worker, never on the ASP.NET server. */
'use strict';
const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.29.5/full/';
let runtimePromise;

async function runtime() {
  if (!runtimePromise) {
    runtimePromise = import(PYODIDE_BASE + 'pyodide.mjs')
      .then(module => module.loadPyodide({ indexURL: PYODIDE_BASE }));
  }
  return runtimePromise;
}

self.onmessage = async event => {
  const { id, type, source } = event.data || {};
  if (type !== 'run' || typeof source !== 'string') return;
  self.postMessage({ id, type: 'loading' });
  try {
    const python = await runtime();
    self.postMessage({ id, type: 'ready' });
    const stdout = [], stderr = [];
    let outputLength = 0;
    const append = (target, line) => {
      if (outputLength >= 12000) return;
      const text = String(line).slice(0, Math.min(12000 - outputLength, 3000));
      outputLength += text.length + 1;
      target.push(text);
    };
    python.setStdout({ batched: text => append(stdout, text) });
    python.setStderr({ batched: text => append(stderr, text) });
    // Each run receives fresh Python variables: deleting a variable in the editor
    // must not leave an old value from the previous execution.
    const globals = python.runPython('dict()');
    try {
      await python.runPythonAsync(source, { globals });
      self.postMessage({ id, type: 'result', output: stdout.join('\n'), stderr: stderr.join('\n') });
    } catch (error) {
      self.postMessage({ id, type: 'result', output: stdout.join('\n'), stderr: stderr.join('\n'),
        error: String(error?.message || error).slice(0, 5000) });
    } finally {
      globals.destroy();
    }
  } catch (error) {
    self.postMessage({ id, type: 'unavailable', message: String(error?.message || error).slice(0, 400) });
  }
};
