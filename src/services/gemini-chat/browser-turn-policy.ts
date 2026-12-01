export type BrowserTurnSurface = 'integrated' | 'mixed';

const EXTERNAL_ACTIONS = new Set([
  'use_computer', 'show_visual_guidance', 'open_url', 'open_application', 'open_file_on_computer',
  'execute_command', 'run_background_command', 'reset_browser_profile', 'take_screenshot', 'list_browser_profiles',
]);

export function browserTurnAllowsTool(surface: BrowserTurnSurface | undefined, name: string): boolean {
  return surface !== 'integrated' || !EXTERNAL_ACTIONS.has(name);
}

export function browserTurnAllowsInvocation(surface: BrowserTurnSurface | undefined, name: string, args: Record<string, unknown>): boolean {
  if (!browserTurnAllowsTool(surface, name)) return false;
  if (name !== 'use_computer') return true;
  if (surface !== 'mixed') return (args.backend !== 'browser' && !args.start_url) || args.browser_isolated === true || Boolean(args.browser_profile);
  return (args.backend === 'desktop' || args.backend === 'uia') && !args.start_url
    && !args.browser_profile && !args.browser_isolated && !args.reset_browser_profile;
}
