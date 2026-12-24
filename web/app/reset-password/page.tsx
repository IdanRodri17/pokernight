import type { Metadata } from "next";

import { ResetPassword } from "./reset-password";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false }, // only makes sense with the link from an email
};

export default function ResetPasswordPage() {
  return <ResetPassword />;
}
