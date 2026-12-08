import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_DOMAINS_CONSOLE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

export function getCurrentAuthHost(): string {
  if (typeof window !== 'undefined' && window.location.hostname) {
    return window.location.hostname;
  }
  return 'localhost';
}

export function isUnauthorizedDomainMessage(text?: string | null): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  return (
    lower.includes('auth/unauthorized-domain') ||
    lower.includes('n’est pas encore autorisé') ||
    lower.includes("n'est pas encore autorisé")
  );
}

export function getFirebaseAuthErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }
  const msg = error instanceof Error ? error.message : String(error || '');
  const match = msg.match(/\(?(auth\/[a-z0-9-]+)\)?/i);
  return match ? match[1].toLowerCase() : '';
}

export function isPopupAuthError(error: unknown): boolean {
  const code = getFirebaseAuthErrorCode(error);
  return (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/popup-blocked' ||
    code === 'auth/cancelled-popup-request'
  );
}

export function formatFirebaseAuthError(error: unknown): string {
  const code = getFirebaseAuthErrorCode(error);
  const host = getCurrentAuthHost();
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  switch (code) {
    case 'auth/popup-closed-by-user':
      return inIframe
        ? 'La fenêtre Google a été fermée avant la fin de la connexion. Cliquez à nouveau sur « Connecter Google Cloud », sélectionnez votre compte Gmail et laissez la fenêtre se fermer automatiquement (vérifiez que les pop-ups sont autorisés).'
        : 'La fenêtre de connexion Google a été fermée avant la validation. Réessayez ou utilisez la connexion par redirection ci-dessous.';
    case 'auth/cancelled-popup-request':
      return 'Une fenêtre de connexion Google est déjà ouverte. Patientez quelques instants ou fermez l’autre fenêtre avant de réessayer.';
    case 'auth/popup-blocked':
      return 'Votre navigateur a bloqué la fenêtre Google (pop-up). Autorisez les fenêtres pop-up pour ce site ou utilisez la connexion par redirection ci-dessous.';
    case 'auth/unauthorized-domain':
      return `Le domaine « ${host} » n’est pas encore autorisé dans Firebase Authentication (projet ${FIREBASE_PROJECT_ID}).`;
    case 'auth/network-request-failed':
      return 'Impossible de joindre les serveurs Google. Vérifiez votre connexion Internet puis réessayez.';
    case 'auth/operation-not-allowed':
      return 'La connexion Google n’est pas activée dans la console Firebase Authentication.';
    default: {
      const raw = error instanceof Error ? error.message : String(error || 'Erreur de connexion Google.');
      return raw;
    }
  }
}

