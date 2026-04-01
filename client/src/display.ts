export function displayUsername(username: string) {
  if (username === 'admin') return '@Admin';
  if (username === 'wintozo_bot') return 'Wintozo Bot';
  return `@${username}`;
}
