"use client";

import { signIn } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  IconArrowRight,
  IconEye,
  IconEyeOff,
  IconLoader2,
  IconLock,
  IconMail,
} from "@tabler/icons-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

const formSchema = z.object({
  email: z.email("Entrez un e-mail valide"),
  password: z.string().min(8, "Le mot de passe doit contenir 8 caractères"),
});

type FormValues = z.infer<typeof formSchema>;

export default function SignIn() {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: FormValues) {
    await signIn.email(
      { email: values.email, password: values.password, rememberMe },
      {
        onSuccess: () => {
          const next = new URLSearchParams(window.location.search).get("next");
          router.push(
            next && next.startsWith("/") && !next.startsWith("//")
              ? next
              : "/commandes"
          );
          router.refresh();
        },
        onError: (error) => {
          toast.error(
            error.error.status === 401
              ? "E-mail ou mot de passe incorrect"
              : error.error.message
          );
        },
      }
    );
  }

  return (
    <div className="flex min-h-dvh bg-white text-neutral-900">
      {/* Panneau visuel (ordinateur) */}
      <aside className="relative hidden flex-1 overflow-hidden bg-neutral-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 size-[28rem] rounded-full bg-white/[0.04]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -left-20 size-[34rem] rounded-full border border-white/10"
        />
        <div className="relative flex items-center gap-3">
          <Image
            src="/icons/icon-192.png"
            alt=""
            width={40}
            height={40}
            className="rounded-xl ring-1 ring-white/15"
          />
          <span className="text-sm font-medium tracking-wide text-white/70">
            IW Store
          </span>
        </div>
        <div className="relative">
          <p className="select-none text-[11rem] font-black leading-none tracking-tighter text-white">
            IW
          </p>
          <p className="mt-6 max-w-sm text-lg text-white/60">
            Commandes, produits et stock de la boutique, au même endroit.
          </p>
        </div>
        <p className="relative text-xs text-white/40">
          © {new Date().getFullYear()} IW Store
        </p>
      </aside>

      {/* Formulaire */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-10 flex flex-col items-center text-center lg:items-start lg:text-left">
            <Image
              src="/icons/icon-192.png"
              alt="IW Store"
              width={64}
              height={64}
              priority
              className="mb-6 rounded-2xl shadow-lg shadow-black/10 lg:hidden"
            />
            <h1 className="text-3xl font-bold tracking-tight">Bon retour</h1>
            <p className="mt-2 text-neutral-500">
              Connectez-vous pour gérer la boutique.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                E-mail
              </label>
              <div className="relative">
                <IconMail
                  aria-hidden
                  className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-neutral-400"
                />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="vous@exemple.com"
                  aria-invalid={!!errors.email}
                  {...register("email")}
                  className="h-13 w-full rounded-2xl border border-neutral-200 bg-neutral-50 pl-12 pr-4 text-base outline-none transition placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:ring-4 focus:ring-neutral-900/5 aria-invalid:border-red-400"
                />
              </div>
              {errors.email && (
                <p className="text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium">
                Mot de passe
              </label>
              <div className="relative">
                <IconLock
                  aria-hidden
                  className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-neutral-400"
                />
                <input
                  id="password"
                  type={isPasswordVisible ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  aria-invalid={!!errors.password}
                  {...register("password")}
                  className="h-13 w-full rounded-2xl border border-neutral-200 bg-neutral-50 pl-12 pr-12 text-base outline-none transition placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:ring-4 focus:ring-neutral-900/5 aria-invalid:border-red-400"
                />
                <button
                  type="button"
                  onClick={() => setIsPasswordVisible((v) => !v)}
                  aria-label={
                    isPasswordVisible
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                  aria-pressed={isPasswordVisible}
                  aria-controls="password"
                  className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-900"
                >
                  {isPasswordVisible ? (
                    <IconEyeOff className="size-5" />
                  ) : (
                    <IconEye className="size-5" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-sm text-red-500">
                  {errors.password.message}
                </p>
              )}
            </div>

            <label className="flex w-fit cursor-pointer select-none items-center gap-3 py-1 text-sm text-neutral-600">
              <span className="relative inline-flex">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="peer sr-only"
                />
                <span className="h-6 w-10 rounded-full bg-neutral-200 transition peer-checked:bg-neutral-900 peer-focus-visible:ring-4 peer-focus-visible:ring-neutral-900/10" />
                <span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
              </span>
              Rester connecté
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="group mt-2 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-neutral-900 text-base font-semibold text-white shadow-lg shadow-black/10 transition hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <IconLoader2 className="size-5 animate-spin" />
                  Connexion…
                </>
              ) : (
                <>
                  Se connecter
                  <IconArrowRight className="size-5 transition group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
