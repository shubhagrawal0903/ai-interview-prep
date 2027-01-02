'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from '@clerk/nextjs';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/practice', label: 'Practice' },
  { href: '/interview', label: 'Interview' },
  { href: '/notes', label: 'Notes' },
  { href: '/dashboard', label: 'Dashboard' },
];

function NavLinks({ className }: { className: string }) {
  const pathname = usePathname();

  return LINKS.map(({ href, label }) => {
    const isCurrent = pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
    return (
      <Link
        key={href}
        href={href}
        aria-current={isCurrent ? 'page' : undefined}
        className={`${className} transition-colors ${isCurrent ? 'text-ink' : 'text-muted hover:text-ink'}`}
      >
        {label}
      </Link>
    );
  });
}

export function SiteHeader() {
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-line bg-page">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-8 px-5">
          <Link href="/" className="font-semibold tracking-tight">
            Interview Prep
          </Link>
          <nav aria-label="Main" className="hidden gap-6 md:flex">
            <NavLinks className="py-2" />
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <SignedOut>
              <SignInButton mode="modal">
                <button className="btn-quiet">Sign in</button>
              </SignInButton>
              <SignUpButton>
                <button className="btn-quiet hidden text-ink sm:inline-flex">Create account</button>
              </SignUpButton>
            </SignedOut>
            <SignedIn>
              <UserButton afterSignOutUrl="/" />
            </SignedIn>
          </div>
        </div>
      </header>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-50 flex border-t border-line bg-page md:hidden">
        <NavLinks className="flex h-14 flex-auto items-center justify-center px-1 text-sm" />
      </nav>
    </>
  );
}
