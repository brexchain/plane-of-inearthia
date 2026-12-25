import type { CardProps } from '../types/earth';
import { Block, FactList, GeoCardShell, LinkList } from './GeoCardShell';
const w = (label: string, slug: string) => ({ label, url: `https://en.wikipedia.org/wiki/${slug}`, kind: 'info' as const });
/** How laser scanning works, on aircraft and from orbit. */
export function NasaLidarScanCard({ onClose }: CardProps) {
  return (
    <GeoCardShell kind="lidar-nasa" title="How LiDAR sees the ground" subtitle="Laser scanning from the air and from orbit" icon="🛰️" onClose={onClose}>
      <Block title="Principle"><p>A scanner fires laser pulses and times each echo. Most light bounces off leaves, but some reaches the ground through gaps. Software keeps the last echoes and draws the bare terrain.</p></Block>
      <Block title="NASA missions"><FactList items={['GEDI, on the International Space Station since December 2018, measures forest height and structure.', 'ICESat-2, launched in September 2018, fires 10,000 pulses a second to track ice sheets, sea ice and forests.', 'Their footprints are metres wide, too coarse for walls and terraces. Archaeologists use low-flying aircraft and drones.']} /></Block>
      <LinkList items={[w('GEDI', 'Global_Ecosystem_Dynamics_Investigation'), w('ICESat-2', 'ICESat-2')]} />
    </GeoCardShell>
  );
}
