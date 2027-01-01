import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import "./login.css";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage() {
  return (
    <main className="login-page">
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
