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
    <div className="min-h-screen bg-[#F5FBFF] text-[#405D75] flex flex-col">
      <TopNav />

      <main id="main-content" className="flex-1">
        {/* Hero Split Section with Soft Sky-Blue Atmosphere */}
        <section className="bg-gradient-to-b from-[#EAF7FF] via-[#F5FBFF] to-[#F5FBFF] border-b border-[#D6F0FF]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-12 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left Editorial Column */}
              <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="font-heading text-sm font-extrabold tracking-wide text-[#287FC0]">
                      MOUNTAIN 66 · 3D Habit Journey
                    </div>
                    <h1 className="typo-hero">
                      Every Mountain Has A Summit.
                    </h1>
                    <p className="font-heading text-lg sm:text-xl font-semibold text-[#17324D] leading-snug">
                      66 steps towards a better version of yourself.
                    </p>
                  </div>

                  <p className="typo-body">
                    Most habit trackers punish a single setback by resetting your
                    streak to zero. MOUNTAIN 66 turns your commitment into a
                    peaceful 3D alpine peak. Every day you stay on track carves
                    away 1 unit of terrain. A setback adds 1 unit—without ever
                    erasing the days you already conquered.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
                    {profile ? (
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="min-h-[48px] px-6 py-3 rounded-xl mtn-btn-primary whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Start Your Journey
                      </button>
                    ) : (
                      <>
                        <Link
                          to="/signup"
                          className="min-h-[48px] px-6 py-3 rounded-xl mtn-btn-primary inline-flex items-center justify-center whitespace-nowrap shrink-0"
                        >
                          Start Your Journey
                        </Link>
                        <button
                          type="button"
                          disabled={launchingDemo}
                          onClick={handleLaunchDemo}
                          data-testid="explore-demo-btn"
                          className="min-h-[48px] px-4 py-3 rounded-xl mtn-btn-sky inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {launchingDemo && (
                            <span
                              aria-hidden="true"
                              className="w-4 h-4 rounded-full border-2 border-[#17324D] border-t-transparent animate-spin"
                            />
                          )}
                          <span>
                            {launchingDemo
                              ? 'Launching Demo...'
                              : 'Explore 66-Unit Demo'}
                          </span>
                        </button>
                      </>
                    )}
                    <a
                      href="#how-it-works"
                      className="min-h-[48px] px-4 py-3 rounded-xl mtn-btn-surface inline-flex items-center justify-center whitespace-nowrap shrink-0"
                    >
                      Explore How It Works
                    </a>
                  </div>

                  <p className="typo-label">
                    The 66-unit framework is a supportive, motivational challenge
                    structure—not a medical or scientific guarantee that a habit
                    changes in a fixed timeline.
                  </p>
                </div>
              </div>

              {/* Right Interactive 3D Mountain Preview in Sky-Blue Atmosphere */}
              <div
                id="terrain-preview"
                className="lg:col-span-7 mtn-card p-4 flex flex-col justify-between space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-1">
                    <div className="typo-card-heading">
                      Live 3D Mountain Preview
                    </div>
                    <div className="typo-label">
                      Inspect how remaining units reshape the alpine terrain
                    </div>
                  </div>
                  <div
                    className="flex flex-wrap items-center gap-2 bg-[#EAF7FF] p-2 rounded-xl border border-[#D6F0FF]"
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
                        className={`min-h-[40px] px-3 py-1.5 text-xs font-heading font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          previewUnits === uVal
                            ? 'bg-[#287FC0] text-[#FFFFFF] shadow-xs'
                            : 'text-[#405D75] hover:bg-[#BCE7FF] hover:text-[#17324D]'
                        }`}
                      >
                        {uLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-[380px] sm:h-[420px] w-full">
                  <Suspense
                    fallback={
                      <div className="w-full h-full bg-[#EAF7FF] border border-[#D6F0FF] rounded-2xl flex items-center justify-center text-sm font-medium text-[#58738A]">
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

            {/* Full-Width 4-Column Mountain Progress Mechanic Cards */}
            <div
              id="how-it-works"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6"
            >
              <div className="mtn-card p-4 sm:p-6 space-y-2">
                <div className="typo-label text-[#287FC0]">
                  01 · Base Camp
                </div>
                <h2 className="typo-card-heading font-stats">
                  66 Initial Units
                </h2>
                <p className="typo-body">
                  Define a clear daily boundary. You receive a deterministic 3D
                  mountain seeded specifically to your personal habit challenge.
                </p>
              </div>

              <div className="mtn-card p-4 sm:p-6 space-y-2">
                <div className="typo-label text-[#167A70]">
                  02 · Stayed on Track (-1 Unit)
                </div>
                <h2 className="typo-card-heading">
                  Carve the Peak
                </h2>
                <p className="typo-body">
                  Each confirmed success removes 1 unit from your mountain and
                  visibly lowers the 3D terrain elevation toward the valley.
                </p>
              </div>

              <div className="mtn-card p-4 sm:p-6 space-y-2">
                <div className="typo-label text-[#58738A]">
                  03 · Had a Setback (+1 Unit)
                </div>
                <h2 className="typo-card-heading">
                  History Stays Intact
                </h2>
                <p className="typo-body">
                  A reported relapse adds 1 unit to the mountain, but never
                  deletes or resets your cumulative successful days.
                </p>
              </div>

              <div className="mtn-card p-4 sm:p-6 space-y-2">
                <div className="typo-label text-[#287FC0]">
                  04 · Unlogged Day (0 Change)
                </div>
                <h2 className="typo-card-heading">
                  Honest Unknown State
                </h2>
                <p className="typo-body">
                  An unlogged day is recorded as “No check-in” on your calendar—it
                  never triggers an automatic penalty or relapse.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Three Day States Section */}
        <section
          id="three-states"
          className="bg-[#EAF7FF] border-b border-[#D6F0FF] py-6 sm:py-12 px-4 sm:px-6"
        >
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="max-w-2xl space-y-2">
              <div className="typo-label text-[#287FC0]">
                Supportive Daily Check-In Architecture
              </div>
              <h2 className="typo-page-heading">
                Built for Honest Reflection, Not Streak Anxiety
              </h2>
              <p className="typo-body">
                Every active challenge allows at most one confirmed check-in per
                local calendar date in your chosen timezone. The mountain only
                transforms after the database confirms your record.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="mtn-card p-4 sm:p-6 space-y-2">
                <div className="typo-label text-[#167A70]">
                  State A · Success (-1 Mountain Unit)
                </div>
                <h3 className="typo-card-heading">
                  “I stayed on track”
                </h3>
                <p className="typo-body">
                  Decreases remaining mountain units by 1 (never below 0) and
                  increments your cumulative successful days. When remaining
                  units reach 0, the peak settles into a peaceful alpine valley.
                </p>
              </div>

              <div className="mtn-card p-4 sm:p-6 space-y-2">
                <div className="typo-label text-[#58738A]">
                  State B · Setback (+1 Mountain Unit)
                </div>
                <h3 className="typo-card-heading">
                  “I had a setback”
                </h3>
                <p className="typo-body">
                  Increases remaining mountain units by 1 and records the
                  setback honestly with supportive messaging. Your past
                  successful days and milestone badges remain permanently preserved.
                </p>
              </div>

              <div className="mtn-card p-4 sm:p-6 space-y-2">
                <div className="typo-label text-[#287FC0]">
                  State C · Unlogged Day (0 Change)
                </div>
                <h3 className="typo-card-heading">
                  “No check-in”
                </h3>
                <p className="typo-body">
                  If you miss a calendar day, no automatic relapse is created
                  and your mountain units do not change. The date simply appears
                  as unlogged in your journey calendar.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Expandable Accessible FAQ Accordion & Shareable Seed Copy */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="py-6 sm:py-12 px-4 sm:px-6 bg-[#F5FBFF]"
        >
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="typo-label text-[#287FC0]">
                  Frequently Asked Questions · 66-Unit Framework
                </div>
                <h2
                  id="faq-heading"
                  className="typo-page-heading"
                >
                  How MOUNTAIN 66 Works
                </h2>
              </div>

              {/* Copyable Demo Terrain Seed */}
              <div className="mtn-card-ice p-4 flex flex-wrap items-center gap-4">
                <div className="text-xs text-[#405D75]">
                  <span className="text-[#58738A] font-medium">Demo Terrain Seed:</span>{' '}
                  <code className="font-heading font-semibold text-[#17324D]">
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

            <div className="space-y-4" data-testid="faq-accordion">
              {FAQ_ITEMS.map((item) => {
                const isOpen = Boolean(openFaqIds[item.id]);
                const panelId = `${item.id}-panel`;
                const btnId = `${item.id}-button`;
                return (
                  <div
                    key={item.id}
                    className="mtn-card overflow-hidden"
                  >
                    <h3>
                      <button
                        id={btnId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleFaq(item.id)}
                        className="w-full min-h-[56px] p-4 text-left flex items-center justify-between gap-4 typo-card-heading hover:bg-[#EAF7FF] transition-colors cursor-pointer"
                      >
                        <span>{item.question}</span>
                        <span
                          aria-hidden="true"
                          className="text-[#287FC0] font-heading font-semibold text-xs shrink-0"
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
                        className="p-4 pt-2 typo-body border-t border-[#D6F0FF] bg-[#F5FBFF]"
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
