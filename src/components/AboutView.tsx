import { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Instagram,
  Linkedin,
  MessageCircle,
  Sprout,
  User,
} from 'lucide-react';
import { ABOUT_CONFIG, type ContactLinkItem } from '../config/aboutConfig.ts';

function ContactIcon({ id }: { id: ContactLinkItem['id'] }) {
  if (id === 'linkedin') {
    return <Linkedin className="w-5 h-5 shrink-0" aria-hidden="true" />;
  }
  if (id === 'instagram') {
    return <Instagram className="w-5 h-5 shrink-0" aria-hidden="true" />;
  }
  return <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />;
}

function getContactButtonStyle(id: ContactLinkItem['id']): string {
  if (id === 'whatsapp') {
    return 'bg-[#2E8B57] hover:bg-[#369F65] border-[#3BA968] text-white';
  }
  if (id === 'linkedin') {
    return 'bg-[#173322] hover:bg-[#1E422C] border-[#2C5A3E] text-[#EEF3EE]';
  }
  return 'bg-[#1B261F] hover:bg-[#223026] border-[#314336] text-[#EEF3EE]';
}

export function AboutView() {
  const [logoFailed, setLogoFailed] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 sm:px-6 sm:py-10 space-y-6">
      {/* 1. Header */}
      <header className="bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#173322] border border-[#2C5A3E] flex items-center justify-center shrink-0 overflow-hidden">
          {!logoFailed ? (
            <img
              src={ABOUT_CONFIG.logoSrc}
              alt={`${ABOUT_CONFIG.appName} logo`}
              width={80}
              height={80}
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <Sprout className="w-9 h-9 text-[#68D391]" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#EEF3EE] tracking-tight text-balance">
            {ABOUT_CONFIG.appName}
          </h1>
          <p className="text-base sm:text-lg font-semibold text-[#68D391]">
            {ABOUT_CONFIG.tagline}
          </p>
          <p className="text-sm sm:text-base text-[#A4B5A8] leading-relaxed max-w-2xl">
            {ABOUT_CONFIG.intro}
          </p>
        </div>
      </header>

      {/* Main Content Grid: Mobile-first single column, 2 columns on large screens */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* 2. What FeedWise is for */}
          <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#EEF3EE]">
              {ABOUT_CONFIG.whatFeedWiseIsFor.heading}
            </h2>
            <p className="text-sm sm:text-base text-[#D6E2D8] leading-relaxed">
              {ABOUT_CONFIG.whatFeedWiseIsFor.body}
            </p>
          </section>

          {/* 3. How to use the app */}
          <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-[#EEF3EE]">
              {ABOUT_CONFIG.howToUse.heading}
            </h2>
            <ol className="divide-y divide-[#233127]">
              {ABOUT_CONFIG.howToUse.steps.map((stepText, idx) => (
                <li
                  key={idx}
                  className="py-3 first:pt-0 last:pb-0 flex items-start gap-3.5"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#173322] border border-[#2C5A3E] text-[#68D391] font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="text-sm sm:text-base text-[#D6E2D8] leading-relaxed">
                    {stepText}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* 5. About the owner */}
          <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-[#EEF3EE]">
              {ABOUT_CONFIG.owner.heading}
            </h2>

            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center sm:items-start lg:items-center xl:items-start gap-4">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-[#2C5A3E] bg-[#101712] overflow-hidden shrink-0 flex items-center justify-center">
                {!photoFailed && ABOUT_CONFIG.owner.photoUrl ? (
                  <img
                    src={ABOUT_CONFIG.owner.photoUrl}
                    alt={ABOUT_CONFIG.owner.photoAlt}
                    width={112}
                    height={112}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <User className="w-10 h-10 text-[#68D391]" aria-hidden="true" />
                )}
              </div>

              <div className="space-y-2 text-center sm:text-left lg:text-center xl:text-left min-w-0">
                <p className="text-sm sm:text-base font-bold text-[#EEF3EE]">
                  {ABOUT_CONFIG.owner.leadText}
                </p>
                <p className="text-sm text-[#A4B5A8] leading-relaxed">
                  {ABOUT_CONFIG.owner.bio}
                </p>
              </div>
            </div>
          </section>

          {/* 4. Good to know */}
          <section className="bg-[#1E1A11] border border-[#5B451B] rounded-2xl p-5 sm:p-6 space-y-2.5">
            <div className="flex items-center gap-2 text-[#F5C56B]">
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h2 className="text-base sm:text-lg font-bold">
                {ABOUT_CONFIG.goodToKnow.heading}
              </h2>
            </div>
            <p className="text-sm text-[#E9DFC9] leading-relaxed">
              {ABOUT_CONFIG.goodToKnow.body}
            </p>
          </section>

          {/* 6. Contact me */}
          <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-bold text-[#EEF3EE]">
                {ABOUT_CONFIG.contact.heading}
              </h2>
              <p className="text-sm text-[#A4B5A8] leading-relaxed">
                {ABOUT_CONFIG.contact.promptLine}
              </p>
            </div>

            <div className="space-y-3">
              {ABOUT_CONFIG.contact.links.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full min-h-[52px] px-4 py-3 rounded-xl border font-semibold text-sm flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#68D391] ${getContactButtonStyle(
                    item.id,
                  )}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <ContactIcon id={item.id} />
                    <span className="flex flex-col text-left min-w-0">
                      <span className="leading-tight">{item.label}</span>
                      <span className="text-xs font-normal opacity-80 truncate">
                        {item.subtitle}
                      </span>
                    </span>
                  </span>
                  <ExternalLink className="w-4 h-4 shrink-0 opacity-75" aria-hidden="true" />
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
