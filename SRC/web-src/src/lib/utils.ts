import { Timestamp } from 'firebase/firestore';

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed === '') return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost');
  } catch {
    return false;
  }
}

export function getEmbedVideoUrl(rawUrl: string): { type: 'iframe' | 'video' | 'invalid'; src: string } {
  const trimmed = (rawUrl || '').trim();
  if (!isSafeHttpUrl(trimmed)) return { type: 'invalid', src: '' };
  try {
    const u = new URL(trimmed, window.location.origin);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    // YouTube
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v) return { type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v)}?rel=0` };
      const embedMatch = u.pathname.match(/^\/embed\/([a-zA-Z0-9_-]+)/);
      if (embedMatch) return { type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${embedMatch[1]}?rel=0` };
    }
    if (host === 'youtu.be') {
      const vid = u.pathname.slice(1).split('/')[0];
      if (vid) return { type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}?rel=0` };
    }
    // Vimeo
    if (host === 'vimeo.com') {
      const vid = u.pathname.replace(/^\//, '').split('/')[0];
      if (/^\d+$/.test(vid)) return { type: 'iframe', src: `https://player.vimeo.com/video/${vid}` };
    }
    return { type: 'video', src: trimmed };
  } catch {
    return { type: 'invalid', src: '' };
  }
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  if (!amount || amount <= 0) return 'Free';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${amount}`;
  }
}

export function getDiscountPercent(price: number, originalPrice: number): number {
  if (!originalPrice || originalPrice <= price || price < 0) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return '—';
  try {
    const d = ts.toDate();
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
}

export function truncate(str: string | undefined, max: number): string {
  if (!str) return '';
  return str.trim().slice(0, max);
}

export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function extractFriendlyError(err: unknown): string {
  if (!err) return 'Something went wrong. Please try again.';
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return 'This sign-in method is not enabled yet in Firebase Console. Use Google Sign-In, or enable Email/Password under Authentication → Sign-in method.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Invalid email or password.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return 'This preview domain needs to be allowlisted in Firebase Console → Authentication → Settings.';
  }
  if (raw.toLowerCase().includes('quota exceeded')) {
    return 'Firestore free-tier daily quota exceeded. Quota resets daily at midnight Pacific.';
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error) return parsed.error;
  } catch {
    // plain string
  }
  return raw;
}
