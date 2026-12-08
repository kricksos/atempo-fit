import { NavigationLink } from "@/components/navigation-control";
import { LayoutDashboard, Dumbbell, ShieldCheck } from "lucide-react";
import Link from "next/link";

type AdminSidebarProps = { active: "overview" | "users" | "plans" };

const items = [
  { id: "overview", label: "Centro de control", href: "/admin", icon: LayoutDashboard },
  { id: "plans", label: "Planificación", href: "/admin/plans", icon: Dumbbell },
] as const;

export function AdminSidebar({ active }: AdminSidebarProps) {
  return <aside className="border-b border-[#dce7e6] bg-[#f4f6f8] px-5 py-5 text-[#172f3b] lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:border-b-0 lg:border-r lg:px-6 lg:py-8"><Link href="/admin" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><ShieldCheck size={18} aria-hidden="true" /></span><span className="font-semibold">Atempo Fit Admin</span></Link><nav className="mt-6 flex gap-2 overflow-x-auto lg:mt-14 lg:block lg:space-y-2" aria-label="Navegación de administración">{items.map((item) => { const Icon = item.icon; const isActive = active === item.id; return <Link key={item.id} href={item.href} aria-current={isActive ? "page" : undefined} className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac] ${isActive ? "bg-[#173b44] text-white" : "text-[#526e75] hover:bg-white hover:text-[#08786f]"}`}><Icon size={17} aria-hidden="true" /> {item.label}</Link>; })}</nav><NavigationLink href="/dashboard" kind="dashboard" className="mt-6 hidden lg:inline-flex">Volver al dashboard</NavigationLink></aside>;
}
