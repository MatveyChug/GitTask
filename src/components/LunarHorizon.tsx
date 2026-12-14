import React from 'react';

export const LunarHorizon: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative w-full overflow-hidden select-none"
    >
      <div className="relative mx-auto flex min-h-[170px] w-full max-w-[1600px] items-end justify-center pt-2 sm:min-h-[205px] lg:min-h-[225px]">
        <img
          src="/moon-horizon.png"
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          style={{
            filter: 'brightness(0.65) contrast(1.15) grayscale(1)',
            maskImage:
              'linear-gradient(to right, transparent 0%, black 18%, black 82%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 13%, black 75%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent 0%, black 18%, black 82%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 13%, black 75%, transparent 100%)',
            maskComposite: 'intersect',
            WebkitMaskComposite: 'source-in',
          }}
          className="block h-auto w-full object-contain object-bottom"
        />

        {/* Дополнительное мягкое затухание боковых и нижней кромок в чистый #000000 */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#000000] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-[16%] bg-gradient-to-r from-[#000000] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-[16%] bg-gradient-to-l from-[#000000] to-transparent" />
      </div>
    </div>
  );
};
