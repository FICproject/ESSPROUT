import React, { useEffect, useState } from 'react';

export interface HeroHeadlinePair {
  line1Prefix: string;
  line1Highlight: string;
  line2Prefix: string;
  line2Highlight: string;
}

const DEFAULT_SLIDES: HeroHeadlinePair[] = [
  {
    line1Prefix: 'Find Your ',
    line1Highlight: 'Dream Job.',
    line2Prefix: 'Build Your ',
    line2Highlight: 'Future.',
  },
  {
    line1Prefix: 'Discover New ',
    line1Highlight: 'Opportunities.',
    line2Prefix: 'Grow Your ',
    line2Highlight: 'Career.',
  },
  {
    line1Prefix: 'Turn Your Skills Into ',
    line1Highlight: 'Success.',
    line2Prefix: 'Your Future ',
    line2Highlight: 'Starts Here.',
  },
];

export default function RotatingHeadline({
  headlines,
}: {
  headlines?: HeroHeadlinePair[];
}) {
  const slides =
    Array.isArray(headlines) && headlines.length > 0 ? headlines : DEFAULT_SLIDES;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const current = slides[index % slides.length];

  return (
    <>
      <style>{`
        @keyframes heroSlideUpIn {
          0% {
            opacity: 0;
            transform: translateY(28px);
          }
          12% {
            opacity: 1;
            transform: translateY(0);
          }
          86% {
            opacity: 1;
            transform: translateY(0);
          }
          100% {
            opacity: 0;
            transform: translateY(-28px);
          }
        }
        .animate-hero-rotate {
          animation: heroSlideUpIn 3s ease-in-out forwards;
        }
      `}</style>
      <div className="relative mt-4 flex min-h-[120px] items-center justify-center overflow-hidden sm:min-h-[140px]">
        <h1
          key={index}
          className="animate-hero-rotate font-serif text-5xl font-bold leading-[1.1] tracking-tight text-[#151515] sm:text-6xl"
        >
          <span>
            {current.line1Prefix}
            <span className="text-[#079B58]">{current.line1Highlight}</span>
          </span>
          <br />
          <span>
            {current.line2Prefix}
            <span className="text-[#079B58]">{current.line2Highlight}</span>
          </span>
        </h1>
      </div>
    </>
  );
}
