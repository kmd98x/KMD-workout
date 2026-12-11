import { LoginForm } from "@/features/auth/components/LoginForm";

export default function LoginPage() {
  return (
    <div className="flex min-h-[85vh] flex-col items-center justify-center py-10">
      {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
      <img src="/kmd-logo.png" alt="KMD" width={120} height={105} className="mb-10 h-auto w-30" />
      <div className="w-full max-w-85 rounded-card bg-surface px-5 pt-6 pb-5">
        <LoginForm />
      </div>
    </div>
  );
}
