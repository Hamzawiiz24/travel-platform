'use client';

// FLT-23: "Download PDF" opens the print dialog, where the user can choose "Save as PDF"
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-full bg-coral px-5 py-2.5 font-medium text-white hover:opacity-90 print:hidden"
    >
      Download PDF
    </button>
  );
}