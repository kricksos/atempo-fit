import { NavigationLink } from "@/components/navigation-control";
import Link from "next/link";
import { ArrowRight, ClipboardList, Dumbbell, LockKeyhole, Utensils } from "lucide-react";

import { CheckinWizard } from "@/components/checkin-wizard";
import { AppHeader } from "@/components/app-header";
import { SecondaryState } from "@/components/secondary-state";
import { questionnaireFocus } from "@/components/questionnaire-workspace";
import { foodRestrictionLabelsFromRestrictions } from "@/lib/food-restrictions";
import { injuryLabelsFromRestrictions } from "@/lib/injuries";
import { priorityLabelsFromTags } from "@/lib/priorities";
import { isFiveDayDistribution, isFourDayDistribution, isSixDayDistribution, isWorkoutDistribution } from "@/lib/workout-distribution";
import { isExerciseEquipment } from "@/lib/exercise-equipment";
import { normalizeTrainingPlace } from "@/lib/training-place";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getPremiumAccess } from "@/lib/premium-access-server";
import { redirect } from "next/navigation";

type CheckinPageProps = {
  searchParams: Promise<{ mode?: string }>;
};

export default async function CheckinPage({ searchParams }: CheckinPageProps) {
  const { mode } = await searchParams;
  const checkinMode = mode === "workout" || mode === "nutrition" || mode === "general" ? mode : null;
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();

  if (!auth.user) return <SecondaryState kind="session" />;
  const premiumAccess = await getPremiumAccess(auth.user.id);
  if (!premiumAccess && (checkinMode === "nutrition" || checkinMode === "general")) redirect("/dashboard?tab=nutrition");

  const db = createAdminClient();
  const { data: profile, error: profileError } = await db.from("profiles").select("name, primary_goal, experience, training_continuity, training_technique, days_per_week, workout_distribution, workout_distribution_four, workout_distribution_five, workout_distribution_six, session_duration_minutes, training_place, training_equipment, restrictions, food_restrictions, priorities").eq("user_id", auth.user.id).maybeSingle();
  if (profileError) throw profileError;

  if (!profile) return <SecondaryState kind="profile" />;
  if (profile.workout_distribution !== undefined && !isWorkoutDistribution(profile.workout_distribution)) {
    throw new Error("La distribución de entrenamiento guardada no es válida.");
  }
  if (profile.workout_distribution_four !== undefined && !isFourDayDistribution(profile.workout_distribution_four)) {
    throw new Error("La distribución de cuatro días guardada no es válida.");
  }
  if (profile.workout_distribution_five !== undefined && !isFiveDayDistribution(profile.workout_distribution_five)) {
    throw new Error("La distribución de cinco días guardada no es válida.");
  }
  if (profile.workout_distribution_six !== undefined && !isSixDayDistribution(profile.workout_distribution_six)) {
    throw new Error("La distribución de seis días guardada no es válida.");
  }
  if (profile.training_equipment !== null && (!Array.isArray(profile.training_equipment) || !profile.training_equipment.every((item) => typeof item === "string" && isExerciseEquipment(item)))) {
    throw new Error("El material guardado en el perfil no es válido.");
  }

  const accountName = profile.name ?? (typeof auth.user.user_metadata?.name === "string" ? auth.user.user_metadata.name : "Mi cuenta");
  if (!checkinMode) {
    const choices = [
      { mode: "workout", title: "Solo entrenamiento", description: "Actualiza tu rutina, disponibilidad y material sin cambiar tu dieta.", icon: Dumbbell },
      { mode: "nutrition", title: "Solo alimentación", description: "Actualiza tu dieta y restricciones alimentarias sin cambiar tu rutina.", icon: Utensils },
      { mode: "general", title: "Entrenamiento y alimentación", description: "Revisa y actualiza ambos planes a la vez.", icon: ClipboardList },
    ];
    return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7"><div className="mx-auto max-w-5xl">
      <AppHeader email={auth.user.email ?? ""} name={accountName} variant="dashboard" />
      <NavigationLink href="/dashboard" kind="dashboard" className="mt-6 border-[#dce7e6] text-[#526e75] hover:bg-[#f1f8f6]">Volver al panel</NavigationLink>
      <section className="py-8">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]">Actualización de tu plan</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">¿Qué quieres revisar?</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#647b82]">Elige qué parte quieres actualizar. La otra conservará su versión actual.</p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {choices.map((choice) => <Link key={choice.mode} href={!premiumAccess && choice.mode !== "workout" ? "/dashboard?tab=nutrition" : `/checkin?mode=${choice.mode}`} className={`flex min-h-52 flex-col rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 hover:border-[#9dc9bf] ${questionnaireFocus}`}>
            <span className="flex items-center justify-between gap-2"><span className="grid size-11 place-items-center rounded-xl bg-[#e7f6f3] text-[#08786f]"><choice.icon size={20} aria-hidden="true" /></span>{!premiumAccess && choice.mode !== "workout" && <span className="inline-flex items-center gap-1 rounded-full bg-[#f1ecff] px-3 py-1 text-xs font-semibold text-[#6a52a3]"><LockKeyhole size={13} aria-hidden="true" /> Premium</span>}</span>
            <h2 className="mt-4 font-semibold">{choice.title}{!premiumAccess && choice.mode !== "workout" ? " · Premium" : ""}</h2><p className="mt-2 text-sm leading-6 text-[#647b82]">{choice.description}</p><span className="mt-auto flex items-center gap-2 pt-4 text-sm font-semibold text-[#08786f]">{!premiumAccess && choice.mode !== "workout" ? "Ver Premium" : "Continuar"} <ArrowRight size={16} aria-hidden="true" /></span>
          </Link>)}
        </div>
        <p className="mt-5 text-sm leading-6 text-[#647b82]">Si cambias tu objetivo, puede que la parte que no actualices también necesite una revisión.</p>
      </section>
    </div></main>;
  }
  const trainingPlace = normalizeTrainingPlace(profile.training_place ?? "Gimnasio");
  if (!trainingPlace) throw new Error("El lugar de entrenamiento guardado en el perfil no es válido.");

  return (
    <CheckinWizard
      initialGoal={profile.primary_goal}
      initialExperience={profile.experience}
      initialContinuity={profile.training_continuity}
      initialTechnique={profile.training_technique}
      initialDaysPerWeek={profile.days_per_week ?? 3}
      initialWorkoutDistribution={profile.workout_distribution ?? "full_body"}
      initialWorkoutDistributionFour={profile.workout_distribution_four ?? "automatic"}
      initialWorkoutDistributionFive={profile.workout_distribution_five ?? "automatic"}
      initialWorkoutDistributionSix={profile.workout_distribution_six ?? "automatic"}
      initialSessionDuration={profile.session_duration_minutes ?? 60}
      initialTrainingPlace={trainingPlace}
      initialTrainingEquipment={profile.training_equipment}
      initialInjuries={injuryLabelsFromRestrictions(profile.restrictions)}
      initialFoodRestrictions={foodRestrictionLabelsFromRestrictions(profile.food_restrictions)}
      initialPriorities={priorityLabelsFromTags(profile.priorities)}
      mode={checkinMode}
      email={auth.user.email ?? ""}
      name={accountName}
    />
  );
}
