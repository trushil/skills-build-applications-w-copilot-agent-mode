import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Activity = { type: string; minutes?: number; points?: number };

export default function Activities() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getJson<{ activities: Activity[] }>('/api/activities')
      .then((data) => { if (active) setActivities(data.activities); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load activities'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <section><h2 className="h4">Activities</h2>{loading && <p role="status">Loading activities...</p>}{error && <p role="alert">Unable to load activities: {error}</p>}{!loading && !error && activities.length === 0 && <p>No activities found.</p>}{!loading && !error && activities.length > 0 && <ul>{activities.map((activity, index) => <li key={index}>{activity.type} - {activity.minutes ?? 0} minutes ({activity.points ?? 0} points)</li>)}</ul>}</section>;
}
