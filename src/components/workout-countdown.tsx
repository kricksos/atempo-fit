"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock3, Pause, Play, RotateCcw } from "lucide-react";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9df0dc]";

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

type CountdownStatus = "ready" | "running" | "paused" | "finished";

export type WorkoutCountdownController = {
  remaining: number;
  status: CountdownStatus;
  noticeDismissed: boolean;
  setNoticeDismissed: (dismissed: boolean) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
};

export function useWorkoutCountdown(durationSeconds: number | null): WorkoutCountdownController {
  const [remaining, setRemaining] = useState(durationSeconds ?? 0);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [status, setStatus] = useState<CountdownStatus>("ready");
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const validDuration = durationSeconds !== null && Number.isInteger(durationSeconds) && durationSeconds >= 1 && durationSeconds <= 3600;

  useEffect(() => {
    if (deadline === null) return;
    const timer = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) {
        window.clearInterval(timer);
        setDeadline(null);
        setStatus("finished");
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline, durationSeconds]);

  function start() {
    if (!validDuration || durationSeconds === null) return;
    const seconds = remaining > 0 ? remaining : durationSeconds;
    setRemaining(seconds);
    setNoticeDismissed(false);
    setStatus("running");
    setDeadline(Date.now() + seconds * 1000);
  }

  function pause() {
    if (deadline === null) return;
    const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    setRemaining(next);
    setDeadline(null);
    setStatus(next === 0 ? "finished" : "paused");
  }

  function reset() {
    setDeadline(null);
    setRemaining(durationSeconds ?? 0);
    setStatus("ready");
    setNoticeDismissed(false);
  }

  return { remaining, status, noticeDismissed, setNoticeDismissed, start, pause, reset };
}

export function WorkoutCountdown({ durationSeconds, kind, setNumber, compact = false, controller }: {
  durationSeconds: number | null;
  kind: "rest" | "exercise";
  setNumber?: number;
  compact?: boolean;
  controller?: WorkoutCountdownController;
}) {
  const internalController = useWorkoutCountdown(durationSeconds);
  const activeController = controller ?? internalController;
  const { remaining, status, noticeDismissed, setNoticeDismissed, start, pause, reset } = activeController;
  const subject = kind === "rest" ? "descanso" : "ejercicio";
  const suffix = setNumber === undefined ? "" : `, serie ${setNumber}`;
  const validDuration = durationSeconds !== null && Number.isInteger(durationSeconds) && durationSeconds >= 1 && durationSeconds <= 3600;
  const restFinished = kind === "rest" && status === "finished";

  return <div role="group" aria-label={`Temporizador de ${subject}${suffix}`} className={`${compact ? "border-t py-2 sm:rounded-2xl sm:border sm:p-4" : "rounded-2xl border p-4"} ${restFinished ? "border-[#9df0dc] bg-[#1d514d] shadow-[0_0_0_3px_rgba(157,240,220,0.12)]" : compact ? "border-white/10 bg-transparent sm:border-[#9df0dc]/20 sm:bg-[#102833]" : "border-[#9df0dc]/20 bg-[#102833]"}`}>
    {restFinished && <div className={`mb-2 flex items-start gap-3 rounded-xl bg-[#d2fff1] px-3 py-2 text-[#103c3b] sm:mb-4 sm:px-4 sm:py-3 ${compact ? "" : "mb-4 px-4 py-3"}`}>
      <CheckCircle2 className="mt-0.5 shrink-0" size={21} aria-hidden="true" />
      <p className="text-base font-bold">Descanso completado</p>
    </div>}
    <div className={`flex flex-wrap items-center justify-between ${compact ? "gap-2 sm:gap-3" : "gap-3"}`}>
      <div>
        <p className={`flex items-center gap-2 font-bold text-[#d9efed] ${compact ? "text-xs sm:text-sm" : "text-sm"}`}><Clock3 size={16} className="text-[#9df0dc]" aria-hidden="true" /> {kind === "rest" ? "Descanso tras la serie" : "Temporizador del ejercicio"}</p>
        <p className={`${compact && validDuration ? "mt-1 hidden text-xs leading-5 text-[#a9c2c8] sm:block" : `mt-1 text-xs leading-5 text-[#a9c2c8] ${compact ? "sm:text-xs" : ""}`}`}>{validDuration ? kind === "rest" ? `Tiempo previsto: ${durationSeconds} s` : `Tiempo objetivo: ${durationSeconds} s` : kind === "rest" && durationSeconds === 0 ? "Este ejercicio no tiene descanso programado." : "No hay un tiempo válido para iniciar este temporizador."}</p>
      </div>
      {validDuration && <span aria-label={`Tiempo restante: ${formatTime(remaining)}`} className={`font-mono font-semibold tabular-nums text-[#9df0dc] ${compact ? "text-2xl sm:text-3xl" : "text-3xl"}`}>{formatTime(remaining)}</span>}
    </div>
    {validDuration && <div className={`flex flex-wrap items-center gap-2 ${compact ? "mt-2 sm:mt-4" : "mt-4"}`}>
      <button type="button" onClick={status === "running" ? pause : start} aria-label={`${status === "running" ? "Pausar" : status === "paused" ? "Reanudar" : "Iniciar"} ${subject}${suffix}`} className={`inline-flex items-center gap-2 rounded-full bg-[#9df0dc] font-bold text-[#103c3b] hover:bg-[#c4ffef] ${compact ? "min-h-10 px-3 text-xs sm:min-h-11 sm:px-4 sm:text-sm" : "min-h-11 px-4 text-sm"} ${focus}`}>{status === "running" ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}{compact ? <><span className="sm:hidden">{status === "running" ? "Pausar" : status === "paused" ? "Reanudar" : "Iniciar"}</span><span className="hidden sm:inline">{status === "running" ? "Pausar" : status === "paused" ? "Reanudar" : "Iniciar"} {subject}</span></> : <>{status === "running" ? "Pausar" : status === "paused" ? "Reanudar" : "Iniciar"} {subject}</>}</button>
      <button type="button" onClick={reset} disabled={status === "ready"} aria-label={`Reiniciar ${subject}${suffix}`} className={`inline-flex items-center gap-2 rounded-full border border-white/20 font-semibold text-[#d9efed] hover:bg-white/10 disabled:opacity-40 ${compact ? "min-h-10 px-3 text-xs sm:min-h-11 sm:px-4 sm:text-sm" : "min-h-11 px-4 text-sm"} ${focus}`}><RotateCcw size={15} aria-hidden="true" /><span className={compact ? "hidden sm:inline" : ""}>Reiniciar</span></button>
    </div>}
    <p aria-live="polite" className={restFinished ? "sr-only" : `font-semibold text-[#a8d7ce] ${compact ? "mt-1 text-[11px] sm:mt-3 sm:text-xs" : "mt-3 text-xs"}`}>{status === "finished" ? kind === "rest" ? "Descanso completado." : "Serie completada." : status === "paused" ? "Temporizador en pausa." : ""}</p>
    {restFinished && !noticeDismissed && <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-[#9df0dc] bg-[#d2fff1] p-4 text-[#103c3b] shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
      <CheckCircle2 size={26} className="shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1"><p className="text-sm font-bold">Descanso completado</p></div>
      <button type="button" onClick={() => setNoticeDismissed(true)} className="min-h-11 rounded-full border border-[#28766e]/40 px-3 text-sm font-bold hover:bg-[#a8f3de] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#103c3b]">Entendido</button>
    </div>}
  </div>;
}

const maximumTimedSetSeconds = 3600;

export function WorkoutStopwatch({ setNumber, disabled = false, onFinish }: {
  setNumber: number;
  disabled?: boolean;
  onFinish: (elapsedSeconds: number) => void;
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    if (startedAt === null) return;
    const timer = window.setInterval(() => {
      const elapsed = Math.min(maximumTimedSetSeconds, Math.floor((Date.now() - startedAt) / 1000));
      setElapsedSeconds(elapsed);
      if (elapsed >= maximumTimedSetSeconds) {
        window.clearInterval(timer);
        setStartedAt(null);
        setFinished(true);
        onFinishRef.current(elapsed);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  function start() {
    if (disabled || startedAt !== null || finished) return;
    setElapsedSeconds(0);
    setStartedAt(Date.now());
  }

  function finish() {
    if (startedAt === null || disabled) return;
    const elapsed = Math.min(maximumTimedSetSeconds, Math.floor((Date.now() - startedAt) / 1000));
    if (elapsed < 1) return;
    setElapsedSeconds(elapsed);
    setStartedAt(null);
    setFinished(true);
    onFinishRef.current(elapsed);
  }

  const isRunning = startedAt !== null;
  return <div role="group" aria-label={`Cronómetro, serie ${setNumber}`} className="rounded-2xl border border-[#9df0dc]/20 bg-[#102833] p-4">
    <p className="flex items-center gap-2 text-sm font-bold text-[#d9efed]"><Clock3 size={16} className="text-[#9df0dc]" aria-hidden="true" /> Cronómetro de la serie</p>
    <span aria-label={`Tiempo transcurrido: ${formatTime(elapsedSeconds)}`} className="mt-2 block font-mono text-3xl font-semibold tabular-nums text-[#9df0dc]">{formatTime(elapsedSeconds)}</span>
    {finished ? <p aria-live="polite" className="mt-3 text-xs font-semibold text-[#a8d7ce]">Serie completada · {formatTime(elapsedSeconds)} registrados.</p> : <div className="mt-4">
      {isRunning ? <button type="button" onClick={finish} disabled={disabled || elapsedSeconds < 1} className={`inline-flex min-h-11 items-center justify-center rounded-full border border-[#9df0dc]/40 px-4 text-sm font-semibold text-[#d9efed] hover:bg-[#9df0dc]/10 disabled:opacity-40 ${focus}`}>Terminar serie</button> : <button type="button" onClick={start} disabled={disabled} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-[#9df0dc] px-4 text-sm font-bold text-[#103c3b] hover:bg-[#c4ffef] disabled:opacity-60 ${focus}`}><Play size={15} aria-hidden="true" /> Iniciar serie</button>}
    </div>}
  </div>;
}
