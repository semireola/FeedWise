import type { AnimalId } from '../config/animalTemplates.ts';

interface AnimalIconProps {
  animal: AnimalId;
  className?: string;
}

export function AnimalIcon({ animal, className = 'w-12 h-12' }: AnimalIconProps) {
  switch (animal) {
    case 'pigs':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="34" r="18" fill="#F4DFD6" stroke="#1F4D32" strokeWidth="2.4" />
          <path d="M16 22L12 12L24 18" fill="#F4DFD6" stroke="#1F4D32" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M48 22L52 12L40 18" fill="#F4DFD6" stroke="#1F4D32" strokeWidth="2.4" strokeLinejoin="round" />
          <ellipse cx="32" cy="39" rx="9" ry="6.5" fill="#E8B8A8" stroke="#1F4D32" strokeWidth="2.2" />
          <circle cx="29" cy="39" r="1.6" fill="#1F4D32" />
          <circle cx="35" cy="39" r="1.6" fill="#1F4D32" />
          <circle cx="24" cy="29" r="2.1" fill="#1F4D32" />
          <circle cx="40" cy="29" r="2.1" fill="#1F4D32" />
        </svg>
      );
    case 'chicken':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M25 18C25 12 30 10 32 14C34 10 40 12 39 18" fill="#D96B43" stroke="#1F4D32" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="32" cy="35" r="16" fill="#FAF2DD" stroke="#1F4D32" strokeWidth="2.4" />
          <path d="M32 34L42 37L32 41Z" fill="#E09B2D" stroke="#1F4D32" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M29 42C29 46 35 46 35 42" fill="#D96B43" stroke="#1F4D32" strokeWidth="2" />
          <circle cx="25" cy="31" r="2.1" fill="#1F4D32" />
          <circle cx="37" cy="31" r="2.1" fill="#1F4D32" />
        </svg>
      );
    case 'turkey':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M12 38C12 22 21 12 32 12C43 12 52 22 52 38" fill="#EBD8C3" stroke="#1F4D32" strokeWidth="2.4" />
          <path d="M32 12V24M21 15L26 26M43 15L38 26" stroke="#A86424" strokeWidth="2" strokeLinecap="round" />
          <circle cx="32" cy="38" r="13" fill="#B67B48" stroke="#1F4D32" strokeWidth="2.4" />
          <circle cx="32" cy="32" r="7" fill="#E8C6B0" stroke="#1F4D32" strokeWidth="2.2" />
          <path d="M32 34L38 36L32 39Z" fill="#E09B2D" stroke="#1F4D32" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="29" cy="30" r="1.7" fill="#1F4D32" />
          <circle cx="35" cy="30" r="1.7" fill="#1F4D32" />
        </svg>
      );
    case 'cow':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M18 18C12 16 11 10 16 9" stroke="#1F4D32" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M46 18C52 16 53 10 48 9" stroke="#1F4D32" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M18 22L10 26L16 31" fill="#EFECE6" stroke="#1F4D32" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M46 22L54 26L48 31" fill="#EFECE6" stroke="#1F4D32" strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="17" y="17" width="30" height="33" rx="13" fill="#F8F7F2" stroke="#1F4D32" strokeWidth="2.4" />
          <path d="M20 20C24 22 25 27 21 30C18 31 17 25 20 20Z" fill="#4E5D4E" />
          <ellipse cx="32" cy="43" rx="11" ry="7" fill="#E9C7BF" stroke="#1F4D32" strokeWidth="2.2" />
          <circle cx="27.5" cy="43" r="1.6" fill="#1F4D32" />
          <circle cx="36.5" cy="43" r="1.6" fill="#1F4D32" />
          <circle cx="25" cy="29" r="2.1" fill="#1F4D32" />
          <circle cx="39" cy="29" r="2.1" fill="#1F4D32" />
        </svg>
      );
    case 'rabbit':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <ellipse cx="25" cy="18" rx="4.5" ry="11" transform="rotate(-8 25 18)" fill="#EFEAE2" stroke="#1F4D32" strokeWidth="2.3" />
          <ellipse cx="39" cy="18" rx="4.5" ry="11" transform="rotate(8 39 18)" fill="#EFEAE2" stroke="#1F4D32" strokeWidth="2.3" />
          <circle cx="32" cy="39" r="15" fill="#F5F2EC" stroke="#1F4D32" strokeWidth="2.4" />
          <path d="M29 41L32 44L35 41" stroke="#1F4D32" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="32" cy="39" r="2" fill="#D97A6C" />
          <circle cx="25.5" cy="35" r="2.1" fill="#1F4D32" />
          <circle cx="38.5" cy="35" r="2.1" fill="#1F4D32" />
        </svg>
      );
    case 'ducks':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="33" r="16" fill="#E7EFE6" stroke="#1F4D32" strokeWidth="2.4" />
          <path d="M26 18C28 13 36 13 38 18" fill="#2A6F46" stroke="#1F4D32" strokeWidth="2.2" />
          <ellipse cx="32" cy="39" rx="10" ry="5" fill="#E4A332" stroke="#1F4D32" strokeWidth="2.2" />
          <circle cx="25" cy="29" r="2.1" fill="#1F4D32" />
          <circle cx="39" cy="29" r="2.1" fill="#1F4D32" />
        </svg>
      );
    case 'catfish':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M12 32C18 22 30 20 42 25L53 19L50 32L53 45L42 39C30 44 18 42 12 32Z" fill="#DCE6E2" stroke="#1F4D32" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M14 34C9 36 7 39 6 42" stroke="#1F4D32" strokeWidth="2" strokeLinecap="round" />
          <path d="M14 31C9 30 7 28 5 26" stroke="#1F4D32" strokeWidth="2" strokeLinecap="round" />
          <circle cx="21" cy="29" r="2.1" fill="#1F4D32" />
          <path d="M29 24L33 17L36 24" fill="#B8CCC4" stroke="#1F4D32" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'goat':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M23 19C20 11 15 8 11 10" stroke="#7A5B3E" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M41 19C44 11 49 8 53 10" stroke="#7A5B3E" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M19 23L9 28L16 33" fill="#EFE8DC" stroke="#1F4D32" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M45 23L55 28L48 33" fill="#EFE8DC" stroke="#1F4D32" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M20 20C20 17 44 17 44 20L42 40C41 46 37 49 32 49C27 49 23 46 22 40L20 20Z" fill="#F4EFE6" stroke="#1F4D32" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M28 49L32 56L36 49" fill="#D8CEBE" stroke="#1F4D32" strokeWidth="2.2" strokeLinejoin="round" />
          <ellipse cx="32" cy="43" rx="6.5" ry="4.5" fill="#E6D2C7" stroke="#1F4D32" strokeWidth="2" />
          <path d="M29.5 42.5L32 44.5L34.5 42.5" stroke="#1F4D32" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="25.5" cy="29.5" r="2.1" fill="#1F4D32" />
          <circle cx="38.5" cy="29.5" r="2.1" fill="#1F4D32" />
        </svg>
      );
  }
}
