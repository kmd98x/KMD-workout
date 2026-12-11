import type { Metadata, Viewport } from "next";
import { ConvexAuthNextjsServerProvider } from "@convex-dev/auth/nextjs/server";
import { Alegreya_Sans, Alegreya_Sans_SC } from "next/font/google";
import { WorkoutDraftRestorer } from "@/features/logging/components/WorkoutDraftRestorer";
import { ActiveWorkoutProvider } from "@/features/logging/context/ActiveWorkoutContext";
import { BottomNav } from "@/shared/ui/BottomNav";
import { ConvexClientProvider } from "@/shared/ui/ConvexClientProvider";
import { DisableZoom } from "@/shared/ui/DisableZoom";
import { InstallPrompt } from "@/shared/ui/InstallPrompt";
import { ServiceWorkerRegister } from "@/shared/ui/ServiceWorkerRegister";
import { SheetHost } from "@/shared/ui/SheetHost";
import "./globals.css";

const alegreya = Alegreya_Sans({
	variable: "--font-alegreya",
	subsets: ["latin"],
	weight: ["300", "400", "500"],
});

const alegreyaSc = Alegreya_Sans_SC({
	variable: "--font-alegreya-sc",
	subsets: ["latin"],
	weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
	title: "KMD's Workout",
	description: "Een simpele tracker voor je training en voeding.",
	appleWebApp: {
		title: "Workout",
		statusBarStyle: "black-translucent",
	},
};

export const viewport: Viewport = {
	themeColor: "#1e0812",
	colorScheme: "dark",
	interactiveWidget: "resizes-content",
	width: "device-width",
	initialScale: 1,
	maximumScale: 1,
	userScalable: false,
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<ConvexAuthNextjsServerProvider>
			<html
				lang="nl"
				className={`${alegreya.variable} ${alegreyaSc.variable} h-full antialiased`}
			>
				<body className="min-h-full text-ink">
					<ServiceWorkerRegister />
					<DisableZoom />
					<InstallPrompt />
					<ConvexClientProvider>
						<SheetHost>
							<ActiveWorkoutProvider>
								<WorkoutDraftRestorer />
								<div className="mx-auto w-full max-w-130 px-5 pt-5 pb-36 md:max-w-180 lg:max-w-250 xl:max-w-280">
									{children}
								</div>
								<BottomNav />
							</ActiveWorkoutProvider>
						</SheetHost>
					</ConvexClientProvider>
				</body>
			</html>
		</ConvexAuthNextjsServerProvider>
	);
}
