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

export async function fetchCropAlerts(ward = "") {
  const query = ward ? `?ward=${encodeURIComponent(ward)}` : "";
  const response = await fetch(`/crop-reports/alerts${query}`);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
    throw new Error(message || "Crop warnings could not be loaded.");
  }
  return body;
}

export async function fetchCropReports(ward = "") {
  const query = ward ? `?ward=${encodeURIComponent(ward)}` : "";
  const response = await fetch(`/crop-reports${query}`);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
    throw new Error(message || "Crop reports could not be loaded.");
  }
  return body;
}

export async function createCropReport(report) {
  const response = await fetch("/crop-reports", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(report),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
    throw new Error(message || "The crop report could not be submitted.");
  }
  return body;
}

export async function analyzeCropPhoto(photo) {
  const form = new FormData();
  form.append("photo", photo);
  const response = await fetch("/crop-reports/analyze-photo", {
    method: "POST",
    body: form,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
    throw new Error(message || "The photo could not be analyzed.");
  }
  return body;
}
