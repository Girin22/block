import { Capacitor, registerPlugin } from '@capacitor/core';
import { mixWithOtherAudio as mixWithWebAudio } from './audio-session';
import type { EffectPlayer } from './sound';

/** The app's own Android plugin (MainActivity registers it): shows a saved photo in the gallery app. */
const Gallery = registerPlugin<{ open(options: { path: string }): Promise<void> }>('Gallery');
/** The app's own iOS plugin (SceneDelegate.swift): the X environment's effects, mixed with other apps' music. */
const AudioSession = registerPlugin<{
  setMix(options: { mix: boolean }): Promise<void>;
  load(options: { sounds: { id: string; path: string }[] }): Promise<void>;
  play(options: { id: string; rate: number; volume: number; delay: number }): Promise<void>;
}>('AudioSession');

/**
 * The thin layer between the game and the app shell (Capacitor). On the web every call here is a
 * no-op or falls back to the browser, so the web build behaves exactly as before.
 */
export const isNativeApp = Capacitor.isNativePlatform();
/** 'ios', 'android' or 'web'. */
export const platform = Capacitor.getPlatform();

export interface NativeHooks {
  /** The Android back button. Return true when the game used it; false lets the app go to the background. */
  back: () => boolean;
  /** The app left the screen (home button, app switcher, lock). */
  hidden: () => void;
  /** The app is on screen again. */
  shown: () => void;
}

/**
 * Lets the game's sound play alongside another app's music (the X environment) or take over from it.
 * The iOS app then plays the effects itself (nativeEffects); the web uses WebKit's audio session API
 * (audio-session.ts). Android's WebView leaves other music alone while no ambience plays.
 */
export function mixWithOtherAudio(mix: boolean) {
  if (platform === 'ios') void AudioSession.setMix({ mix }).catch(() => {});
  else if (!isNativeApp) mixWithWebAudio(mix);
}

/** The iOS app's own effects player for the X environment, with each sound loaded once; elsewhere none. */
export function nativeEffects(sounds: Record<string, string>): EffectPlayer | undefined {
  if (platform !== 'ios') return undefined;
  const loaded = AudioSession.load({ sounds: Object.entries(sounds).map(([id, url]) => ({ id, path: decodeURI(new URL(url, location.href).pathname) })) })
    .then(() => true, () => false);
  return { play: (id, rate, volume, delay) => void loaded.then(ok => { if (ok) void AudioSession.play({ id, rate, volume, delay }).catch(() => {}); }) };
}

/** Wires the shell's lifecycle and system UI. Plugins load only inside the app. */
export async function installNative(hooks: NativeHooks) {
  if (!isNativeApp) return;
  const { App } = await import('@capacitor/app');
  // Full-screen (status bar, navigation bar, tablet taskbar) is handled natively: MainActivity on
  // Android, Info.plist on iOS.
  void App.addListener('backButton', () => { if (!hooks.back()) void App.minimizeApp(); });
  // WebViews do not always report page visibility when the whole app is backgrounded, so the shell's
  // own state is the source of truth here.
  void App.addListener('appStateChange', ({ isActive }) => { if (isActive) hooks.shown(); else hooks.hidden(); });
}

/**
 * Closes the app (the hidden loop timer has run out, loop-timer.ts). Only Android can: iOS gives an app
 * no way to close itself, and a web page cannot close its tab; there the game is left paused and silent.
 */
export async function exitApp() {
  if (platform !== 'android') return;
  const { App } = await import('@capacitor/app');
  await App.exitApp().catch(() => {});
}

/** Base64 of a blob slice; the slice size is a multiple of 3, so pieces join into one valid file. */
function base64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Writes a file into the app's cache a few MB at a time, so a very long pavement never needs one huge string. */
async function cacheFile(file: File) {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const path = `export/${file.name}`, chunk = 3 * 1024 * 1024;
  // Earlier exports are cleared here rather than right after sharing: the app receiving a shared file
  // may read it only after the share sheet has closed.
  await Filesystem.rmdir({ path: 'export', directory: Directory.Cache, recursive: true }).catch(() => {});
  for (let start = 0; start < file.size || start === 0; start += chunk) {
    const data = await base64(file.slice(start, start + chunk));
    if (start === 0) await Filesystem.writeFile({ path, data, directory: Directory.Cache, recursive: true });
    else await Filesystem.appendFile({ path, data, directory: Directory.Cache });
    if (file.size === 0) break;
  }
  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  return uri;
}

const ALBUM = '보도보도';

/** Android saves into an album the app owns; it is created the first time. iOS saves to the camera roll. */
async function albumIdentifier() {
  if (Capacitor.getPlatform() !== 'android') return undefined;
  const { Media } = await import('@capacitor-community/media');
  const find = async () => (await Media.getAlbums()).albums.find(album => album.name === ALBUM)?.identifier;
  const existing = await find();
  if (existing) return existing;
  await Media.createAlbum({ name: ALBUM });
  return find();
}

/**
 * Saves an exported pavement where a player looks for it: a PNG goes into the photo library, and `open`
 * then shows it in the photos app, for the saved card's tap (2026-10-16: the game stays on screen; on
 * Android the gallery used to open by itself). An SVG (too large for a photo) goes to the share sheet so
 * it can be kept in Files. Throws when saving failed; a cancelled share returns 'cancelled'.
 */
export async function saveExport(file: File): Promise<{ result: 'photo' | 'shared' | 'cancelled'; open?: () => void }> {
  const uri = await cacheFile(file);
  if (file.type === 'image/png') {
    const { Media } = await import('@capacitor-community/media');
    const { filePath } = await Media.savePhoto({ path: uri, albumIdentifier: await albumIdentifier(), fileName: file.name.replace(/\.png$/, '') });
    // Already saved: a photos app that cannot open only means the picture is not shown.
    if (Capacitor.getPlatform() === 'android') return { result: 'photo', open: filePath ? () => void Gallery.open({ path: filePath }).catch(() => {}) : undefined };
    // iOS's Photos answers this address; the app shell hands addresses outside the app to the system.
    return { result: 'photo', open: () => { location.href = 'photos-redirect://'; } };
  }
  const { Share } = await import('@capacitor/share');
  try { await Share.share({ title: file.name, files: [uri] }); }
  catch (error) { if (/cancel/i.test(String(error))) return { result: 'cancelled' }; throw error; }
  return { result: 'shared' };
}
