"use client";

import { motion } from "framer-motion";
import { usePathname } from "next/navigation";

/**
 * Page transition animation — subtle entrance on route change.
 * Intentionally avoids AnimatePresence mode="wait" around Next.js App Router
 * children, because holding an exiting LayoutRouter subtree alive triggers
 * React 19 / Next.js 16 headCacheNode and hook-order errors during redirects.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 10 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: {
          duration: 0.3,
          ease: [0.22, 1, 0.36, 1],
        },
      }}
    >
      {children}
    </motion.div>
  );
}