import { Component, useState, type ReactNode } from "react";
import {
  ChevronRight,
  ChevronUp,
  ChevronDown,
  CirclePlus,
  CircleMinus,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { useLocation } from "wouter";
import { logFeatures } from "@/lib/log-features";
import { createStorageHook, STORAGE_KEYS } from "@/lib/storage-utils";
import { useCardio } from "@/hooks/use-cardio";
import { useFasting } from "@/hooks/use-fasting";
import { useHydration, useHydrationPresets } from "@/hooks/use-hydration";
import { useMeditation } from "@/hooks/use-meditation";
import { MeditationTimer } from "./wellness/MeditationTimer";
import { openFormFromPage } from "./forms/FormNavigation";
import { amount, percentage } from "@/lib/wellness-progress";
import { AppHeader } from "./AppHeader";
import { getDateString } from "@/lib/date-utils";
import { OptionalWidget, type HomeStats } from "./OptionalWidget";
import "@/styles/glance.css";

const defaults = ["cardio", "fasting", "meditation", "hydration"];
const layout = createStorageHook(STORAGE_KEYS.HOME_WIDGETS, defaults);
const features = logFeatures.map((f) => ({
  ...f,
  title: f.id === "fasting" ? "Fasting" : f.title,
}));
function readLayout() {
  let saved: string[];
  try {
    saved = layout.get();
  } catch {
    return defaults;
  }
  if (!Array.isArray(saved)) return defaults;
  const known = [
    ...new Set(saved.filter((id) => features.some((f) => f.id === id))),
  ];
  return saved.length && !known.length ? defaults : known;
}
function Heading({ id }: { id: string }) {
  const { icon: Icon, title } = features.find((f) => f.id === id)!;
  return (
    <span className="flex items-center gap-1.5 font-bold text-strong">
      <Icon size={16} className="shrink-0" style={{ color: "var(--tone)" }} />
      {title}
    </span>
  );
}

export function CustomizeGlance() {
  const [, navigate] = useLocation();
  const [ids, setIds] = useState(readLayout);
  const [failed, fail] = useState(false);
  function done() {
    try {
      layout.set(ids);
    } catch {
      fail(true);
      return;
    }
    navigate("/", { replace: true });
  }
  function move(i: number, offset: number) {
    const next = [...ids];
    next.splice(i + offset, 0, ...next.splice(i, 1));
    setIds(next);
  }
  function rows(list: string[], active: boolean) {
    return (
      <div className="rounded-[18px] bg-surface divide-y divide-separator">
        {list.map((id, i) => {
          const title = features.find((f) => f.id === id)!.title;
          return (
            <div
              key={id}
              data-widget={id}
              className="flex items-center px-1 py-1.5 text-sm"
            >
              <button
                className="fc-pill flex flex-1 min-w-0 items-center text-left min-h-11 gap-2 px-2"
                aria-label={active ? "Hide " + title : "Add " + title}
                onClick={() =>
                  setIds(
                    active ? ids.filter((key) => key !== id) : [...ids, id],
                  )
                }
              >
                {active ? <CircleMinus size={18} /> : <CirclePlus size={18} />}
                <Heading id={id} />
              </button>
              {active &&
                [-1, 1].map((offset) => (
                  <button
                    key={offset}
                    className="fc-pill grid place-items-center shrink-0 size-11 disabled:opacity-25"
                    aria-label={
                      "Move " + title + (offset < 0 ? " up" : " down")
                    }
                    disabled={!ids[i + offset]}
                    onClick={() => move(i, offset)}
                  >
                    {offset < 0 ? <ChevronUp /> : <ChevronDown />}
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div className="max-w-md mx-auto py-5 space-y-4 text-strong">
      <AppHeader>
        <div className="fitcircle-wordmark h-14 flex items-center justify-center text-2xl font-bold">
          FitCircle
        </div>
      </AppHeader>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Customize At a Glance</h1>
        <button className="fc-pill min-h-11 px-3" onClick={done}>
          Done
        </button>
      </div>
      {failed && <p role="alert">Could not save layout. Try again.</p>}
      <p className="text-sm text-muted-foreground">
        Choose and arrange your Home widgets.
      </p>
      <h2 className="font-bold">On Home · {ids.length}</h2>
      {rows(ids, true)}
      <h2 className="font-bold">Available Widgets</h2>
      {rows(
        features.map((f) => f.id).filter((id) => !ids.includes(id)),
        false,
      )}
      <button
        className="fc-pill border border-control min-h-11 w-full"
        onClick={() => setIds(defaults)}
      >
        Restore Default Layout
      </button>
    </div>
  );
}

const format = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 2 });
function Progress({
  value,
  target,
  unit,
  period,
  children,
}: {
  value: number;
  target: number;
  unit: string;
  period?: string;
  children: ReactNode;
}) {
  const percent = percentage(value, target);
  return (
    <>
      <div className="flex items-center justify-between gap-1">
        <div>
          <strong className="type-metric text-strong text-2xl">
            {format(value)}
          </strong>{" "}
          {unit}
          <div>
            {target ? "of " + format(target) + " " + unit : "No target"}{" "}
            {period}
          </div>
        </div>
        {target > 0 && (
          <div className="glance-ring shrink-0">
            <svg
              viewBox="0 0 44 44"
              fill="none"
              strokeWidth="4"
              aria-hidden="true"
            >
              <circle cx="22" cy="22" r="19" stroke="hsl(var(--separator))" />
              <circle
                cx="22"
                cy="22"
                r="19"
                pathLength="100"
                transform="rotate(-90 22 22)"
                stroke="var(--tone)"
                strokeLinecap="round"
                strokeDasharray={percent + " 100"}
              />
            </svg>
            {Math.round(percent)}%
          </div>
        )}
      </div>
      {target > 0 && (
        <p>
          {value >= target
            ? "Goal complete"
            : format(target - value) + " " + unit + " remaining"}
        </p>
      )}
      {children}
    </>
  );
}

function Presets({
  label,
  values,
  add,
}: {
  label: string;
  values: number[];
  add: (n: number) => boolean;
}) {
  const [busy, setBusy] = useState(false);
  function submit(value: number) {
    if (busy) return;
    setBusy(true);
    window.setTimeout(() => setBusy(false), 400);
    add(value);
  }
  return (
    <div className="glance-buttons" role="group" aria-label={label}>
      {values.map((n, i) => (
        <button
          key={i}
          aria-label={"Add " + n + " " + label}
          className="fc-pill"
          disabled={busy}
          onClick={() => submit(n)}
        >
          +{n}
        </button>
      ))}
    </div>
  );
}
function Cardio() {
  const { data, getTodaysProgress, addCardioEntry, saveError } = useCardio();
  const { today } = getTodaysProgress();
  return (
    <Progress
      value={today[data.goal.type]}
      target={amount(data.goal.target)}
      unit={data.goal.type === "distance" ? "mi" : "min"}
      period={data.goal.period === "week" ? "/ wk" : "/ day"}
    >
      <Presets
        label="min walking"
        values={[10, 20, 30]}
        add={(n) => addCardioEntry("Walking", n)}
      />
      <p className="text-center">Walking · min</p>
      {saveError && <p role="alert">{saveError}</p>}
    </Progress>
  );
}
function Fasting() {
  const { stats, goal, error } = useFasting();
  const [, navigate] = useLocation();
  if (error) return <p role="alert">{error}</p>;
  return (
    <Progress value={stats.todayHours} target={goal} unit="hr">
      <p>{stats.todayHours ? "Completed today" : "No fast completed today"}</p>
      <button
        className="fc-pill"
        onClick={() => openFormFromPage(navigate, "/fasting/add")}
      >
        Log Fast
      </button>
    </Progress>
  );
}
function Meditation() {
  const { getTodayMinutes, getDailyGoal, addSession, error } = useMeditation();
  const [open, set] = useState(false);
  return (
    <Progress value={getTodayMinutes()} target={getDailyGoal()} unit="min">
      <Presets label="min meditation" values={[5, 10, 15]} add={addSession} />
      <button className="fc-pill" onClick={() => set(true)}>
        Start Meditation
      </button>
      {open && (
        <MeditationTimer onComplete={addSession} onClose={() => set(false)} />
      )}
      {error && <p role="alert">{error}</p>}
    </Progress>
  );
}
function Hydration() {
  const { currentDayOz, dailyGoalOz, addHydration, error } = useHydration();
  const { quickAddAmounts } = useHydrationPresets();
  return (
    <Progress value={currentDayOz} target={dailyGoalOz} unit="oz">
      <Presets
        label="oz water"
        values={quickAddAmounts}
        add={(n) => addHydration(n, "Water")}
      />
      <p className="text-center">Water · oz</p>
      {error && <p role="alert">{error}</p>}
    </Progress>
  );
}
// A damaged optional log must never prevent Home workouts from opening.
class WidgetBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="alert">Unable to read log</p>
    ) : (
      this.props.children
    );
  }
}
const primary: Record<string, () => JSX.Element> = {
  cardio: Cardio,
  fasting: Fasting,
  meditation: Meditation,
  hydration: Hydration,
};
export function AtAGlance({ now, ...stats }: HomeStats & { now: Date }) {
  const [, navigate] = useLocation();
  const [ids] = useState(readLayout);
  const customize = () => navigate("/home/widgets");
  return (
    <section
      className="glance -mx-3 mt-6 border-t border-separator pt-5"
      aria-label="At a Glance"
    >
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-xl font-bold">At a Glance</h2>
          <p className="text-sm text-muted-foreground">
            Your daily activity &amp; wellness
          </p>
        </div>
        <button
          className="fc-pill flex items-center gap-2 text-sm min-h-11 px-2"
          onClick={customize}
        >
          <SlidersHorizontal size={17} />
          Edit
        </button>
      </div>
      <div className="glance-grid">
        {ids.map((id) => {
          const { path } = features.find((f) => f.id === id)!;
          const Widget = primary[id];
          const visit = () => navigate(path + "?from=wellness");
          return (
            <article
              key={id}
              data-widget={id}
              className="bg-surface text-muted-foreground border border-separator rounded-[18px]"
            >
              <button
                className="fc-pill flex items-center justify-between text-sm text-left"
                onClick={visit}
              >
                <Heading id={id} />
                <ChevronRight size={15} />
              </button>
              <WidgetBoundary>
                {Widget ? (
                  <Widget />
                ) : (
                  <OptionalWidget
                    id={id}
                    now={now}
                    stats={stats}
                    visit={visit}
                    key={getDateString(now)}
                  />
                )}
              </WidgetBoundary>
            </article>
          );
        })}
      </div>
      {!!ids.length && (
        <button
          className="fc-pill border border-control min-h-11 w-full mt-4 flex items-center justify-center gap-2"
          onClick={customize}
        >
          <Plus size={16} />
          Customize At a Glance
        </button>
      )}
    </section>
  );
}
