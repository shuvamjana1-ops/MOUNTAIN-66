import React, { Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { useAuth } from '../context/AuthContext.tsx';

const MountainViewport3D = React.lazy(
  () => import('../components/mountain/MountainViewport3D.tsx'),
);

export const LandingPage: React.FC = () => {
  const { profile, enterDemoSandbox } = useAuth();
  const navigate = useNavigate();
  const [previewUnits, setPreviewUnits] = useState<number>(66);

  const handleLaunchDemo = async () => {
    await enterDemoSandbox();
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav />

      <main className="flex-1">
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
                      className="px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Active Mountain
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleLaunchDemo}
                        className="px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Explore Seeded 66-Unit Demo
                      </button>
                      <Link
                        to="/signup"
                        className="px-5 py-3 text-sm font-semibold text-slate-100 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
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
                  className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800"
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
                      className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
      </main>

      <footer className="border-t border-slate-800/80 px-6 py-8 text-xs text-slate-400 bg-[#090E16]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            MOUNTAIN 66 · Self-tracking habit companion. Not medical,
            psychological, or therapeutic care.
          </div>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-slate-200">
              Sign In
            </Link>
            <Link to="/signup" className="hover:text-slate-200">
              Create Account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
