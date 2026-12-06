import { Show, SignUpButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Cloud, LockKeyhole, ShieldCheck } from "lucide-react";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col bg-[#e8ebe6] text-[#0e0f0c]">
      <nav className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-3 font-extrabold tracking-tight">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#9fe870]">
            <Cloud size={20} strokeWidth={2.5} />
          </span>
          <span>MyFileDrive</span>
        </Link>
        <Suspense>
          <div className="flex items-center gap-2">
            <Show when="signed-out">
              <Link href="/sign-in" className="rounded-3xl px-4 py-3 text-sm font-semibold">
                Sign in
              </Link>
              <SignUpButton mode="modal">
                <button type="button" className="rounded-3xl bg-[#9fe870] px-5 py-3 text-sm font-semibold transition hover:bg-[#cdffad]">
                  Get started
                </button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <Link href="/drive" className="flex items-center gap-2 rounded-3xl bg-[#9fe870] px-5 py-3 text-sm font-semibold transition hover:bg-[#cdffad]">
                Open drive <ArrowRight size={16} />
              </Link>
              <div className="[&_[class*='cl-avatarBox']]:h-11 [&_[class*='cl-avatarBox']]:w-11">
                <UserButton />
              </div>
            </Show>
          </div>
        </Suspense>
      </nav>

      <section className="mx-auto grid w-full max-w-[1200px] flex-1 items-center gap-10 px-6 py-12 lg:grid-cols-[1.15fr_.85fr]">
        <div>
          <div className="mb-6 inline-flex rounded-full bg-[#d4edd1] px-4 py-2 text-sm font-semibold text-[#054d28]">
            Private cloud storage
          </div>
          <h1 className="max-w-3xl text-5xl font-black leading-[0.92] tracking-[-0.04em] sm:text-6xl lg:text-[76px]">
            Your files, safely in one place.
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-[#454745]">
            Upload, organise, preview and download your files from anywhere.
            Your data stays private under your own account.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
          <Suspense>
            <Show when="signed-out">
              <SignUpButton mode="modal">
                <button type="button" className="flex items-center gap-2 rounded-3xl bg-[#9fe870] px-7 py-4 font-semibold transition hover:bg-[#cdffad]">
                  Get started
                  <ArrowRight size={18} />
                </button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <Link href="/drive" className="flex items-center gap-2 rounded-3xl bg-[#9fe870] px-7 py-4 font-semibold transition hover:bg-[#cdffad]">
                Open MyFileDrive <ArrowRight size={18} />
              </Link>
            </Show>
          </Suspense>
          </div>
        </div>

        <div className="rounded-[24px] bg-[#163300] p-7 text-white shadow-[0_24px_80px_rgba(14,15,12,.12)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#c5edab]">Secure workspace</p>
              <p className="mt-1 text-2xl font-bold">MyFileDrive</p>
            </div>
            <span className="grid h-12 w-12 place-items-center rounded-full bg-[#9fe870] text-[#0e0f0c]">
              <ShieldCheck size={24} />
            </span>
          </div>
          <div className="mt-8 grid gap-3">
            {[
              { Icon: LockKeyhole, title: "Private by default", copy: "Files isolated to your account" },
              { Icon: Cloud, title: "Direct cloud upload", copy: "Fast, signed S3 transfers" },
              { Icon: ShieldCheck, title: "Short-lived links", copy: "Secure previews and downloads" },
            ].map(({ Icon, title, copy }) => (
              <div key={title} className="flex items-center gap-4 rounded-2xl bg-white p-4 text-[#0e0f0c]">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#e2f6d5]">
                  <Icon size={20} />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-1 text-sm text-[#868685]">{copy}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
