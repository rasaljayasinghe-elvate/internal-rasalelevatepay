"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/lib/auth-actions";
import { LogoMark } from "./Logo";
import NavLinks, { Breadcrumb } from "./NavLinks";
import ShellIcon from "./ShellIcon";

type Account = { email: string; role: string };

function Sidebar({ account, close }: { account: Account; close?: () => void }) {
  return (
    <div className="flex min-h-full flex-col text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-6">
        <Link href="/" onNavigate={close} className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
          <LogoMark className="size-8 ring-1 ring-white/20 rounded-[28%]" />
          ElevatePay
        </Link>
        {close && (
          <button aria-label="Close navigation" className="-mr-3 rounded-lg p-3 hover:bg-white/10" onClick={close}>
            <ShellIcon name="close" />
          </button>
        )}
      </div>
      <NavLinks onNavigate={close} />
      <div className="flex items-center gap-2.5 border-t border-white/10 px-4 py-4">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-indigo-100 text-sm font-semibold text-navy uppercase">
          {account.email[0]}
        </span>
        <div className="min-w-0 flex-1 text-xs">
          <p className="truncate font-medium" title={account.email}>{account.email}</p>
          <p className="mt-1 text-[#a5aed1] capitalize">{account.role}</p>
        </div>
        <form action={signOutAction}>
          <button aria-label="Sign out" title="Sign out" className="rounded-lg p-2.5 text-indigo-100 hover:bg-white/10">
            <ShellIcon name="exit" />
          </button>
        </form>
      </div>
    </div>
  );
}

export default function WorkspaceShell({ account, filter, children }: {
  account: Account;
  filter: ReactNode;
  children: ReactNode;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const close = () => drawer.current?.close();

  useEffect(() => {
    close();
    const desktop = window.matchMedia("(min-width: 64rem)");
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [pathname]);

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-4">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 hidden w-62 overflow-y-auto bg-navy lg:block">
        <Sidebar account={account} />
      </aside>
      <dialog
        ref={drawer}
        aria-label="Navigation"
        className="m-0 h-dvh max-h-none w-72 max-w-[90vw] overflow-y-auto overscroll-contain bg-navy backdrop:bg-navy/50"
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <Sidebar account={account} close={close} />
      </dialog>
      <div className="min-w-0 lg:pl-62">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-15 max-w-[1440px] items-center gap-2 px-4 sm:h-16 sm:gap-4 sm:px-6 xl:px-9">
            <button
              aria-label="Open navigation"
              aria-haspopup="dialog"
              onClick={() => drawer.current?.showModal()}
              className="-ml-3 rounded-lg p-3 hover:bg-slate-100 lg:hidden"
            >
              <ShellIcon name="menu" className="size-5" />
            </button>
            <Breadcrumb />
            {filter}
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-[1440px] px-4 py-6 outline-none sm:px-6 sm:py-8 xl:px-9">
          {children}
        </main>
      </div>
    </>
  );
}
