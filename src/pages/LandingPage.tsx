import React, { Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
import { CopyButton } from '../components/shared/CopyButton.tsx';
import { useAuth } from '../context/AuthContext.tsx';

const MountainViewport3D = React.lazy(
  () => import('../components/mountain/MountainViewport3D.tsx'),
);

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: ReadonlyArray<FaqItem> = [
  {
    id: 'faq-66-mechanic',
    question: 'How does the 66-unit mountain mechanic work?',
    answer:
      'Every challenge begins at 66 mountain units. Each confirmed successful daily check-in removes 1 unit (never below 0) and visibly lowers your procedural 3D mountain terrain. Reaching 0 units carves the peak into a peaceful alpine valley and completes the challenge.',
  },
  {
    id: 'faq-relapse',
    question: 'What happens if I report a setback (relapse)?',
    answer:
      'A reported setback adds 1 unit to your remaining mountain units and increments your setback counter, while permanently preserving all of your historical successful days and unlocked milestones. Your past effort is never erased.',
  },
  {
    id: 'faq-missed-day',
    question: 'Does a missed day automatically count as a relapse?',
    answer:
      'No. Unlogged days are displayed honestly as “No check-in” on your history calendar and never alter your remaining mountain units or trigger an automatic penalty.',
  },
  {
    id: 'faq-duplicate-timezone',
    question: 'Can I submit more than one check-in per day, or fix an accidental tap?',
    answer:
      'Each active challenge allows at most one final check-in per local calendar date in your chosen IANA timezone, enforced at the PostgreSQL database level. If you tapped the wrong button by mistake, use the audited Check-in Correction flow on your dashboard.',
  },
];

export const LandingPage: React.FC = () => {
  const { profile, enterDemoSandbox } = useAuth();
  const navigate = useNavigate();
  const [previewUnits, setPreviewUnits] = useState<number>(66);
  const [launchingDemo, setLaunchingDemo] = useState(false);
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({
    'faq-66-mechanic': true,
  });

  const handleLaunchDemo = async () => {
    setLaunchingDemo(true);
    try {
      await enterDemoSandbox();
      navigate('/dashboard');
    } finally {
      setLaunchingDemo(false);
    }
  };

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav />

      <main id="main-content" className="flex-1">
        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            {/* Left Editorial Column */}
            <div className="lg:col-span-5 flex flex-col justify-between py-2">
              <div>
                <div className="text-xs font-medium text-emerald-400 tracking-wide">
                  One Day · One Step · One Mountain
                </div>
                <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white mt-3 leading-[1.12]">
                  Carve Down a 66-Unit Mountain, One Honest Day at a Time.
                </h1>
                <p className="text-base text-slate-300 mt-5 leading-relaxed">
                  Most habit trackers punish a single setback by resetting your
                  streak to zero. MOUNTAIN 66 turns your commitment into a
                  persistent 3D alpine peak. Every successful day carves away
                  one unit of terrain. A setback adds one unit—without ever
                  erasing the days you already conquered.
                </p>
              </div>

              <div className="mt-8 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  {profile ? (
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard')}
                      className="min-h-[44px] px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Active Mountain
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={launchingDemo}
                        onClick={handleLaunchDemo}
                        data-testid="explore-demo-btn"
                        className="min-h-[44px] px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {launchingDemo && (
                          <span
                            aria-hidden="true"
                            className="w-4 h-4 rounded-full border-2 border-slate-950 border-t-transparent animate-spin"
                          />
                        )}
                        <span>
                          {launchingDemo
                            ? 'Launching Demo...'
                            : 'Explore Seeded 66-Unit Demo'}
                        </span>
                      </button>
                      <Link
                        to="/signup"
                        className="min-h-[44px] inline-flex items-center px-5 py-3 text-sm font-semibold text-slate-100 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Create Personal Account
                      </Link>
                    </>
                  )}
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  The 66-unit framework is a supportive, motivational challenge
                  structure—not a medical or scientific guarantee that a habit
                  changes in exactly 66 days.
                </p>
              </div>
            </div>

            {/* Right Interactive 3D Mountain Preview */}
            <div
              id="terrain-preview"
              className="lg:col-span-7 flex flex-col justify-between bg-[#0D1520] border border-slate-800/90 rounded-xl p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3 px-1">
                <div className="text-xs text-slate-300">
                  <span className="font-semibold text-white">
                    Live Procedural 3D Terrain Preview
                  </span>{' '}
                  · Inspect how remaining units reshape the mountain geometry
                </div>
                <div
                  className="flex flex-wrap items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800"
                  role="group"
                  aria-label="Preview Remaining Units"
                >
                  {[
                    [66, '66u (Start)'],
                    [45, '45u (Mid)'],
                    [15, '15u (Low)'],
                    [0, '0u (Valley)'],
                  ].map(([uVal, uLabel]) => (
                    <button
                      key={uVal}
                      type="button"
                      onClick={() => setPreviewUnits(Number(uVal))}
                      className={`min-h-[36px] px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        previewUnits === uVal
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {uLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-[420px] w-full">
                <Suspense
                  fallback={
                    <div className="w-full h-full bg-[#0B121B] border border-slate-800 rounded-xl flex items-center justify-center text-sm text-slate-400">
                      Generating procedural 3D alpine geometry...
                    </div>
                  }
                >
                  <MountainViewport3D
                    seed="mtn66-demo-everest-ridge"
                    remainingUnits={previewUnits}
                    initialUnits={66}
                    successfulDays={Math.max(0, 66 - previewUnits)}
                    relapseCount={0}
                  />
                </Suspense>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Mechanic Strip Below Hero Split */}
          <div
            id="how-it-works"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12 pt-10 border-t border-slate-800/80"
          >
            <div>
              <div className="text-xs font-mono text-slate-400">
                01 · Base Camp
              </div>
              <div className="text-lg font-semibold text-white mt-1 tabular-nums">
                66 Initial Units
              </div>
              <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
                Define a clear daily boundary. You receive a deterministic 3D
                mountain seeded specifically to your challenge.
              </p>
            </div>
            <div>
              <div className="text-xs font-mono text-emerald-400">
                02 · Goal Met (-1 Unit)
              </div>
              <div className="text-lg font-semibold text-white mt-1 tabular-nums">
                Carve the Peak
              </div>
              <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
                Each confirmed success removes 1 unit from your mountain and
                visibly lowers the 3D terrain elevation.
              </p>
            </div>
            <div>
              <div className="text-xs font-mono text-amber-400">
                03 · Setback (+1 Unit)
              </div>
              <div className="text-lg font-semibold text-white mt-1 tabular-nums">
                History Stays Intact
              </div>
              <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
                A reported relapse adds 1 unit to the mountain, but never
                deletes or resets your cumulative successful days.
              </p>
            </div>
            <div>
              <div className="text-xs font-mono text-slate-300">
                04 · Missed Check-in (0 Change)
              </div>
              <div className="text-lg font-semibold text-white mt-1 tabular-nums">
                Honest Unknown State
              </div>
              <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
                An unlogged day is recorded as “No check-in” on your calendar—it
                never triggers an automatic penalty or relapse.
              </p>
            </div>
          </div>
        </section>

        {/* Three Day States Section */}
        <section
          id="three-states"
          className="border-t border-slate-800/80 bg-[#0B121B] py-16 px-6"
        >
          <div className="max-w-7xl mx-auto">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Built for Honest Reflection, Not Streak Anxiety
              </h2>
              <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
                Every active challenge allows at most one confirmed check-in per
                local calendar date in your chosen timezone. The mountain only
                transforms after the database confirms your record.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
              <div className="bg-[#0F1824] border border-slate-800 rounded-xl p-6">
                <div className="text-xs font-mono text-emerald-400">
                  State A · Goal Met
                </div>
                <h3 className="text-lg font-semibold text-white mt-1.5">
                  “I met my goal”
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Decreases remaining mountain units by 1 (never below 0) and
                  increments your cumulative successful days. When remaining
                  units reach 0, the peak settles into a peaceful alpine valley.
                </p>
              </div>

              <div className="bg-[#0F1824] border border-slate-800 rounded-xl p-6">
                <div className="text-xs font-mono text-amber-400">
                  State B · Setback Logged
                </div>
                <h3 className="text-lg font-semibold text-white mt-1.5">
                  “I had a setback”
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Increases remaining mountain units by 1 and records the
                  setback honestly. Your past successful days and milestone
                  badges remain permanently preserved.
                </p>
              </div>

              <div className="bg-[#0F1824] border border-slate-800 rounded-xl p-6">
                <div className="text-xs font-mono text-slate-400">
                  State C · Unlogged Day
                </div>
                <h3 className="text-lg font-semibold text-white mt-1.5">
                  “No check-in”
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  If you miss a calendar day, no automatic relapse is created
                  and your mountain units do not change. The date simply appears
                  as unlogged in your journey calendar.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Task 33 & 34: Expandable Accessible FAQ Accordion & Shareable Link/Seed Copy */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="border-t border-slate-800/80 py-16 px-6 bg-[#090E16]"
        >
          <div className="max-w-5xl mx-auto space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-emerald-400">
                  Frequently Asked Questions · 66-Unit Framework
                </div>
                <h2
                  id="faq-heading"
                  className="text-2xl sm:text-3xl font-bold text-white mt-1"
                >
                  How MOUNTAIN 66 Works
                </h2>
              </div>

              {/* Task 33: Copyable Share Link & Demo Terrain Seed */}
              <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
                <div className="text-xs">
                  <span className="text-slate-400">Demo Terrain Seed:</span>{' '}
                  <code className="font-mono text-emerald-300">
                    mtn66-demo-everest-ridge
                  </code>
                </div>
                <CopyButton
                  value="mtn66-demo-everest-ridge"
                  label="Copy Seed"
                  copiedLabel="Seed Copied!"
                  ariaLabel="Copy demo terrain seed mtn66-demo-everest-ridge"
                />
              </div>
            </div>

            <div className="space-y-3" data-testid="faq-accordion">
              {FAQ_ITEMS.map((item) => {
                const isOpen = Boolean(openFaqIds[item.id]);
                const panelId = `${item.id}-panel`;
                const btnId = `${item.id}-button`;
                return (
                  <div
                    key={item.id}
                    className="bg-[#0D1520] border border-slate-800 rounded-xl overflow-hidden"
                  >
                    <h3>
                      <button
                        id={btnId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleFaq(item.id)}
                        className="w-full min-h-[52px] px-5 py-4 text-left flex items-center justify-between gap-4 text-sm sm:text-base font-semibold text-white hover:bg-slate-800/50 transition-colors cursor-pointer"
                      >
                        <span>{item.question}</span>
                        <span
                          aria-hidden="true"
                          className="text-emerald-400 font-mono text-xs shrink-0"
                        >
                          {isOpen ? '− Hide' : '+ Expand'}
                        </span>
                      </button>
                    </h3>
                    {isOpen && (
                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={btnId}
                        className="px-5 pb-5 pt-1 text-sm text-slate-300 leading-relaxed border-t border-slate-800/60"
                      >
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};
