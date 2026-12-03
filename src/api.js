let currentEtag = "";
let saveGeneration = 0;
let reloadRequired = false;

async function request(path, options) {
  const response = await fetch(path, options);
  const responseEtag = response.headers.get("etag");
  if (response.ok && responseEtag) currentEtag = responseEtag;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = Array.isArray(body.details) ? body.details.join(" ") : "";
    const error = new Error([body.error || `Request failed (${response.status}).`, details].filter(Boolean).join(" "));
    error.status = response.status;
    if (response.status === 409 && !reloadRequired) {
      reloadRequired = true;
      saveGeneration += 1;
    }
    throw error;
  }
  if (path === "/api/data" && options?.method !== "PUT") reloadRequired = false;
  return body;
}

export function fetchDemoData() {
  return request("/api/data");
}

let saveQueue = Promise.resolve();

export function saveDemoDataToBackend(data) {
  const generation = saveGeneration;
  const save = saveQueue.catch(() => {}).then(() => {
    if (generation !== saveGeneration || reloadRequired) {
      const error = new Error("Reload the latest data before saving.");
      error.status = 409;
      throw error;
    }
    if (!currentEtag) throw new Error("Reload the latest data before saving.");
    return request("/api/data", {
      method: "PUT",
      headers: { "content-type": "application/json", "if-match": currentEtag },
      body: JSON.stringify(data),
    });
  });
  saveQueue = save;
  return save;
}

export function resetBackendData() {
  saveGeneration += 1;
  reloadRequired = true;
  return request("/api/reset", { method: "POST" }).then((data) => {
    saveGeneration += 1;
    reloadRequired = false;
    return data;
  });
}
