import { Component, useEffect, useState, type ReactNode } from 'react';
import { Lock } from 'lucide-react';

/** Keeps one failing section from taking the whole site down. */
export class Boundary extends Component<{ children: ReactNode; label: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section role="alert" className="mx-auto my-16 max-w-[40rem] px-4">
        <div className="card">
          <p className="label text-champagne">Something went wrong</p>
          <p className="mt-3">The {this.props.label} could not be displayed. The rest of Bitty bits still works.</p>
          <button className="btn mt-5" onClick={() => this.setState({ failed: false })}>Try again</button>
        </div>
      </section>
    );
  }
}

/** Plain-language notice for unexpected errors and failed resource loads. Never shows technical details or user content. */
export function Notice() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const say = (m: string) => { setMsg(m); window.setTimeout(() => setMsg(''), 9000); };
    const onErr = (e: ErrorEvent) => { if (!/ResizeObserver/i.test(e.message)) say('Something went wrong. Please try again.'); };
    const onRej = () => say('Something went wrong. Please try again.');
    const onPre = (e: Event) => { e.preventDefault(); say('A part of the page could not be loaded. Check your connection and try again.'); };
    addEventListener('error', onErr); addEventListener('unhandledrejection', onRej); addEventListener('vite:preloadError', onPre);
    return () => { removeEventListener('error', onErr); removeEventListener('unhandledrejection', onRej); removeEventListener('vite:preloadError', onPre); };
  }, []);
  if (!msg) return null;
  return (
    <div role="alert" className="card fixed inset-x-4 bottom-4 z-[70] mx-auto flex max-w-[28rem] items-center justify-between gap-4 !bg-wine !p-4 text-sm">
      <span>{msg}</span><button className="label shrink-0 underline" onClick={() => setMsg('')}>Dismiss</button>
    </div>
  );
}

export function NotFound() {
  useEffect(() => { const t = document.title; document.title = 'Page not found — Bitty bits'; return () => { document.title = t; }; }, []);
  return (
    <main className="relative flex min-h-[100svh] flex-col justify-center overflow-hidden bg-void px-4 py-28 sm:px-6 md:px-[6vw]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#FFF0DC_1px,transparent_1px),linear-gradient(90deg,#FFF0DC_1px,transparent_1px)] [background-size:34px_34px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 right-[-10%] h-[600px] w-[600px] rounded-full opacity-40" style={{ background: 'radial-gradient(circle, #790B13 0%, transparent 65%)' }} />
      <a href={import.meta.env.BASE_URL} className="absolute top-4 left-4 flex items-center gap-2 font-display text-2xl sm:top-5 sm:left-6 md:left-[3vw]"><Lock size={18} />Bitty bits</a>
      <div className="relative">
        <p className="label text-champagne">Error 404</p>
        <h1 className="font-display text-hero mt-4 max-w-[12ch]">This page has gone missing.</h1>
        <p className="mt-6 max-w-[34rem] text-lg text-ivory/85">The page you are looking for does not exist or may have moved. Nothing is hidden here, and nothing you use on Bitty bits ever leaves your browser.</p>
        <a href={import.meta.env.BASE_URL} className="btn btn-primary mt-10">Back to the homepage</a>
      </div>
    </main>
  );
}
