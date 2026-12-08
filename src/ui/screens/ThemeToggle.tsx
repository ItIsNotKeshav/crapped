import { AnimatePresence, motion } from 'framer-motion';

/** Sun/moon switch for light and dark mode. */
export function ThemeToggle({ night, onChange, className = '' }: { night: boolean; onChange: (n: boolean) => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!night)}
      aria-label={night ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={night}
      className={`relative grid place-items-center overflow-hidden rounded-full ${className}`}
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.svg
          key={night ? 'moon' : 'sun'}
          viewBox="0 0 24 24"
          width="13"
          height="13"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
          transition={{ duration: 0.2 }}
        >
          {night ? (
            <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="currentColor" />
          ) : (
            <>
              <circle cx="12" cy="12" r="4" fill="currentColor" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </>
          )}
        </motion.svg>
      </AnimatePresence>
    </button>
  );
}
