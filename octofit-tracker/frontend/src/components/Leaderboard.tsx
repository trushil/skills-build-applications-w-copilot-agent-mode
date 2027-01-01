import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Entry = { teamName: string; totalPoints: number; rank: number };

export default function Leaderboard() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getJson<{ leaderboard: Entry[] }>('/api/leaderboard')
      .then((data) => { if (active) setEntries(data.leaderboard); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load leaderboard'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <section><h2 className="h4">Leaderboard</h2>{loading && <p role="status">Loading leaderboard...</p>}{error && <p role="alert">Unable to load leaderboard: {error}</p>}{!loading && !error && entries.length === 0 && <p>No leaderboard scores found.</p>}{!loading && !error && entries.length > 0 && <ol>{entries.map((entry) => <li key={entry.rank}>{entry.teamName}: {entry.totalPoints} points</li>)}</ol>}</section>;
}
