// DevOne's colours for the built-in agents: the hex form of src/styles/themes/devone.css.
// Because the plugin runs on this computer's Paseo, the themes are also offered when it is
// opened from DevOne on the web.
import type { PluginClientContext } from '@getpaseo/plugin/client';

export default function contribute(client: PluginClientContext) {
  client.addTheme({
    id: 'dark',
    name: 'DevOne Dark',
    appearance: 'dark',
    colors: {
      background: '#000000',
      foreground: '#ededee',
      raised: '#121214',
      control: '#121214',
      border: '#262628',
      accent: '#3f6fe6',
      mutedForeground: '#96969e',
      ring: '#3f6fe6',
      sidebar: '#0b0b0c',
      sidebarHover: '#1a1a1c',
      sidebarSelected: '#262628',
      surface3: '#1a1a1c',
      surface4: '#262628',
      foregroundExtraMuted: '#6a6a72'
    }
  });
  client.addTheme({
    id: 'light',
    name: 'DevOne Light',
    appearance: 'light',
    colors: {
      background: '#fdfdfd',
      foreground: '#18181b',
      raised: '#ffffff',
      control: '#ffffff',
      border: '#e4e4e5',
      accent: '#2f5cd6',
      mutedForeground: '#63636b',
      ring: '#2f5cd6',
      sidebar: '#f4f4f5',
      sidebarHover: '#ececee',
      sidebarSelected: '#ffffff',
      surface3: '#ececee',
      surface4: '#e4e4e5',
      foregroundExtraMuted: '#8a8a92'
    }
  });
  return () => {};
}
