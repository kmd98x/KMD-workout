"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Apple, ChartNoAxesColumn, Dumbbell, PersonStanding } from "lucide-react";

const TABS = [
	{ href: "/food", label: "Voeding", Icon: Apple },
	{ href: "/", label: "Training", Icon: Dumbbell },
	{ href: "/progress", label: "Prestaties", Icon: ChartNoAxesColumn },
	{ href: "/stats", label: "Lichaam", Icon: PersonStanding },
] as const;

/** Bar height and where its top edge sits inside the nav box: the active
 * circle sticks out above that edge, into a round cut-out in the bar. */
const BOX_H = 104;
const BAR_TOP = 30;
const PAD = 30;

/** The bar's outline: rounded top corners and a smooth dip under the
 * active tab, so the raised circle sits in a notch. */
function barPath(width: number, cx: number | null): string {
	const t = BAR_TOP;
	const r = 20;
	const nw = 50;
	const nd = 40;
	const f = (n: number) => n.toFixed(1);
	if (cx === null) {
		return `M0 ${t + r} Q0 ${t} ${r} ${t} L${f(width - r)} ${t} Q${f(width)} ${t} ${f(width)} ${t + r} L${f(width)} ${BOX_H} L0 ${BOX_H} Z`;
	}
	return [
		`M0 ${t + r} Q0 ${t} ${r} ${t}`,
		`L${f(cx - nw)} ${t}`,
		`C${f(cx - nw + 16)} ${t} ${f(cx - 38)} ${t + nd} ${f(cx)} ${t + nd}`,
		`C${f(cx + 38)} ${t + nd} ${f(cx + nw - 16)} ${t} ${f(cx + nw)} ${t}`,
		`L${f(width - r)} ${t} Q${f(width)} ${t} ${f(width)} ${t + r}`,
		`L${f(width)} ${BOX_H} L0 ${BOX_H} Z`,
	].join(" ");
}

export function BottomNav() {
	const pathname = usePathname();
	const [width, setWidth] = useState(390);

	useEffect(() => {
		const update = () => setWidth(window.innerWidth);
		update();
		window.addEventListener("resize", update);
		return () => window.removeEventListener("resize", update);
	}, []);

	if (pathname === "/login" || pathname === "/koppelen") return null;

	// Schema's, past trainings and exercises are opened from Training, so
	// Training stays the open tab there.
	const isTraining = pathname === "/" || /^\/(routines|sessions|exercises)(\/|$)/.test(pathname);
	const activeIndex = TABS.findIndex((tab) =>
		tab.href === "/" ? isTraining : pathname.startsWith(tab.href)
	);
	const colW = (width - 2 * PAD) / TABS.length;
	const cx = PAD + colW / 2 + Math.max(activeIndex, 0) * colW;

	return (
		<>
			{/* Phone: a bar along the bottom with a raised circle for the open tab. */}
			<nav
				aria-label="Hoofdmenu"
				className="fixed inset-x-0 bottom-0 z-30 md:hidden"
				style={{ height: `calc(${BOX_H}px + env(safe-area-inset-bottom))` }}
			>
				<svg
					aria-hidden="true"
					width={width}
					height={BOX_H}
					viewBox={`0 0 ${width} ${BOX_H}`}
					className="absolute top-0 left-0 overflow-visible drop-shadow-[0_-8px_24px_rgba(0,0,0,0.45)]"
				>
					<path d={activeIndex >= 0 ? barPath(width, cx) : barPath(width, null)} fill="var(--color-nav)" />
				</svg>
				<div
					aria-hidden="true"
					className="absolute inset-x-0 bottom-0 bg-nav"
					style={{ top: BOX_H - 1 }}
				/>
				{TABS.map(({ href, label, Icon }, i) => {
					const active = i === activeIndex;
					const left = PAD + i * colW;
					return active ? (
						<Link
							key={href}
							href={href}
							aria-current={pathname === href ? "page" : "true"}
							className="absolute flex flex-col items-center text-beige"
							style={{ left, width: colW, top: 0, height: BOX_H }}
						>
							<span className="flex h-15 w-15 items-center justify-center rounded-full bg-beige text-wine shadow-[0_10px_24px_rgba(0,0,0,0.5)]">
								<Icon size={24} strokeWidth={1.5} />
							</span>
							<span className="mt-3.5 text-[11px] leading-none font-bold tracking-[0.1em]">{label}</span>
						</Link>
					) : (
						<Link
							key={href}
							href={href}
							className="absolute flex flex-col items-center justify-center gap-1.75 pb-2 text-[#a8968e] hover:text-ink"
							style={{ left, width: colW, top: BAR_TOP, height: BOX_H - BAR_TOP }}
						>
							<Icon size={21} strokeWidth={1.4} />
							<span className="text-[10.5px] leading-none font-medium tracking-[0.1em]">{label}</span>
						</Link>
					);
				})}
			</nav>

			{/* Tablet and computer: a floating pill. */}
			<nav
				aria-label="Hoofdmenu"
				className="fixed bottom-5.5 left-1/2 z-30 hidden -translate-x-1/2 gap-1 rounded-[6px] bg-nav p-1.5 shadow-[0_10px_34px_rgba(0,0,0,0.55)] md:flex"
			>
				{TABS.map(({ href, label, Icon }, i) => {
					const active = i === activeIndex;
					return (
						<Link
							key={href}
							href={href}
							aria-current={active ? (pathname === href ? "page" : "true") : undefined}
							className={`flex items-center gap-2 rounded-[4px] px-5 py-2.5 text-[12px] font-bold tracking-[0.1em] ${
								active ? "bg-beige text-wine" : "text-[#a8968e] hover:text-ink"
							}`}
						>
							<Icon size={17} strokeWidth={1.5} />
							{label}
						</Link>
					);
				})}
			</nav>
		</>
	);
}
