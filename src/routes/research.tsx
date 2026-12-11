import { useEffect, useState } from "react";
import { GAITPDB_META } from "@/lib/gait-engine/gaitpdb";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, BookOpen, FlaskConical, Cpu, Waves } from "lucide-react";
import { loadDataset, trainModel } from "@/lib/voice-model";
import { useQuery } from "@tanstack/react-query";
import { ReferenceDatasetsSection } from "@/components/research/ReferenceDatasetsSection";
import { supabase } from "@/integrations/supabase/client";
import { combinedSummary, summarizeDataset, type GroupStat, type TimingRow } from "@/lib/reference-timing";

export const Route = createFileRoute("/research")({
  head: () => ({
    meta: [
      { title: "Research · NeuroStride AI" },
      { name: "description", content: "The clinical rationale, models, and pipelines behind NeuroStride AI's video-based movement analysis for research and assessment support." },
      { property: "og:title", content: "Research · NeuroStride AI" },
      { property: "og:description", content: "The clinical rationale, models, and pipelines behind NeuroStride AI." },
    ],
  }),
  component: ResearchPage,
});

interface VoiceEvaluation {
  samples: number;
  positives: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  specificity: number | null;
  trainSize: number;
  testSize: number;
}

function EvalMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-xl font-semibold text-foreground/90">{value}</div>
    </div>
  );
}

function ValidationDatasetSection() {
  const [voiceEval, setVoiceEval] = useState<VoiceEvaluation | null>(null);

  useEffect(() => {
    try {
      const ds = loadDataset();
      const positives = ds.y.filter((v) => v === 1).length;
      const m = trainModel().metrics;
      const specDen = m.trueNeg + m.falsePos;
      setVoiceEval({
        samples: ds.X.length,
        positives,
        accuracy: m.accuracy,
        precision: m.precision,
        recall: m.recall,
        f1: m.f1,
        specificity: specDen > 0 ? m.trueNeg / specDen : null,
        trainSize: m.trainSize,
        testSize: m.testSize,
      });
    } catch {
      setVoiceEval(null);
    }
  }, []);

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

  return (
    <section className="mt-10">
      <div className="text-xs uppercase tracking-[0.2em] text-cyan">Validation & Dataset</div>
      <h2 className="mt-2 font-display text-2xl font-semibold">Dataset and model evaluation</h2>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Dataset & source */}
        <div className="glass rounded-2xl p-6">
          <h3 className="font-display text-lg font-semibold">Dataset & source</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            The voice module is trained on the publicly available UCI Parkinson's
            dataset of recorded sustained-vowel acoustic measurements.
          </p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Samples</dt>
              <dd className="font-medium">{voiceEval ? voiceEval.samples : "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Positive class (Parkinson's)</dt>
              <dd className="font-medium">{voiceEval ? `${voiceEval.positives} of ${voiceEval.samples}` : "—"}</dd>
            </div>
          </dl>
          <div className="mt-4">
            <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Modalities used</div>
            <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
              <li><span className="text-foreground/90">Gait video</span> — pose-based measurements; no ground-truth validation yet.</li>
              <li><span className="text-foreground/90">Facial video</span> — module in preparation; not yet analysed.</li>
              <li><span className="text-foreground/90">Voice</span> — acoustic biomarkers from the UCI dataset.</li>
            </ul>
          </div>
        </div>

        {/* Model evaluation */}
        <div className="glass rounded-2xl p-6">
          <h3 className="font-display text-lg font-semibold">Model evaluation</h3>
          {voiceEval ? (
            <>
              <p className="mt-2 text-sm text-muted-foreground">
                Random-forest voice classifier, evaluated on a held-out test split of{" "}
                {voiceEval.testSize} samples ({voiceEval.trainSize} training samples).
              </p>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
                <EvalMetric label="Accuracy" value={pct(voiceEval.accuracy)} />
                <EvalMetric label="Precision" value={pct(voiceEval.precision)} />
                <EvalMetric label="Recall (Sensitivity)" value={pct(voiceEval.recall)} />
                <EvalMetric label="F1-score" value={pct(voiceEval.f1)} />
                <EvalMetric
                  label="Specificity"
                  value={voiceEval.specificity != null ? pct(voiceEval.specificity) : "Not available"}
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                <span>
                  <span className="text-foreground/90">Samples:</span> {voiceEval.samples}
                </span>
                <span>
                  <span className="text-foreground/90">Split:</span> 80/20 train/test,
                  deterministic (fixed seed 42)
                </span>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Evaluated on the public UCI Parkinson's voice dataset (small, imbalanced). High
                recall with low specificity means many controls are flagged as positive. Not
                clinical performance.
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Validation metrics will be added after experimental evaluation.
            </p>
          )}
          <div className="mt-4 border-t border-white/10 pt-3 text-sm text-muted-foreground">
            <span className="text-foreground/90">Gait and facial:</span> not yet evaluated. No
            accuracy figures are reported.
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            These are in-browser evaluation results on the research dataset — not clinical
            performance.
          </p>
        </div>
      </div>

      {/* Limitations */}
      <div className="mt-4 glass rounded-2xl p-6">
        <h3 className="font-display text-lg font-semibold">Limitations</h3>
        <ul className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-muted-foreground">
          <li>
            <strong className="text-foreground/90">Dataset size.</strong> The voice dataset is
            small and imbalanced; gait analysis has no ground-truth validation set yet.
          </li>
          <li>
            <strong className="text-foreground/90">Generalization.</strong> Unvalidated models may
            not generalize to other populations, equipment, or recording setups.
          </li>
          <li>
            <strong className="text-foreground/90">Recording conditions.</strong> Gait measurements
            depend on camera angle, lighting, distance, and video resolution.
          </li>
          <li>
            <strong className="text-foreground/90">Research-stage status.</strong> This is a
            research/decision-support tool; outputs are not a medical diagnosis.
          </li>
        </ul>
      </div>
    </section>
  );
}

const PIPELINE_STAGES: { name: string; desc: string; note?: string }[] = [
  { name: "Data Input", desc: "Gait, facial, and voice recordings are provided as analysis inputs." },
  { name: "Preprocessing", desc: "Input signals and recordings are prepared for feature extraction." },
  {
    name: "Feature Extraction",
    desc: "Relevant temporal, spatial, movement, and voice features are extracted (facial features in preparation).",
  },
  { name: "AI/ML Analysis", desc: "Machine-learning models analyze extracted features." },
  {
    name: "Multimodal Analysis",
    desc: "Available modalities can be combined to provide a broader movement profile.",
    note: "Planned",
  },
  { name: "Results", desc: "Measured parameters and model outputs are presented through visualizations." },
  { name: "Report", desc: "Results can be organized into a structured analysis report." },
];

const fmt = (v: number | null, d: number) => (v === null ? "Not available" : v.toFixed(d));

function GroupTable({ groups }: { groups: GroupStat[] }) {
  return (
    <table className="mt-2 w-full text-xs">
      <thead className="text-muted-foreground">
        <tr><th className="text-left py-1">Group</th><th className="text-right">Records</th><th className="text-right">Mean stride time (s)</th><th className="text-right">Median stride-time CV (%)</th></tr>
      </thead>
      <tbody>
        {groups.map((g) => (
          <tr key={g.group} className="border-t border-white/10">
            <td className="py-1">{g.group}</td><td className="text-right">{g.records}</td>
            <td className="text-right">{fmt(g.meanStride, 3)}</td><td className="text-right">{fmt(g.medianCv, 2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ReferenceTimingSummaries() {
  const q = useQuery({
    queryKey: ["reference-timing-summaries"],
    queryFn: async () => {
      const [ds, rows] = await Promise.all([
        supabase.from("reference_datasets").select("id,name,version"),
        supabase.from("reference_timing_summaries").select("dataset_id,record_id,group_name,stride_mean_s,stride_cv_pct,status,note"),
      ]);
      if (ds.error) throw ds.error;
      if (rows.error) throw rows.error;
      const all = (rows.data ?? []) as unknown as TimingRow[];
      return (ds.data ?? [])
        .map((d) => ({ ...d, label: `${d.name} v${d.version}`, rows: all.filter((r) => r.dataset_id === d.id) }))
        .filter((d) => d.rows.length > 0);
    },
  });
  const label = "Force-sensor reference data. Estimates from unfiltered source series. Not video data.";
  return (
    <div className="mt-4 glass rounded-2xl p-5 text-sm">
      <div className="font-medium">Reference timing summaries</div>
      <p className="mt-1 text-xs text-warning">{label}</p>
      {q.isLoading && <p className="mt-2 text-xs text-muted-foreground">Loading reference summaries…</p>}
      {q.isError && <p className="mt-2 text-xs text-muted-foreground">Reference summaries are available to signed-in researchers and admins only.</p>}
      {q.data && q.data.length === 0 && <p className="mt-2 text-xs text-muted-foreground">No reference summaries are available for your account.</p>}
      {q.data && q.data.length > 0 && (
        <div className="mt-3 space-y-4">
          {q.data.map((d) => {
            const s = summarizeDataset(d.id, d.label, d.rows);
            return (
              <div key={d.id} className="rounded-xl border border-white/10 p-4">
                <div className="font-medium">{d.label}</div>
                <div className="mt-1 text-xs text-muted-foreground">Records: {s.records} · Rows with status "unreliable": {s.unreliable}</div>
                <GroupTable groups={s.groups} />
                {s.notes.length > 0 && (
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-cyan">Data quality notes ({s.notes.length})</summary>
                    <ul className="mt-1 list-disc pl-5 text-muted-foreground space-y-0.5">
                      {s.notes.map((n, i) => <li key={i}><b>{n.record}:</b> {n.note}</li>)}
                    </ul>
                  </details>
                )}
              </div>
            );
          })}
          {(() => {
            const c = combinedSummary(q.data.map((d) => ({ name: d.name, rows: d.rows })));
            return (
              <div className="rounded-xl border border-white/10 p-4">
                <div className="font-medium">Combined (gaitdb excluded)</div>
                <div className="mt-1 text-xs text-muted-foreground">Records: {c.records} · Rows with status "unreliable": {c.unreliable}</div>
                <GroupTable groups={c.groups} />
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

function ReferenceDataSection() {
  const m = GAITPDB_META;
  return (
    <section className="mt-10">
      <div className="text-xs uppercase tracking-[0.2em] text-cyan">Reference data & validation framework</div>
      <h2 className="mt-2 font-display text-2xl font-semibold">PhysioNet gaitpdb (force-sensor reference)</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2 text-sm">
        <div className="glass rounded-2xl p-5 space-y-1">
          <div><b>Modality:</b> {m.modality}, {m.samplingHz} Hz</div>
          <div><b>Format:</b> {m.fileFormat}</div>
          <div><b>Files:</b> {m.fileNaming}</div>
          <div><b>Annotations:</b> {m.annotations}</div>
          <div><b>License:</b> {m.license}</div>
          <div className="text-xs text-muted-foreground">{m.citation} <a className="underline" href={m.url} target="_blank" rel="noreferrer">Source</a></div>
        </div>
        <div className="glass rounded-2xl p-5">
          <div className="font-medium">Comparability</div>
          <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground space-y-1">
            {m.domainShift.map((d) => <li key={d}>{d}</li>)}
            <li>Only contact-timing features (stride time and its variability) are treated as comparable across modalities; force signals are never used as pose landmarks or to train the webcam model.</li>
            <li>Splits are made per participant so no person appears in more than one of development, validation or test.</li>
          </ul>
        </div>
      </div>
      <ReferenceTimingSummaries />
      <ReferenceDatasetsSection />
      <div className="mt-4 glass rounded-2xl p-5 text-sm">
        <div className="font-medium">Validation status of the video gait engine</div>
        <p className="mt-1 text-xs text-muted-foreground">
          Implemented metrics: MAE, RMSE, Bland–Altman bias and limits of agreement, ICC(2,1), test–retest SEM/MDC, and sensitivity, specificity, precision, F1 and confusion matrix with Wilson 95% intervals.
          The formulas are software-verified on synthetic signals only. No video recordings with independent annotation or instrumented reference (force plate, pressure walkway) have been evaluated yet, so no accuracy or agreement figures are reported.
        </p>
      </div>
    </section>
  );
}

function TechnicalPipelineSection() {
  return (
    <section className="mt-10">
      <div className="text-xs uppercase tracking-[0.2em] text-cyan">Technical Pipeline</div>
      <h2 className="mt-2 font-display text-2xl font-semibold">Processing flow</h2>
      <div className="mt-4 glass rounded-2xl p-6">
        <ol>
          {PIPELINE_STAGES.map((s, i) => (
            <li key={s.name}>
              {i > 0 && (
                <div className="flex justify-center py-1.5 text-cyan/70" aria-hidden>
                  <ArrowDown className="h-4 w-4" />
                </div>
              )}
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-semibold text-foreground/90">{s.name}</span>
                  {s.note && (
                    <span className="rounded-full border border-warning/40 px-2 py-0.5 text-[10px] uppercase tracking-wider text-warning">
                      {s.note}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ResearchPage() {
  return (
    <section className="mx-auto max-w-5xl px-4 sm:px-6 py-14">
      <div className="text-xs uppercase tracking-[0.2em] text-cyan">Whitepaper</div>
      <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold">Research foundations</h1>
      <p className="mt-4 text-muted-foreground max-w-2xl">
        NeuroStride AI combines biomechanical markers of Parkinsonian gait with
        modern computer-vision-based facial analysis.
      </p>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { icon: BookOpen, title: "Clinical markers", body: "Cadence, stride length, double-support time and gait symmetry are established indicators of Parkinsonian gait." },
          { icon: FlaskConical, title: "Facial biomarkers", body: "Reduced blink rate (hypomimia), facial rigidity, and micro-expression flattening correlate with PD severity." },
          { icon: Cpu, title: "Model stack", body: "MediaPipe / OpenPose for skeleton extraction, ArcFace + FaceMesh for facial landmarks, gradient-boosted classifier for prediction." },
          { icon: Waves, title: "Multimodal roadmap", body: "Planned extensions: voice tremor, spiral drawing, IMU/smartwatch fusion, and LLM-generated clinician summaries." },
        ].map((c) => (
          <div key={c.title} className="glass rounded-2xl p-6">
            <div className="h-10 w-10 rounded-lg bg-primary/15 grid place-items-center">
              <c.icon className="h-5 w-5 text-cyan" />
            </div>
            <div className="mt-3 font-display text-lg font-semibold">{c.title}</div>
            <p className="text-sm text-muted-foreground mt-1">{c.body}</p>
          </div>
        ))}
      </div>

      <TechnicalPipelineSection />

      <ValidationDatasetSection />
      <ReferenceDataSection />

      <div className="mt-10 glass rounded-2xl p-6 text-sm text-muted-foreground">
        <strong className="text-foreground">Medical disclaimer.</strong> NeuroStride AI is a
        research prototype and does not provide medical advice, diagnosis, or treatment.
        Always seek the advice of a qualified clinician for questions regarding a medical
        condition.
      </div>
    </section>
  );
}
