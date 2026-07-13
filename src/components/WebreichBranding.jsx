import React from 'react';

const WebreichBranding = ({ className = '' }) => {
  return (
    <div className={`w-full py-4 ${className}`}>
      <a
        href="https://goldrate.webreich.in/"
        target="_blank"
        rel="noreferrer"
        className="max-w-6xl mx-auto block"
      >
        <div className="mx-4 md:mx-0 bg-white/90 rounded-xl px-4 py-3 shadow-sm hover:shadow transition-shadow">
          <div className="flex items-center justify-center gap-3 text-gray-700">
            <img
              src="https://goldrate.webreich.in/goldlogo.png"
              alt="Webreich Logo"
              className="h-6 w-6 "
            />
            <div className="text-left">
              <p className="text-xs md:text-sm font-semibold tracking-wide">Gold Live Rate by Webreich</p>
              <p className="text-[11px] text-gray-500">Professional Jewellery Rate Platform</p>
            </div>
          </div>
        </div>
      </a>
    </div>
  );
};

export default WebreichBranding;
