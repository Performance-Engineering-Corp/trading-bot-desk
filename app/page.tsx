import { Desk } from '@/components/Desk';
import { getHistory, getInventScoreboard, getLatestSnapshot } from '@/lib/data';

/** ISR HTML so first paint has data; client poll keeps the board live. */
export const revalidate = 4;

export default async function HomePage() {
  const [snapshot, history, invent] = await Promise.all([
    getLatestSnapshot(),
    getHistory(),
    getInventScoreboard(),
  ]);
  return (
    <Desk initialSnapshot={snapshot} initialHistory={history} initialInvent={invent} />
  );
}
