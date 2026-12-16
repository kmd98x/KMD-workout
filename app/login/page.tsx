import { LoginForm } from "@/features/auth/components/LoginForm";
import { Copyright } from "@/shared/ui/Copyright";

export default function LoginPage() {
  return (
    <div className="flex min-h-[85vh] flex-col items-center justify-center py-10">
      {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
      <img src="/kmd-logo-2.png" alt="KMD" width={128} height={150} className="mb-10 h-auto w-32" />
      <div className="w-full max-w-85 rounded-card bg-surface px-5 pt-6 pb-5">
        <LoginForm />
      </div>
      <Copyright className="mt-12" />
    </div>
  );
}
