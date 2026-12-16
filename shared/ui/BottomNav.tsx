"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Martina's own line icons (16 dec 13:15), cut out of her pictures as a
// mask, so they take the colour of the text around them. The kettlebell
// with dumbbell is wide and low, so its box is a bit wider (same height,
// so the labels stay on one line) to look as large as the others.
const TABS = [
	{ href: "/food", label: "Voeding", icon: "/icons/nav-voeding.png", scale: 1 },
	{ href: "/training", label: "Training", icon: "/icons/nav-training.png", scale: 1.15 },
	{ href: "/progress", label: "Prestaties", icon: "/icons/nav-prestaties.png", scale: 1 },
	{ href: "/stats", label: "Lichaam", icon: "/icons/nav-lichaam.png", scale: 1 },
] as const;

/** One of the icons above in the current text colour. */
function NavIcon({ src, size, scale }: { src: string; size: number; scale: number }) {
	const mask = `url(${src}) center / contain no-repeat`;
	return (
		<span
			aria-hidden
			className="block shrink-0 bg-current"
			style={{ width: Math.round(size * scale), height: size, mask, WebkitMask: mask }}
		/>
	);
}

/** Bar height and where its top edge sits inside the nav box: the active
 * circle sticks out above that edge, into a round cut-out in the bar. */
const BOX_H = 104;
const BAR_TOP = 30;
const PAD = 30;
/** On a computer the same bar, centred and no wider than this. */
const MAX_W = 560;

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
		const update = () => setWidth(Math.min(window.innerWidth, MAX_W));
		update();
		window.addEventListener("resize", update);
		return () => window.removeEventListener("resize", update);
	}, []);

	if (pathname === "/login" || pathname === "/koppelen") return null;

	// Schema's, past trainings and exercises are opened from Training, so
	// Training stays the open tab there.
	const isTraining = /^\/(training|routines|sessions|exercises)(\/|$)/.test(pathname);
	const activeIndex = TABS.findIndex((tab) =>
		tab.href === "/training" ? isTraining : pathname.startsWith(tab.href)
	);
	const colW = (width - 2 * PAD) / TABS.length;
	const cx = PAD + colW / 2 + Math.max(activeIndex, 0) * colW;

	return (
		<>
			{/* A bar along the bottom with a raised circle for the open tab; on a
			    computer the same bar, centred. */}
			<nav
				aria-label="Hoofdmenu"
				className="fixed bottom-0 left-1/2 z-30 -translate-x-1/2"
				style={{ width, height: `calc(${BOX_H}px + env(safe-area-inset-bottom))` }}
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
				{TABS.map(({ href, label, icon, scale }, i) => {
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
								<NavIcon src={icon} size={32} scale={scale} />
							</span>
							<span className="mt-3.5 text-[11.5px] leading-none font-semibold">{label}</span>
						</Link>
					) : (
						<Link
							key={href}
							href={href}
							className="absolute flex flex-col items-center justify-center gap-1.75 pb-2 text-[#a8968e] hover:text-ink"
							style={{ left, width: colW, top: BAR_TOP, height: BOX_H - BAR_TOP }}
						>
							<NavIcon src={icon} size={27} scale={scale} />
							<span className="text-[11px] leading-none font-medium">{label}</span>
						</Link>
					);
				})}
			</nav>
		</>
	);
}
