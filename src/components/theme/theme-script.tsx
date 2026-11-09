// Runs before first paint so there is no flash of the wrong theme.
// Preference lives in localStorage (mirrors the per-user profile setting).
// "system" follows the OS; with no OS preference we fall back to dark.
const script = `(function(){try{var p=localStorage.getItem('qc-theme')||'system';var r=p==='system'?(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):p;var d=document.documentElement;d.dataset.theme=r;d.dataset.themePref=p;}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
