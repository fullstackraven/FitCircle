import { useState } from "react";
import { useLocation } from "wouter";
import { getDateString, parseLocalDate } from "@/lib/date-utils";
import { useMeasurements } from "@/hooks/use-measurements";
import { useFoodDiary } from "@/hooks/use-food-diary";
import { dailyNutrition, readCalculatorEstimate } from "@/lib/nutrition";
import { useEnergyLevel } from "@/hooks/use-energy-level";
import { energyDescription } from "@/lib/energy-trends";
import { useSupplements } from "@/hooks/use-supplements";
import { useRecovery } from "@/hooks/use-recovery";

export type HomeStats = {
  scheduled: number;
  completed: number;
  journal: (date: string) => string;
};
function Measurements() {
  const { getChartData, error } = useMeasurements();
  if (error) return <p role="alert">{error}</p>;
  const points = getChartData("weight").slice(-7);
  const latest = points.at(-1);
  if (!latest) return <p>No weight recorded</p>;
  const values = points.map((p) => p.value),
    low = Math.min(...values),
    high = Math.max(...values);
  const delta = latest.value - values[0];
  return (
    <>
      <p>
        <strong className="type-metric text-2xl">{latest.value}</strong> lb
      </p>
      <p>Last recorded · {parseLocalDate(latest.date).toLocaleDateString()}</p>
      {values.length > 1 && (
        <>
          <svg viewBox="0 0 120 24" aria-label="Recent weights">
            <polyline
              fill="none"
              stroke="var(--tone)"
              strokeWidth="2"
              points={values
                .map((v, i) =>
                  [
                    2 + (i * 116) / (values.length - 1),
                    high === low ? 12 : 21 - ((v - low) * 18) / (high - low),
                  ].join(","),
                )
                .join(" ")}
            />
          </svg>
          <p>
            {delta.toLocaleString(undefined, {
              signDisplay: "exceptZero",
              maximumFractionDigits: 2,
            })}{" "}
            lb over {values.length} records
          </p>
        </>
      )}
    </>
  );
}
function Food({ date }: { date: string }) {
  const diary = useFoodDiary(date);
  if (!diary.ready) return <p>{diary.error || "Loading…"}</p>;
  const totals = dailyNutrition(diary.entries);
  const targets = readCalculatorEstimate();
  return (
    <>
      {(["calories", "protein", "carbs", "fat"] as const).map((key) => {
        const value = Math.round(totals[key].value);
        const target = targets?.[key];
        return (
          <div key={key}>
            {key === "calories" ? (
              <>
                <strong className="type-metric text-2xl">
                  {value.toLocaleString()}
                </strong>
                <p>
                  {target
                    ? "of " + target.toLocaleString() + " kcal"
                    : "kcal · No target"}
                </p>
              </>
            ) : (
              <p className="flex justify-between capitalize">
                {key}
                <span className="normal-case">{value} g</span>
              </p>
            )}
            {!!target && target > 0 && (
              <progress aria-label={key} value={value} max={target} />
            )}
          </div>
        );
      })}
    </>
  );
}
function Recovery({ scheduled, completed }: HomeStats) {
  const { getTodaysRecoveryStatus } = useRecovery();
  return (
    <>
      <strong>
        {getTodaysRecoveryStatus() ? "Recovery day" : "No rest day marked"}
      </strong>
      {scheduled ? (
        <>
          <p>
            {completed}/{scheduled} exercises completed
          </p>
          <progress
            aria-label="Exercises completed"
            value={completed}
            max={scheduled}
          />
        </>
      ) : (
        <p>No exercises scheduled today</p>
      )}
    </>
  );
}
function Energy({ now }: { now: Date }) {
  const { getEnergyLevel, setEnergyLevelForDate } = useEnergyLevel();
  const level = getEnergyLevel(now);
  const saved =
    Number.isInteger(level) && level >= 1 && level <= 10 ? level : 0;
  const [selection, set] = useState<number | null>(null);
  const draft = selection ?? saved;
  const [failed, fail] = useState(false);
  function save() {
    setEnergyLevelForDate(now, draft);
    const success = getEnergyLevel(now) === draft;
    fail(!success);
    if (success) set(null);
  }
  return (
    <>
      <strong>
        {energyDescription(draft)} {draft > 0 && draft + "/10"}
      </strong>
      <input
        className="w-full min-h-9"
        type="range"
        min={1}
        max={10}
        aria-label="Today's energy"
        value={draft || 1}
        onChange={(e) => set(+e.target.value)}
        onPointerDown={() => {
          if (!draft) set(1);
        }}
      />
      <button
        className="fc-pill"
        disabled={!draft || draft === saved}
        onClick={save}
      >
        Update Energy
      </button>
      {draft !== saved && !failed && <p>Unsaved change</p>}
      {failed && <p role="alert">Could not save energy.</p>}
    </>
  );
}
function Supplements({ date }: { date: string }) {
  const { supplements, getSupplementLogsForDate, setSupplementLog } =
    useSupplements();
  const [error, setError] = useState("");
  const [taken, setTaken] = useState(() => getSupplementLogsForDate(date));
  const pending = supplements.filter((s) => !taken[s.id]);
  if (!supplements.length) return <p>No supplements added</p>;
  return (
    <>
      <strong className="type-metric">
        {supplements.length - pending.length}/{supplements.length} taken
      </strong>
      {pending.slice(0, 3).map((s) => (
        <button
          className="fc-pill"
          key={s.id}
          onClick={() => {
            setSupplementLog(date, s.id, true);
            const updated = getSupplementLogsForDate(date);
            setTaken(updated);
            setError(updated[s.id] ? "" : "Could not save supplement.");
          }}
        >
          Take {s.name}
        </button>
      ))}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function OptionalWidget({
  id,
  now,
  stats,
  visit,
}: {
  id: string;
  now: Date;
  stats: HomeStats;
  visit: () => void;
}) {
  const date = getDateString(now);
  const [, navigate] = useLocation();
  switch (id) {
    case "measurements":
      return <Measurements />;
    case "food-tracker":
      return <Food date={date} />;
    case "energy":
      return <Energy now={now} />;
    case "supplements":
      return <Supplements date={date} />;
    case "recovery":
      return (
        <>
          <Recovery {...stats} />
          <button className="fc-pill" onClick={visit}>
            View Recovery
          </button>
        </>
      );
    case "journal": {
      const recorded = !!stats.journal(date)?.trim();
      return (
        <>
          <strong>{recorded ? "Recorded" : "Not logged"}</strong>
          <p>Today’s journal</p>
          <button
            className="fc-pill"
            onClick={() => navigate("/daily-journal?from=home&date=" + date)}
          >
            {recorded ? "Edit Entry" : "Write Entry"}
          </button>
        </>
      );
    }
  }
}
