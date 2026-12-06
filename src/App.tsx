import {useEffect, useState} from 'react';
import {Cta, Footer, Header} from './components/Chrome';
import {DataPath} from './components/DataPath';
import {Reveal} from './components/Reveal';
import {Boundary, NotFound, Notice} from './components/Safety';
import {Vault, type Tab} from './components/Vault';
import {Workflow} from './components/Workflow';
import {useReducedMotion} from './hooks/useReducedMotion';
import {scrollToHash, startScroll} from './lib/scroll';

// Single-page app: the only real route is the homepage. Anything else gets the 404 page.
const isHome = () => {
  const base = import.meta.env.BASE_URL, p = location.pathname.replace(/\/+$/, '');
  return p === '' || p === base.replace(/\/+$/, '') || p === base.replace(/\/+$/, '') + '/index.html';
};

export default function App() {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<Tab>('encode');
  const home = isHome();
  useEffect(() => (home ? startScroll(reduced) : undefined), [reduced, home]);
  if (!home) return <><NotFound /><Notice /></>;
  const go = (t: Tab) => { setTab(t); scrollToHash('#vault'); };
  return (
    <>
      <Boundary label="navigation"><Header /></Boundary>
      <main>
        <Boundary label="introduction"><Reveal onGo={go} /></Boundary>
        <Boundary label="vault"><Vault tab={tab} setTab={setTab} /></Boundary>
        <Boundary label="how-it-works section"><Workflow /></Boundary>
        <Boundary label="data-path section"><DataPath /></Boundary>
        <Boundary label="privacy section"><Cta onGo={go} /></Boundary>
      </main>
      <Footer />
      <Notice />
    </>
  );
}
