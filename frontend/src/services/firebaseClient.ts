import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  GoogleAuthProvider,
  FacebookAuthProvider,
  GithubAuthProvider,
  OAuthProvider,
  Auth,
  AuthProvider,
  User,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  Firestore,
} from "firebase/firestore";

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export type SocialProviderId = "google" | "apple" | "yahoo" | "microsoft" | "facebook" | "github";

const CONFIG_KEY = "studentpulse_firebase_config_v1";

export function getStoredFirebaseConfig(): FirebaseWebConfig | null {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string> }).env;
    if (env?.VITE_FIREBASE_API_KEY && env?.VITE_FIREBASE_PROJECT_ID) {
      return {
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "",
        messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
        appId: env.VITE_FIREBASE_APP_ID || "",
      };
    }
  } catch {
    // ignore in non-Vite preview
  }

  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FirebaseWebConfig;
    if (parsed.apiKey && parsed.authDomain && parsed.projectId && parsed.appId) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveFirebaseConfig(cfg: FirebaseWebConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

export function isFirebaseConfigured(): boolean {
  return getStoredFirebaseConfig() !== null;
}

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  const cfg = getStoredFirebaseConfig();
  if (!cfg) {
    throw new Error(
      "Firebase environment variables (VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID) are not set yet."
    );
  }
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
  return {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
  };
}

export async function firebaseSignUp(params: {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
}): Promise<{ user: User; profile: Record<string, unknown> }> {
  const { auth, db } = ensureFirebase();
  const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
  const fullName = `${params.firstName.trim()} ${params.lastName.trim()}`.trim();
  await updateProfile(cred.user, { displayName: fullName });

  const profile = {
    uid: cred.user.uid,
    firstName: params.firstName.trim(),
    lastName: params.lastName.trim(),
    username: params.username.trim(),
    email: params.email.trim(),
    createdAt: new Date().toISOString(),
  };

  await setDoc(doc(db, "users", cred.user.uid), { profile }, { merge: true });
  return { user: cred.user, profile };
}

export async function firebaseSignIn(params: {
  username: string;
  email: string;
  password: string;
}): Promise<{ user: User; savedData: Record<string, unknown> | null }> {
  const { auth, db } = ensureFirebase();
  const cred = await signInWithEmailAndPassword(auth, params.email.trim(), params.password);
  const snap = await getDoc(doc(db, "users", cred.user.uid));
  const data = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  if (data && params.username.trim()) {
    await setDoc(
      doc(db, "users", cred.user.uid),
      { profile: { ...(data.profile as Record<string, unknown> || {}), lastUsernameLogin: params.username.trim() } },
      { merge: true }
    );
  }
  return { user: cred.user, savedData: data };
}

export async function firebaseSocialSignIn(
  providerId: SocialProviderId
): Promise<{ user: User; savedData: Record<string, unknown> | null }> {
  const { auth, db } = ensureFirebase();
  let provider: AuthProvider;
  switch (providerId) {
    case "google":
      provider = new GoogleAuthProvider();
      break;
    case "apple":
      provider = new OAuthProvider("apple.com");
      break;
    case "facebook":
      provider = new FacebookAuthProvider();
      break;
    case "github":
      provider = new GithubAuthProvider();
      break;
    case "yahoo":
      provider = new OAuthProvider("yahoo.com");
      break;
    case "microsoft":
      provider = new OAuthProvider("microsoft.com");
      break;
  }

  const cred = await signInWithPopup(auth, provider);
  const ref = doc(db, "users", cred.user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    const parts = (cred.user.displayName || "Student").split(" ");
    await setDoc(
      ref,
      {
        profile: {
          uid: cred.user.uid,
          firstName: parts[0] || "Student",
          lastName: parts.slice(1).join(" "),
          username: (cred.user.email || cred.user.uid).split("@")[0],
          email: cred.user.email || "",
          provider: providerId,
          createdAt: new Date().toISOString(),
        },
      },
      { merge: true }
    );
  }
  const latest = await getDoc(ref);
  return {
    user: cred.user,
    savedData: latest.exists() ? (latest.data() as Record<string, unknown>) : null,
  };
}

export async function firebaseSignOut(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const { auth } = ensureFirebase();
  await signOut(auth);
}

export async function syncStateToFirestore(uid: string, appState: unknown): Promise<void> {
  if (!isFirebaseConfigured() || !uid) return;
  const { db } = ensureFirebase();
  await setDoc(
    doc(db, "users", uid),
    {
      appState,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}
