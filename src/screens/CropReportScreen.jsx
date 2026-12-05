import { useEffect, useRef, useState } from "react";
import { Camera, MapPin, Sparkles } from "lucide-react";
import { analyzeCropPhoto, createCropReport, fetchCropReports } from "../api";
import { Notice, PageHeading } from "../components/shared";

const emptyForm = {
  crop: "",
  symptoms: "",
  location: "",
  ward: "",
  possibleCause: "",
};

const allowedPhotoTypes = ["image/jpeg", "image/png", "image/webp"];

export default function CropReportScreen({ onToast }) {
  const [form, setForm] = useState(emptyForm);
  const [photo, setPhoto] = useState(null);
  const photoInput = useRef(null);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [reports, setReports] = useState([]);
  const [reportWard, setReportWard] = useState("");
  const [appliedWard, setAppliedWard] = useState("");
  const [reportsVersion, setReportsVersion] = useState(0);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportsError, setReportsError] = useState("");

  useEffect(() => {
    if (!appliedWard) {
      setReports([]);
      setReportsError("");
      setLoadingReports(false);
      return undefined;
    }
    let ignore = false;
    setLoadingReports(true);
    setReports([]);
    setReportsError("");
    fetchCropReports(appliedWard)
      .then((items) => {
        if (!ignore) setReports(items);
      })
      .catch((requestError) => {
        if (!ignore) setReportsError(requestError.message);
      })
      .finally(() => {
        if (!ignore) setLoadingReports(false);
      });
    return () => {
      ignore = true;
    };
  }, [appliedWard, reportsVersion]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function selectPhoto(event) {
    const selected = event.target.files?.[0];
    setError("");
    setMessage("");
    if (!selected) {
      setPhoto(null);
      return;
    }
    if (!allowedPhotoTypes.includes(selected.type)) {
      setPhoto(null);
      event.target.value = "";
      setError("Choose a JPEG, PNG, or WebP photo.");
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setPhoto(null);
      event.target.value = "";
      setError("The photo must be 5 MB or smaller.");
      return;
    }
    setPhoto(selected);
  }

  async function suggestFromPhoto() {
    if (!photo) {
      setError("Choose a plant photo first.");
      return;
    }
    setError("");
    setMessage("");
    setAnalyzingPhoto(true);
    try {
      const suggestion = await analyzeCropPhoto(photo);
      const cropText = String(suggestion.crop || "").toLowerCase();
      const supportedCrop = ["potato", "maize", "coffee"].find((crop) =>
        cropText.includes(crop),
      );
      setForm((current) => ({
        ...current,
        crop: supportedCrop || current.crop,
        symptoms: suggestion.symptoms || current.symptoms,
        possibleCause: suggestion.possibleCause || "",
      }));
      setMessage("AI suggestions are ready. Review and edit them before sharing.");
      onToast("AI first look complete! Your draft is below—review it before sharing.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAnalyzingPhoto(false);
    }
  }

  async function submitReport(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      await createCropReport(form);
      setMessage("Your crop report was shared with the community.");
      const submittedWard = form.ward.trim();
      setAppliedWard(submittedWard);
      setReportWard(submittedWard);
      setReportsVersion((version) => version + 1);
      setForm(emptyForm);
      setPhoto(null);
      if (photoInput.current) photoInput.current.value = "";
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  function filterReports(event) {
    event.preventDefault();
    setAppliedWard(reportWard.trim());
  }

  return (
    <div className="crop-report-screen">
      <PageHeading
        eyebrow="Community crop watch"
        title="Report a crop issue"
        description="Share what you are seeing, or use AI to draft a first look from a plant photo."
      />
      <div className="crop-report-layout">
        <section className="content-card crop-report-form-card">
          <div className="crop-report-section-heading">
            <div>
              <p className="eyebrow">Field report</p>
              <h2>Describe what you see</h2>
            </div>
            <Camera size={19} aria-hidden="true" />
          </div>
          <form className="crop-report-form" onSubmit={submitReport}>
            <div className="crop-photo-assist">
              <div className="crop-photo-assist-heading">
                <label htmlFor="crop-photo">Plant photo (optional)</label>
                <span className="ai-assist-badge"><Sparkles size={12} aria-hidden="true" />AI assisted</span>
              </div>
              <p className="crop-photo-assist-copy">
                AI can suggest a crop, visible symptoms, and a possible issue. Review every suggestion before you share.
              </p>
              <input
                ref={photoInput}
                id="crop-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={selectPhoto}
              />
              {photo && <span className="crop-photo-name">{photo.name}</span>}
              <button
                className="button button-secondary button-small"
                type="button"
                disabled={!photo || analyzingPhoto}
                onClick={suggestFromPhoto}
              >
                {analyzingPhoto ? "Checking photo…" : "Get AI suggestions"}
              </button>
            </div>
            <label>
              Crop
              <select name="crop" value={form.crop} onChange={updateField} required>
                <option value="">Choose a crop</option>
                <option value="potato">Potato</option>
                <option value="maize">Maize</option>
                <option value="coffee">Coffee</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>
              Symptoms
              <textarea
                name="symptoms"
                value={form.symptoms}
                onChange={updateField}
                placeholder="Describe the signs on the plant"
                rows="4"
                maxLength={500}
                required
              />
            </label>
            <label>
              Possible issue (optional, review before sharing)
              <textarea
                name="possibleCause"
                value={form.possibleCause}
                onChange={updateField}
                placeholder="Leave blank if you are unsure"
                rows="2"
                maxLength={500}
              />
            </label>
            <div className="crop-report-location-row">
              <label>
                Town or area
                <input
                  name="location"
                  value={form.location}
                  onChange={updateField}
                  maxLength={500}
                  placeholder="e.g. Nyeri"
                  required
                />
              </label>
              <label>
                Ward
                <input
                  name="ward"
                  value={form.ward}
                  onChange={updateField}
                  maxLength={500}
                  placeholder="e.g. Kamakwa"
                  required
                />
              </label>
            </div>
            {message && <p className="notice success">{message}</p>}
            {error && <p className="notice error">{error}</p>}
            <button className="button button-primary" type="submit" disabled={submitting}>
              {submitting ? "Sharing report…" : "Share crop report"}
            </button>
            <p className="crop-report-footnote">
              AI suggestions and community reports are preliminary. They do not confirm a diagnosis or recommend a pesticide.
            </p>
          </form>
        </section>

        <section className="content-card crop-report-community-card">
          <div className="crop-report-section-heading">
            <div>
              <p className="eyebrow">Community reports</p>
              <h2>See reports in a ward</h2>
            </div>
            <MapPin size={19} aria-hidden="true" />
          </div>
          <form className="crop-report-ward-filter" onSubmit={filterReports}>
            <label htmlFor="crop-report-ward-filter">Ward</label>
            <div>
              <input
                id="crop-report-ward-filter"
                value={reportWard}
                maxLength={100}
                onChange={(event) => setReportWard(event.target.value)}
                placeholder="Enter a ward"
              />
              <button className="button button-secondary button-small" type="submit">Show reports</button>
            </div>
          </form>
          {!appliedWard && (
            <p className="crop-report-empty">Enter a ward to view community reports for that area.</p>
          )}
          {loadingReports && <p className="crop-report-empty" role="status">Loading reports…</p>}
          {reportsError && <Notice tone="warning">Reports are unavailable. {reportsError}</Notice>}
          {!loadingReports && !reportsError && appliedWard && reports.length === 0 && (
            <p className="crop-report-empty">No reports found for {appliedWard} yet.</p>
          )}
          {reports.length > 0 && (
            <div className="crop-report-list">
              {reports.map((report) => (
                <article className="crop-report-item" key={report.id}>
                  <div className="crop-report-item-heading">
                    <strong>{report.crop}</strong>
                    <span>{new Date(report.createdAt).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}</span>
                  </div>
                  <p>{report.symptoms}</p>
                  <span className="crop-report-ward"><MapPin size={12} aria-hidden="true" />{report.ward}</span>
                  {report.possibleCause && (
                    <p className="crop-warning-cause">Possible issue reported: {report.possibleCause}</p>
                  )}
                </article>
              ))}
            </div>
          )}
          <Notice tone="warning">
            Farmer reports are observations, not confirmed diagnoses. Product suggestions are not shown from these reports alone.
          </Notice>
        </section>
      </div>
    </div>
  );
}
