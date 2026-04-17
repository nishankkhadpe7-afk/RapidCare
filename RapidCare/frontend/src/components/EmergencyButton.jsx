import { motion } from "framer-motion";

export default function EmergencyButton({ onRequest, searchState }) {
  const isSearching = searchState === "searching";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 sm:bottom-8">
      <motion.button
        type="button"
        onClick={onRequest}
        disabled={isSearching}
        aria-label={isSearching ? "Searching for best hospital" : "Find best hospital for emergency"}
        whileTap={{ scale: 0.98 }}
        className={`pointer-events-auto inline-flex items-center justify-center gap-3 rounded-lg border px-6 py-3 font-semibold text-white transition ${
          isSearching
            ? "cursor-wait border-blue-400 bg-gradient-to-r from-blue-400 via-blue-500 to-blue-600 shadow-lg"
            : "border-blue-500 bg-gradient-to-r from-blue-600 via-blue-600 to-blue-700 shadow-xl hover:shadow-2xl hover:from-blue-700 hover:via-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        }`}
      >
        <span className={`inline-flex h-5 w-5 items-center justify-center rounded-md border border-white/40 text-sm font-bold ${isSearching ? "animate-spin" : ""}`} aria-hidden="true">
          +
        </span>
        <span className="text-sm sm:text-base">
          {isSearching ? "Finding best ICU..." : "Find Best Hospital"}
        </span>
      </motion.button>
    </div>
  );
}
