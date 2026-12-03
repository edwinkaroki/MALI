async function request(path, options) {
  const response = await fetch(path, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = Array.isArray(body.details) ? body.details.join(" ") : "";
    throw new Error([body.error || `Request failed (${response.status}).`, details].filter(Boolean).join(" "));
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
