import { LoginForm } from "./login-form";

const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

/** Not every server can send emails. If the API doesn't say so, don't promise it. */
async function canResetPassword(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/auth/password-reset`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2000), // logging in doesn't have to wait for this
    });
    return res.ok && (await res.json()).available === true;
  } catch {
    return false;
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const [{ callbackUrl }, canReset] = await Promise.all([searchParams, canResetPassword()]);
  return <LoginForm callbackUrl={callbackUrl} canResetPassword={canReset} />;
}
