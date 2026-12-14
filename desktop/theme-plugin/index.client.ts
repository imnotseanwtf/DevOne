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
      background: '#141415',
      foreground: '#ededee',
      raised: '#1e1e20',
      control: '#1e1e20',
      border: '#2a2a2c',
      accent: '#3f6fe6',
      mutedForeground: '#96969e',
      ring: '#3f6fe6',
      sidebar: '#1a1a1b',
      sidebarHover: '#242426',
      sidebarSelected: '#2e2e30',
      surface3: '#242426',
      surface4: '#2e2e30',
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
