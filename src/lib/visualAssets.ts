/**
 * Central Visual Asset Resolver for VidyaOS.
 *
 * Currently serves locally bundled photographs from `/images/...` (fast, 100% offline-safe).
 * When Cloud Storage / CDN is connected, set `VITE_ASSET_BASE_URL` (e.g. Firebase Storage bucket URL)
 * and all static visual assets will automatically resolve from Cloud Storage without code changes.
 */

const ASSET_BASE =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_ASSET_BASE_URL) ||
  '';

export type VisualAssetKey =
  | 'classroom-mentoring'
  | 'collaborative-study'
  | 'exam-readiness'
  | 'teacher-lecture'
  | 'student-focus'
  | 'parent-connect';

const ASSET_PATHS: Record<VisualAssetKey, string> = {
  'classroom-mentoring': '/images/classroom-mentoring.jpg',
  'collaborative-study': '/images/collaborative-study.jpg',
  'exam-readiness': '/images/exam-readiness.jpg',
  'teacher-lecture': '/images/teacher-lecture.jpg',
  'student-focus': '/images/student-focus.jpg',
  'parent-connect': '/images/parent-connect.jpg'
};

export function getVisualAsset(key: VisualAssetKey): string {
  const path = ASSET_PATHS[key];
  if (!ASSET_BASE) return path;
  return `${ASSET_BASE.replace(/\/$/, '')}${path}`;
}
