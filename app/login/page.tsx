import { LoginForm } from "@/features/auth/components/LoginForm";

export default function LoginPage() {
  return (
    <div className="flex min-h-[85vh] flex-col items-center justify-center py-10">
      {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
      <img src="/kmd-logo.png" alt="KMD" width={230} height={202} className="mb-12 h-auto w-57.5" />
      <div className="w-full max-w-85 rounded-card bg-surface px-5 pt-6 pb-5">
        <LoginForm />
      </div>
    </div>
  );
}
