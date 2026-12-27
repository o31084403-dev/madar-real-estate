import test from 'node:test';
import assert from 'node:assert/strict';
import {getProperties, insertProperty, putProperty, deleteProperty, getNextReference, getSettings, saveSettings, newProperty} from '../js/data.js';

// A small in-memory IndexedDB stand-in for exercising the workspace data operations.
function memoryIndexedDB() {
  const stores = new Map();
  const database = {
    createObjectStore(name) { stores.set(name, new Map()); },
    transaction() {
      let pending = 0, finished = false;
      const tx = {};
      function complete() {
        setImmediate(() => {
          if (!pending && !finished) { finished = true; tx.oncomplete?.(); }
        });
      }
      function request(work) {
        const req = {};
        pending++;
        setImmediate(() => {
          try { req.result = work(); req.onsuccess?.(); }
          catch (error) { req.error = error; tx.error = error; finished = true; tx.onerror?.(); }
          pending--; complete();
        });
        return req;
      }
      tx.objectStore = name => {
        const store = stores.get(name);
        return {
          get: id => request(() => structuredClone(store.get(id))),
          getAll: () => request(() => structuredClone([...store.values()])),
          put: value => request(() => { store.set(value.id, structuredClone(value)); return value.id; }),
          add: value => request(() => {
            if (store.has(value.id)) throw new Error('Duplicate record');
            store.set(value.id, structuredClone(value)); return value.id;
          }),
          delete: id => request(() => { store.delete(id); })
        };
      };
      complete();
      return tx;
    }
  };
  return {open() {
    const req = {result:database};
    setImmediate(() => { req.onupgradeneeded?.(); req.onsuccess?.(); });
    return req;
  }};
}
test('workspace stores, edits and deletes records while advancing references', async () => {
  const previous = globalThis.indexedDB;
  globalThis.indexedDB = memoryIndexedDB();
  try {
    assert.deepEqual(await getProperties(), []);
    assert.equal(await getNextReference(), 'RE-001');
    const first = await insertProperty({...newProperty([]), originalText:'النص الأصلي'});
    assert.equal(first.reference, 'RE-001');
    await putProperty({...first, editedText:'النص المعدل'});
    assert.equal((await getProperties())[0].editedText, 'النص المعدل');
    await deleteProperty(first.id);
    assert.deepEqual(await getProperties(), []);
    assert.equal(await getNextReference(), 'RE-002');
    const second = await insertProperty(newProperty([]));
    assert.equal(second.reference, 'RE-002');
    await saveSettings({name:'اختبار', whatsapp:'201000000000'});
    assert.equal((await getSettings()).name, 'اختبار');
  } finally { globalThis.indexedDB = previous; }
});
