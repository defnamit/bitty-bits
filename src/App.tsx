import {useEffect, useState} from 'react';
import {Cta, Footer, Header} from './components/Chrome';
import {DataPath} from './components/DataPath';
import {Reveal} from './components/Reveal';
import {Vault, type Tab} from './components/Vault';
import {Workflow} from './components/Workflow';
import {useReducedMotion} from './hooks/useReducedMotion';
import {scrollToHash, startScroll} from './lib/scroll';

export default function App() {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<Tab>('encode');
  useEffect(() => startScroll(reduced), [reduced]);
  const go = (t: Tab) => { setTab(t); scrollToHash('#vault'); };
  return (
    <>
      <Header />
      <main>
        <Reveal onGo={go} />
        <Vault tab={tab} setTab={setTab} />
        <Workflow />
        <DataPath />
        <Cta onGo={go} />
      </main>
      <Footer />
    </>
  );
}
