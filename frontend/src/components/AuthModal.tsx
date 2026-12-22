import React, { useState } from "react";
import { X, AlertCircle } from "lucide-react";
import {
  firebaseSignIn,
  firebaseSignUp,
  firebaseSocialSignIn,
  SocialProviderId,
} from "../services/firebaseClient";

interface AuthModalProps {
  isOpen: boolean;
  initialMode: "signin" | "signup";
  onClose: () => void;
  onAuthenticated: (info: {
    uid: string;
    name: string;
    email: string;
    username: string;
    savedAppState?: Record<string, unknown> | null;
  }) => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "signup") {
        const res = await firebaseSignUp({
          firstName,
          lastName,
          username,
          email,
          password,
        });
        await onAuthenticated({
          uid: res.user.uid,
          name: `${firstName.trim()} ${lastName.trim()}`.trim(),
          email: email.trim(),
          username: username.trim(),
          savedAppState: null,
        });
      } else {
        const res = await firebaseSignIn({ username, email, password });
        const profile = (res.savedData?.profile as Record<string, string> | undefined) || {};
        await onAuthenticated({
          uid: res.user.uid,
          name:
            res.user.displayName ||
            `${profile.firstName || ""} ${profile.lastName || ""}`.trim() ||
            username.trim(),
          email: res.user.email || email.trim(),
          username: profile.username || username.trim(),
          savedAppState: (res.savedData?.appState as Record<string, unknown> | null) || null,
        });
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSocial = async (providerId: SocialProviderId) => {
    setError(null);
    setLoading(true);
    try {
      const res = await firebaseSocialSignIn(providerId);
      const profile = (res.savedData?.profile as Record<string, string> | undefined) || {};
      await onAuthenticated({
        uid: res.user.uid,
        name: res.user.displayName || profile.firstName || "Student",
        email: res.user.email || "",
        username: profile.username || (res.user.email || res.user.uid).split("@")[0],
        savedAppState: (res.savedData?.appState as Record<string, unknown> | null) || null,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || `Failed to continue with ${providerId}.`);
    } finally {
      setLoading(false);
    }
  };

  const socialButtons: Array<{ id: SocialProviderId; label: string }> = [
    { id: "google", label: "Continue with Google" },
    { id: "apple", label: "Continue with Apple" },
    { id: "microsoft", label: "Continue with Microsoft" },
    { id: "yahoo", label: "Continue with Yahoo" },
    { id: "facebook", label: "Continue with Facebook" },
    { id: "github", label: "Continue with GitHub" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white/95 dark:bg-[#111A2E]/95 backdrop-blur-xl rounded-2xl shadow-modal border border-black/[0.08] dark:border-white/[0.1] max-w-md w-full p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10 mb-4">
          <h2 id="auth-modal-title" className="text-base font-semibold text-slate-900 dark:text-white">
            {mode === "signin" ? "Sign In" : "Create Account"}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 bg-slate-100 dark:bg-navy-950 p-1 rounded-xl mb-4 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
            className={`py-2 rounded-lg font-semibold transition-colors ${
              mode === "signin"
                ? "bg-white dark:bg-navy-800 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`py-2 rounded-lg font-semibold transition-colors ${
              mode === "signup"
                ? "bg-white dark:bg-navy-800 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {mode === "signup" && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  First Name
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-white/10 outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-white/10 outline-none focus:border-teal-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. alex_dev"
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-white/10 outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-white/10 outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              {mode === "signup" ? "Create Password" : "Password"}
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-white/10 outline-none focus:border-teal-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold transition-colors disabled:opacity-50"
          >
            {loading
              ? "Signing in..."
              : mode === "signup"
              ? "Create Account"
              : "Sign In"}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] text-slate-400">
          <div className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
          <span>or continue with</span>
          <div className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
        </div>

        <div className="space-y-2">
          {socialButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              disabled={loading}
              onClick={() => handleSocial(btn.id)}
              className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-navy-950 hover:bg-slate-100 dark:hover:bg-white/5 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors disabled:opacity-50"
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
