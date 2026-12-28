"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import styles from "./profile-circle.module.css";

export interface NavbarSessionState {
  loaded: boolean;
  signedIn: boolean;
  email: string;
  fullName: string;
  role: string;
}

export const SIGNED_OUT_SESSION: NavbarSessionState = {
  loaded: true,
  signedIn: false,
  email: "",
  fullName: "",
  role: "",
};

function getInitials(fullName: string, email: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  if (email.trim()) {
    return email.trim().slice(0, 2).toUpperCase();
  }
  return "S";
}

function getRoleLabel(role: string): string {
  if (role === "hr") return "HR account";
  if (role === "ambassador") return "Ambassador account";
  return "Student account";
}

interface ProfileCircleProps {
  session: NavbarSessionState;
  onSignedOut?: () => void;
}

export function ProfileCircle({ session, onSignedOut }: ProfileCircleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/opportunities/sign-out", { method: "POST" });
      setMenuOpen(false);
      onSignedOut?.();
      window.location.assign("/opportunities");
    } finally {
      setSigningOut(false);
    }
  }

  if (!session.signedIn) {
    return (
      <div className={styles.wrap}>
        <Link
          href="/login"
          prefetch={false}
          className={styles.circleSignedOut}
          aria-label="Not signed in — open student login"
          title="Not signed in"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </Link>
      </div>
    );
  }

  const initials = getInitials(session.fullName, session.email);
  const displayName = session.fullName || session.email || "Student";

  return (
    <div ref={wrapRef} className={styles.wrap}>
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        className={styles.circleSignedIn}
        aria-label={`Signed in as ${displayName}`}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        title={`Signed in as ${displayName}`}
      >
        <span className={styles.initials}>{initials}</span>
        <span className={styles.statusDot} aria-hidden="true" />
      </button>

      {menuOpen && (
        <div className={styles.menu} role="menu">
          <div className={styles.menuHeader}>
            <p className={styles.menuName}>{displayName}</p>
            {session.email && (
              <p className={styles.menuEmail}>{session.email}</p>
            )}
            <span className={styles.roleBadge}>
              {getRoleLabel(session.role)}
            </span>
          </div>

          <div className={styles.menuActions}>
            {session.role === "hr" && (
              <Link
                href="/portal/hr"
                className={styles.menuLink}
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                HR Portal
              </Link>
            )}
            {session.role === "ambassador" && (
              <Link
                href="/portal/ambassador"
                className={styles.menuLink}
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                Ambassador Portal
              </Link>
            )}
            <Link
              href="/opportunities"
              className={styles.menuLink}
              role="menuitem"
              onClick={() => setMenuOpen(false)}
            >
              Opportunities
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className={styles.menuButton}
              role="menuitem"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
