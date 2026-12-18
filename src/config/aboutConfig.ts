export interface ContactLinkItem {
  id: 'linkedin' | 'instagram' | 'whatsapp';
  label: string;
  subtitle: string;
  href: string;
}

export interface AboutConfig {
  appName: string;
  logoSrc: string;
  tagline: string;
  intro: string;
  whatFeedWiseIsFor: {
    heading: string;
    body: string;
  };
  howToUse: {
    heading: string;
    steps: string[];
  };
  goodToKnow: {
    heading: string;
    body: string;
  };
  owner: {
    heading: string;
    name: string;
    leadText: string;
    bio: string;
    photoUrl: string;
    photoAlt: string;
  };
  contact: {
    heading: string;
    promptLine: string;
    links: ContactLinkItem[];
  };
  footerCopyright: string;
}

/**
 * Edit all FeedWise About page text, owner profile details, photo path,
 * and contact links in this single configuration file.
 */
export const ABOUT_CONFIG: AboutConfig = {
  appName: 'FeedWise',
  logoSrc: '/icon.svg',
  tagline: 'Smart feed formulas for every farmer',
  intro:
    'Practical, science-backed livestock ration planning built to help farmers mix affordable, balanced feed with confidence.',
  whatFeedWiseIsFor: {
    heading: 'What FeedWise is for',
    body: 'FeedWise helps farmers feed pigs, chickens, turkeys, cattle, goats, rabbits, ducks and catfish correctly. It creates a balanced feed formula based on the animal, its purpose and its growth stage, calculates the cost using current market prices, and recommends safe supplements with doses. It can use only the ingredients the farmer already has, or choose the best ingredients automatically.',
  },
  howToUse: {
    heading: 'How to use the app',
    steps: [
      'Pick your animal on the home screen.',
      'Answer the short questions (purpose, stage, number of animals, batch size).',
      'Optional: switch on "Use only the feed ingredients I have available" and tick what you have.',
      'Get your formula: ingredients in % and kg for your batch.',
      'Check the market cost and compare with bagged feed.',
      'Review recommended supplements and doses (confirm medicines with a veterinarian).',
      'Save the formula, or share it by WhatsApp or PDF. Find saved formulas under "My Formulas".',
    ],
  },
  goodToKnow: {
    heading: 'Good to know',
    body: 'Feed formulas and supplement doses in FeedWise are guidance based on published livestock nutrition references. Market prices are estimates that vary by location, season, and supplier date. Always confirm any veterinary medicines, dewormers, and withdrawal periods with a licensed veterinarian before treatment.',
  },
  owner: {
    heading: 'About the owner',
    name: 'SEMIRE, OLAOLUWA DANIEL',
    leadText: 'FeedWise was built by SEMIRE, OLAOLUWA DANIEL.',
    bio: 'I created FeedWise to give livestock farmers a clear, dependable way to turn local feedstuffs into balanced rations without guesswork or expensive trial and error. Combining animal nutrition standards with real Nigerian market prices, FeedWise helps farmers cut feed waste, protect animal health, and improve farm profitability right from their phone.',
    photoUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_2.06.30_PM_46e21214.jpeg',
    photoAlt: 'Portrait of Semire, Olaoluwa Daniel, creator of FeedWise',
  },
  contact: {
    heading: 'Contact me',
    promptLine: 'Questions, feedback or partnership ideas? Reach out on any of these.',
    links: [
      {
        id: 'linkedin',
        label: 'LinkedIn',
        subtitle: 'Connect professionally',
        href: 'https://www.linkedin.com/in/olaoluwa-semire-a98166357',
      },
      {
        id: 'instagram',
        label: 'Instagram',
        subtitle: '@semireolaoluwa',
        href: 'https://www.instagram.com/semireolaoluwa',
      },
      {
        id: 'whatsapp',
        label: 'WhatsApp',
        subtitle: 'Send a direct message',
        href: 'https://wa.me/234XXXXXXXXXX?text=Hello%20Olaoluwa%2C%20I%20am%20contacting%20you%20about%20FeedWise',
      },
    ],
  },
  footerCopyright: '© 2026 FeedWise. Built by Semire, Olaoluwa Daniel.',
};
