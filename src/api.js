async function request(path, options) {
  const response = await fetch(path, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || `Request failed (${response.status}).`);
  }
  return body;
}

export function fetchDemoData() {
  return request("/api/data");
}

let saveQueue = Promise.resolve();

export function saveDemoDataToBackend(data) {
  const save = saveQueue.catch(() => {}).then(() => request("/api/data", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  }));
  saveQueue = save;
  return save;
}

export function resetBackendData() {
  return request("/api/reset", { method: "POST" });
}
