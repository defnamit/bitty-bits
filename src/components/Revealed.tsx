import { useEffect, useState } from 'react';
import RefineFrame from './RefineFrame';

export default function Revealed({ src, alt }: { src: string; alt: string }) {
  const [status, setStatus] = useState<'generating' | 'complete'>('generating');
  useEffect(() => {
    setStatus('generating');
    const t = setTimeout(() => setStatus('complete'), 600);
    return () => clearTimeout(t);
  }, [src]);
  return (
    <div className="flex justify-center">
      <RefineFrame status={status} aspectRatio="4 / 3" width={320} radius={16} background="#27272a" color="#f5f5f5" stageDuration={400} sweep showStatus hideAfter={1200} retryLabel="Retry">
        <img src={src} alt={alt} crossOrigin="anonymous" />
      </RefineFrame>
    </div>
  );
}
